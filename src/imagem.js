// Monta a arte do post (1080×1350, formato retrato do feed): foto do produto + faixa com preço e desconto.
import sharp from 'sharp';
import { reais } from './util.js';

const L = 1080;
const A = 1350;
const FAIXA = 300;
const FONTE = "'DejaVu Sans', 'Liberation Sans', Arial, sans-serif";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));

async function baixarImagem(url) {
  if (url.startsWith('data:')) return Buffer.from(url.split(',')[1], 'base64');
  const resp = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!resp.ok) throw new Error(`Não consegui baixar a foto do produto (HTTP ${resp.status})`);
  return Buffer.from(await resp.arrayBuffer());
}

function sobreposicao(o, { marca, rodape }) {
  const preco = reais(o.preco);
  const temDesconto = o.desconto > 0;
  const topo = A - FAIXA;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}">
  <rect x="0" y="${topo}" width="${L}" height="${FAIXA}" fill="#ee4d2d"/>
  <rect x="40" y="40" rx="30" width="${36 + marca.length * 22.5}" height="60" fill="#111" fill-opacity=".85"/>
  <text x="${55}" y="81" font-family="${FONTE}" font-size="30" font-weight="700" fill="#fff">${esc(marca)}</text>
  ${temDesconto ? `
  <circle cx="${L - 140}" cy="${topo - 10}" r="105" fill="#ffd400"/>
  <text x="${L - 140}" y="${topo + 5}" font-family="${FONTE}" font-size="64" font-weight="800" fill="#111" text-anchor="middle">-${o.desconto}%</text>
  <text x="${L - 140}" y="${topo + 45}" font-family="${FONTE}" font-size="24" font-weight="700" fill="#111" text-anchor="middle">OFF</text>` : ''}
  ${temDesconto ? `
  <text x="60" y="${topo + 62}" font-family="${FONTE}" font-size="38" fill="#ffe3db">de <tspan text-decoration="line-through">${esc(reais(o.precoOriginal))}</tspan></text>` : ''}
  <text x="56" y="${topo + 175}" font-family="${FONTE}" font-size="${preco.length > 10 ? 108 : 124}" font-weight="800" fill="#fff">${esc(preco)}</text>
  <text x="60" y="${topo + 250}" font-family="${FONTE}" font-size="34" font-weight="700" fill="#fff">${esc(rodape)}</text>
</svg>`;
}

/** Gera o JPEG do post e devolve o Buffer. */
export async function gerarArte(o, { marca = 'OFERTA RELÂMPAGO', rodape = 'Link na bio' } = {}) {
  const original = await baixarImagem(o.imagem);
  const foto = await sharp(original)
    .resize(L, A - FAIXA, { fit: 'contain', background: '#ffffff' })
    .flatten({ background: '#ffffff' })
    .toBuffer();
  return sharp({ create: { width: L, height: A, channels: 3, background: '#ffffff' } })
    .composite([
      { input: foto, top: 0, left: 0 },
      { input: Buffer.from(sobreposicao(o, { marca, rodape })), top: 0, left: 0 },
    ])
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer();
}
