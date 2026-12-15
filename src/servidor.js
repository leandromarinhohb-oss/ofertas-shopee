// Modo servidor (opcional): para hospedar em Render, Railway, VPS etc.
// Mostra o painel, roda a coleta todo dia no horário definido e permite rodar na hora.
//   PORT=3000  HORA_COLETA=07:00  PAINEL_SENHA=algumasenha  node src/servidor.js
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { coletar } from './coletar.js';
import { gerarPainel } from './painel.js';
import { carregarEnv, PASTA_PAINEL, PASTA_DADOS, hojeBR } from './util.js';

carregarEnv();
const PORTA = Number(process.env.PORT || 3000);
const HORA = process.env.HORA_COLETA || '07:00';
const SENHA = process.env.PAINEL_SENHA || '';
let coletando = false;
let ultimoErro = null;

async function rodarColeta(motivo) {
  if (coletando) return;
  coletando = true;
  console.log(`\n[${new Date().toISOString()}] Coleta iniciada (${motivo})`);
  try {
    await coletar();
    ultimoErro = null;
  } catch (e) {
    ultimoErro = e.message;
    console.error('❌', e.message);
  } finally {
    coletando = false;
  }
}

// Agenda: verifica a cada minuto se chegou a hora (fuso de Brasília) e se hoje ainda não rodou
let ultimoDiaRodado = null;
setInterval(() => {
  const agora = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(new Date());
  const hoje = hojeBR();
  if (agora >= HORA && ultimoDiaRodado !== hoje) {
    ultimoDiaRodado = hoje;
    const jaTem = fs.existsSync(path.join(PASTA_DADOS, 'ofertas', `${hoje}.json`));
    if (!jaTem) rodarColeta('agendada');
  }
}, 60_000);

function autorizado(req) {
  if (!SENHA) return true;
  const [tipo, valor] = (req.headers.authorization || '').split(' ');
  if (tipo !== 'Basic' || !valor) return false;
  const senha = Buffer.from(valor, 'base64').toString().split(':').slice(1).join(':');
  return senha === SENHA;
}

const servidor = http.createServer(async (req, res) => {
  if (!autorizado(req)) {
    res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="Ofertas"' });
    return res.end('Senha necessária');
  }
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/coletar' && req.method === 'POST') {
    rodarColeta('manual');
    res.writeHead(202, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, mensagem: 'Coleta iniciada. Recarregue o painel em 1–2 minutos.' }));
  }
  if (url.pathname === '/status') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ coletando, ultimoErro, horaColeta: HORA }));
  }
  if (url.pathname === '/api/ultimas.json') {
    const arq = path.join(PASTA_DADOS, 'ultimas.json');
    res.writeHead(fs.existsSync(arq) ? 200 : 404, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(fs.existsSync(arq) ? fs.readFileSync(arq) : '{}');
  }
  const painel = path.join(PASTA_PAINEL, url.pathname === '/vitrine' ? 'index.html' : 'painel.html');
  if (!fs.existsSync(painel)) gerarPainel();
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(fs.readFileSync(painel));
});

servidor.listen(PORTA, () => {
  console.log(`Painel em http://localhost:${PORTA}  ·  coleta diária às ${HORA} (Brasília)`);
  if (!SENHA) console.log('Dica: defina PAINEL_SENHA para proteger o painel.');
});
