// Publicação automática no Instagram (API do Instagram com login do Instagram).
//   node src/instagram.js preparar   → escolhe a próxima oferta, gera a arte em docs/posts/ e a fila
//   node src/instagram.js publicar   → publica o que está na fila (precisa de INSTAGRAM_TOKEN)
//   node src/instagram.js renovar    → renova o token (válido por 60 dias) e grava em token-novo.txt
//   node src/instagram.js conta      → mostra qual conta o token acessa (teste rápido)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import config from '../config.js';
import { carregarEnv, lerJSON, salvarJSON, hojeBR, diasEntre, PASTA_DADOS, PASTA_PAINEL, RAIZ } from './util.js';

const API = process.env.INSTAGRAM_API || 'https://graph.instagram.com';
const ARQ_FILA = path.join(PASTA_DADOS, 'instagram-fila.json');
const ARQ_POSTADOS = path.join(PASTA_DADOS, 'instagram-postados.json');
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const cfg = () => ({ postsPorVez: 1, naoRepetirDias: 30, marca: 'OFERTA RELÂMPAGO', ...(config.instagram || {}) });

function token() {
  const t = (process.env.INSTAGRAM_TOKEN || '').trim();
  if (!t) throw new Error('Falta o INSTAGRAM_TOKEN (configure nos Secrets do GitHub).');
  return t;
}

async function chamar(metodo, caminho, params = {}) {
  const url = new URL(API + caminho);
  const corpo = new URLSearchParams({ ...params, access_token: token() });
  let resp;
  if (metodo === 'GET') {
    for (const [k, v] of corpo) url.searchParams.set(k, v);
    resp = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  } else {
    resp = await fetch(url, { method: 'POST', body: corpo, signal: AbortSignal.timeout(60_000) });
  }
  const json = await resp.json().catch(() => ({}));
  if (!resp.ok || json.error) {
    const e = json.error || {};
    let dica = '';
    if (e.code === 190) dica = ' → O token expirou ou é inválido: gere outro no painel da Meta e atualize o Secret INSTAGRAM_TOKEN.';
    if (e.code === 9 || e.code === 4) dica = ' → Limite de publicações atingido; tente mais tarde.';
    if (/media|image|uri|url/i.test(e.message || '')) dica = ' → O Instagram não conseguiu baixar a imagem.';
    throw new Error(`Instagram: ${e.message || `HTTP ${resp.status}`}${e.code ? ` (código ${e.code})` : ''}${dica}`);
  }
  return json;
}

/** Escolhe as próximas ofertas ainda não postadas e gera a arte de cada uma. */
export async function preparar({ log = console.log } = {}) {
  const { gerarArte } = await import('./imagem.js');
  const c = cfg();
  const ultimas = lerJSON(path.join(PASTA_DADOS, 'ultimas.json'), null);
  if (!ultimas?.ofertas?.length) throw new Error('Ainda não há ofertas coletadas (rode a coleta primeiro).');
  if (ultimas.simulado) throw new Error('As ofertas atuais são simuladas; rode a coleta real antes de postar.');

  const postados = lerJSON(ARQ_POSTADOS, {});
  const hoje = hojeBR();
  const candidatas = ultimas.ofertas.filter((o) => {
    const p = postados[o.itemId];
    return !(p && diasEntre(p.data, hoje) < c.naoRepetirDias) && o.imagem && !o.imagem.startsWith('data:');
  });
  if (!candidatas.length) {
    log('Todas as ofertas de hoje já foram postadas.');
    salvarJSON(ARQ_FILA, []);
    return [];
  }

  const repo = process.env.GITHUB_REPOSITORY || 'leandromarinhohb-oss/ofertas-shopee';
  const ramo = process.env.GITHUB_REF_NAME || 'main';
  const [, mes, dia] = ultimas.data.split('-');
  const fila = [];
  fs.mkdirSync(path.join(PASTA_PAINEL, 'posts'), { recursive: true });
  for (const o of candidatas.slice(0, c.postsPorVez)) {
    const nomeArq = `${ultimas.data}-${o.itemId}.jpg`;
    const rodape = `Link na bio  •  oferta nº ${o.numero} (${dia}/${mes})`;
    try {
      fs.writeFileSync(path.join(PASTA_PAINEL, 'posts', nomeArq), await gerarArte(o, { marca: c.marca, rodape }));
    } catch (e) {
      log(`  ! pulando ${o.itemId}: ${e.message}`);
      continue;
    }
    fila.push({
      itemId: o.itemId,
      numero: o.numero,
      data: ultimas.data,
      nome: o.nome,
      imagemUrl: `https://raw.githubusercontent.com/${repo}/${ramo}/docs/posts/${nomeArq}`,
      legenda: o.legendaInstagram,
    });
    log(`  • arte pronta: nº ${o.numero} ${o.nome.slice(0, 60)}`);
  }
  salvarJSON(ARQ_FILA, fila);
  limparArtesAntigas();
  return fila;
}

