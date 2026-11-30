// Mundo do Pingo — Cidade Aurora grande: prédios, empregos, terrenos de plantio, veículos, ovos raros e decorações.
// Dados e regras puras (sem desenho). Servidor e navegador carregam este arquivo e chamam installCity(W) com o
// módulo shared/world.mjs que cada um já carregou (assim os dois enxergam as mesmas tabelas).

/* ───────── ovos: 12 raridades ───────── */
export const NEW_RARITIES = [
  { id: 'mi', name: 'Mítico', col: '#ff6a9a', w: .8 },
  { id: 'ce', name: 'Celestial', col: '#7fe8ff', w: .35 },
  { id: 'di', name: 'Divino', col: '#fff2a8', w: .15 },
  { id: 'co', name: 'Cósmico', col: '#9a7bff', w: .06 },
  { id: 'an', name: 'Ancestral', col: '#ff9a3d', w: .025 },
  { id: 'pr', name: 'Primordial', col: '#ff4a4a', w: .01 },
  { id: 'se', name: 'Secreto', col: '#ffffff', w: .004 },
];
// efeito de cada raridade na abertura: nº de raios, de faíscas, tremida da tela e brilho
export const EGG_FX = {
  c: { rays: 0, sparks: 10, shake: 0, glow: .2 }, i: { rays: 0, sparks: 16, shake: 0, glow: .3 }, r: { rays: 6, sparks: 22, shake: 0, glow: .4 },
  e: { rays: 8, sparks: 30, shake: 1, glow: .55 }, l: { rays: 10, sparks: 40, shake: 2, glow: .7 }, mi: { rays: 12, sparks: 50, shake: 3, glow: .8 },
  ce: { rays: 14, sparks: 60, shake: 3, glow: .85 }, di: { rays: 16, sparks: 70, shake: 4, glow: .9 }, co: { rays: 18, sparks: 80, shake: 4, glow: .95 },
  an: { rays: 20, sparks: 90, shake: 5, glow: 1 }, pr: { rays: 24, sparks: 100, shake: 5, glow: 1 }, se: { rays: 32, sparks: 120, shake: 6, glow: 1 },
};

