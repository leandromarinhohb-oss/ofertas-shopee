import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { assinar, ShopeeAfiliados } from '../src/shopee.js';
import { normalizar, motivoRecusa, pontuar, selecionar, gerarLegenda } from '../src/ofertas.js';

const PRODUTO = {
  itemId: 123, shopId: 456, productName: 'Fone Bluetooth TWS', priceMin: '49.90', priceMax: '59.90',
  priceDiscountRate: 40, sales: 12000, ratingStar: '4.8', commissionRate: '0.08', commission: '3.99',
  shopName: 'Loja X', shopType: [1], imageUrl: 'https://img', productLink: 'https://shopee.com.br/product/456/123',
  offerLink: 'https://s.shopee.com.br/abc', periodEndTime: 0,
};

test('assinatura = sha256(appId + timestamp + payload + secret)', () => {
  const esperado = crypto.createHash('sha256').update('1' + '1700000000' + '{"query":"{}"}' + 'S').digest('hex');
  assert.equal(assinar('1', 'S', 1700000000, '{"query":"{}"}'), esperado);
});

test('normaliza números e calcula preço original', () => {
  const o = normalizar(PRODUTO, 'fone');
  assert.equal(o.preco, 49.9);
  assert.equal(o.precoOriginal, 83.17);
  assert.equal(o.comissaoTaxa, 0.08);
  assert.equal(o.selo, 'Loja Oficial');
  assert.equal(o.itemId, '123');
});

test('filtros recusam com motivo', () => {
  const o = normalizar(PRODUTO, 'fone');
  assert.equal(motivoRecusa(o, { descontoMinimo: 20, notaMinima: 4.5 }), null);
  assert.equal(motivoRecusa(o, { descontoMinimo: 50 }), 'desconto baixo');
  assert.equal(motivoRecusa(o, { palavrasBloqueadas: ['tws'] }), 'palavra bloqueada');
  assert.equal(motivoRecusa({ ...o, fimComissao: 1 }, {}), 'comissão expirada');
});

test('pontuação entre 0 e 100 e maior desconto pontua mais', () => {
  const a = normalizar(PRODUTO);
  const b = normalizar({ ...PRODUTO, priceDiscountRate: 10 });
  assert.ok(pontuar(a) > pontuar(b));
  assert.ok(pontuar(a) <= 100 && pontuar(b) >= 0);
});

test('seleção respeita limite por busca e completa vagas', () => {
  const lista = Array.from({ length: 10 }, (_, i) => ({ pontuacao: 100 - i, origem: [i < 8 ? 'a' : 'b'] }));
  const r = selecionar(lista, { quantidade: 4, maxPorBusca: 2 });
  assert.deepEqual(r.map((x) => x.pontuacao), [100, 99, 92, 91]);
  const r2 = selecionar(lista, { quantidade: 6, maxPorBusca: 2 });
  assert.equal(r2.length, 6);
});

test('legendas', () => {
  const o = { ...normalizar(PRODUTO), link: 'https://s.shopee.com.br/xyz' };
  const zap = gerarLegenda(o, { hashtags: ['#shopee'] }, 'whatsapp');
  const insta = gerarLegenda(o, { hashtags: ['#shopee'] }, 'instagram');
  assert.match(zap, /s\.shopee\.com\.br\/xyz/);
  assert.match(zap, /-40%/);
  assert.doesNotMatch(insta, /s\.shopee/);
  assert.match(insta, /#shopee/);
});

test('cliente envia cabeçalho assinado, lida com campo removido e gera link', async () => {
  const recebidos = [];
  const srv = http.createServer((req, res) => {
    let corpo = '';
    req.on('data', (c) => (corpo += c));
    req.on('end', () => {
      recebidos.push({ auth: req.headers.authorization, corpo });
      const { query } = JSON.parse(corpo);
      res.setHeader('Content-Type', 'application/json');
      if (query.includes('productCatIds')) {
        return res.end(JSON.stringify({ errors: [{ message: 'Cannot query field "productCatIds" on type "ProductOfferV2".' }] }));
      }
      if (query.includes('productOfferV2')) {
        return res.end(JSON.stringify({ data: { productOfferV2: { nodes: [PRODUTO], pageInfo: { hasNextPage: false } } } }));
      }
      return res.end(JSON.stringify({ data: { generateShortLink: { shortLink: 'https://s.shopee.com.br/OK' } } }));
    });
  });
  await new Promise((r) => srv.listen(0, r));
  const cli = new ShopeeAfiliados({
    appId: '999', secret: 'segredo', endpoint: `http://127.0.0.1:${srv.address().port}`, pausaMs: 0, log: () => {},
  });
  const { produtos } = await cli.buscarProdutos({ keyword: 'fone' });
  assert.equal(produtos.length, 1);
  assert.equal(recebidos.length, 2);
  assert.ok(!recebidos[1].corpo.includes('productCatIds'));

  const m = /^SHA256 Credential=999, Timestamp=(\d+), Signature=([a-f0-9]{64})$/.exec(recebidos[1].auth);
  assert.ok(m, 'cabeçalho no formato da Shopee');
  assert.equal(m[2], assinar('999', 'segredo', m[1], recebidos[1].corpo));

  const link = await cli.gerarLinkCurto('https://shopee.com.br/product/1/2', ['robo', 'insta-gram!']);
  assert.equal(link, 'https://s.shopee.com.br/OK');
  assert.match(recebidos[2].corpo, /subIds: \[\\"robo\\",\\"instagram\\"\]/);
  srv.close();
});
