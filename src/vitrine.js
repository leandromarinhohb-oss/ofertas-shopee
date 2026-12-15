// Vitrine pública (docs/index.html): é o "link na bio" do Instagram.
// Mostra as ofertas numeradas dos últimos dias; quem viu o post procura pelo número e compra.
import fs from 'node:fs';
import path from 'node:path';
import config from '../config.js';
import { PASTA_PAINEL } from './util.js';

export function gerarVitrine(dias) {
  const v = { titulo: 'Ofertas do dia', subtitulo: '', instagram: '', dias: 3, ...(config.vitrine || {}) };
  // Só campos públicos (sem comissão)
  const dados = dias.slice(0, v.dias).filter((d) => !d.simulado).map((d) => ({
    data: d.data,
    ofertas: d.ofertas.map((o) => ({
      n: o.numero, nome: o.nome, preco: o.preco, de: o.precoOriginal, desc: o.desconto,
      nota: o.nota, vendas: o.vendas, img: o.imagem, link: o.link,
    })),
  }));
  const html = VITRINE
    .replaceAll('__TITULO__', esc(v.titulo))
    .replaceAll('__SUBTITULO__', esc(v.subtitulo))
    .replaceAll('__INSTA__', esc(v.instagram))
    .replace('__DADOS__', JSON.stringify(dados).replace(/</g, '\\u003c'));
  fs.writeFileSync(path.join(PASTA_PAINEL, 'index.html'), html);
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const VITRINE = /* html */ `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>__TITULO__</title>
<meta name="description" content="__SUBTITULO__">
<meta property="og:title" content="__TITULO__">
<meta property="og:description" content="__SUBTITULO__">
<style>
  :root { --laranja: #ee4d2d; --amarelo: #ffd400; --texto: #1c1c1c; --suave: #707070; --borda: #ececec; --fundo: #f5f5f5; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: var(--fundo);
    color: var(--texto); -webkit-font-smoothing: antialiased; }
  .topo { background: var(--laranja); color: #fff; padding: 26px 18px 64px; text-align: center; }
  .topo h1 { margin: 0; font-size: 24px; letter-spacing: -.01em; }
  .topo p { margin: 6px 0 0; opacity: .9; font-size: 14px; }
  .topo a { color: #fff; font-weight: 600; text-decoration: none; }
  .busca { max-width: 560px; margin: -40px auto 0; padding: 0 14px; position: relative; }
  .busca form { background: #fff; border-radius: 14px; box-shadow: 0 6px 24px rgba(0,0,0,.1); display: flex; gap: 8px; padding: 10px; }
  .busca input { flex: 1; min-width: 0; font: inherit; font-size: 17px; border: 1px solid var(--borda); border-radius: 10px; padding: 12px; }
  .busca button { font: inherit; font-weight: 700; background: var(--laranja); color: #fff; border: 0; border-radius: 10px; padding: 0 18px; cursor: pointer; }
  .busca small { display: block; text-align: center; color: var(--suave); margin-top: 8px; font-size: 13px; }
  main { max-width: 560px; margin: 0 auto; padding: 18px 14px 40px; }
  h2 { font-size: 15px; color: var(--suave); font-weight: 600; margin: 22px 4px 10px; }
  .item { background: #fff; border: 1px solid var(--borda); border-radius: 14px; display: grid; grid-template-columns: 112px 1fr;
    gap: 12px; padding: 10px; margin-bottom: 10px; scroll-margin-top: 16px; transition: box-shadow .2s ease; }
  .item.destaque { box-shadow: 0 0 0 3px var(--amarelo); }
  .foto { position: relative; }
  .foto img { width: 112px; height: 112px; object-fit: cover; border-radius: 10px; display: block; background: #fafafa; }
  .num { position: absolute; top: -6px; left: -6px; background: #111; color: #fff; font-weight: 800; font-size: 14px;
    min-width: 30px; height: 30px; border-radius: 15px; display: grid; place-items: center; padding: 0 6px; font-variant-numeric: tabular-nums; }
  .info { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .nome { font-size: 14px; line-height: 1.3; margin: 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .precos { display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; }
  .preco { color: var(--laranja); font-weight: 800; font-size: 19px; font-variant-numeric: tabular-nums; }
  .de { color: var(--suave); text-decoration: line-through; font-size: 12.5px; }
  .off { background: var(--amarelo); font-weight: 800; font-size: 12px; padding: 2px 6px; border-radius: 6px; }
  .meta { font-size: 12px; color: var(--suave); }
  .comprar { margin-top: auto; display: block; text-align: center; background: var(--laranja); color: #fff; font-weight: 700;
    text-decoration: none; padding: 10px; border-radius: 10px; font-size: 14px; }
  .comprar:active { transform: scale(.98); }
  a:focus-visible, button:focus-visible, input:focus-visible { outline: 2px solid #111; outline-offset: 2px; }
  .aviso { color: var(--suave); font-size: 12px; text-align: center; margin-top: 26px; line-height: 1.5; }
  .vazio { text-align: center; color: var(--suave); padding: 40px 0; }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
</style>
</head>
<body>
<header class="topo">
  <h1>__TITULO__</h1>
  <p>__SUBTITULO__</p>
  <p><a href="https://instagram.com/__INSTA__" rel="noopener">@__INSTA__</a></p>
</header>
<div class="busca">
  <form id="form">
    <input id="numero" type="number" inputmode="numeric" min="1" placeholder="Nº da oferta do post" aria-label="Número da oferta">
    <button>Achar</button>
  </form>
  <small>Viu um post? Digite o número que aparece na imagem.</small>
</div>
<main id="lista"></main>
<script>
const DIAS = __DADOS__;
const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mil = (v) => v >= 1000 ? (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : v;
const rotulo = (d, i) => { const [a, m, dd] = d.split('-'); return (i === 0 ? 'Ofertas de hoje · ' : 'Ofertas de ') + dd + '/' + m; };

document.getElementById('lista').innerHTML = DIAS.length ? DIAS.map((d, i) => '<h2>' + rotulo(d.data, i) + '</h2>' +
  d.ofertas.map((o) => \`
  <article class="item" id="o-\${d.data}-\${o.n}">
    <div class="foto"><img src="\${esc(o.img)}" alt="" loading="lazy"><span class="num">\${o.n}</span></div>
    <div class="info">
      <h3 class="nome">\${esc(o.nome)}</h3>
      <div class="precos"><span class="preco">\${brl(o.preco)}</span>\${o.desc ? '<span class="de">' + brl(o.de) + '</span><span class="off">-' + o.desc + '%</span>' : ''}</div>
      <div class="meta">⭐ \${String(o.nota).replace('.', ',')} · \${mil(o.vendas)} vendidos</div>
      <a class="comprar" href="\${esc(o.link)}" rel="noopener sponsored">Ver na Shopee</a>
    </div>
  </article>\`).join('')).join('') : '<p class="vazio">As ofertas de hoje chegam em breve.</p>';
document.getElementById('lista').insertAdjacentHTML('beforeend',
  '<p class="aviso">Preços e estoque podem mudar a qualquer momento.<br>Links de afiliado: posso receber comissão pelas compras, sem custo extra para você.</p>');

document.getElementById('form').addEventListener('submit', (e) => {
  e.preventDefault();
  const n = +document.getElementById('numero').value;
  if (!DIAS.length || !n) return;
  const el = document.getElementById('o-' + DIAS[0].data + '-' + n) ||
    DIAS.map((d) => document.getElementById('o-' + d.data + '-' + n)).find(Boolean);
  if (!el) return;
  document.querySelectorAll('.destaque').forEach((x) => x.classList.remove('destaque'));
  el.classList.add('destaque');
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
});
</script>
</body>
</html>
`;