/* ───────── veículos e carrinhos ───────── */
// kind: ride (anda mais rápido) ou cart (carrinho de venda: vende produtos mais caro na cidade). mul = velocidade.
export const VEH = {
  patinete: { name: 'Patinete', mul: 1.12, kind: 'ride', shape: 'scooter', col: '#4aa8e6', col2: '#2a64a8', cost: { tabua: 4, barraferro: 1, corda: 1 }, lvl: 0, note: 'o primeiro passo para andar mais rápido' },
  rolima: { name: 'Carrinho de rolimã', mul: 1.18, kind: 'ride', shape: 'soap', col: '#c46a4a', col2: '#7a3f34', cost: { tabua: 6, corda: 2, tijolo: 2 }, lvl: 0, note: 'madeira, quatro rodinhas e coragem' },
  bike: { name: 'Bicicleta', mul: 1.3, kind: 'ride', shape: 'bike', col: '#e8505b', col2: '#9d2733', cost: { barraferro: 4, corda: 2, tabua: 2 }, lvl: 1, note: 'ótima para entregas' },
  carrinhomao: { name: 'Carrinho de venda', mul: .95, kind: 'cart', shape: 'barrow', col: '#e8b86a', col2: '#9a6a3a', sell: 1.35, cost: { tabua: 8, barraferro: 2, corda: 2 }, lvl: 0, note: 'vende suas colheitas por mais na cidade' },
  carroca: { name: 'Carroça de feira', mul: 1.0, kind: 'cart', shape: 'wagon', col: '#d29c60', col2: '#7a4a28', sell: 1.5, cost: { tabua: 16, barraferro: 4, corda: 4, tijolo: 2 }, lvl: 2, note: 'a barraca ambulante mais lucrativa' },
  kart: { name: 'Kart', mul: 1.45, kind: 'ride', shape: 'kart', col: '#ffb13b', col2: '#a06a18', cost: { barraferro: 6, tabua: 6, carvao: 4 }, lvl: 2, note: 'pequeno, rápido e barulhento' },
  buggy: { name: 'Buggy', mul: 1.55, kind: 'ride', shape: 'buggy', col: '#6fd27a', col2: '#2f7a3a', cost: { barraferro: 10, tabua: 10, cobre: 4, carvao: 6 }, lvl: 3, note: 'passa por qualquer terreno' },
  scooter: { name: 'Motoneta', mul: 1.65, kind: 'ride', shape: 'moto', col: '#c78bff', col2: '#6a3aa8', cost: { barraferro: 14, cobre: 8, carvao: 10, cristal: 2 }, lvl: 3, note: 'zum, zum, zum' },
  carro: { name: 'Carrinho de passeio', mul: 1.8, kind: 'ride', shape: 'car', col: '#4e6bff', col2: '#2c3f9e', cost: { barraferro: 24, cobre: 14, cristal: 6, tabua: 12, carvao: 12 }, lvl: 4, note: 'o carro do Pingo' },
  esportivo: { name: 'Esportivo', mul: 2.0, kind: 'ride', shape: 'sport', col: '#ff3a3a', col2: '#9a1a1a', cost: { barraferro: 40, cobre: 24, cristal: 12, estrela: 2, carvao: 20 }, lvl: 5, note: 'o mais veloz que dá para fabricar' },
  // barcos (lote 7): kind boat; sea 1 = rios, lagos, mar raso e recife; sea 2 = também o mar fundo (alto-mar). mul vale na água.
  jangada: { name: 'Jangada', mul: 1.0, kind: 'boat', sea: 1, shape: 'raft', col: '#c08a50', col2: '#7a5230', cost: { tabua: 12, corda: 6 }, lvl: 0, price: 700, note: 'atravessa rios, lagos e o mar raso' },
  canoa: { name: 'Canoa', mul: 1.25, kind: 'boat', sea: 1, shape: 'canoe', col: '#a0703a', col2: '#5e3d22', cost: { tabua: 16, corda: 4, barraferro: 2 }, lvl: 1, price: 1400, note: 'leve e rápida no mar raso' },
  veleiro: { name: 'Veleiro', mul: 1.45, kind: 'boat', sea: 2, shape: 'sail', col: '#8a5a3a', col2: '#f4f0e0', cost: { tabua: 30, corda: 12, barraferro: 6, cristal: 2 }, lvl: 2, price: 4200, note: 'aguenta o mar fundo: chega a todas as ilhas' },
  lancha: { name: 'Lancha', mul: 1.8, kind: 'boat', sea: 2, shape: 'speed', col: '#e8505b', col2: '#f4f4ff', cost: { barraferro: 20, cobre: 12, carvao: 10, cristal: 4 }, lvl: 3, price: 9000, note: 'a mais rápida do porto' },
  navioabissal: { name: 'Navio abissal', mul: 2.1, kind: 'boat', sea: 2, shape: 'ship', col: '#1a3a6a', col2: '#e8e0ff', cost: { escamaabissal: 1, barramitril: 6, tabua: 40, corda: 16 }, lvl: 4, note: 'feito com a escama do Leviatã' },
  // exclusivos dos ovos raros (não dá para fabricar)
  arcoiris: { name: 'Kart arco-íris', mul: 1.7, kind: 'ride', shape: 'kart', col: '#ff6a9a', col2: '#7a4dff', rainbow: true, egg: 'mi', note: 'deixa um rastro colorido' },
  nuvem: { name: 'Carrinho-nuvem', mul: 1.85, kind: 'ride', shape: 'cloud', col: '#e8f4ff', col2: '#9fc8e8', egg: 'ce', note: 'flutua sobre o chão' },
  dourado: { name: 'Carro dourado', mul: 2.05, kind: 'ride', shape: 'car', col: '#ffd34d', col2: '#b8860b', shine: true, egg: 'di', note: 'brilha mais que a fonte da praça' },
  cristalino: { name: 'Carro de cristal', mul: 2.15, kind: 'ride', shape: 'sport', col: '#8be9ff', col2: '#4a8ad8', shine: true, egg: 'co', note: 'feito de cristal puro' },
  ancestral: { name: 'Carruagem ancestral', mul: 2.2, kind: 'ride', shape: 'wagon', col: '#ff9a3d', col2: '#8a4a18', shine: true, egg: 'an', note: 'puxada por uma lenda' },
  estelar: { name: 'Nave estelar', mul: 2.3, kind: 'ride', shape: 'cloud', col: '#9a7bff', col2: '#3d2a8a', shine: true, egg: 'pr', note: 'voa entre as estrelas' },
  secreto: { name: 'Pingomóvel secreto', mul: 2.4, kind: 'ride', shape: 'sport', col: '#ffffff', col2: '#222a55', rainbow: true, shine: true, egg: 'se', note: 'ninguém sabe de onde veio' },
};
export const vehItem = id => 'veh_' + id;
export const vehOfItem = it => (typeof it === 'string' && it.startsWith('veh_') && VEH[it.slice(4)] ? it.slice(4) : null);

