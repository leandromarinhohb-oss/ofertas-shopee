// Cliente da API Aberta de Afiliados da Shopee (GraphQL)
// Documentação: painel de afiliados > Abrir API > Guia de Usuário
import crypto from 'node:crypto';

export const ENDPOINT_BR = 'https://open-api.affiliate.shopee.com.br/graphql';

// Campos pedidos em productOfferV2. Se a Shopee remover/renomear algum campo,
// o cliente detecta o erro "Cannot query field" e tenta de novo sem ele.
const CAMPOS_PRODUTO = [
  'itemId', 'productName', 'commissionRate', 'sellerCommissionRate',
  'shopeeCommissionRate', 'commission', 'priceMin', 'priceMax',
  'priceDiscountRate', 'sales', 'ratingStar', 'imageUrl', 'shopId',
  'shopName', 'shopType', 'productLink', 'offerLink', 'periodStartTime',
  'periodEndTime', 'productCatIds',
];

export class ErroShopee extends Error {
  constructor(mensagem, codigo) {
    super(mensagem);
    this.codigo = codigo;
  }
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** Assinatura exigida pela Shopee: SHA256(AppId + Timestamp + Payload + Secret) em hex. */
export function assinar(appId, secret, timestamp, payload) {
  return crypto.createHash('sha256').update(`${appId}${timestamp}${payload}${secret}`).digest('hex');
}

/** Converte {keyword:"x", page:1} em `keyword: "x", page: 1` para a query GraphQL. */
function argumentosGraphQL(obj) {
  return Object.entries(obj)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${k}: ${typeof v === 'string' ? JSON.stringify(v) : JSON.stringify(v)}`)
    .join(', ');
}

function dicaDeErro(msg = '') {
  const m = msg.toLowerCase();
  if (m.includes('sign') || m.includes('credential') || m.includes('auth')) {
    return ' → Confira SHOPEE_APP_ID e SHOPEE_APP_SECRET (se clicou em "Redefinir" no painel, a senha antiga deixa de valer) e se o relógio do servidor está certo.';
  }
  if (m.includes('expire') || m.includes('timestamp')) return ' → Relógio do servidor fora do horário.';
  return '';
}

export class ShopeeAfiliados {
  constructor({ appId, secret, endpoint = ENDPOINT_BR, pausaMs = 1000, log = console.log } = {}) {
    if (!appId || !secret) {
      throw new Error('Faltam as credenciais. Defina SHOPEE_APP_ID e SHOPEE_APP_SECRET (veja o README).');
    }
    this.appId = String(appId).trim();
    this.secret = String(secret).trim();
    this.endpoint = endpoint;
    this.pausaMs = pausaMs;
    this.log = log;
    this.campos = [...CAMPOS_PRODUTO];
    this.ultimaChamada = 0;
  }

  async graphql(query) {
    const payload = JSON.stringify({ query });
    let ultimoErro;
    for (let tentativa = 1; tentativa <= 4; tentativa++) {
      // Respeita um intervalo mínimo entre chamadas para não estourar o limite da API
      const desde = Date.now() - this.ultimaChamada;
      if (desde < this.pausaMs) await esperar(this.pausaMs - desde);
      this.ultimaChamada = Date.now();

      const timestamp = Math.floor(Date.now() / 1000);
      const assinatura = assinar(this.appId, this.secret, timestamp, payload);
      let resp, texto;
      try {
        resp = await fetch(this.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `SHA256 Credential=${this.appId}, Timestamp=${timestamp}, Signature=${assinatura}`,
          },
          body: payload,
          signal: AbortSignal.timeout(30_000),
        });
        texto = await resp.text();
      } catch (e) {
        ultimoErro = e;
        this.log(`  ! falha de rede (tentativa ${tentativa}): ${e.message}`);
        await esperar(1000 * 2 ** tentativa);
        continue;
      }

      let json;
      try {
        json = JSON.parse(texto);
      } catch {
        ultimoErro = new Error(`Resposta inesperada da Shopee (HTTP ${resp.status}): ${texto.slice(0, 200)}`);
        if (resp.status >= 500 || resp.status === 429) { await esperar(1000 * 2 ** tentativa); continue; }
        throw ultimoErro;
      }

      if (json.errors?.length) {
        const erro = json.errors[0];
        const codigo = erro.extensions?.code;
        const msg = erro.message || JSON.stringify(erro);
        // 10030 = limite de requisições; 10000 = erro interno da Shopee (passageiro);
        // erros 5xx = instabilidade → tenta de novo com espera crescente
        const numerico = Number(codigo ?? /\[(\d+)\]/.exec(msg)?.[1]);
        if (numerico === 10030 || numerico === 10000 || resp.status === 429 || resp.status >= 500) {
          ultimoErro = new ErroShopee(`Shopee: ${msg}`, numerico);
          this.log(`  ! instabilidade da API (código ${numerico || resp.status}), tentando de novo…`);
          await esperar(1500 * 2 ** tentativa);
          continue;
        }
        throw new ErroShopee(`Shopee: ${msg}${codigo ? ` (código ${codigo})` : ''}${dicaDeErro(msg)}`, codigo);
      }
      return json.data;
    }
    throw ultimoErro || new Error('Falha ao chamar a API da Shopee.');
  }

  /**
   * Busca ofertas de produtos.
   * sortType: 1 relevância, 2 mais vendidos, 3 maior preço, 4 menor preço, 5 maior comissão
   */
  async buscarProdutos({ keyword, sortType = 2, page = 1, limit = 50, ...extras } = {}) {
    for (let i = 0; i < 6; i++) {
      const args = argumentosGraphQL({ keyword, sortType, page, limit, ...extras });
      const query = `{ productOfferV2(${args}) { nodes { ${this.campos.join(' ')} } pageInfo { page limit hasNextPage } } }`;
      try {
        const data = await this.graphql(query);
        const r = data?.productOfferV2 || {};
        return { produtos: r.nodes || [], temMais: Boolean(r.pageInfo?.hasNextPage) };
      } catch (e) {
        const campo = /Cannot query field "(\w+)"/i.exec(e.message)?.[1];
        if (campo && this.campos.includes(campo)) {
          this.log(`  ! a API não aceita mais o campo "${campo}"; seguindo sem ele.`);
          this.campos = this.campos.filter((c) => c !== campo);
          continue;
        }
        throw e;
      }
    }
    throw new Error('Não foi possível montar a consulta de produtos.');
  }

  /** Gera o link curto de afiliado (s.shopee.com.br/...) com subIds para rastrear a origem. */
  async gerarLinkCurto(urlOriginal, subIds = []) {
    const ids = subIds
      .map((s) => String(s).replace(/[^a-zA-Z0-9]/g, '').slice(0, 50))
      .filter(Boolean)
      .slice(0, 5);
    const input = `originUrl: ${JSON.stringify(urlOriginal)}${ids.length ? `, subIds: ${JSON.stringify(ids)}` : ''}`;
    const data = await this.graphql(`mutation { generateShortLink(input: { ${input} }) { shortLink } }`);
    const link = data?.generateShortLink?.shortLink;
    if (!link) throw new Error('A Shopee não devolveu o link curto.');
    return link;
  }
}
