// Gera o painel (docs/painel.html): uma página única, sem servidor, com as ofertas dos últimos dias.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import config from '../config.js';
import { PASTA_DADOS, PASTA_PAINEL, lerJSON } from './util.js';
import { gerarVitrine } from './vitrine.js';

export function gerarPainel() {
  const pasta = path.join(PASTA_DADOS, 'ofertas');
  const arquivos = fs.existsSync(pasta)
    ? fs.readdirSync(pasta).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().reverse()
    : [];
  const dias = arquivos.slice(0, config.diasNoPainel || 7)
    .map((f) => lerJSON(path.join(pasta, f), null))
    .filter(Boolean);
  const dados = JSON.stringify(dias).replace(/</g, '\\u003c');
  fs.mkdirSync(PASTA_PAINEL, { recursive: true });
  // Painel de controle (seu) em painel.html; a vitrine pública (link na bio) em index.html
  fs.writeFileSync(path.join(PASTA_PAINEL, 'painel.html'), HTML.replace('__DADOS__', dados));
  gerarVitrine(dias);
  // Evita que o GitHub Pages tente processar a pasta com Jekyll
  fs.writeFileSync(path.join(PASTA_PAINEL, '.nojekyll'), '');
}

const HTML = /* html */ `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Ofertas do dia · Shopee</title>
<style>
  :root {
    --laranja: #ee4d2d; --laranja-claro: #fff1ed; --texto: #1f1f1f; --suave: #6b6b6b;
    --borda: #ececec; --fundo: #f6f6f6; --verde: #1a8a4c; --verde-claro: #e8f6ee; --card: #fff;
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    background: var(--fundo); color: var(--texto); -webkit-font-smoothing: antialiased; }
  header { background: var(--card); border-bottom: 1px solid var(--borda); position: sticky; top: 0; z-index: 5; }
  .topo { max-width: 1280px; margin: 0 auto; padding: 14px 20px; display: flex; gap: 16px; align-items: center; flex-wrap: wrap; }
  h1 { font-size: 18px; margin: 0; display: flex; align-items: center; gap: 8px; }
  h1 .logo { width: 28px; height: 28px; border-radius: 7px; background: var(--laranja); color: #fff;
    display: grid; place-items: center; font-size: 15px; }
  .controles { margin-left: auto; display: flex; gap: 8px; flex-wrap: wrap; }
  select, input[type=search] { font: inherit; font-size: 14px; padding: 8px 10px; border: 1px solid var(--borda);
    border-radius: 8px; background: #fff; color: var(--texto); }
  input[type=search] { width: 220px; }
  main { max-width: 1280px; margin: 0 auto; padding: 20px; }
  .resumo { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; margin-bottom: 18px; }
  .kpi { background: var(--card); border: 1px solid var(--borda); border-radius: 12px; padding: 14px 16px; }
  .kpi b { display: block; font-size: 22px; font-variant-numeric: tabular-nums; }
  .kpi span { font-size: 13px; color: var(--suave); }
  .aviso { background: #fff8e1; border: 1px solid #f3d57a; color: #6a5300; border-radius: 10px; padding: 10px 14px;
    margin-bottom: 16px; font-size: 14px; }
  .barra { display: flex; gap: 10px; align-items: center; margin-bottom: 14px; flex-wrap: wrap; font-size: 14px; color: var(--suave); }
  .barra .esp { flex: 1; }
  .grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 14px; }
  .card { background: var(--card); border: 1px solid var(--borda); border-radius: 12px; overflow: hidden;
    display: flex; flex-direction: column; transition: box-shadow .15s ease, opacity .15s ease; }
  .card:hover { box-shadow: 0 4px 18px rgba(0,0,0,.07); }
  .card.postado { opacity: .55; }
  .foto { position: relative; aspect-ratio: 1; background: #fafafa; }
  .foto img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .selo-desc { position: absolute; top: 10px; left: 10px; background: var(--laranja); color: #fff; font-weight: 700;
    font-size: 13px; padding: 4px 8px; border-radius: 6px; }
  .nota-pont { position: absolute; top: 10px; right: 10px; background: rgba(0,0,0,.72); color: #fff; font-size: 12px;
    padding: 4px 8px; border-radius: 6px; font-variant-numeric: tabular-nums; }
  .corpo { padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 8px; flex: 1; }
  .nome { font-size: 14px; line-height: 1.35; margin: 0; display: -webkit-box; -webkit-line-clamp: 2;
    -webkit-box-orient: vertical; overflow: hidden; min-height: 38px; }
  .precos { display: flex; align-items: baseline; gap: 8px; }
  .preco { color: var(--laranja); font-size: 20px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .de { color: var(--suave); text-decoration: line-through; font-size: 13px; }
  .meta { font-size: 12.5px; color: var(--suave); display: flex; gap: 6px; flex-wrap: wrap; }
  .comissao { background: var(--verde-claro); color: var(--verde); font-size: 13px; padding: 6px 9px; border-radius: 8px;
    font-variant-numeric: tabular-nums; }
  .acoes { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: auto; }
  button, .btn { font: inherit; font-size: 13px; padding: 8px; border-radius: 8px; border: 1px solid var(--borda);
    background: #fff; color: var(--texto); cursor: pointer; text-align: center; text-decoration: none; }
  button:hover, .btn:hover { border-color: #cfcfcf; }
  button:active { transform: scale(.97); }
  button.principal { background: var(--laranja); border-color: var(--laranja); color: #fff; }
  button.principal:hover { background: #d8411f; }
  button:focus-visible, .btn:focus-visible, select:focus-visible, input:focus-visible { outline: 2px solid var(--laranja); outline-offset: 2px; }
  label.check { display: flex; gap: 6px; align-items: center; font-size: 12.5px; color: var(--suave); cursor: pointer; }
  .vazio { text-align: center; padding: 60px 20px; color: var(--suave); }
  .toast { position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%) translateY(20px); opacity: 0;
    background: #222; color: #fff; padding: 10px 16px; border-radius: 10px; font-size: 14px;
    transition: opacity .2s ease, transform .2s ease; pointer-events: none; }
  .toast.on { opacity: 1; transform: translateX(-50%) translateY(0); }
  @media (max-width: 640px) {
    header { position: static; }
    .controles { margin-left: 0; width: 100%; display: grid; grid-template-columns: 1fr 1fr; }
    .controles > select, .controles > input { min-width: 0; width: 100%; }
    .controles > #busca { grid-column: 1 / -1; order: -1; }
    .controles > #estilo { grid-column: 1 / -1; }
    .topo { padding: 12px 14px; }
    main { padding: 14px; }
    .resumo { grid-template-columns: 1fr 1fr; gap: 8px; }
    .kpi { padding: 10px 12px; } .kpi b { font-size: 18px; }
    .grade { grid-template-columns: 1fr 1fr; gap: 8px; }
    .corpo { padding: 10px; } .preco { font-size: 17px; }
    .acoes { grid-template-columns: 1fr; }
    .acoes .btn[href*="imagem"], .acoes a:last-child { display: none; }
  }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
</style>
</head>
<body>
<header>
  <div class="topo">
    <h1><span class="logo" aria-hidden="true">%</span> Ofertas do dia</h1>
    <div class="controles">
      <select id="dia" aria-label="Dia"></select>
      <input id="busca" type="search" placeholder="Filtrar produto ou loja…" aria-label="Filtrar">
      <select id="ordem" aria-label="Ordenar">
        <option value="pontuacao">Melhor pontuação</option>
        <option value="desconto">Maior desconto</option>
        <option value="comissaoValor">Maior comissão (R$)</option>
        <option value="comissaoTaxa">Maior comissão (%)</option>
        <option value="vendas">Mais vendidos</option>
        <option value="preco">Menor preço</option>
      </select>
      <select id="estilo" aria-label="Formato da legenda">
        <option value="legenda">Legenda WhatsApp/Telegram</option>
        <option value="legendaInstagram">Legenda Instagram</option>
      </select>
    </div>
  </div>
</header>
<main>
  <div id="aviso"></div>
  <section class="resumo" id="resumo"></section>
  <div class="barra">
    <span id="contagem"></span><span class="esp"></span>
    <label class="check"><input type="checkbox" id="esconder"> Esconder já postados</label>
    <button id="copiarTudo">Copiar todas as legendas</button>
  </div>
  <section class="grade" id="grade"></section>
</main>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script>
const DIAS = __DADOS__;
const $ = (id) => document.getElementById(id);
const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vendas = (v) => v >= 1000 ? (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : String(v);

let postados = {};
try { postados = JSON.parse(localStorage.getItem('postados') || '{}'); } catch {}
const salvarPostados = () => { try { localStorage.setItem('postados', JSON.stringify(postados)); } catch {} };

function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 1600);
}
async function copiar(texto, msg) {
  try { await navigator.clipboard.writeText(texto); }
  catch {
    const a = document.createElement('textarea'); a.value = texto; document.body.appendChild(a);
    a.select(); document.execCommand('copy'); a.remove();
  }
  toast(msg);
}

if (!DIAS.length) {
  $('grade').innerHTML = '<div class="vazio">Nenhuma coleta ainda. Rode <code>npm run coletar</code>.</div>';
} else {
  $('dia').innerHTML = DIAS.map((d, i) => {
    const [a, m, dd] = d.data.split('-');
    return '<option value="' + i + '">' + (i === 0 ? 'Hoje · ' : '') + dd + '/' + m + '/' + a + '</option>';
  }).join('');
  ['dia', 'busca', 'ordem', 'estilo', 'esconder'].forEach((id) => $(id).addEventListener('input', render));
  render();
}

function ofertasVisiveis() {
  const d = DIAS[+$('dia').value];
  const q = $('busca').value.trim().toLowerCase();
  const ordem = $('ordem').value;
  let lista = d.ofertas.filter((o) => !q || (o.nome + ' ' + o.loja).toLowerCase().includes(q));
  if ($('esconder').checked) lista = lista.filter((o) => !postados[o.itemId]);
  return lista.sort((a, b) => ordem === 'preco' ? a.preco - b.preco : b[ordem] - a[ordem]);
}

function render() {
  const d = DIAS[+$('dia').value];
  const lista = ofertasVisiveis();
  const media = (k) => d.ofertas.reduce((s, o) => s + o[k], 0) / (d.ofertas.length || 1);
  $('aviso').innerHTML = d.simulado
    ? '<div class="aviso">⚠️ Estes são <b>dados simulados</b> para teste. Configure as credenciais e rode a coleta real.</div>' : '';
  $('resumo').innerHTML = [
    [d.ofertas.length, 'ofertas escolhidas'],
    [d.resumo.encontrados.toLocaleString('pt-BR'), 'produtos analisados'],
    [Math.round(media('desconto')) + '%', 'desconto médio'],
    [(media('comissaoTaxa') * 100).toFixed(1).replace('.', ',') + '%', 'comissão média'],
    [(d.geradoEmTexto.split(', ')[1] || d.geradoEmTexto), 'atualizado em ' + (d.geradoEmTexto.split(', ')[0] || '').slice(0, 5)],
  ].map(([v, t]) => '<div class="kpi"><b>' + esc(v) + '</b><span>' + t + '</span></div>').join('');
  $('contagem').textContent = lista.length + ' de ' + d.ofertas.length + ' ofertas';

  $('grade').innerHTML = lista.map((o) => \`
    <article class="card\${postados[o.itemId] ? ' postado' : ''}" data-id="\${esc(o.itemId)}">
      <div class="foto">
        <img src="\${esc(o.imagem)}" alt="" loading="lazy">
        \${o.desconto ? '<span class="selo-desc">' + (o.numero ? 'nº ' + o.numero + ' · ' : '') + '-' + o.desconto + '%</span>' : ''}
        <span class="nota-pont" title="Pontuação da oferta">★ \${o.pontuacao.toFixed(0)}</span>
      </div>
      <div class="corpo">
        <h2 class="nome" title="\${esc(o.nome)}">\${esc(o.nome)}</h2>
        <div class="precos"><span class="preco">\${brl(o.preco)}</span>\${o.desconto ? '<span class="de">' + brl(o.precoOriginal) + '</span>' : ''}</div>
        <div class="meta"><span>⭐ \${o.nota.toFixed(1).replace('.', ',')}</span>·<span>\${vendas(o.vendas)} vendidos</span>\${o.selo ? '·<span>' + esc(o.selo) + '</span>' : ''}</div>
        <div class="meta">\${esc(o.loja)}</div>
        <div class="comissao">Comissão \${(o.comissaoTaxa * 100).toFixed(1).replace('.', ',')}% · ~\${brl(o.comissaoValor)} por venda</div>
        <div class="acoes">
          <button class="principal" data-acao="legenda">Copiar legenda</button>
          <button data-acao="link">Copiar link</button>
          <a class="btn" href="\${esc(o.link)}" target="_blank" rel="noopener">Abrir na Shopee</a>
          <a class="btn" href="\${esc(o.imagem)}" target="_blank" rel="noopener">Ver imagem</a>
        </div>
        <label class="check"><input type="checkbox" data-acao="postado" \${postados[o.itemId] ? 'checked' : ''}> Já postei</label>
      </div>
    </article>\`).join('') || '<div class="vazio">Nenhuma oferta com esse filtro.</div>';
}

$('grade').addEventListener('click', (e) => {
  const alvo = e.target.closest('[data-acao]');
  if (!alvo) return;
  const id = alvo.closest('.card').dataset.id;
  const o = DIAS[+$('dia').value].ofertas.find((x) => x.itemId === id);
  const acao = alvo.dataset.acao;
  if (acao === 'link') copiar(o.link, 'Link copiado');
  if (acao === 'legenda') copiar(o[$('estilo').value], 'Legenda copiada');
  if (acao === 'postado') {
    if (alvo.checked) postados[id] = Date.now(); else delete postados[id];
    salvarPostados(); alvo.closest('.card').classList.toggle('postado', alvo.checked);
  }
});
$('copiarTudo').addEventListener('click', () => {
  const textos = ofertasVisiveis().map((o) => o[$('estilo').value]);
  copiar(textos.join('\\n\\n━━━━━━━━━━\\n\\n'), textos.length + ' legendas copiadas');
});
</script>
</body>
</html>
`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  gerarPainel();
  console.log('Painel gerado em docs/painel.html e vitrine em docs/index.html');
}