/* ───────── plantio em terrenos ───────── */
// grow em segundos, y = quanto colhe (min..max), seed = custo da semente (Bolotas), lvl = nível de fazendeiro
export const LOT_CROPS = {
  trigo: { name: 'Trigo', item: 'trigo', seed: 4, grow: 720, y: [2, 3], lvl: 0, col: '#f0c95a' },
  cenoura: { name: 'Cenoura', item: 'cenoura', seed: 6, grow: 600, y: [2, 3], lvl: 0, col: '#ff9a3d' },
  batata: { name: 'Batata', item: 'batata', seed: 8, grow: 900, y: [2, 4], lvl: 0, col: '#c9a066' },
  alface: { name: 'Alface', item: 'alface', seed: 8, grow: 600, y: [2, 3], lvl: 0, col: '#7fe07a' },
  milho: { name: 'Milho', item: 'milho', seed: 12, grow: 1200, y: [2, 4], lvl: 1, col: '#ffe14a' },
  tomate: { name: 'Tomate', item: 'tomate', seed: 12, grow: 1200, y: [2, 4], lvl: 1, col: '#ff4b3b' },
  morango: { name: 'Morango', item: 'morango', seed: 16, grow: 1500, y: [3, 5], lvl: 1, col: '#ff4a6a' },
  uva: { name: 'Uva', item: 'uva', seed: 30, grow: 1800, y: [2, 4], lvl: 2, col: '#9a5ae0' },
  melancia: { name: 'Melancia', item: 'melancia', seed: 40, grow: 2400, y: [1, 2], lvl: 2, col: '#3fae5a' },
  abacaxi: { name: 'Abacaxi', item: 'abacaxi', seed: 50, grow: 3000, y: [1, 2], lvl: 3, col: '#ffcf3d' },
  lavanda: { name: 'Lavanda', item: 'lavanda', seed: 60, grow: 3000, y: [2, 3], lvl: 3, col: '#b9a0ff' },
  cafe: { name: 'Café', item: 'cafegrao', seed: 90, grow: 3600, y: [3, 4], lvl: 3, col: '#7a4a28' },
  cana: { name: 'Cana-de-açúcar', item: 'cana', seed: 70, grow: 2700, y: [3, 5], lvl: 4, col: '#a8d86a' },
  pimenta: { name: 'Pimenta dourada', item: 'pimenta', seed: 100, grow: 3600, y: [2, 3], lvl: 4, col: '#ffb13b' },
};
export const FARM_LV = [0, 10, 30, 70, 150]; // colheitas totais para cada nível de fazendeiro
export const farmLevel = n => { let l = 0; for (let i = 0; i < FARM_LV.length; i++) if (n >= FARM_LV[i]) l = i; return l; };
export const FARM_NAMES = ['Semeador', 'Roceiro', 'Agricultor', 'Fazendeiro', 'Mestre do campo'];
export const LOT = { slots: 6, max: 3, price: [600, 1800, 5000], refund: .4, cols: 3 };
// 48 terrenos de 6×5 tiles (coordenadas da região da Aurora): 24 à esquerda e 24 à direita da avenida
export const LOTS = (() => { const a = []; for (const x0 of [2, 68]) for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) a.push({ x: x0 + 7 * c, y: 70 + 6 * r, w: 6, h: 5 }); return a; })();
// canteiro i (0..5) dentro do terreno: 3 colunas × 2 linhas de 2×2 tiles
export const lotSlot = (lot, i) => ({ x: LOTS[lot].x + (i % 3) * 2, y: LOTS[lot].y + 1 + Math.floor(i / 3) * 2, w: 2, h: 2 });
export const lotPrice = n => LOT.price[Math.min(LOT.price.length - 1, n)];

