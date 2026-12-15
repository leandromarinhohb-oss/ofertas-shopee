// Cliente falso: devolve produtos inventados no mesmo formato da API real.
// Serve para testar o painel e os filtros sem gastar chamadas nem precisar de credenciais.

const BASE = {
  'fone bluetooth': ['Fone de Ouvido Bluetooth TWS Pro com Cancelamento de Ruído', 'Fone Bluetooth Esportivo à Prova d’Água', 'Headphone Sem Fio Dobrável Bass'],
  smartwatch: ['Smartwatch Série 9 Tela AMOLED Chamadas', 'Relógio Inteligente Monitor Cardíaco e Sono', 'Smartband Fitness Pulseira Inteligente'],
  'air fryer': ['Air Fryer 4L Digital Antiaderente 1400W', 'Forro de Papel para Air Fryer 100un', 'Air Fryer Oven 12L 3 em 1'],
  organizador: ['Kit 6 Organizadores de Gaveta Acrílico', 'Organizador de Maquiagem Giratório 360°', 'Caixa Organizadora Dobrável com Tampa'],
  skincare: ['Sérum Vitamina C 30ml Clareador', 'Kit Skincare 5 Passos Rotina Completa', 'Protetor Solar Facial FPS 60 Toque Seco'],
  maquiagem: ['Paleta de Sombras 35 Cores Profissional', 'Kit Pincéis de Maquiagem 12 Peças', 'Base Líquida Alta Cobertura Matte'],
  'tênis masculino': ['Tênis Casual Masculino Confortável Leve', 'Tênis Esportivo Corrida Amortecedor', 'Tênis Slip On Masculino Tecido'],
  vestido: ['Vestido Midi Canelado Manga Curta', 'Vestido Longo Estampado Alça Fina', 'Vestido Tubinho Básico Malha'],
  'utensílios cozinha': ['Kit 12 Utensílios de Silicone com Suporte', 'Mixer Portátil Recarregável USB', 'Ralador Multiuso 4 em 1 Inox'],
  'carregador turbo': ['Carregador Turbo 25W USB-C Original', 'Cabo USB-C Reforçado 2m Carga Rápida', 'Power Bank 20000mAh Carga Rápida'],
  'luminária led': ['Luminária LED de Mesa Recarregável Touch', 'Fita LED RGB 5m com Controle Bluetooth', 'Abajur Lua 3D Luz Noturna'],
  'brinquedo infantil': ['Blocos de Montar 500 Peças Criativos', 'Carrinho Controle Remoto 4x4 Recarregável', 'Massinha de Modelar Kit 24 Cores'],
  achadinhos: ['Mini Aspirador Portátil Sem Fio', 'Garrafa Térmica Inox 1L Digital', 'Escova Secadora 3 em 1 Íons'],
};

const CORES = ['#ee4d2d', '#f6a609', '#2bb673', '#3d7bd9', '#9b51e0', '#e0457b'];

function aleatorio(semente) {
  let s = 0;
  for (const c of semente) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function imagem(texto, cor) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="${cor}"/><text x="200" y="215" font-family="Arial" font-size="26" fill="#fff" text-anchor="middle">${texto.split(' ').slice(0, 2).join(' ')}</text></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

export class ClienteSimulado {
  async buscarProdutos({ keyword = 'achadinhos', page = 1, limit = 50 }) {
    const nomes = BASE[keyword] || BASE.achadinhos;
    const rnd = aleatorio(`${keyword}-${page}`);
    const produtos = [];
    for (let i = 0; i < Math.min(limit, 18); i++) {
      const nome = `${nomes[i % nomes.length]}${i >= nomes.length ? ` - Modelo ${i}` : ''}`;
      const preco = Math.round((15 + rnd() * 250) * 100) / 100;
      const itemId = Math.floor(1e10 + rnd() * 9e10);
      const shopId = Math.floor(1e8 + rnd() * 9e8);
      produtos.push({
        itemId,
        shopId,
        productName: nome,
        priceMin: String(preco),
        priceMax: String(Math.round(preco * (1 + rnd() * 0.2) * 100) / 100),
        priceDiscountRate: Math.floor(rnd() * 70),
        sales: Math.floor(10 ** (1 + rnd() * 4.5)),
        ratingStar: (4 + rnd()).toFixed(1),
        commissionRate: (0.02 + rnd() * 0.13).toFixed(3),
        commission: (preco * 0.08).toFixed(2),
        shopName: `Loja ${String.fromCharCode(65 + (i % 26))}${Math.floor(rnd() * 99)}`,
        shopType: rnd() > 0.7 ? [1] : rnd() > 0.5 ? [2] : [],
        imageUrl: imagem(nome, CORES[i % CORES.length]),
        productLink: `https://shopee.com.br/product/${shopId}/${itemId}`,
        offerLink: `https://s.shopee.com.br/SIMULADO${i}`,
        periodStartTime: 0,
        periodEndTime: 0,
      });
    }
    return { produtos, temMais: false };
  }

  async gerarLinkCurto(url) {
    const id = url.split('/').pop().slice(-6);
    return `https://s.shopee.com.br/SIM${id}`;
  }
}
