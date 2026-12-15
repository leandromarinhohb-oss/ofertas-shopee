// Coleta diária: busca na Shopee, filtra, pontua, gera os links de afiliado e salva tudo.
// Uso:  node src/coletar.js            (API real, precisa das credenciais)
//       node src/coletar.js --simulado (dados falsos, para testar sem API)
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import config from '../config.js';
import { ShopeeAfiliados } from './shopee.js';
import { ClienteSimulado } from './simulado.js';
import { normalizar, motivoRecusa, pontuar, selecionar, gerarLegenda } from './ofertas.js';
import { gerarPainel } from './painel.js';
import {
  carregarEnv, hojeBR, horaBR, lerJSON, salvarJSON, diasEntre, PASTA_DADOS,
} from './util.js';

export async function coletar({ simulado = false, log = console.log } = {}) {
  carregarEnv();
  const inicio = Date.now();
  const hoje = hojeBR();
  const cliente = simulado || process.env.SHOPEE_SIMULADO === '1'
    ? new ClienteSimulado()
    : new ShopeeAfiliados({
      appId: process.env.SHOPEE_APP_ID,
      secret: process.env.SHOPEE_APP_SECRET,
      endpoint: process.env.SHOPEE_ENDPOINT || undefined,
      log,
    });
  if (cliente instanceof ClienteSimulado) log('⚠️  MODO SIMULADO: dados falsos, nenhuma chamada à Shopee.');

  // 1) Buscar
  const todos = new Map();
  const errosBusca = [];
  for (const busca of config.buscas) {
    const { paginas = 1, ...params } = busca;
    const rotulo = params.keyword || `ordem ${params.sortType}`;
    let total = 0;
    for (let page = 1; page <= paginas; page++) {
      try {
        const { produtos, temMais } = await cliente.buscarProdutos({ limit: 50, ...params, page });
        for (const p of produtos) {
          const o = normalizar(p, rotulo);
          const existente = todos.get(o.itemId);
          if (existente) existente.origem = [...new Set([...existente.origem, rotulo])];
          else todos.set(o.itemId, o);
        }
        total += produtos.length;
        if (!temMais) break;
      } catch (e) {
        errosBusca.push(`${rotulo}: ${e.message}`);
        log(`  ✗ ${rotulo}: ${e.message}`);
        // Erro de credencial vale para tudo: não adianta continuar
        if (/credential|sign|auth|SHOPEE_APP/i.test(e.message)) throw e;
        break;
      }
    }
    log(`  • ${rotulo}: ${total} produtos`);
  }
  if (todos.size === 0) {
    throw new Error(`Nenhum produto retornado pela Shopee.${errosBusca.length ? ' Erros: ' + errosBusca.join(' | ') : ''}`);
  }

  // 2) Filtrar
  const historicoArq = path.join(PASTA_DADOS, 'historico.json');
  const historico = lerJSON(historicoArq, {});
  const recusas = {};
  const aprovadas = [];
  for (const o of todos.values()) {
    let motivo = motivoRecusa(o, config.filtros);
    if (!motivo && historico[o.itemId] && historico[o.itemId] !== hoje
      && diasEntre(historico[o.itemId], hoje) < (config.naoRepetirDias ?? 15)) {
      motivo = 'divulgado recentemente';
    }
    if (motivo) recusas[motivo] = (recusas[motivo] || 0) + 1;
    else aprovadas.push({ ...o, pontuacao: pontuar(o, config.pesos) });
  }
  log(`\n${todos.size} produtos únicos → ${aprovadas.length} passaram nos filtros`);
  if (Object.keys(recusas).length) {
    log('  recusados: ' + Object.entries(recusas).map(([k, v]) => `${k} ${v}`).join(', '));
  }

  // 3) Escolher as melhores e gerar os links de afiliado
  const escolhidas = selecionar(aprovadas, {
    quantidade: config.quantidadePorDia, maxPorBusca: config.maxPorBusca,
  });
  log(`\nGerando ${escolhidas.length} links de afiliado…`);
  const [, mes, dia] = hoje.split('-');
  escolhidas.forEach((o, i) => { o.numero = i + 1; o.dia = `${dia}/${mes}`; });
  for (const o of escolhidas) {
    try {
      o.link = await cliente.gerarLinkCurto(o.linkProduto, config.subIds || []);
    } catch (e) {
      // Sem link curto, usa o link de oferta que a própria API já devolve (também é de afiliado)
      o.link = o.linkOferta || '';
      o.avisoLink = e.message;
      log(`  ! link curto falhou para ${o.itemId}: ${e.message}`);
    }
    o.legenda = gerarLegenda(o, config.legenda, 'whatsapp');
    o.legendaInstagram = gerarLegenda(o, config.legenda, 'instagram');
  }
  const finais = escolhidas.filter((o) => o.link);
  finais.forEach((o, i) => { o.numero = i + 1; o.legendaInstagram = gerarLegenda(o, config.legenda, 'instagram'); });

  // 4) Salvar
  const resultado = {
    data: hoje,
    geradoEm: new Date().toISOString(),
    geradoEmTexto: horaBR(),
    simulado: cliente instanceof ClienteSimulado,
    resumo: {
      encontrados: todos.size,
      aprovados: aprovadas.length,
      escolhidos: finais.length,
      recusas,
      errosBusca,
      segundos: Math.round((Date.now() - inicio) / 1000),
    },
    ofertas: finais,
  };
  salvarJSON(path.join(PASTA_DADOS, 'ofertas', `${hoje}.json`), resultado);
  fs.writeFileSync(path.join(PASTA_DADOS, 'ofertas', `${hoje}.csv`), paraCSV(finais));
  salvarJSON(path.join(PASTA_DADOS, 'ultimas.json'), resultado);

  if (!resultado.simulado) {
    for (const o of finais) historico[o.itemId] = hoje;
    // Mantém o histórico enxuto
    for (const [id, dia] of Object.entries(historico)) {
      if (diasEntre(dia, hoje) > 90) delete historico[id];
    }
    salvarJSON(historicoArq, historico);
  }

  gerarPainel();
  log(`\n✅ ${finais.length} ofertas salvas em data/ofertas/${hoje}.json e painel atualizado (docs/painel.html)`);
  return resultado;
}

function paraCSV(ofertas) {
  const colunas = [
    ['pontuacao', 'Pontuação'], ['nome', 'Produto'], ['preco', 'Preço'], ['precoOriginal', 'Preço original'],
    ['desconto', 'Desconto %'], ['vendas', 'Vendas'], ['nota', 'Nota'], ['comissaoTaxa', 'Comissão %'],
    ['comissaoValor', 'Comissão R$'], ['loja', 'Loja'], ['link', 'Link afiliado'], ['imagem', 'Imagem'],
    ['legenda', 'Legenda'],
  ];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const linhas = ofertas.map((o) => colunas.map(([k]) => {
    if (k === 'comissaoTaxa') return esc((o[k] * 100).toFixed(1).replace('.', ','));
    if (typeof o[k] === 'number') return esc(String(o[k]).replace('.', ','));
    return esc(o[k]);
  }).join(';'));
  // BOM + ponto e vírgula: abre direto no Excel em português
  return '﻿' + [colunas.map(([, t]) => esc(t)).join(';'), ...linhas].join('\n') + '\n';
}

// Execução pela linha de comando
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  coletar({ simulado: process.argv.includes('--simulado') }).catch((e) => {
    console.error(`\n❌ ${e.message}`);
    process.exit(1);
  });
}