function limparArtesAntigas(dias = 7) {
  const pasta = path.join(PASTA_PAINEL, 'posts');
  const hoje = hojeBR();
  for (const f of fs.readdirSync(pasta)) {
    const data = f.slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(data) && diasEntre(data, hoje) > dias) fs.rmSync(path.join(pasta, f));
  }
}

async function aguardarImagemPublica(url, log) {
  for (let i = 0; i < 24; i++) {
    const r = await fetch(url, { method: 'HEAD' }).catch(() => null);
    if (r?.ok) return;
    if (i === 0) log('  aguardando a imagem ficar disponível…');
    await esperar(5000);
  }
  throw new Error(`A imagem não ficou pública a tempo: ${url}`);
}

/** Publica tudo que está na fila. */
export async function publicar({ log = console.log } = {}) {
  const fila = lerJSON(ARQ_FILA, []);
  if (!fila.length) { log('Nada na fila para publicar.'); return []; }
  const postados = lerJSON(ARQ_POSTADOS, {});
  const feitos = [];
  for (const item of fila) {
    await aguardarImagemPublica(item.imagemUrl, log);
    const container = await chamar('POST', '/me/media', { image_url: item.imagemUrl, caption: item.legenda });
    // Espera o Instagram processar a imagem
    for (let i = 0; i < 20; i++) {
      const st = await chamar('GET', `/${container.id}`, { fields: 'status_code' });
      if (st.status_code === 'FINISHED') break;
      if (st.status_code === 'ERROR' || st.status_code === 'EXPIRED') throw new Error(`Instagram recusou a mídia (${st.status_code}).`);
      await esperar(3000);
    }
    const pub = await chamar('POST', '/me/media_publish', { creation_id: container.id });
    let link = '';
    try { link = (await chamar('GET', `/${pub.id}`, { fields: 'permalink' })).permalink || ''; } catch { /* opcional */ }
    postados[item.itemId] = { data: hojeBR(), numero: item.numero, mediaId: pub.id, link };
    feitos.push({ ...item, link });
    log(`✅ Publicado: nº ${item.numero} ${item.nome.slice(0, 60)} ${link}`);
  }
  // Mantém só os últimos 90 dias
  for (const [id, p] of Object.entries(postados)) if (diasEntre(p.data, hojeBR()) > 90) delete postados[id];
  salvarJSON(ARQ_POSTADOS, postados);
  salvarJSON(ARQ_FILA, []);
  return feitos;
}

/** Renova o token de longa duração (precisa ter mais de 24h). Grava o novo em token-novo.txt. */
export async function renovar({ log = console.log } = {}) {
  const r = await chamar('GET', '/refresh_access_token', { grant_type: 'ig_refresh_token' });
  fs.writeFileSync(path.join(RAIZ, 'token-novo.txt'), r.access_token);
  log(`Token renovado; vale por mais ${Math.round(r.expires_in / 86400)} dias.`);
}

export async function conta({ log = console.log } = {}) {
  const r = await chamar('GET', '/me', { fields: 'user_id,username,account_type,media_count' });
  log(`Conta: @${r.username} (${r.account_type}), ${r.media_count} posts`);
  return r;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  carregarEnv();
  const acoes = { preparar, publicar, renovar, conta };
  const acao = acoes[process.argv[2]];
  if (!acao) {
    console.log('Uso: node src/instagram.js preparar|publicar|renovar|conta');
    process.exit(1);
  }
  acao().catch((e) => {
    console.error(`\n❌ ${e.message}`);
    process.exit(1);
  });
}