/* ───────── empregos ───────── */
// game: taps (clique rápido), timing (aperte na hora certa), seq (repita a sequência), hold (segure e solte na faixa)
// at: prédio ou barraca; base: bolotas por turno; req: turnos totais (qualquer emprego) para ser contratado
export const JOBS = [
  { id: 'padeiro', name: 'Padeiro', at: 'padaria', game: 'taps', verb: 'Sove a massa do pão', base: 26, secs: 7, req: 0 },
  { id: 'cozinheiro', name: 'Cozinheiro', at: 'restaurante', game: 'seq', verb: 'Siga a receita do dia', base: 38, secs: 10, req: 3 },
  { id: 'garcom', name: 'Garçom', at: 'restaurante', game: 'timing', verb: 'Entregue os pratos nas mesas', base: 30, secs: 8, req: 0 },
  { id: 'recepcionista', name: 'Recepcionista', at: 'hotel', game: 'seq', verb: 'Anote as reservas', base: 34, secs: 9, req: 2 },
  { id: 'camareiro', name: 'Camareiro', at: 'hotel', game: 'taps', verb: 'Arrume os quartos', base: 24, secs: 7, req: 0 },
  { id: 'bancario', name: 'Atendente de banco', at: 'banco', game: 'seq', verb: 'Confira os cofres', base: 44, secs: 10, req: 8 },
  { id: 'carteiro', name: 'Carteiro', at: 'correios', game: 'timing', verb: 'Entregue as cartas', base: 28, secs: 8, req: 0 },
  { id: 'bibliotecario', name: 'Bibliotecário', at: 'biblioteca', game: 'seq', verb: 'Guarde os livros nas estantes', base: 32, secs: 9, req: 2 },
  { id: 'medico', name: 'Médico', at: 'hospital', game: 'seq', verb: 'Faça o atendimento', base: 70, secs: 11, req: 25 },
  { id: 'enfermeiro', name: 'Enfermeiro', at: 'hospital', game: 'timing', verb: 'Aplique os curativos', base: 42, secs: 9, req: 6 },
  { id: 'professor', name: 'Professor', at: 'escola', game: 'seq', verb: 'Corrija as provas', base: 46, secs: 10, req: 10 },
  { id: 'bombeiro', name: 'Bombeiro', at: 'bombeiros', game: 'taps', verb: 'Apague o incêndio', base: 40, secs: 8, req: 5 },
  { id: 'policial', name: 'Guarda da cidade', at: 'delegacia', game: 'timing', verb: 'Faça a ronda', base: 38, secs: 9, req: 4 },
  { id: 'ator', name: 'Ator', at: 'teatro', game: 'seq', verb: 'Decore as falas', base: 48, secs: 10, req: 12 },
  { id: 'fotografo', name: 'Fotógrafo', at: 'estudio', game: 'timing', verb: 'Registre o momento perfeito', base: 36, secs: 8, req: 3 },
  { id: 'mecanico', name: 'Mecânico', at: 'oficina', game: 'taps', verb: 'Conserte o motor', base: 40, secs: 8, req: 5 },
  { id: 'motorista', name: 'Motorista de ônibus', at: 'rodoviaria', game: 'hold', verb: 'Dirija a linha 11', base: 36, secs: 8, req: 3 },
  { id: 'taxista', name: 'Taxista', at: 'rodoviaria', game: 'timing', verb: 'Leve o passageiro', base: 46, secs: 9, req: 6, needVeh: 'ride' },
  { id: 'pedreiro', name: 'Pedreiro', at: 'construtora', game: 'taps', verb: 'Levante o muro', base: 34, secs: 8, req: 2 },
  { id: 'carpinteiro', name: 'Carpinteiro', at: 'construtora', game: 'hold', verb: 'Serre as tábuas', base: 36, secs: 8, req: 3 },
  { id: 'cientista', name: 'Cientista', at: 'laboratorio', game: 'seq', verb: 'Misture a fórmula', base: 66, secs: 11, req: 20 },
  { id: 'florista', name: 'Florista', at: 'floricultura', game: 'hold', verb: 'Monte os buquês', base: 28, secs: 7, req: 0 },
  { id: 'jardineiro', name: 'Jardineiro', at: 'floricultura', game: 'taps', verb: 'Pode as roseiras', base: 26, secs: 7, req: 0 },
  { id: 'vendedor', name: 'Vendedor de carros', at: 'lojaveiculos', game: 'timing', verb: 'Feche o negócio', base: 52, secs: 9, req: 14 },
  { id: 'barista', name: 'Barista', at: 'aurora4', game: 'hold', verb: 'Prepare o café', base: 30, secs: 7, req: 0 },
  { id: 'peixeiro', name: 'Peixeiro', at: 'aurora2', game: 'taps', verb: 'Limpe os peixes', base: 28, secs: 7, req: 0 },
  { id: 'joalheiro', name: 'Joalheiro', at: 'aurora3', game: 'hold', verb: 'Lapide as gemas', base: 50, secs: 9, req: 15 },
  { id: 'feirante', name: 'Feirante', at: 'aurora5', game: 'timing', verb: 'Atenda a fila da feira', base: 32, secs: 8, req: 1 },
  { id: 'caixa', name: 'Operador de caixa', at: 'aurora1', game: 'seq', verb: 'Registre as compras', base: 33, secs: 9, req: 1 },
];
export const jobOf = id => JOBS.find(j => j.id === id) || null;
// requisitos de cada emprego (lote 7): skill = [habilidade, nível], tool = [ferramenta, grau], item = materiais gastos no turno (pagam +35%)
export const JOB_NEED = {
  padeiro: { item: { trigo: 2 } }, cozinheiro: { skill: ['culinaria', 2], item: { cogumelo: 2 } }, bancario: { skill: ['artesanato', 2] }, medico: { skill: ['culinaria', 4], item: { pocao: 1 } },
  enfermeiro: { item: { pocao: 1 } }, bombeiro: { tool: ['regador', 2] }, policial: { skill: ['combate', 2] }, mecanico: { tool: ['picareta', 2], item: { barraferro: 1 } }, pedreiro: { item: { tijolo: 3 } },
  carpinteiro: { tool: ['machado', 2], item: { tabua: 2 } }, cientista: { skill: ['artesanato', 4], item: { cristal: 1 } }, florista: { item: { flor: 3 } }, jardineiro: { tool: ['foice', 1] },
  peixeiro: { item: { '@peixe': 2 } }, joalheiro: { tool: ['picareta', 3], item: { cristal: 1 } }, cozinheiro2: {},
};
export const JOB_ITEM_BONUS = .35;
// minijogo novo: catch (pegar no ar com ← →) em alguns empregos
for (const id of ['carteiro', 'feirante', 'peixeiro']) { const j = JOBS.find(x => x.id === id); if (j) j.game = 'catch'; }
export const WORK = { hourCap: 14, overMul: .4, cd: 12, maxSecs: 90 };
// pagamento de um turno: base × desempenho (0..1) × cargo × bônus
export const payOf = (job, score, mul = 1, bonus = 0) => Math.max(1, Math.round(job.base * (.55 + .75 * Math.max(0, Math.min(1, score))) * mul * (1 + bonus)));

