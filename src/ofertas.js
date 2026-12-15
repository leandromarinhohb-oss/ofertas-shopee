// Regras de negócio: transformar o retorno da API em ofertas, filtrar, pontuar e escrever a legenda.
import { reais } from './util.js';

const num = (v) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

// A API devolve a taxa como fração ("0.07"); por segurança aceita também "7".
const taxa = (v) => {
  const n = num(v);
  return n > 1 ? n / 100 : n;
};

const TIPOS_LOJA = { 1: 'Loja Oficial', 2: 'Indicado', 4: 'Indicado+' };

export function normalizar(p, origem) {
  const preco = num(p.priceMin) || num(p.priceMax);
  const desconto = Math.max(0, Math.min(99, num(p.priceDiscountRate)));
  const precoOriginal = desconto > 0 ? preco / (1 - desconto / 100) : preco;
  const comissaoTaxa = taxa(p.commissionRate);
  const tipos = Array.isArray(p.shopType) ? p.shopType : [];
  return {
    itemId: String(p.itemId),
    shopId: String(p.shopId ?? ''),
    nome: String(p.productName || '').replace(/\s+/g, ' ').trim(),
    preco: round2(preco),
    precoMax: round2(num(p.priceMax) || preco),
    precoOriginal: round2(precoOriginal),
    desconto: Math.round(desconto),
    vendas: Math.round(num(p.sales)),
    nota: round2(num(p.ratingStar)),
    comissaoTaxa: round4(comissaoTaxa),
    comissaoValor: round2(num(p.commission) || preco * comissaoTaxa),
    loja: p.shopName || '',
    selo: tipos.map((t) => TIPOS_LOJA[t]).filter(Boolean)[0] || '',
    imagem: p.imageUrl || '',
    linkProduto: p.productLink || (p.shopId && p.itemId ? `https://shopee.com.br/product/${p.shopId}/${p.itemId}` : ''),
    linkOferta: p.offerLink || '',
    fimComissao: num(p.periodEndTime) || null,
    categorias: p.productCatIds || [],
    origem: origem ? [origem] : [],
  };
}

const round2 = (n) => Math.round(n * 100) / 100;
const round4 = (n) => Math.round(n * 10000) / 10000;

/** Devolve o motivo da recusa, ou null se o produto passou em todos os filtros. */
export function motivoRecusa(o, filtros = {}, agoraSeg = Date.now() / 1000) {
  const f = filtros;
  if (!o.nome || !o.linkProduto) return 'dados incompletos';
  if (o.fimComissao && o.fimComissao < agoraSeg) return 'comissão expirada';
  if (f.descontoMinimo != null && o.desconto < f.descontoMinimo) return 'desconto baixo';
  if (f.vendasMinimas != null && o.vendas < f.vendasMinimas) return 'poucas vendas';
  if (f.notaMinima != null && o.nota < f.notaMinima) return 'nota baixa';
  if (f.comissaoMinima != null && o.comissaoTaxa * 100 < f.comissaoMinima) return 'comissão baixa';
  if (f.precoMinimo != null && o.preco < f.precoMinimo) return 'preço baixo';
  if (f.precoMaximo != null && o.preco > f.precoMaximo) return 'preço alto';
  const nome = o.nome.toLowerCase();
  if ((f.palavrasBloqueadas || []).some((p) => nome.includes(p.toLowerCase()))) return 'palavra bloqueada';
  return null;
}

/** Pontuação de 0 a 100 combinando desconto, vendas, nota e comissão. */
export function pontuar(o, pesos = {}) {
  const p = { desconto: 0.35, vendas: 0.25, nota: 0.15, comissao: 0.25, ...pesos };
  const partes = {
    desconto: Math.min(o.desconto, 80) / 80,
    vendas: Math.min(1, Math.log10(1 + o.vendas) / Math.log10(1 + 50_000)),
    nota: Math.max(0, Math.min(1, o.nota - 4)),
    comissao: Math.min(o.comissaoTaxa, 0.2) / 0.2,
  };
  const somaPesos = Object.values(p).reduce((a, b) => a + b, 0) || 1;
  const total = Object.keys(partes).reduce((s, k) => s + partes[k] * (p[k] || 0), 0) / somaPesos;
  return Math.round(total * 1000) / 10;
}

/** Escolhe as melhores, limitando quantas vêm de cada busca para variar os posts. */
export function selecionar(ofertas, { quantidade = 20, maxPorBusca = 4 } = {}) {
  const ordenadas = [...ofertas].sort((a, b) => b.pontuacao - a.pontuacao);
  const porBusca = new Map();
  const escolhidas = [];
  for (const o of ordenadas) {
    const chave = o.origem[0] || '';
    const n = porBusca.get(chave) || 0;
    if (n >= maxPorBusca) continue;
    porBusca.set(chave, n + 1);
    escolhidas.push(o);
    if (escolhidas.length >= quantidade) break;
  }
  // Se o limite por busca deixou vagas sobrando, completa com as próximas melhores
  if (escolhidas.length < quantidade) {
    for (const o of ordenadas) {
      if (escolhidas.length >= quantidade) break;
      if (!escolhidas.includes(o)) escolhidas.push(o);
    }
  }
  return escolhidas;
}

export function vendasTexto(v) {
  if (v >= 1000) {
    const mil = v / 1000;
    return `${mil >= 10 ? Math.floor(mil) : mil.toFixed(1).replace('.', ',').replace(',0', '')} mil+ vendidos`;
  }
  return `${v} vendidos`;
}

export function nomeCurto(nome, max = 70) {
  if (nome.length <= max) return nome;
  return nome.slice(0, max).replace(/\s+\S*$/, '') + '…';
}

/**
 * estilo "whatsapp": usa *negrito* e ~riscado~ (WhatsApp/Telegram) e o link clicável no texto.
 * estilo "instagram": texto limpo, sem link na legenda (no Instagram link em legenda não é clicável).
 */
export function gerarLegenda(o, cfg = {}, estilo = 'whatsapp') {
  const zap = estilo === 'whatsapp';
  const preco = zap ? `*${reais(o.preco)}*` : reais(o.preco);
  const de = zap ? `~${reais(o.precoOriginal)}~` : reais(o.precoOriginal);
  const linhas = [
    o.desconto >= 50 ? '🚨 PREÇO DESPENCOU!' : '🔥 OFERTA DO DIA',
    '',
    `📦 ${nomeCurto(o.nome)}`,
    '',
    o.desconto > 0 ? `💸 De ${de} por ${preco} (-${o.desconto}%)` : `💸 Por ${preco}`,
    `⭐ ${o.nota.toFixed(1).replace('.', ',')} · ${vendasTexto(o.vendas)}`,
    o.selo ? `✅ ${o.selo}` : null,
    '',
    zap
      ? `${cfg.chamada || '🛒 Garanta o seu:'} ${o.link}`
      : `🔗 Link na bio → oferta nº ${o.numero ?? ''}${o.dia ? ` (${o.dia})` : ''}`,
    '',
    '⚠️ Preço e estoque podem mudar a qualquer momento.',
    zap ? null : 'Link de afiliado: posso receber comissão pelas compras.',
    zap ? null : '',
    zap ? null : (cfg.hashtags || []).join(' '),
  ];
  return linhas.filter((l) => l !== null).join('\n').trim();
}
