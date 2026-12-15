// ============================================================
//  CONFIGURAÇÃO — edite aqui o que o robô procura todo dia
// ============================================================
export default {
  // Quantas ofertas escolher por dia (as melhores pela pontuação)
  quantidadePorDia: 20,

  // No máximo quantas ofertas vindas da mesma busca (evita o dia inteiro só de fones, por ex.)
  maxPorBusca: 4,

  // Não repetir um produto que já foi escolhido nos últimos X dias
  naoRepetirDias: 15,

  // O que buscar na Shopee. sortType: 1 relevância, 2 mais vendidos, 3 maior preço,
  // 4 menor preço, 5 maior comissão. "paginas" × 50 produtos por busca.
  buscas: [
    { keyword: 'fone bluetooth', sortType: 2, paginas: 1 },
    { keyword: 'smartwatch', sortType: 2, paginas: 1 },
    { keyword: 'air fryer', sortType: 2, paginas: 1 },
    { keyword: 'organizador', sortType: 2, paginas: 1 },
    { keyword: 'skincare', sortType: 2, paginas: 1 },
    { keyword: 'maquiagem', sortType: 2, paginas: 1 },
    { keyword: 'tênis masculino', sortType: 2, paginas: 1 },
    { keyword: 'vestido', sortType: 2, paginas: 1 },
    { keyword: 'utensílios cozinha', sortType: 2, paginas: 1 },
    { keyword: 'carregador turbo', sortType: 2, paginas: 1 },
    { keyword: 'luminária led', sortType: 2, paginas: 1 },
    { keyword: 'brinquedo infantil', sortType: 2, paginas: 1 },
    // Produtos que pagam mais comissão, independente da categoria
    { keyword: 'achadinhos', sortType: 5, paginas: 1 },
  ],

  // Filtros: produto que não passa em algum deles é descartado
  filtros: {
    descontoMinimo: 20,      // % de desconto mínimo
    vendasMinimas: 100,      // quantidade mínima de vendas
    notaMinima: 4.5,         // avaliação mínima (0 a 5)
    comissaoMinima: 3,       // % de comissão mínima
    precoMinimo: 10,         // R$
    precoMaximo: 500,        // R$
    palavrasBloqueadas: ['réplica', 'replica', 'usado', 'recondicionado', 'adulto', 'sexy'],
  },

  // Peso de cada critério na pontuação (0 a 100). A soma não precisa dar 1.
  pesos: {
    desconto: 0.35,
    vendas: 0.25,
    nota: 0.15,
    comissao: 0.25,
  },

  // Identificadores de rastreio do link (aparecem nos relatórios da Shopee como Sub ID).
  // Use para saber de qual rede veio a venda. Só letras e números.
  subIds: ['robo', 'instagram'],

  // Texto do post gerado para cada oferta
  legenda: {
    hashtags: ['#shopee', '#achadinhos', '#ofertas', '#promocao', '#achadinhosshopee'],
    chamada: '🛒 Garanta o seu:',
  },

  // Quantos dias de histórico mostrar no painel
  diasNoPainel: 7,

  // Publicação automática no Instagram (horários ficam em .github/workflows/instagram.yml)
  instagram: {
    postsPorVez: 1,          // quantos posts a cada horário agendado
    naoRepetirDias: 30,      // não postar de novo o mesmo produto por X dias
    marca: 'OFERTA RELÂMPAGO', // selo no canto da arte
  },

  // Vitrine pública (o "link na bio"): título e quantos dias de ofertas mostrar
  vitrine: {
    titulo: 'Ofertas Relâmpago ⚡',
    subtitulo: 'Achadinhos da Shopee escolhidos todo dia',
    instagram: 'promo.relampago.oficial',
    dias: 3,
  },
};