/* ───────── prédios da cidade ───────── */
// bloco = canto (x,y) de cada quarteirão (coordenadas da região); i = posição no quarteirão (0..2)
const BLOCKS = [[8, 8], [36, 8], [76, 8], [96, 8], [8, 56], [96, 56]];
export const BUILDINGS = [
  { id: 'padaria', name: 'Padaria Pão Quente', wall: '#e8b86a', roof: '#c24b4b', acc: '#fff3d6', icon: 'bread' },
  { id: 'restaurante', name: 'Restaurante Panela', wall: '#d9a07a', roof: '#8a3a2a', acc: '#ffe27a', icon: 'dish' },
  { id: 'hotel', name: 'Hotel Aurora', wall: '#a8b8e0', roof: '#2f3a6b', acc: '#ffd34d', icon: 'bed' },
  { id: 'banco', name: 'Banco Bolota', wall: '#cfd4e0', roof: '#4a5070', acc: '#ffd34d', icon: 'coin' },
  { id: 'correios', name: 'Correios', wall: '#ffd34d', roof: '#c24b4b', acc: '#ffffff', icon: 'mail' },
  { id: 'biblioteca', name: 'Biblioteca', wall: '#b89a7a', roof: '#4a3a2a', acc: '#f4e3c1', icon: 'book' },
  { id: 'hospital', name: 'Hospital Pingo', wall: '#f4f7ff', roof: '#4aa8e6', acc: '#e8505b', icon: 'cross' },
  { id: 'escola', name: 'Escola Estrela', wall: '#f4c88a', roof: '#3aa57a', acc: '#ffffff', icon: 'star' },
  { id: 'bombeiros', name: 'Corpo de Bombeiros', wall: '#e8505b', roof: '#7a2020', acc: '#ffe27a', icon: 'fire' },
  { id: 'delegacia', name: 'Guarda da Cidade', wall: '#8aa0c8', roof: '#2f3a6b', acc: '#ffffff', icon: 'badge' },
  { id: 'teatro', name: 'Teatro Aurora', wall: '#a8305a', roof: '#4a1a3a', acc: '#ffd34d', icon: 'mask' },
  { id: 'estudio', name: 'Estúdio Clique', wall: '#9a8ae0', roof: '#4a3a8a', acc: '#ffffff', icon: 'cam' },
  { id: 'oficina', name: 'Oficina do Zé', wall: '#8a9098', roof: '#3a3f4a', acc: '#ffb13b', icon: 'wrench' },
  { id: 'rodoviaria', name: 'Rodoviária e Táxi', wall: '#6fb8d8', roof: '#2a6a8a', acc: '#ffffff', icon: 'bus' },
  { id: 'construtora', name: 'Construtora Tijolão', wall: '#d08a5a', roof: '#7a4a28', acc: '#ffb13b', icon: 'hammer' },
  { id: 'laboratorio', name: 'Laboratório Estelar', wall: '#c8f0e8', roof: '#3aa57a', acc: '#7a4dff', icon: 'flask' },
  { id: 'floricultura', name: 'Floricultura Pétala', wall: '#ffc8e0', roof: '#d65da0', acc: '#7fe07a', icon: 'flower' },
  { id: 'lojaveiculos', name: 'Loja de Veículos', wall: '#c8d0e8', roof: '#e8505b', acc: '#4e6bff', icon: 'car' },
].map((b, i) => ({ ...b, w: 6, h: 6, x: BLOCKS[Math.floor(i / 3)][0] + (i % 3) * 8, y: BLOCKS[Math.floor(i / 3)][1] + 2 }));
export const buildingOf = id => BUILDINGS.find(b => b.id === id) || null;
// onde o Pingo fica para trabalhar: na frente da porta (tiles, coordenadas da região)
export const buildingDoor = b => ({ x: b.x + 3, y: b.y + b.h - 1 });

/* ───────── gente da cidade ───────── */
const FIRST = ['Lúcia', 'Tonho', 'Marta', 'Bento', 'Cida', 'Nando', 'Rosa', 'Caio', 'Dora', 'Fábio', 'Gilda', 'Hugo', 'Iara', 'Jonas', 'Karina', 'Léo', 'Mônica', 'Nilo', 'Olga', 'Paulo', 'Quitéria', 'Rui', 'Sara', 'Téo', 'Úrsula', 'Vítor', 'Wanda', 'Xande', 'Yara', 'Zuza', 'Alice', 'Bruno', 'Clara', 'Davi', 'Elis', 'Fernão', 'Gabi', 'Heitor', 'Ísis', 'João'];
const SKINS = ['skin-azul', 'skin-chocolate', 'skin-cyan', 'skin-gelo', 'skin-gold', 'skin-grafite', 'skin-laranja', 'skin-lavanda', 'skin-lima', 'skin-mint', 'skin-pessego', 'skin-rose', 'skin-turquesa', 'skin-vermelho', 'skin-violet'];
const HEADS = ['bone', 'bruxa', 'cartola', 'chef', 'cowboy', 'flor-cabeca', 'gorro', 'laco', null];
const FACES = ['bigode', 'oculos-redondo', 'oculos-sol', null, null];
const NECKS = ['lenco', 'gravata', 'cachecol', 'perolas', null];
const BOSS_WEAR = { padaria: ['chef', null], restaurante: ['chef', 'bigode'], hotel: ['cartola', 'gravata'], banco: ['cartola', 'gravata'], correios: ['bone', 'gravata'], biblioteca: ['laco', 'oculos-redondo'], hospital: ['laco', 'perolas'], escola: ['laco', 'oculos-redondo'], bombeiros: ['bone', 'bigode'], delegacia: ['cartola', 'bigode'], teatro: ['cartola', 'perolas'], estudio: ['bone', 'oculos-sol'], oficina: ['gorro', 'bigode'], rodoviaria: ['bone', 'gravata'], construtora: ['gorro', 'bigode'], laboratorio: ['bruxa', 'oculos-redondo'], floricultura: ['flor-cabeca', null], lojaveiculos: ['cowboy', 'oculos-sol'] };
const LINES = {
  padaria: ['O pão sai quentinho às seis. Quer ajudar a sovar?', 'Padeiro bom acorda antes do sol.'], restaurante: ['Hoje a sopa está especial!', 'Cozinha cheia, mão na massa.'],
  hotel: ['Bem-vindo ao Hotel Aurora! Quartos limpos e cama macia.', 'Reserva é comigo.'], banco: ['Aqui as Bolotas ficam bem guardadas.', 'Nada de cofre aberto, hein?'],
  correios: ['Carta chegou? Se não chegou, ainda está no caminho.', 'Entregamos em todo o mundo do Pingo.'], biblioteca: ['Shhh... aqui é um lugar de silêncio.', 'Livros sobre pesca, culinária e dragões.'],
  hospital: ['Cuide da sua vida: poção de cura ajuda muito.', 'Plantão de vinte e quatro horas.'], escola: ['Aprender é a melhor aventura!', 'Prova amanhã, não esqueça.'],
  bombeiros: ['Fogo na cidade? Nunca por aqui!', 'Treino todo dia, para não ter susto.'], delegacia: ['Tudo calmo na cidade, do jeito que eu gosto.', 'Se perder algo, venha aqui.'],
  teatro: ['A peça de hoje é uma comédia!', 'Ensaio às cinco, estreia às sete.'], estudio: ['Sorria! Vai sair um clique lindo.', 'Luz boa é metade da foto.'],
  oficina: ['Tem barulho no motor? Eu conserto.', 'Quer um carrinho novo? Fabrique na bancada.'], rodoviaria: ['Linha 11 saindo em cinco minutos.', 'Táxi para onde você quiser, se tiver veículo.'],
  construtora: ['Muro firme, casa firme.', 'Tijolo bom é tijolo bem assentado.'], laboratorio: ['Cuidado com essa mistura. Ela borbulha!', 'A ciência precisa de paciência.'],
  floricultura: ['As flores da Aurora são as mais cheirosas.', 'Quer um buquê?'], lojaveiculos: ['Aqui o carro certo está esperando por você.', 'Fabrique na bancada e volte para me mostrar!'],
};
export const BOSSES = BUILDINGS.map((b, i) => {
  const [head, face] = BOSS_WEAR[b.id] || [null, null];
  return { id: 'boss-' + b.id, name: (i % 2 ? 'Dona ' : 'Seu ') + FIRST[(i * 7 + 3) % FIRST.length], role: 'Responsável: ' + b.name, bld: b.id, x: b.x + 1.2, y: b.y + b.h + .2, lines: LINES[b.id], look: { skin: SKINS[(i * 5 + 2) % SKINS.length], appearance: {}, wear: { ...(head ? { head } : {}), ...(face ? { face } : {}) } } };
});
// quem passeia pelas ruas: cada um segue um percurso (em tiles) indo e voltando, sempre igual para todos os jogadores
export const ROUTES = [
  [[2, 45.6], [125, 45.6]], [[62.6, 2], [62.6, 92]], [[40, 40], [86, 40], [86, 54], [40, 54], [40, 40]], [[2, 68.4], [58, 68.4]], [[68, 68.4], [125, 68.4]],
  [[4, 22], [120, 22]], [[4, 69.3], [4, 90]], [[40, 24.5], [88, 24.5]], [[40, 66.6], [88, 66.6]], [[30, 26], [30, 66]], [[96, 26], [96, 66]],
];
const TALK = ['Que dia bonito na Aurora!', 'Você já trabalhou hoje? Tem vaga em todo prédio.', 'Dizem que um ovo secreto existe...', 'Plantar no terreno rende bem, se vender na cidade.', 'Hoje o café está uma delícia.', 'Fabrique um carrinho e ande mais rápido!', 'A piscina do vizinho é incrível.', 'Preciso chegar cedo ao trabalho.', 'Já viu a fonte da praça?', 'Cuidado com o trânsito de patinetes!'];
export const PEDS = Array.from({ length: 44 }, (_, i) => {
  const rt = ROUTES[i % ROUTES.length], h = (i * 2654435761) >>> 0, pick = (a, k) => a[(h >>> k) % a.length];
  const head = pick(HEADS, 3), face = pick(FACES, 7), neck = pick(NECKS, 11);
  return { id: 'ped' + i, name: FIRST[i % FIRST.length], route: i % ROUTES.length, off: ((h >>> 5) % 1000) / 1000, spd: .7 + ((h >>> 9) % 80) / 100, talk: TALK[i % TALK.length], look: { skin: pick(SKINS, 13), appearance: {}, wear: { ...(head ? { head } : {}), ...(face ? { face } : {}), ...(neck ? { neck } : {}) } } };
});
const polyLen = pts => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; };
const ROUTE_LEN = ROUTES.map(polyLen);
// posição (tiles, região) do passante no instante t (ms): vai e volta ao longo do percurso
export const pedPos = (p, t) => {
  const pts = ROUTES[p.route], L = ROUTE_LEN[p.route], loop = pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1];
  let d = (t / 1000 * p.spd + p.off * L * 2) % (loop ? L : L * 2), back = false; if (!loop && d > L) { d = 2 * L - d; back = true; }
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], seg = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= seg || i === pts.length - 1) { const u = seg ? Math.min(1, d / seg) : 0, dx = b[0] - a[0]; return { x: a[0] + dx * u, y: a[1] + (b[1] - a[1]) * u, f: (dx === 0 ? (back ? -1 : 1) : Math.sign(dx)) * (back && dx !== 0 ? -1 : 1) || 1 }; } d -= seg; }
  return { x: pts[0][0], y: pts[0][1], f: 1 };
};

/* ───────── decorações novas do jardim ───────── */
export const NEW_DECOS = {
  roseiral: { name: 'Roseiral', cost: { flor: 6 }, lv: 2 }, poco: { name: 'Poço de pedra', cost: { pedra: 12 }, lv: 2 }, casinha: { name: 'Casinha de cachorro', cost: { tabua: 6 }, lv: 2 },
  hortinha: { name: 'Hortinha', cost: { trigo: 3, lenha: 6 }, lv: 2 }, bandeirinhas: { name: 'Bandeirinhas de festa', cost: { corda: 2, flor: 4 }, lv: 2 }, carrinhoflor: { name: 'Carrinho de flores', cost: { tabua: 6, flor: 4 }, lv: 2 },
  cactovaso: { name: 'Vaso de cacto', cost: { cacto: 2 }, lv: 1 },
  piquenique: { name: 'Mesa de piquenique', cost: { tabua: 10 }, lv: 3 }, churrasqueira: { name: 'Churrasqueira', cost: { tijolo: 8, carvao: 4 }, lv: 3 }, rede: { name: 'Rede de descanso', cost: { corda: 4, tabua: 4 }, lv: 3 },
  fogueira: { name: 'Fogueira com troncos', cost: { lenha: 10, pedra: 4 }, lv: 3 }, tenda: { name: 'Tenda de camping', cost: { corda: 4, tabua: 6 }, lv: 3 }, guardasol: { name: 'Guarda-sol e cadeiras', cost: { tabua: 6, corda: 2 }, lv: 3 },
  arcoflores: { name: 'Arco de flores', cost: { flor: 10, tabua: 4 }, lv: 4 }, laguinho: { name: 'Laguinho com patos', cost: { pedra: 15, lirio: 4 }, lv: 4 }, camaelastica: { name: 'Cama elástica', cost: { corda: 6, barraferro: 3 }, lv: 4 },
  escorregador: { name: 'Escorregador', cost: { barraferro: 4, tabua: 6 }, lv: 4 },
  estatua: { name: 'Estátua de pingo', cost: { pedra: 30, cristal: 3 }, lv: 5 }, catavento: { name: 'Cata-vento', cost: { tabua: 6, barraferro: 2 }, lv: 5 }, topiaria: { name: 'Topiária de pingo', cost: { fruta: 10 }, lv: 5 },
  gazebo: { name: 'Gazebo', cost: { tabua: 20, corda: 4, flor: 6 }, lv: 6 }, estufa: { name: 'Estufa de vidro', cost: { cristal: 4, tabua: 10 }, lv: 6 }, telescopio: { name: 'Telescópio', cost: { barraferro: 4, cristal: 3 }, lv: 7 },
};

/* ───────── casa por dentro: alas que crescem com o nível ───────── */
export const WING_W = 320;
export const WING_NAMES = ['Sala', 'Cozinha', 'Quarto de hóspedes', 'Biblioteca', 'Ateliê', 'Jardim de inverno', 'Salão de festas', 'Observatório'];
export const wingsOf = level => 1 + Math.floor((Math.min(24, Math.max(1, level | 0 || 1)) - 1) / 3); // 1..8 (mesma regra de roomsOf)
export const roomExtra = level => WING_W * (wingsOf(level) - 1);

/* ───────── instalação no módulo world.mjs de cada lado ───────── */
const installed = new WeakSet();
export function installCity(W) {
  if (installed.has(W.ITEMS)) return { BUILDINGS, LOTS, JOBS, VEH, LOT_CROPS }; installed.add(W.ITEMS);
  const { ITEMS, PRICE, RECIPES, EGG, DECOS, HOOKS, T } = W;
  // ovos novos
  for (const r of NEW_RARITIES) { EGG.rar.push({ ...r }); ITEMS['ovo_' + r.id] = ['Ovo ' + r.name.toLowerCase(), r.col]; }
  const vehPrize = id => ({ k: 'item', id: vehItem(id), n: 1, w: 12 });
  const pets = ['unicornio', 'fenix', 'dragaorei', 'espirito', 'golem', 'dragaozinho'];
  const mk = (bol, star, crist, vid, petN, extra = []) => [{ k: 'bol', n: bol, w: 30 }, { k: 'item', id: 'estrela', n: star, w: 24 }, { k: 'item', id: 'cristal', n: crist, w: 22 }, ...pets.slice(0, petN).map(id => ({ k: 'pet', id, w: 10 })), { k: 'cos', id: 'coroa', w: 8 }, { k: 'cos', id: 'aura', w: 8 }, { k: 'attr', id: 'vento', w: 10 }, { k: 'attr', id: 'sorte', w: 10 }, vehPrize(vid), ...extra];
  EGG.prizes.mi = mk(6000, 20, 40, 'arcoiris', 4);
  EGG.prizes.ce = mk(15000, 40, 80, 'nuvem', 5);
  EGG.prizes.di = mk(40000, 80, 150, 'dourado', 6);
  EGG.prizes.co = mk(100000, 150, 300, 'cristalino', 6);
  EGG.prizes.an = mk(250000, 300, 600, 'ancestral', 6);
  EGG.prizes.pr = mk(600000, 600, 999, 'estelar', 6);
  EGG.prizes.se = mk(900000, 999, 999, 'secreto', 6);
  // itens novos: plantações, veículos
  const NEWITEMS = { batata: ['Batata', '#c9a066'], alface: ['Alface', '#7fe07a'], milho: ['Milho', '#ffe14a'], uva: ['Uva', '#9a5ae0'], melancia: ['Melancia', '#3fae5a'], abacaxi: ['Abacaxi', '#ffcf3d'], lavanda: ['Lavanda', '#b9a0ff'], cafegrao: ['Café em grão', '#7a4a28'], cana: ['Cana-de-açúcar', '#a8d86a'], pimenta: ['Pimenta dourada', '#ffb13b'] };
  Object.assign(ITEMS, NEWITEMS);
  Object.assign(PRICE, { batata: 6, alface: 7, milho: 8, uva: 18, melancia: 40, abacaxi: 55, lavanda: 32, cafegrao: 38, cana: 26, pimenta: 60 });
  for (const [id, v] of Object.entries(VEH)) { ITEMS[vehItem(id)] = [v.name, v.col]; PRICE[vehItem(id)] = v.cost ? Math.round(Object.entries(v.cost).reduce((a, [k, n]) => a + (PRICE[k] || 4) * n, 0) * .7) : 5000; if (v.cost) RECIPES.push({ id: 'veh_' + id, at: 'bancada', skill: 'artesanato', name: v.name, cost: { ...v.cost }, give: { [vehItem(id)]: 1 }, veh: true, lvl: v.lvl }); }
  Object.assign(DECOS, NEW_DECOS);
  // mapa: prédios, terrenos e bancada na Cidade Aurora
  HOOKS.cityData = { BUILDINGS, LOTS };
  HOOKS.city = (c, TT = T) => {
    const { rect, reserve, prop } = c;
    for (const [x, y] of [[8, 76], [96, 76]]) { rect(x, y, 22, 12, TT.G); } // o antigo quarteirão do sul vira área de terrenos
    for (const b of BUILDINGS) { rect(b.x - 1, b.y + b.h - 1, b.w + 2, 2, TT.P); prop({ k: 'predio', bld: b.id, x: b.x, y: b.y, w: b.w, h: b.h - 1, solid: true }); reserve(b.x + 3, b.y + b.h - 1, 2); }
    LOTS.forEach((l, i) => { rect(l.x - 1, l.y - 1, l.w + 2, l.h + 2, TT.G); for (let j = 0; j < l.h; j++) for (let k = 0; k < l.w; k++) reserve(l.x + k, l.y + j, 0); prop({ k: 'lote', lot: i, x: l.x, y: l.y, w: l.w, h: 1, solid: false }); });
    rect(2, 68, 56, 1, TT.P); rect(68, 68, 58, 1, TT.P);
    prop({ k: 'bancada', x: 54, y: 50, w: 3, h: 2, solid: true }); // bancada de trabalho na praça: fabrique veículos aqui
    prop({ k: 'placa', x: 59, y: 50, w: 1, h: 1, solid: false, text: 'Cidade Aurora: 18 prédios com 30 empregos, terrenos de plantio ao sul (48 lotes) e a bancada para fabricar carrinhos.' });
  };
  return { BUILDINGS, LOTS, JOBS, VEH, LOT_CROPS };
}
