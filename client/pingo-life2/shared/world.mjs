// Mundo do Pingo — mapa, recursos, desafios e casas. Código único usado pelo servidor (que decide tudo)
// e pelo navegador (que só desenha e prevê o andar). O mapa é gerado sempre igual a partir de uma semente.
export const HOOKS = {}; // módulos extras (shared/city.mjs) se encaixam aqui
const RW0 = 128, RH0 = 96;
export const TS = 16, MW = 896, MH = 960, SPEED = 96; // px por segundo (o mundo todo: grade de 7×10 regiões de 128×96; ver REG_POS)
// tipos de chão
export const T = { G: 0, P: 1, W: 2, S: 3, TR: 4, R: 5, B: 6, F: 7, D: 8, M: 9, C: 10, Z: 11, U: 12, N: 13, I: 14, Y: 15, Q: 16, L: 17, // N neve, I gelo, Y lama, Q areia vermelha, L terra lavrada
  // expansão: O mar fundo, K calçada, A asfalto, X faixa de pedestre, V lava, J chão de caverna, JW parede de caverna, MS musgo luminoso, CR chão de cristal,
  // WD piso de madeira, WL parede de interior, TL ladrilho, AS cinzas, CO recife, RS rocha vermelha, JG chão de selva, MG lama de mangue, EN grama encantada, OB obsidiana, RU piso de ruína
  O: 18, K: 19, A: 20, X: 21, V: 22, J: 23, JW: 24, MS: 25, CR: 26, WD: 27, WL: 28, TL: 29, AS: 30, CO: 31, RS: 32, JG: 33, MG: 34, EN: 35, OB: 36, RU: 37 };
export const SOLID = new Set([T.W, T.TR, T.R, T.F, T.C, T.O, T.V, T.JW, T.WL, T.CO, T.OB]);
// água que um barco atravessa: 1 = qualquer barco (rio, lago, mar raso, recife), 2 = só barco de alto-mar (mar fundo)
export const BOAT_WATER = { [T.W]: 1, [T.CO]: 1, [T.O]: 2 };

export const ITEMS = {
  lenha: ['Lenha', '#b9783f'], pedra: ['Pedra', '#9aa3b8'], fruta: ['Frutinha', '#ff6b8b'], cogumelo: ['Cogumelo', '#e8505b'],
  flor: ['Flor', '#ffb0e0'], peixe: ['Peixe', '#6ec9ff'], cristal: ['Cristal', '#8be9ff'], estrela: ['Estrela', '#ffe36e'],
  // das outras regiões
  concha: ['Concha', '#ffc9c0'], coco: ['Coco', '#b98a5e'], perola: ['Pérola', '#f1eeff'], cacto: ['Cacto', '#4fb36a'], osso: ['Osso fóssil', '#eadfc8'], ambar: ['Âmbar', '#ffb13b'],
  gelo: ['Gelo', '#bfe9ff'], pinha: ['Pinha', '#a86f45'], bagaazul: ['Baga azul', '#7a8cff'], junco: ['Junco', '#8fb85a'], lirio: ['Lírio d\'água', '#ff9bd0'], lodo: ['Lodo', '#7a8a4a'],
  ferro: ['Minério de ferro', '#b9c0d6'], cobre: ['Cobre', '#e0894f'], carvao: ['Carvão', '#6a6f86'], mel: ['Mel', '#ffcf3d'], ovo: ['Ovo', '#fff1d0'], maca: ['Maçã', '#ff5a5f'],
  tora: ['Tora de carvalho', '#9a6a3a'], trigo: ['Trigo', '#f0c95a'], semente: ['Sementes', '#d9b25c'],
  // feitos na bancada e na cozinha
  tabua: ['Tábua', '#d29c60'], corda: ['Corda', '#d8c08a'], tijolo: ['Tijolo', '#c46a4a'], barraferro: ['Barra de ferro', '#aeb6cf'], tocha: ['Tocha', '#ffb347'],
  lambari: ['Lambari', '#9fc8e8'], sardinha: ['Sardinha', '#b8c8d8'], tilapia: ['Tilápia', '#c9a98a'], carpa: ['Carpa', '#e8933a'], bagre: ['Bagre', '#8a8f73'], truta: ['Truta', '#d98fa0'], atum: ['Atum', '#4a6fb8'], lula: ['Lula', '#e8a0c8'], salmao: ['Salmão', '#ff8a6a'], peixegelo: ['Peixe-gelo', '#bff0ff'], enguia: ['Enguia', '#5a6a4a'], arraia: ['Arraia', '#6a8ac8'], peixeareia: ['Peixe-da-areia', '#e8c57a'], peixecristal: ['Peixe-cristal', '#8be9ff'], peixedourado: ['Peixe dourado', '#ffd23a'],
  pao: ['Pão', '#e8b86a'], omelete: ['Omelete', '#ffe27a'], torta: ['Torta de maçã', '#e07a4a'], sopa: ['Sopa de cogumelo', '#d98a6a'], suco: ['Suco de coco', '#f4f0d8'], cha: ['Chá de lírio', '#ffb0d8'], geleia: ['Geleia de baga', '#8a78ff'], peixeassado: ['Peixe assado', '#f0a45a'],
  garrafa: ['Garrafa vazia', '#9fe6e0'],
  gosma: ['Gosma', '#7ad66a'], presa: ['Presa afiada', '#efe6cf'], essencia: ['Essência sombria', '#9a6aff'], nucleo: ['Núcleo de pedra', '#8aa0b8'], coroa: ['Coroa de gosma', '#ffd34d'], pocao: ['Poção de cura', '#ff5a7a'],
  cenoura: ['Cenoura', '#ff9a3d'], morango: ['Morango', '#ff4a6a'], tomate: ['Tomate', '#ff4b3b'], abobora: ['Abóbora', '#ffa030'],
  ovo_c: ['Ovo comum', '#f1e6c8'], ovo_i: ['Ovo incomum', '#6ff0b8'], ovo_r: ['Ovo raro', '#6ec9ff'], ovo_e: ['Ovo épico', '#c78bff'], ovo_l: ['Ovo lendário', '#ffd34d'],
};
// o que cada recurso dá (min..max), quanto demora a voltar (s) e se bloqueia o caminho
export const NODE = {
  arvore: { item: 'lenha', n: [2, 3], re: 80, solid: true, name: 'Árvore' , tool: ['machado', 1] },
  arbusto: { item: 'fruta', n: [1, 3], re: 60, solid: false, name: 'Arbusto de frutinhas' },
  cogumelo: { item: 'cogumelo', n: [1, 2], re: 70, solid: false, name: 'Cogumelos' },
  pedra: { item: 'pedra', n: [2, 3], re: 90, solid: true, name: 'Pedra grande' , tool: ['picareta', 1] },
  cristal: { item: 'cristal', n: [1, 1], re: 240, solid: true, name: 'Cristal' , tool: ['picareta', 2] },
  flor: { item: 'flor', n: [1, 2], re: 50, solid: false, name: 'Flores' },
  pesca: { item: 'peixe', n: [1, 1], re: 0, solid: false, name: 'Ponto de pesca' },
  coqueiro: { item: 'coco', n: [1, 2], re: 90, solid: true, name: 'Coqueiro' }, concha: { item: 'concha', n: [1, 2], re: 60, solid: false, name: 'Conchas' },
  perola: { item: 'perola', n: [1, 1], re: 300, solid: false, name: 'Ostra' }, cacto: { item: 'cacto', n: [1, 2], re: 80, solid: true, name: 'Cacto' , tool: ['foice', 1] },
  osso: { item: 'osso', n: [1, 1], re: 200, solid: false, name: 'Fóssil' }, ambar: { item: 'ambar', n: [1, 1], re: 260, solid: true, name: 'Cristal de âmbar' , tool: ['picareta', 3] },
  gelo: { item: 'gelo', n: [2, 3], re: 100, solid: true, name: 'Bloco de gelo' , tool: ['picareta', 2] }, pinha: { item: 'pinha', n: [1, 3], re: 70, solid: false, name: 'Pinhas' },
  bagaazul: { item: 'bagaazul', n: [1, 3], re: 60, solid: false, name: 'Arbusto de bagas azuis' }, junco: { item: 'junco', n: [2, 3], re: 60, solid: false, name: 'Juncos' },
  lirio: { item: 'lirio', n: [1, 2], re: 90, solid: false, name: 'Lírio d\'água' }, lodo: { item: 'lodo', n: [1, 2], re: 70, solid: false, name: 'Poça de lodo' },
  ferro: { item: 'ferro', n: [1, 2], re: 150, solid: true, name: 'Veio de ferro' , tool: ['picareta', 2] }, cobre: { item: 'cobre', n: [1, 2], re: 150, solid: true, name: 'Veio de cobre' , tool: ['picareta', 3] },
  carvao: { item: 'carvao', n: [1, 2], re: 120, solid: true, name: 'Veio de carvão' , tool: ['picareta', 1] }, colmeia: { item: 'mel', n: [1, 1], re: 200, solid: false, name: 'Colmeia' },
  ninho: { item: 'ovo', n: [1, 2], re: 120, solid: false, name: 'Ninho' }, macieira: { item: 'maca', n: [2, 3], re: 100, solid: true, name: 'Macieira' },
  carvalho: { item: 'tora', n: [1, 2], re: 140, solid: true, name: 'Carvalho antigo' , tool: ['machado', 2] }, trigo: { item: 'trigo', n: [2, 3], re: 60, solid: false, name: 'Trigal' },
  girassol: { item: 'semente', n: [1, 2], re: 70, solid: false, name: 'Girassol' },
};

// ───── quebrar recursos aos golpes (estilo bloco): ferramenta certa selecionada na barra + vários cliques ─────
export const HITS = { arvore: 5, carvalho: 8, coqueiro: 4, macieira: 4, pedra: 5, cristal: 7, ambar: 9, gelo: 4, ferro: 7, cobre: 8, carvao: 4, cacto: 3 };
export const HIT_MUL = [1, 1, .75, .55, .4]; // por grau da ferramenta (Mãos, Madeira, Pedra, Ferro, Cristal)
export const hitsNeeded = (type, tier = 1) => Math.max(1, Math.ceil((HITS[type] || 1) * (NODE[type]?.tool ? HIT_MUL[tier] || 1 : 1)));
export const HIT_TOOL = { coqueiro: 'machado', macieira: 'machado', pedra: 'picareta', cristal: 'picareta', ambar: 'picareta', gelo: 'picareta', ferro: 'picareta', cobre: 'picareta', carvao: 'picareta', cacto: 'foice' };
export const toolForNode = t => NODE[t]?.tool?.[0] || HIT_TOOL[t] || null;
export const REACH = 30; // px para coletar / falar / bater na porta

// casas: 32 terrenos nos bairros do sul (regiões 9 e 10): 4×4 lotes de 32×24 tiles em cada um. (x,y) é o canto de cima à esquerda do lote.
export const CELL = { w: 32, h: 24 };
export const LV_MAX = 24;
// fazenda comunitária nos Campos do Leste: canteiros 2×2 sobre a terra lavrada. Tempos em segundos.
export const BEDS = (() => { const a = []; for (const [x, y, w] of [[18, 54, 18], [40, 58, 16], [18, 68, 18]]) for (let j = 0; j < 2; j++) for (let i = 0; 1 + 3 * i + 2 <= w; i++) if (!(x === 18 && y === 54 && j === 0 && i < 5)) a.push({ x: 256 + x + 1 + 3 * i, y: 192 + y + 1 + 3 * j }); return a; })();
export const CROPS = {
  trigo: { name: 'Trigo', item: 'trigo', seed: 2, grow: 480, y: [3, 5], xp: 6, lvl: 0, col: '#f0c95a' },
  cenoura: { name: 'Cenoura', item: 'cenoura', seed: 2, grow: 600, y: [3, 4], xp: 7, lvl: 0, col: '#ff9a3d' },
  morango: { name: 'Morango', item: 'morango', seed: 3, grow: 900, y: [2, 4], xp: 10, lvl: 1, col: '#ff4a6a' },
  tomate: { name: 'Tomate', item: 'tomate', seed: 3, grow: 1200, y: [3, 5], xp: 13, lvl: 2, col: '#ff4b3b' },
  abobora: { name: 'Abóbora', item: 'abobora', seed: 4, grow: 1800, y: [2, 3], xp: 18, lvl: 3, col: '#ffa030' },
};
export const FARM = { wet: 360, dry: 1200, maxBeds: 6, canBase: 4 }; // a planta só cresce molhada; seca por 20 min murcha
export const farmInfo = (r, nowMs) => { const c = CROPS[r.crop], prog = r.prog + Math.max(0, Math.min(nowMs, r.wet) - r.t) / 1000; return { prog, frac: Math.min(1, prog / c.grow), ripe: prog >= c.grow, wet: nowMs < r.wet, dead: nowMs - Math.max(r.wet, r.planted) > FARM.dry * 1000 }; };
export const PLOTS = (() => { const a = []; for (let i = 0; i < 32; i++) { const r = 9 + (i >> 4), k = i & 15; a.push({ x: (r % 3) * RW0 + (k & 3) * 32, y: Math.floor(r / 3) * RH0 + (k >> 2) * 24 }); } return a; })();
// a casa cresce de verdade a cada nível: mais larga e mais funda (a frente desce no terreno), até 18 × 13 no nível 24
export const houseDims = level => { const L = Math.min(LV_MAX, Math.max(1, level | 0 || 1)); return L <= 5 ? { w: [0, 5, 6, 8, 9, 10][L], h: [0, 5, 5, 6, 6, 7][L] } : { w: Math.min(18, 10 + Math.floor((L - 5) * .6)), h: Math.min(13, 7 + Math.floor((L - 5) / 3)) }; };
export const houseBody = (plot, level = 1) => { const p = PLOTS[plot], { w, h } = houseDims(level), bx = p.x + Math.floor((CELL.w - 2 - w) / 2), by = p.y + 6; return { x: bx, y: by, w, h, door: { x: bx + Math.floor(w / 2), y: by + h } }; };
// ponto onde o Pingo fica diante da porta (em pixels)
export const doorStand = (plot, level = 1) => { const b = houseBody(plot, level); return { x: (b.door.x + .5) * TS, y: (b.door.y + 1.6) * TS }; };

const RARE = ['ambar', 'ferro', 'cobre', 'carvao'];
export const LEVELS = [null, ...Array.from({ length: LV_MAX }, (_, i) => {
  const L = i + 1;
  if (L === 1) return { cap: 40, cost: {} };
  if (L === 2) return { cap: 52, cost: { lenha: 20, pedra: 10 } };
  if (L === 3) return { cap: 64, cost: { lenha: 40, pedra: 25, fruta: 10 } };
  if (L === 4) return { cap: 78, cost: { lenha: 60, pedra: 50, cristal: 6 } };
  if (L === 5) return { cap: 94, cost: { lenha: 90, pedra: 80, cristal: 12, estrela: 3 } };
  const n = L - 5;
  return { cap: 94 + n * 14, cost: { lenha: 90 + n * 35, pedra: 80 + n * 30, cristal: 12 + n * 3, estrela: 3 + Math.floor(n / 2), [RARE[n % 4]]: 6 + n * 2 } };
})];
export const LEVEL_NAME = ['', 'Casinha', 'Casa', 'Sobrado', 'Casarão', 'Castelinho', 'Solar', 'Chácara', 'Vilinha', 'Mansãozinha', 'Mansão', 'Palacete', 'Torre', 'Fortaleza', 'Solar Real', 'Castelo', 'Castelo Alto', 'Cidadela', 'Palácio', 'Palácio Dourado', 'Palácio de Cristal', 'Reino', 'Reino Estelar', 'Cidade-Castelo', 'Lenda Pingo'];
// quartos do interior: cresce a cada 3 níveis (1 a 8)
export const roomsOf = level => 1 + Math.floor((Math.min(LV_MAX, Math.max(1, level | 0 || 1)) - 1) / 3);
export const PAL = {
  wall: ['#f4e3c1', '#ffd1dc', '#bfe3ff', '#c8f0c8', '#ffe29a', '#e0c8ff', '#f7f7f7', '#ffb48a', '#d9d2c3', '#9fc5a8', '#a8b8e0', '#e8c4a0', '#c9a0b8', '#8fa8a0', '#2f3350', '#f0e6ff'],
  roof: ['#c24b4b', '#4e6bff', '#3aa57a', '#8a5a3c', '#7a4dff', '#2f3a6b', '#e8a23a', '#d65da0', '#555a6b', '#1f7a8c', '#a0522d', '#6b8e23', '#b8860b', '#8b3a62', '#2b2b3b', '#e0e6f0'],
  door: ['#8a5a3c', '#c24b4b', '#4e6bff', '#3aa57a', '#ffc83d', '#7a4dff', '#2f3a6b', '#f4f4ff', '#d65da0', '#1f7a8c', '#e8a23a', '#555a6b', '#6b8e23', '#2b2b3b', '#b8860b', '#a0522d'],
};
export const ROOF_STYLES = ['Telhado', 'Chalé', 'Cúpula', 'Jardim'], FENCES = ['Sem cerca', 'Madeira', 'Pedra', 'Sebe'];
export const DECOS = {
  flores: { name: 'Canteiro de flores', cost: { flor: 3 }, lv: 1 }, arvore: { name: 'Árvore', cost: { lenha: 6 }, lv: 1 },
  lanterna: { name: 'Lanterna', cost: { pedra: 3 }, lv: 1 }, correio: { name: 'Caixa de correio', cost: { lenha: 3 }, lv: 1 },
  banco: { name: 'Banquinho', cost: { lenha: 8 }, lv: 2 }, bandeira: { name: 'Bandeira', cost: { lenha: 4, flor: 2 }, lv: 2 },
  espantalho: { name: 'Espantalho', cost: { lenha: 6, fruta: 4 }, lv: 2 }, balanco: { name: 'Balanço', cost: { lenha: 12 }, lv: 3 },
  fonte: { name: 'Fonte', cost: { pedra: 20, cristal: 2 }, lv: 4 }, moinho: { name: 'Moinho', cost: { lenha: 30, pedra: 10, estrela: 1 }, lv: 5 },
};
// piscinas atrás da casa: tamanho em tiles, nível mínimo e custo
export const POOLS = [null,
  { name: 'Piscina simples', w: 4, h: 3, lv: 3, cost: { pedra: 20, tijolo: 10, cristal: 2 } },
  { name: 'Piscina redonda', w: 4, h: 4, lv: 4, cost: { pedra: 30, tijolo: 16, cristal: 4 } },
  { name: 'Lagoa natural', w: 5, h: 3, lv: 4, cost: { pedra: 24, lirio: 6, junco: 8 } },
  { name: 'Piscina com trampolim', w: 6, h: 3, lv: 6, cost: { tijolo: 24, cristal: 6, barraferro: 4 } },
  { name: 'Piscina de luxo com cascata', w: 7, h: 4, lv: 9, cost: { tijolo: 40, cristal: 12, estrela: 2, barraferro: 8 } },
];
export const PORCHES = ['Sem varanda', 'Varanda de madeira', 'Varanda com toldo', 'Varanda de pedra'];
export const PATHS = ['Sem caminho', 'Caminho de pedras', 'Caminho de tijolos', 'Caminho de flores'];
// retângulo (em tiles) da piscina: no fundo do lote, ao lado da casa (do lado que tiver mais espaço), sempre dentro do terreno
export const poolRect = (plot, level, style) => {
  const pd = POOLS[style]; if (!pd) return null; const p = PLOTS[plot], b = houseBody(plot, level), room = (x0, x1) => x1 - x0;
  const left = room(p.x + 2, b.x - 1), right = room(b.x + b.w + 1, p.x + CELL.w - 2), onLeft = left >= right, w = Math.min(pd.w, Math.max(3, onLeft ? left : right));
  return { x: onLeft ? Math.max(p.x + 2, b.x - 1 - w) : b.x + b.w + 1, y: p.y + 2, w, h: pd.h, style };
};
export const DEFAULT_FACADE = { wall: 0, roof: 0, door: 0, style: 0, chimney: 0, fence: 0, deco: [], sign: 1, pool: 0, porch: 0, path: 0, lights: 0 };
export const cleanFacade = (f, level = 1) => {
  const o = { ...DEFAULT_FACADE }, int = (v, n) => (Number.isInteger(v) && v >= 0 && v < n ? v : 0);
  o.wall = int(f?.wall, 16); o.roof = int(f?.roof, 16); o.door = int(f?.door, 16); if (level < 6) { if (o.wall > 7) o.wall = 0; if (o.roof > 7) o.roof = 0; if (o.door > 7) o.door = 0; }
  o.style = int(f?.style, 4); if (o.style >= 2 && level < 3) o.style = 0;
  o.chimney = f?.chimney && level >= 2 ? 1 : 0; o.fence = int(f?.fence, 4); if (o.fence === 2 && level < 2) o.fence = 0;
  o.sign = f?.sign === 0 ? 0 : 1;
  o.deco = [...new Set((Array.isArray(f?.deco) ? f.deco : []).filter(d => DECOS[d] && DECOS[d].lv <= level))].slice(0, Math.min(24, 4 + level));
  o.pool = int(f?.pool, POOLS.length); if (o.pool && POOLS[o.pool].lv > level) o.pool = 0;
  o.porch = int(f?.porch, 4); if (o.porch && level < 2) o.porch = 0; o.path = int(f?.path, 4); o.lights = f?.lights && level >= 2 ? 1 : 0;
  return o;
};

// ───── PNJs, pedidos, baús, corrida ─────
export const NPC_SPD = 1.5; // tiles por segundo
export const NPC_SPOTS = {"cuca":{"home":[34,28],"work":[34,27],"plaza":[67,58]},"bolota":{"home":[76,62],"work":[73,58],"plaza":[67,58]},"linus":{"home":[100,30],"work":[103,27],"plaza":[67,58]},"pao":{"home":[62,64],"work":[70,55],"plaza":[67,58]},"zeca":{"home":[64,66],"praca":[67,58],"costa":[150,50],"mata":[41,129]},"flora":{"home":[268,205],"work":[290,214],"plaza":[300,240]},"gil":{"home":[285,250],"work":[305,255],"plaza":[300,240]},"mare":{"home":[140,30],"work":[171,39],"plaza":[160,60]},"pedro":{"home":[150,215],"work":[190,240],"plaza":[171,224]},"neve":{"home":[280,130],"work":[299,149],"plaza":[288,138]},"areia":{"home":[160,130],"work":[190,150],"plaza":[170,140]},"nina":{"home":[20,310],"work":[40,330],"plaza":[30,320]},"teo":{"home":[150,310],"work":[170,330],"plaza":[160,320]},"bia":{"home":[56,66],"work":[62,52],"plaza":[67,58]},"lucas":{"home":[80,64],"work":[67,58],"plaza":[70,62]},"mira":{"home":[32,127],"work":[60,150],"plaza":[47,137]},"otto":{"home":[30,220],"work":[63,237],"plaza":[48,226]},"rita":{"home":[147,67],"work":[175,60],"plaza":[160,55]},"jade":{"home":[280,215],"work":[309,224],"plaza":[300,240]},"kiko":{"home":[140,300],"work":[180,320],"plaza":[160,320]},"cacau":{"home":[270,340],"work":[300,323],"plaza":[320,335]},"prado":{"home":[275,300],"work":[323,331],"plaza":[320,336]},"luna":{"home":[300,300],"work":[310,306],"plaza":[320,332]},"violeta":{"home":[345,300],"work":[320,347],"plaza":[322,334]}};
export const NPC_PATHS = {"cuca:home>work":[[34,28],[34,27]],"cuca:home>plaza":[[34,28],[66,53],[66,57],[67,58]],"cuca:plaza>work":[[67,58],[34,58],[34,27]],"bolota:home>work":[[76,62],[73,58]],"bolota:home>plaza":[[76,62],[67,58]],"bolota:plaza>work":[[67,58],[73,58]],"linus:home>work":[[100,30],[103,27]],"linus:home>plaza":[[100,30],[69,51],[69,57],[67,58]],"linus:plaza>work":[[67,58],[103,38],[103,27]],"pao:home>work":[[62,64],[70,61],[70,55]],"pao:home>plaza":[[62,64],[67,62],[67,58]],"pao:plaza>work":[[67,58],[70,56],[70,55]],"zeca:home>praca":[[64,66],[67,61],[67,58]],"zeca:home>mata":[[64,66],[56,118],[41,129]],"zeca:costa>home":[[150,50],[66,50],[66,58],[64,59],[64,66]],"zeca:costa>praca":[[150,50],[69,50],[69,57],[67,58]],"zeca:costa>mata":[[150,50],[59,50],[59,98],[56,118],[41,129]],"zeca:mata>praca":[[41,129],[62,114],[62,101],[67,60],[67,58]],"flora:home>work":[[268,205],[289,212],[290,214]],"flora:home>plaza":[[268,205],[300,236],[300,240]],"flora:plaza>work":[[300,240],[291,218],[291,215],[290,214]],"gil:home>work":[[285,250],[283,254],[283,255],[295,259],[304,259],[304,257],[305,255]],"gil:home>plaza":[[285,250],[290,244],[300,240]],"gil:plaza>work":[[300,240],[294,248],[294,259],[304,259],[304,257],[305,255]],"mare:home>work":[[140,30],[165,30],[165,31],[171,39]],"mare:home>plaza":[[140,30],[158,30],[158,41],[160,60]],"mare:plaza>work":[[160,60],[171,39]],"pedro:home>work":[[150,215],[160,217],[160,218],[190,237],[190,240]],"pedro:home>plaza":[[150,215],[160,217],[160,218],[171,224]],"pedro:plaza>work":[[171,224],[190,240]],"neve:home>work":[[280,130],[292,138],[292,141],[298,145],[298,148],[299,149]],"neve:home>plaza":[[280,130],[288,138]],"neve:plaza>work":[[288,138],[298,145],[298,148],[299,149]],"areia:home>work":[[160,130],[181,134],[182,142],[190,150]],"areia:home>plaza":[[160,130],[170,140]],"areia:plaza>work":[[170,140],[190,145],[190,150]],"nina:home>work":[[20,310],[40,330]],"nina:home>plaza":[[20,310],[30,320]],"nina:plaza>work":[[30,320],[40,330]],"teo:home>work":[[150,310],[170,330]],"teo:home>plaza":[[150,310],[160,320]],"teo:plaza>work":[[160,320],[170,330]],"bia:home>work":[[56,66],[61,53],[62,52]],"bia:home>plaza":[[56,66],[67,62],[67,58]],"bia:plaza>work":[[67,58],[66,56],[66,53],[62,52]],"lucas:home>work":[[80,64],[67,58]],"lucas:home>plaza":[[80,64],[70,62]],"lucas:plaza>work":[[70,62],[67,58]],"mira:home>work":[[32,127],[36,124],[60,126],[60,150]],"mira:home>plaza":[[32,127],[36,124],[47,124],[47,137]],"mira:plaza>work":[[47,137],[60,146],[60,150]],"otto:home>work":[[30,220],[65,222],[65,232],[63,237]],"otto:home>plaza":[[30,220],[48,226]],"otto:plaza>work":[[48,226],[51,222],[65,222],[65,232],[63,237]],"rita:home>work":[[147,67],[175,60]],"rita:home>plaza":[[147,67],[160,55]],"rita:plaza>work":[[160,55],[175,60]],"jade:home>work":[[280,215],[308,215],[308,221],[309,224]],"jade:home>plaza":[[280,215],[300,215],[300,240]],"jade:plaza>work":[[300,240],[309,224]],"kiko:home>work":[[140,300],[180,317],[180,320]],"kiko:home>plaza":[[140,300],[160,320]],"kiko:plaza>work":[[160,320],[180,320]],"cacau:home>work":[[270,340],[300,323]],"cacau:home>plaza":[[270,340],[320,335]],"cacau:plaza>work":[[320,335],[300,323]],"prado:home>work":[[275,300],[322,321],[322,330],[323,331]],"prado:home>plaza":[[275,300],[317,322],[317,326],[320,336]],"prado:plaza>work":[[320,336],[323,331]],"luna:home>work":[[300,300],[310,306]],"luna:home>plaza":[[300,300],[320,332]],"luna:plaza>work":[[320,332],[310,309],[310,306]],"violeta:home>work":[[345,300],[320,344],[320,347]],"violeta:home>plaza":[[345,300],[322,322],[322,334]],"violeta:plaza>work":[[322,334],[320,347]]};
const SCH = {"work":[[0,"home","dorme"],[6.5,"work","trabalha"],[12,"plaza","come"],[13.5,"work","trabalha"],[17.5,"plaza","passeia"],[20,"home","descansa"],[22,"home","dorme"]],"late":[[0,"home","dorme"],[8,"home","descansa"],[9,"work","trabalha"],[13,"plaza","come"],[14.5,"work","trabalha"],[18,"plaza","passeia"],[21,"home","descansa"],[23,"home","dorme"]],"early":[[0,"home","dorme"],[5,"work","trabalha"],[11,"plaza","come"],[12.5,"work","trabalha"],[16,"home","descansa"],[19,"plaza","passeia"],[21,"home","descansa"],[22,"home","dorme"]],"post":[[0,"home","dorme"],[6,"home","descansa"],[7,"praca","trabalha"],[10,"costa","trabalha"],[13,"praca","come"],[14,"mata","trabalha"],[17,"praca","passeia"],[19,"home","descansa"],[21,"home","dorme"]]};
export const NPCS = [
  { id: "cuca", name: "Dona Cuca", job: "Colhedora de cogumelos", x: 34, y: 27, hello: "Oi, pingo! A floresta anda cheia de cogumelos hoje.", lines: {"trabalha": "Estou separando os cogumelos mais bonitos.", "come": "Hora do lanche! Cogumelo assado, é claro.", "passeia": "Dando uma voltinha antes de escurecer.", "descansa": "Estou descansando os pés, pingo."}, sched: SCH.work },
  { id: "bolota", name: "Seu Bolota", job: "Lenhador", x: 73, y: 58, hello: "Boa! Quem trabalha constrói casa grande.", lines: {"trabalha": "Machado afiado, lenha empilhada!", "come": "Parei pra comer. Barriga vazia não corta lenha.", "passeia": "Tomando um ar na praça.", "descansa": "Hoje cortei lenha pra dois dias."}, sched: SCH.work },
  { id: "linus", name: "Vovô Linus", job: "Pescador", x: 103, y: 27, hello: "Shhh... o peixe está ouvindo.", lines: {"trabalha": "Shhh! Quase fisguei um grandão.", "come": "Peixe assado no almoço, sempre.", "passeia": "Vim contar histórias de pescador.", "descansa": "Amanhã eu pego o maior de todos."}, sched: SCH.early },
  { id: "pao", name: "Tia Pão", job: "Padeira", x: 70, y: 55, hello: "Chegou na hora: o pão está quentinho!", lines: {"trabalha": "Sovando a massa desde as cinco da manhã.", "come": "Provando o pão do dia, claro.", "passeia": "Passeio de fim de tarde. Quer um pãozinho?", "descansa": "Fui dormir cedo e acordo mais cedo ainda."}, sched: SCH.early },
  { id: "zeca", name: "Zeca Carteiro", job: "Carteiro", x: 67, y: 58, hello: "Tenho cartas para meio mundo! Passo por aqui todo dia.", lines: {"trabalha": "Entregando cartas pela estrada. Tchau!", "anda": "Não posso parar, tem carta esperando!", "come": "Almoço rápido na praça, depois sigo.", "passeia": "Última volta do dia pela praça.", "descansa": "Meus pés estão cansados de tanta estrada."}, sched: SCH.post },
  { id: "flora", name: "Dona Flora", job: "Florista", x: 290, y: 214, hello: "As flores dos Campos são as mais cheirosas!", lines: {"trabalha": "Arrumando buquês para o fim de semana.", "come": "Salada de flores? Brincadeira, só pão.", "passeia": "Passeando entre as plantações.", "descansa": "Regando o vaso da janela."}, sched: SCH.late },
  { id: "gil", name: "Mestre Gil", job: "Fazendeiro", x: 305, y: 255, hello: "Quem planta com carinho colhe com orgulho.", lines: {"trabalha": "Cuidando dos canteiros. Não esqueça de regar!", "come": "Almoço de fazendeiro: cenoura e tomate.", "passeia": "Olhando se o céu vai dar chuva.", "descansa": "Fim de dia. As plantas agradecem."}, sched: SCH.early },
  { id: "mare", name: "Capitã Maré", job: "Pescadora do mar", x: 171, y: 39, hello: "Já viu o mar de perto? Ele conta segredos.", lines: {"trabalha": "Ajeitando a rede para a próxima maré.", "come": "Sopa de peixe, receita da família.", "passeia": "Dou uma volta antes do pôr do sol.", "descansa": "O barulho das ondas me embala."}, sched: SCH.work },
  { id: "pedro", name: "Pedro Pedra", job: "Minerador", x: 190, y: 240, hello: "Minério bom é aquele que a gente suou para achar.", lines: {"trabalha": "Bate-bate na rocha, o dia todo.", "come": "Pausa pra um lanchinho de mina.", "passeia": "Estico as pernas antes de dormir.", "descansa": "Hoje achei um cristal bonito!"}, sched: SCH.early },
  { id: "neve", name: "Vovó Neve", job: "Tecelã", x: 299, y: 149, hello: "Tricoto para o frio que nunca vai embora.", lines: {"trabalha": "Mais um cachecol para o inverno eterno.", "come": "Chá quente e biscoito: perfeito.", "passeia": "Um passeio devagarinho na neve.", "descansa": "Cobertor, chá e tricô."}, sched: SCH.late },
  { id: "areia", name: "Beto Areia", job: "Caravaneiro", x: 190, y: 150, hello: "O deserto ensina paciência, amigo.", lines: {"trabalha": "Contando os camelos... digo, os cactos.", "come": "Almoço na sombra, claro.", "passeia": "O sol baixou, hora de caminhar.", "descansa": "As estrelas do deserto são lindas."}, sched: SCH.work },
  { id: "nina", name: "Nina Jardineira", job: "Jardineira", x: 40, y: 330, hello: "O bairro fica lindo com cada flor que a gente planta.", lines: {"trabalha": "Podando as roseiras da rua.", "come": "Piquenique na praça do bairro.", "passeia": "Passeio pra ver como as flores estão.", "descansa": "Cheiro de jasmim em casa."}, sched: SCH.late },
  { id: "teo", name: "Teo Sapateiro", job: "Sapateiro", x: 170, y: 330, hello: "Sapato bom dura uma vida. Quer um par?", lines: {"trabalha": "Costurando um par de botas novas.", "come": "Hora do almoço, deixa as botas pra depois.", "passeia": "Dando uma volta de fim de tarde.", "descansa": "Meus dedos doem de tanta costura."}, sched: SCH.late },
  { id: "bia", name: "Professora Bia", job: "Professora", x: 62, y: 52, hello: "Aprender é a melhor aventura de todas!", lines: {"trabalha": "Preparando a aula de amanhã.", "come": "Lanche! Aprendo melhor de barriga cheia.", "passeia": "Passeio com um caderno na mão.", "descansa": "Lendo um livro antes de dormir."}, sched: SCH.late },
  { id: "lucas", name: "Guarda Lucas", job: "Guarda da vila", x: 67, y: 58, hello: "Tudo calmo por aqui. Do jeito que eu gosto.", lines: {"trabalha": "Fazendo a ronda. Nenhum perigo à vista.", "come": "Até guarda precisa comer.", "passeia": "Ronda da tarde pela praça.", "descansa": "Fim do turno. Boa noite, vila."}, sched: SCH.work },
  { id: "mira", name: "Mira Caçadora", job: "Exploradora da mata", x: 60, y: 150, hello: "A mata é cheia de pegadas. Aprendi a lê-las.", lines: {"trabalha": "Seguindo pegadas na mata fechada.", "come": "Lanche de frutinhas do mato.", "passeia": "Voltando de uma trilha.", "descansa": "Amanhã tem trilha nova."}, sched: SCH.early },
  { id: "otto", name: "Otto Alquimista", job: "Alquimista do pântano", x: 63, y: 237, hello: "Lodo, junco e uma pitada de paciência: poção!", lines: {"trabalha": "Misturando lodo com junco. Cheiro forte!", "come": "Sopa... de uma receita que não pergunte.", "passeia": "Procurando ingredientes na névoa.", "descansa": "A poção ferve sozinha, por sorte."}, sched: SCH.late },
  { id: "rita", name: "Rita Vendedora", job: "Vendedora", x: 175, y: 60, hello: "Conchas, pérolas, tudo da Costa Dourada!", lines: {"trabalha": "Arrumando a banquinha de conchas.", "come": "Peixe frito na beira da praia.", "passeia": "Vendendo conchas pela areia.", "descansa": "O dia rendeu, que ótimo."}, sched: SCH.late },
  { id: "jade", name: "Jade Ceramista", job: "Ceramista", x: 309, y: 224, hello: "Cada pote tem uma história. O barro lembra tudo.", lines: {"trabalha": "Moldando um jarro de barro vermelho.", "come": "Lanche de oleiro: pão e geleia.", "passeia": "Procurando barro bom pelos campos.", "descansa": "Os potes secam enquanto eu descanso."}, sched: SCH.work },
  { id: "kiko", name: "Kiko Músico", job: "Músico", x: 180, y: 320, hello: "Quer ouvir uma musiquinha? Prometo que é desafinada!", lines: {"trabalha": "Ensaiando uma canção nova.", "come": "Almoço! Cantar dá fome.", "passeia": "Tocando um violão pela rua.", "descansa": "Compondo uma música de ninar."}, sched: SCH.late },
  { id: "cacau", name: "Dona Cacau", job: "Dona do café", x: 300, y: 323, hello: "Entra, pingo! O café da Aurora é o mais cheiroso da cidade.", lines: {"trabalha": "Passando café fresquinho no balcão.", "come": "Hora do pão de queijo da casa!", "passeia": "Respirando um pouco de ar da praça.", "descansa": "Fechei o café. Hoje vendi até a última xícara."}, sched: SCH.late },
  { id: "prado", name: "Sr. Prado", job: "Atendente do Mural", x: 323, y: 331, hello: "Procurando serviço? O Mural tem vaga nova todo dia.", lines: {"trabalha": "Colando as vagas de hoje no Mural.", "come": "Pausa pro almoço. As vagas esperam.", "passeia": "Conferindo se alguém levou as entregas.", "descansa": "Mural arrumado. Até amanhã, trabalhador."}, sched: SCH.work },
  { id: "luna", name: "Luna Guia", job: "Guia da cidade", x: 310, y: 306, hello: "Bem-vindo à Aurora! Lojas na praça, vagas no Mural.", lines: {"trabalha": "Mostrando a cidade para os visitantes.", "come": "Lanche rápido entre um passeio e outro.", "passeia": "Dando a volta pela praça. Quer um mapa?", "descansa": "Hoje guiei gente de seis regiões!"}, sched: SCH.late },
  { id: "violeta", name: "Violeta Cantora", job: "Cantora de rua", x: 320, y: 347, hello: "Quer ouvir uma canção? A praça é o meu palco.", lines: {"trabalha": "Cantando na praça. Joga uma bolota no chapéu?", "come": "Lanche de artista: chá com mel.", "passeia": "Procurando inspiração pela cidade.", "descansa": "Ensaiando baixinho pra não acordar a vizinhança."}, sched: SCH.late },
];
// onde o morador está numa hora do dia (0–24): ele anda de verdade entre os pontos do dia, a pé, pelos caminhos livres do mapa
export const npcAt = (n, hr) => {
  const sc = n.sched, t = (((hr % 24) + 24) % 24) * 3600; let i = 0; for (let k = 0; k < sc.length; k++) if (sc[k][0] * 3600 <= t) i = k;
  const cur = sc[i], prev = sc[(i + sc.length - 1) % sc.length], sp = NPC_SPOTS[n.id], to = sp[cur[1]], from = sp[prev[1]];
  const stay = { x: to[0], y: to[1], f: 1, act: cur[2], moving: false, hidden: cur[2] === 'dorme' && cur[1] === 'home' };
  if (cur[1] === prev[1]) return stay;
  let key = n.id + ':' + prev[1] + '>' + cur[1], rev = false; let path = NPC_PATHS[key]; if (!path) { key = n.id + ':' + cur[1] + '>' + prev[1]; path = NPC_PATHS[key]; rev = true; } if (!path) return stay;
  const pts = rev ? [...path].reverse() : path; let L = 0; for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
  let el = t - (cur[0] * 3600) + (cur[0] === 0 && prev[0] > cur[0] ? 0 : 0); if (el < 0) el += 86400; const d = el * NPC_SPD; if (d >= L) return stay;
  let run = 0; for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k], s = Math.hypot(b[0] - a[0], b[1] - a[1]); if (run + s >= d) { const u = (d - run) / (s || 1); return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, f: b[0] >= a[0] ? 1 : -1, act: 'anda', moving: true, hidden: false }; } run += s; }
  return stay;
};
// hora do mundo para os moradores: a hora forçada pela administração, ou a hora de Brasília
export const npcHour = (ms, ovHour) => (ovHour != null ? ovHour : (((ms - 3 * 3600e3) % 864e5) + 864e5) % 864e5 / 3600e3);
const ORDERS = {
  cuca: [{ need: { cogumelo: 6 }, give: { cristal: 1, fruta: 3 } }, { need: { fruta: 8 }, give: { cristal: 1, flor: 4 } }, { need: { cogumelo: 4, fruta: 4 }, give: { cristal: 2 } }],
  bolota: [{ need: { lenha: 12 }, give: { pedra: 6, flor: 2 } }, { need: { pedra: 10 }, give: { lenha: 10, cristal: 1 } }, { need: { lenha: 8, pedra: 6 }, give: { cristal: 2 } }],
  linus: [{ need: { peixe: 3 }, give: { flor: 5, cristal: 1 } }, { need: { peixe: 2, flor: 4 }, give: { cristal: 1, lenha: 6 } }, { need: { peixe: 5 }, give: { cristal: 2, estrela: 1 } }],
};
// pedidos do dia dos moradores novos (três por morador, um por dia em rodízio)
Object.assign(ORDERS, {
  pao: [{ need: { trigo: 6 }, give: { pao: 2, flor: 2 } }, { need: { ovo: 3, trigo: 3 }, give: { torta: 1, cristal: 1 } }, { need: { mel: 2 }, give: { pao: 3, cristal: 1 } }],
  zeca: [{ need: { flor: 4 }, give: { cristal: 1, fruta: 3 } }, { need: { lenha: 6 }, give: { pedra: 4, flor: 2 } }, { need: { fruta: 6 }, give: { cristal: 1, estrela: 1 } }],
  flora: [{ need: { flor: 8 }, give: { cristal: 1, mel: 2 } }, { need: { lirio: 3 }, give: { cristal: 2 } }, { need: { flor: 5, fruta: 3 }, give: { cristal: 1, semente: 3 } }],
  gil: [{ need: { trigo: 8 }, give: { semente: 4, cenoura: 2 } }, { need: { tomate: 3 }, give: { cristal: 1, morango: 2 } }, { need: { cenoura: 4, abobora: 1 }, give: { cristal: 2 } }],
  mare: [{ need: { peixe: 4 }, give: { concha: 3, cristal: 1 } }, { need: { concha: 5 }, give: { perola: 1, flor: 3 } }, { need: { sardinha: 3 }, give: { cristal: 1, corda: 2 } }],
  pedro: [{ need: { pedra: 14 }, give: { ferro: 3, lenha: 4 } }, { need: { carvao: 5 }, give: { cristal: 1, tocha: 2 } }, { need: { ferro: 4 }, give: { cristal: 2 } }],
  neve: [{ need: { lenha: 6, flor: 2 }, give: { cha: 2, cristal: 1 } }, { need: { gelo: 4 }, give: { cristal: 1, estrela: 1 } }, { need: { corda: 3 }, give: { cristal: 2 } }],
  areia: [{ need: { cacto: 5 }, give: { suco: 2, cristal: 1 } }, { need: { osso: 3 }, give: { cristal: 2 } }, { need: { ambar: 2 }, give: { estrela: 1, flor: 3 } }],
  nina: [{ need: { flor: 6 }, give: { semente: 4, mel: 1 } }, { need: { semente: 4 }, give: { flor: 6, cristal: 1 } }, { need: { fruta: 5, flor: 3 }, give: { cristal: 2 } }],
  teo: [{ need: { corda: 3, tabua: 2 }, give: { cristal: 1, fruta: 3 } }, { need: { tabua: 4 }, give: { cristal: 1, pedra: 5 } }, { need: { corda: 5 }, give: { cristal: 2 } }],
  bia: [{ need: { flor: 3, fruta: 3 }, give: { cristal: 1, mel: 1 } }, { need: { peixe: 2, cogumelo: 2 }, give: { cristal: 1, flor: 4 } }, { need: { pao: 2 }, give: { cristal: 2 } }],
  lucas: [{ need: { lenha: 8 }, give: { tocha: 2, cristal: 1 } }, { need: { pedra: 8 }, give: { cristal: 1, ferro: 1 } }, { need: { tocha: 2 }, give: { cristal: 2 } }],
  mira: [{ need: { cogumelo: 6, fruta: 4 }, give: { cristal: 1, corda: 2 } }, { need: { pinha: 5 }, give: { cristal: 1, mel: 2 } }, { need: { cogumelo: 8 }, give: { cristal: 2 } }],
  otto: [{ need: { lodo: 4, junco: 4 }, give: { cristal: 2 } }, { need: { lirio: 2 }, give: { cristal: 1, estrela: 1 } }, { need: { cogumelo: 5, lodo: 3 }, give: { cristal: 2, flor: 2 } }],
  rita: [{ need: { concha: 6 }, give: { cristal: 1, coco: 2 } }, { need: { coco: 3 }, give: { cristal: 1, perola: 1 } }, { need: { perola: 1 }, give: { cristal: 2, estrela: 1 } }],
  jade: [{ need: { pedra: 8, lodo: 2 }, give: { tijolo: 3, cristal: 1 } }, { need: { tijolo: 4 }, give: { cristal: 2 } }, { need: { pedra: 10 }, give: { cristal: 1, tijolo: 2 } }],
  kiko: [{ need: { junco: 5 }, give: { cristal: 1, flor: 3 } }, { need: { tabua: 3 }, give: { cristal: 1, estrela: 1 } }, { need: { corda: 3, flor: 3 }, give: { cristal: 2 } }],
});
export const NPC_LOOK = {
  cuca: { skin: "skin-rose", appearance: {"eyes": "olhos-ovais", "cheeks": "bochecha-sempre", "tip": "ponta-flor"}, wear: {"head": "x-mushroom-vermelho", "neck": "x-bandana-vermelha"} },
  bolota: { skin: "skin-chocolate", appearance: {}, wear: {"head": "x-straw-palha", "face": "x-mustache-classico", "hand": "x-hammer-guerra"} },
  linus: { skin: "skin-gelo", appearance: {"eyes": "olhos-sonolentos"}, wear: {"head": "x-beret-verde", "face": "x-beard-branca", "hand": "x-telescope-latao"} },
  pao: { skin: "skin-pessego", appearance: {"cheeks": "bochecha-sempre"}, wear: {"head": "chef", "neck": "lenco"} },
  zeca: { skin: "skin-cyan", appearance: {}, wear: {"head": "bone", "neck": "gravata"} },
  flora: { skin: "skin-lavanda", appearance: {}, wear: {"head": "flor-cabeca", "hand": "flor-mao"} },
  gil: { skin: "skin-lima", appearance: {}, wear: {"head": "cowboy", "face": "bigode"} },
  mare: { skin: "skin-turquesa", appearance: {}, wear: {"head": "bone", "neck": "cachecol"} },
  pedro: { skin: "skin-grafite", appearance: {}, wear: {"head": "gorro", "face": "bigode"} },
  neve: { skin: "skin-gelo", appearance: {}, wear: {"head": "gorro", "neck": "cachecol"} },
  areia: { skin: "skin-laranja", appearance: {}, wear: {"head": "cowboy", "neck": "lenco"} },
  nina: { skin: "skin-mint", appearance: {}, wear: {"head": "laco", "hand": "flor-mao"} },
  teo: { skin: "skin-chocolate", appearance: {}, wear: {"head": "bone", "face": "oculos-redondo"} },
  bia: { skin: "skin-rose", appearance: {}, wear: {"head": "laco", "face": "oculos-redondo", "neck": "perolas"} },
  lucas: { skin: "skin-azul", appearance: {}, wear: {"head": "cartola", "face": "bigode"} },
  mira: { skin: "skin-lima", appearance: {}, wear: {"head": "bone", "neck": "lenco"} },
  otto: { skin: "skin-violet", appearance: {}, wear: {"head": "bruxa", "face": "oculos-sol"} },
  rita: { skin: "skin-pessego", appearance: {}, wear: {"head": "laco", "neck": "perolas"} },
  jade: { skin: "skin-vermelho", appearance: {}, wear: {"head": "gorro", "neck": "lenco"} },
  kiko: { skin: "skin-gold", appearance: {}, wear: {"head": "bone", "face": "oculos-sol"} },
  cacau: { skin: "skin-rose", appearance: {}, wear: {"head": "chef", "neck": "lenco"} },
  prado: { skin: "skin-pessego", appearance: {}, wear: {"head": "bone", "neck": "gravata"} },
  luna: { skin: "skin-lavanda", appearance: {}, wear: {"head": "flor-cabeca", "hand": "flor-mao"} },
  violeta: { skin: "skin-turquesa", appearance: {}, wear: {"head": "cowboy", "face": "oculos-sol"} },
};
export const dayIndex = (t = Date.now()) => Math.floor((t - 3 * 3600e3) / 864e5); // vira às 03:00 UTC (meia-noite no Brasil)
Object.assign(ORDERS, {
  cacau: [{ need: { cenoura: 3 }, give: { cristal: 1, fruta: 2 } }, { need: { flor: 3 }, give: { cristal: 1 } }],
  prado: [{ need: { tabua: 3 }, give: { cristal: 1 } }, { need: { corda: 2 }, give: { flor: 3 } }],
  luna: [{ need: { flor: 4 }, give: { estrela: 1 } }, { need: { junco: 4 }, give: { cristal: 1 } }],
  violeta: [{ need: { junco: 5 }, give: { cristal: 1, flor: 2 } }, { need: { corda: 3 }, give: { estrela: 1 } }],
});
export const orderFor = (npc, day = dayIndex()) => { const l = ORDERS[npc]; return l ? l[((day % l.length) + l.length) % l.length] : null; };
export const CHESTS = [
  { id: 'labirinto', name: 'Baú do labirinto', give: { cristal: 2, fruta: 4 } }, { id: 'ruinas', name: 'Baú das ruínas', give: { cristal: 3, pedra: 8 } },
  { id: 'ilha', name: 'Baú da ilhota', give: { estrela: 1, flor: 6 } }, { id: 'pico', name: 'Baú do pico', give: { pedra: 12, cristal: 2 } },
  { id: 'gruta', name: 'Baú da gruta', give: { estrela: 1, cristal: 2 } },
  { id: 'costa', name: 'Baú da ilhota dourada', give: { perola: 1, concha: 6, coco: 3 } }, { id: 'ilhas', name: 'Baú do tesouro das ilhotas', give: { estrela: 1, perola: 2, concha: 4 } },
  { id: 'mata', name: 'Baú da clareira antiga', give: { tora: 4, mel: 3, cristal: 2 } }, { id: 'deserto', name: 'Baú do templo do sol', give: { ambar: 3, osso: 4, estrela: 1 } },
  { id: 'neve', name: 'Baú da cabana de gelo', give: { gelo: 5, bagaazul: 6, cristal: 2 } }, { id: 'pantano', name: 'Baú da palafita', give: { lirio: 5, lodo: 6, perola: 1 } },
  { id: 'serra', name: 'Baú do pico da serra', give: { ferro: 6, cobre: 4, cristal: 3 } }, { id: 'campos', name: 'Baú do palheiro', give: { trigo: 8, semente: 6, mel: 2 } },
];
export const FISH_LOOT = [['peixe', 1, .72], ['peixe', 2, .2], ['cristal', 1, .06], ['estrela', 1, .02]];

// ───── geração do mapa ─────
// O mundo tem 3×3 regiões de 128×96 quadradinhos. A Vila (região 0) é desenhada à mão; as outras oito nascem de uma
// semente própria (sempre iguais) e só são montadas quando alguém chega perto — o navegador não monta tudo de uma vez.
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const sm = t => t * t * (3 - 2 * t);
function vnoise(x, y, s) { const ix = Math.floor(x), iy = Math.floor(y), fx = sm(x - ix), fy = sm(y - iy), a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; }
const fbm = (x, y, s, sc = .1) => vnoise(x * sc, y * sc, s) * .65 + vnoise(x * sc * 2.1 + 9, y * sc * 2.1 + 5, s + 17) * .35;

export const RW = 128, RH = 96, NRX = 7, NRY = 10, NREG = 51;
// posição (coluna, linha) de cada região na grade. As 12 primeiras são as de sempre (grade antiga 3×4, mesmos números e mesmo lugar);
// 12–24 são o mar aberto, as ilhas e as terras do sul; 25–39 são as cavernas (camada de baixo, linhas 6–8); 40 são os interiores.
export const REG_POS = [...Array.from({ length: 12 }, (_, i) => [i % 3, Math.floor(i / 3)]),
  [3, 0], [4, 0], [3, 1], [4, 1], [3, 2], [4, 2], [3, 3], [4, 3], [0, 4], [1, 4], [2, 4], [3, 4], [4, 4],
  ...Array.from({ length: 15 }, (_, i) => [i % 5, 6 + Math.floor(i / 5)]), [0, 9],
  // 41–50: o Oceano Sem Fim (duas colunas de mar vazio) e, no extremo leste, a Ilha dos Girassóis (49 e 50)
  [5, 0], [5, 1], [5, 2], [5, 3], [5, 4], [6, 0], [6, 1], [6, 2], [6, 3], [6, 4]];
const RGRID = new Int16Array(NRX * NRY).fill(-1); REG_POS.forEach(([x, y], i) => { RGRID[y * NRX + x] = i; });
export const regOrigin = i => ({ x: REG_POS[i][0] * RW, y: REG_POS[i][1] * RH });
export const REGIONS = [
  { id: 'vila', name: 'Vila Pingo', sub: 'A vila, a floresta, a montanha e o lago', tree: 'v', col: '#6cbb55' },
  { id: 'costa', name: 'Costa Dourada', sub: 'Praia, palmeiras e pescaria', tree: 'palm', col: '#f0dca0' },
  { id: 'mar', name: 'Mar das Ilhotas', sub: 'Ilhas ligadas por pontes', tree: 'palm', col: '#3f9be0' },
  { id: 'mata', name: 'Mata Fechada', sub: 'Floresta antiga, cogumelos e mel', tree: 'dark', col: '#36803f' },
  { id: 'deserto', name: 'Deserto do Sol', sub: 'Dunas, oásis e um templo antigo', tree: 'cactus', col: '#e8b97a' },
  { id: 'neve', name: 'Picos Gelados', sub: 'Neve, lago congelado e pinheiros', tree: 'snow', col: '#e6f0fb' },
  { id: 'pantano', name: 'Pântano Brumoso', sub: 'Passarelas sobre lama e lírios', tree: 'swamp', col: '#5c6b3f' },
  { id: 'serra', name: 'Serra das Cavernas', sub: 'Minérios e bocas de caverna', tree: 'dark', col: '#8b90a4' },
  { id: 'campos', name: 'Campos do Leste', sub: 'Pomares, trigais e girassóis', tree: 'autumn', col: '#c9d35a' },
  { id: 'jardim', name: 'Bairro Jardim', sub: 'Ruas arborizadas e casas dos Pingos', tree: 'v', col: '#7fd36a' },
  { id: 'colina', name: 'Bairro Colina', sub: 'Mais casas, mais espaço para crescer', tree: 'v', col: '#8cc66a' },
  { id: 'aurora', name: 'Cidade Aurora', sub: 'A cidade grande, bem longe da vila', tree: 'v', col: '#f2c46b' },
];
export const regionIdx = (tx, ty) => (tx < 0 || ty < 0 || tx >= MW || ty >= MH ? -1 : RGRID[Math.floor(ty / RH) * NRX + Math.floor(tx / RW)]);
export const layerOf = i => REGIONS[i]?.layer || 'surface'; // surface, sea, cave, room
export const layerAt = (tx, ty) => layerOf(regionIdx(tx, ty));
const GATE_V = (rx, ry) => (ry === 3 ? 44 : rx === 0 && ry === 0 ? 48 : 28 + Math.floor(hash(rx, ry, 501) * 40)); // y da passagem entre (rx,ry) e (rx+1,ry)
const GATE_H = (rx, ry) => (ry === 2 || (rx === 0 && ry === 0) ? 62 : 30 + Math.floor(hash(rx, ry, 502) * 68)); // x da passagem entre (rx,ry) e (rx,ry+1)
// passagens novas (a, b, posição): b fica a leste ou ao sul de a. As 12 regiões antigas mantêm as passagens de sempre (grade 3×4).
const LINKS = [[9, 20, 62], [10, 21, 62], [11, 22, 62], [11, 18, 45], [18, 23, 47], [20, 21, 50], [21, 22, 40], [22, 23, 56]];
for (let i = 25; i < 40; i++) { const [x, y] = REG_POS[i]; if (x < 4) LINKS.push([i, i + 1, 18 + Math.floor(hash(x, y, 503) * 60)]); if (y < 8) LINKS.push([i, i + 5, 20 + Math.floor(hash(x, y, 504) * 88)]); }
export function gatesOf(idx) {
  const o = [];
  if (idx < 12) { const OX3 = 3, OY4 = 4, rx = idx % OX3, ry = Math.floor(idx / OX3);
    if (rx < OX3 - 1) o.push({ side: 'e', pos: GATE_V(rx, ry), to: idx + 1 });
    if (rx > 0) o.push({ side: 'w', pos: GATE_V(rx - 1, ry), to: idx - 1 });
    if (ry < OY4 - 1) o.push({ side: 's', pos: GATE_H(rx, ry), to: idx + OX3 });
    if (ry > 0) o.push({ side: 'n', pos: GATE_H(rx, ry - 1), to: idx - OX3 }); }
  for (const [a, b, pos] of LINKS) { if (a !== idx && b !== idx) continue; const east = REG_POS[a][1] === REG_POS[b][1]; if (a === idx) o.push({ side: east ? 'e' : 's', pos, to: b }); else o.push({ side: east ? 'w' : 'n', pos, to: a }); }
  return o;
}

let built = null;
export function buildWorld() {
  if (built) return built;
  const g = new Uint8Array(MW * MH), world = {
    g, nodes: [], chests: [], props: [], gen: new Uint8Array(NREG), solidNodes: new Map(), solidProps: new Set(), nodeMap: new Map(), buckets: new Map(), pois: [],
    race: { start: { x: 66, y: 52 }, cps: [{ x: 62, y: 40 }, { x: 62, y: 28 }, { x: 62, y: 20 }, { x: 50, y: 17 }, { x: 52, y: 12 }, { x: 63, y: 9 }], minMs: 6500 },
    at: (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH ? T.TR : world.gen[regionIdx(x, y)] ? g[y * MW + x] : T.TR),
    ensure(i) { if (i >= 0 && i < NREG && !world.gen[i]) { world.gen[i] = 1; (i === 0 ? genVillage : genRegion)(world, i); } return world.gen[i] === 1; },
    warps: new Map(), // id → prop de passagem (entrada de caverna, porta de interior)
    // gera as regiões que ficam a menos de `m` quadradinhos de (tx,ty); devolve as que acabou de montar
    ensureNear(tx, ty, m = 40) { const out = []; for (const [dx, dy] of [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m], [m, m], [-m, m], [m, -m], [-m, -m]]) { const i = regionIdx(tx + dx, ty + dy); if (i >= 0 && !world.gen[i]) { world.ensure(i); out.push(i); } } return out; },
    node: id => world.nodeMap.get(Number(id)),
    nodesIn(x0, y0, x1, y1, out = []) { for (let by = Math.max(0, y0 >> 4); by <= Math.min(MH - 1, y1) >> 4; by++) for (let bx = Math.max(0, x0 >> 4); bx <= Math.min(MW - 1, x1) >> 4; bx++) { const b = world.buckets.get(by * 64 + bx); if (b) for (const n of b) if (n.x >= x0 && n.x <= x1 && n.y >= y0 && n.y <= y1) out.push(n); } return out; },
    addNodes(list) { for (const n of list) { world.nodes.push(n); world.nodeMap.set(n.id, n); const k = (n.y >> 4) * 64 + (n.x >> 4); let b = world.buckets.get(k); if (!b) world.buckets.set(k, b = []); b.push(n); if (NODE[n.type].solid) world.solidNodes.set(n.y * MW + n.x, n.id); } },
    addProps(list) { for (const p of list) { world.props.push(p); if (p.warp) world.warps.set(p.warp, p); if (p.solid) for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) world.solidProps.add((p.y + j) * MW + p.x + i); } },
  };
  built = world; world.ensure(0);
  return world;
}

function genVillage(world) {
  const g = world.g, rnd = rng(20261117);
  const at = (x, y) => (x < 0 || y < 0 || x >= RW || y >= RH ? T.TR : g[y * MW + x]);
  const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < RW && y < RH) g[y * MW + x] = v; };
  const rect = (x, y, w, h, v) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, v); };
  const ell = (cx, cy, rx, ry, v, only) => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 && (!only || only.includes(at(x, y)))) set(x, y, v); };
  const line = (x0, y0, x1, y1, w, v) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); rect(x - (w >> 1), y - (w >> 1), w, w, v); } };
  const scatter = (x, y, w, h, v, p, only = [T.G]) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (only.includes(at(i, j)) && rnd() < p) set(i, j, v); };
  const nodes = [];
  // Floresta (oeste): grama escura com muitas árvores
  rect(2, 2, 28, 92, T.D); scatter(2, 2, 28, 92, T.TR, .34, [T.D]);
  // Montanha (norte-centro): chão de pedra, rochas e penhascos
  rect(36, 2, 58, 26, T.M); scatter(36, 2, 58, 26, T.R, .1, [T.M]);
  // Lago (nordeste) com margem de areia
  ell(110, 14, 17, 11, T.S); ell(110, 14, 14, 8, T.W);
  // Vila e campo: já é grama. Rio entre floresta e vila
  line(31, 0, 32, 95, 3, T.W);
  // Beirada: árvores por todo o contorno
  rect(0, 0, RW, 2, T.TR); rect(0, RH - 2, RW, 2, T.TR); rect(0, 0, 2, RH, T.TR); rect(RW - 2, 0, 2, RH, T.TR);
  // Árvores soltas no campo/vila
  scatter(34, 29, 90, 2, T.TR, .0); scatter(34, 28, 92, 1, T.G, 0);
  scatter(34, 86, 92, 8, T.TR, .35); scatter(100, 30, 26, 64, T.TR, .0);
  // Ruas da Vila
  for (const y of [37, 47, 73, 83]) rect(32, y, 80, 2, T.P);
  rect(60, 27, 4, 63, T.P); rect(48, 49, 30, 15, T.Z);
  rect(110, 27, 2, 66, T.P); rect(104, 56, 8, 2, T.P);
  // Pontes sobre o rio
  rect(29, 56, 7, 3, T.B); rect(29, 78, 7, 3, T.B); rect(29, 36, 7, 3, T.B); rect(29, 38, 4, 1, T.P);
  // Caminho da praça até as ruínas (serpenteando na montanha)
  line(62, 26, 62, 20, 3, T.P); line(62, 20, 50, 20, 3, T.P); line(50, 20, 50, 14, 3, T.P); line(50, 14, 62, 11, 3, T.P);
  // Ruínas
  rect(56, 3, 14, 9, T.U); rect(56, 3, 14, 1, T.C); rect(56, 3, 1, 9, T.C); rect(69, 3, 1, 9, T.C);
  rect(62, 3, 2, 1, T.U); for (const [x, y] of [[58, 5], [67, 5], [58, 9], [67, 9]]) set(x, y, T.R);
  // Pico: plataforma no alto da montanha
  rect(76, 3, 10, 6, T.M); rect(76, 3, 10, 1, T.C); line(80, 9, 80, 20, 2, T.P); line(80, 20, 66, 20, 2, T.P);
  // Gruta (canto da montanha, oeste)
  rect(38, 3, 9, 6, T.M); rect(38, 3, 9, 1, T.C); rect(38, 3, 1, 6, T.C); line(44, 9, 44, 20, 2, T.P); line(44, 20, 50, 20, 2, T.P);
  // Caminho da vila até o lago, e doca
  line(62, 27, 62, 29, 2, T.P); line(111, 27, 111, 24, 2, T.P); rect(108, 22, 6, 2, T.S); rect(110, 12, 2, 12, T.B);
  ell(112, 10, 2, 2, T.S); set(111, 10, T.B);
  line(110, 12, 111, 10, 1, T.B);
  // Labirinto da floresta (recursive backtracker em células de 2 tiles)
  const mx = 4, my = 4, cw = 9, ch = 10;
  rect(mx, my, cw * 2 + 1, ch * 2 + 1, T.TR);
  const seen = new Set(), st = [[0, ch - 1]]; seen.add(`0,${ch - 1}`); set(mx + 1, my + 2 * (ch - 1) + 1, T.D);
  while (st.length) {
    const [cx, cy] = st[st.length - 1], opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => { const nx = cx + dx, ny = cy + dy; return nx >= 0 && ny >= 0 && nx < cw && ny < ch && !seen.has(`${nx},${ny}`); });
    if (!opts.length) { st.pop(); continue; }
    const [dx, dy] = opts[Math.floor(rnd() * opts.length)], nx = cx + dx, ny = cy + dy; seen.add(`${nx},${ny}`);
    set(mx + 2 * nx + 1, my + 2 * ny + 1, T.D); set(mx + 2 * cx + 1 + dx, my + 2 * cy + 1 + dy, T.D); st.push([nx, ny]);
  }
  set(mx + 2 * (cw - 1) + 1, my + 1, T.D);
  set(mx + 1, my + ch * 2, T.D); set(mx + 1, my + ch * 2 + 1, T.D); rect(mx, my + ch * 2 + 1, 3, 4, T.D); line(mx + 1, my + ch * 2 + 1, 28, 40, 2, T.D);
  // Clareiras na floresta (para coletar)
  for (const [cx, cy, r] of [[10, 34, 5], [20, 46, 5], [8, 56, 5], [20, 66, 6], [9, 78, 5], [21, 86, 4], [14, 44, 3]]) ell(cx, cy, r, r - 1, T.D);
  for (let i = 0; i < 6; i++) line(14 + i * 2, 27, 29, 40 + i * 6, 2, T.D); line(10, 34, 29, 38, 2, T.D); line(20, 66, 29, 79, 2, T.D); line(20, 46, 29, 57, 2, T.D);
  for (const y of [37, 57, 79]) rect(26, y, 4, 2, T.D);
  // Recursos
  const free = (x, y, ok = [T.G, T.D, T.M, T.S]) => ok.includes(at(x, y));
  const avoid = [[mx + 2 * (cw - 1) + 1, my + 1], [63, 7], [112, 10], [81, 5], [42, 5], [66, 52], ...NPCS.map(n => [n.x, n.y])];
  const place = (type, x, y) => { if (!free(x, y) || avoid.some(([ax, ay]) => Math.abs(ax - x) < 3 && Math.abs(ay - y) < 3)) return false; if (nodes.some(n => Math.abs(n.x - x) < 2 && Math.abs(n.y - y) < 2)) return false; nodes.push({ id: nodes.length, type, x, y }); return true; };
  const spread = (type, n, x0, y0, w, h, ok) => { let k = 0, tries = 0; while (k < n && tries++ < 4000) { const x = x0 + Math.floor(rnd() * w), y = y0 + Math.floor(rnd() * h); if (free(x, y, ok) && place(type, x, y)) k++; } };
  spread('arvore', 26, 4, 28, 24, 62, [T.D]); spread('arbusto', 20, 4, 28, 24, 62, [T.D]); spread('cogumelo', 24, 4, 28, 24, 62, [T.D]);
  spread('arvore', 10, 34, 88, 60, 3, [T.G]); spread('arbusto', 8, 100, 40, 20, 50, [T.G]);
  spread('pedra', 26, 36, 4, 56, 22, [T.M]); spread('cristal', 8, 38, 4, 54, 22, [T.M]); spread('cristal', 4, 57, 4, 12, 8, [T.U]);
  spread('flor', 34, 96, 30, 28, 62, [T.G]); spread('flor', 10, 34, 30, 70, 2, [T.G]);
  { let k = 0, tries = 0; while (k < 10 && tries++ < 6000) { const x = 94 + Math.floor(rnd() * 34), y = 3 + Math.floor(rnd() * 24); if (at(x, y) === T.S && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at(x + dx, y + dy) === T.W) && !nodes.some(n => n.type === 'pesca' && Math.hypot(n.x - x, n.y - y) < 5)) { nodes.push({ id: nodes.length, type: 'pesca', x, y }); k++; } } }
  // Passagens da Vila para as outras regiões: leste (rua do meio) e sul (eixo da praça)
  for (let y = 44; y <= 51; y++) for (let x = 100; x < RW; x++) if (at(x, y) === T.TR || at(x, y) === T.R) set(x, y, T.G);
  rect(112, 47, RW - 112, 2, T.P);
  for (let y = 84; y < RH; y++) for (let x = 57; x <= 66; x++) set(x, y, T.G); rect(60, 84, 4, RH - 84, T.P);
  world.addNodes(nodes.filter(n => !((n.y >= 44 && n.y <= 51 && n.x >= 100) || (n.x >= 57 && n.x <= 66 && n.y >= 84))));
  world.chests.push({ id: 'labirinto', x: mx + 2 * (cw - 1) + 1, y: my + 1 }, { id: 'ruinas', x: 63, y: 7 }, { id: 'ilha', x: 112, y: 10 }, { id: 'pico', x: 81, y: 5 }, { id: 'gruta', x: 42, y: 5 });
  world.addProps([{ k: 'fonte', x: 62, y: 54, w: 4, h: 4, solid: true }, { k: 'barraca', x: 52, y: 51, w: 4, h: 3, solid: true, shop: 'vila1' }, { k: 'barraca', x: 71, y: 51, w: 4, h: 3, solid: true, shop: 'vila2' }, { k: 'placar', x: 67, y: 55, w: 2, h: 2, solid: true }, { k: 'bancada', x: 56, y: 56, w: 3, h: 2, solid: true }, { k: 'fogao', x: 65, y: 60, w: 2, h: 2, solid: true }, { k: 'poste', x: 49, y: 62, w: 1, h: 1, solid: false }, { k: 'poste', x: 76, y: 62, w: 1, h: 1, solid: false },
    { k: 'placa', x: 121, y: 45, w: 1, h: 1, solid: false, text: 'Leste: Costa Dourada — areia, palmeiras e mar' }, { k: 'placa', x: 66, y: 90, w: 1, h: 1, solid: false, text: 'Sul: Mata Fechada — floresta antiga' }]);
}

// as sete formas de chão que cada bioma usa para fechar a beirada de uma região
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];
const RS = { dist: new Float32Array(RW * RH), prev: new Int32Array(RW * RH), hf: new Float64Array(RW * RH * 9), hk: new Int32Array(RW * RH * 9) }; // área de trabalho das estradas (reaproveitada)
const BARRIER = [null, T.TR, null, T.TR, null, T.TR, T.TR, T.C, T.TR, null, null, null]; // regiões novas: cada bioma fecha a própria beirada (world-x.mjs)
function genRegion(world, idx) {
  const g = world.g, [rx, ry] = REG_POS[idx], ox = rx * RW, oy = ry * RH, B = idx * 10000, rnd = rng(9001 + idx * 7919);
  const inb = (x, y) => x >= 0 && y >= 0 && x < RW && y < RH;
  const at = (x, y) => (inb(x, y) ? g[(oy + y) * MW + ox + x] : T.TR);
  const set = (x, y, v) => { if (inb(x, y)) g[(oy + y) * MW + ox + x] = v; };
  const nz = (x, y, s = 0, sc = .1) => fbm(x + ox, y + oy, s + idx * 31, sc);
  const rect = (x, y, w, h, v, only) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!only || only.includes(at(x + i, y + j))) set(x + i, y + j, v); };
  const blob = (cx, cy, rx_, ry_, v, only, s = 1, wob = .5) => { for (let y = Math.floor(cy - ry_ * 1.5); y <= cy + ry_ * 1.5; y++) for (let x = Math.floor(cx - rx_ * 1.5); x <= cx + rx_ * 1.5; x++) { const d = ((x - cx) / rx_) ** 2 + ((y - cy) / ry_) ** 2, k = 1 + (nz(x, y, 40 + s, .17) - .5) * wob * 2; if (d <= k && (!only || only.includes(at(x, y)))) set(x, y, v); } };
  const line = (x0, y0, x1, y1, w, v, only) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); rect(x - (w >> 1), y - (w >> 1), w, w, v, only); } };
  const scatter = (x, y, w, h, v, p, only = [T.G]) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (only.includes(at(i, j)) && hash(i + ox, j + oy, 90 + idx) < p) set(i, j, v); };
  const occ = new Set(), list = [], chests = [], props = [];
  const reserve = (x, y, r = 2) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) occ.add((y + j) * 4096 + x + i); };
  const place = (type, x, y, ok) => { if (!inb(x, y) || x < 4 || y < 4 || x > RW - 5 || y > RH - 5 || !ok.includes(at(x, y))) return false; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (occ.has((y + j) * 4096 + x + i)) return false; occ.add(y * 4096 + x); list.push({ id: B + list.length, type, x: ox + x, y: oy + y }); return true; };
  const spread = (type, n, ok, x0 = 4, y0 = 4, w = RW - 8, h = RH - 8, need) => { let k = 0, tries = 0; while (k < n && tries++ < 5000) { const x = x0 + Math.floor(rnd() * w), y = y0 + Math.floor(rnd() * h); if (need && !need(x, y)) continue; if (place(type, x, y, ok)) k++; } return k; };
  const near4 = (x, y, t) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at(x + dx, y + dy) === t);
  const spaced = (type, n, ok, adj, d = 5, x0 = 4, y0 = 4, w = RW - 8, h = RH - 8) => { let k = 0, tries = 0; while (k < n && tries++ < 8000) { const x = x0 + Math.floor(rnd() * w), y = y0 + Math.floor(rnd() * h); if (!ok.includes(at(x, y)) || !near4(x, y, adj) || list.some(q => q.type === type && Math.hypot(q.x - ox - x, q.y - oy - y) < d)) continue; if (place(type, x, y, ok)) k++; } return k; };
  const chest = (id, x, y, base) => { if (base !== undefined) set(x, y, base); reserve(x, y, 2); chests.push({ id, x: ox + x, y: oy + y }); };
  const prop = p => { props.push({ ...p, x: ox + p.x, y: oy + p.y }); reserve(p.x + (p.w >> 1), p.y + (p.h >> 1), Math.max(p.w, p.h)); };
  // estrada: caminho mais barato de (a) até (b) — evita água e mato fechado, atravessa só onde precisa ("bridge" cobre a água)
  const wcost = { v: 14 }, roadCost = (x, y) => { const t = at(x, y); return (t === T.W ? wcost.v : t === T.TR ? 5 : t === T.R ? 6 : t === T.C ? 9 : t === T.P || t === T.B || t === T.Z || t === T.A ? .6 : 1) * (1 + hash(x + ox, y + oy, 77) * .5); };
  const road = (ax, ay, bx, by, w = 4, mat = T.P, bridge = null, keep = []) => {
    ax = Math.max(0, Math.min(RW - 1, ax)); bx = Math.max(0, Math.min(RW - 1, bx)); ay = Math.max(0, Math.min(RH - 1, ay)); by = Math.max(0, Math.min(RH - 1, by));
    const { dist, prev, hf, hk } = RS; dist.fill(1e9); prev.fill(-1); let hn = 0;
    const push = (f, k) => { let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (hf[p] <= f) break; hf[i] = hf[p]; hk[i] = hk[p]; i = p; } hf[i] = f; hk[i] = k; };
    const start = ay * RW + ax, goal = by * RW + bx; dist[start] = 0; push(0, start);
    while (hn) {
      const f0 = hf[0], k = hk[0]; hn--; if (hn) { const f = hf[hn], kk = hk[hn]; let i = 0; for (;;) { const l = 2 * i + 1; if (l >= hn) break; const m = l + 1 < hn && hf[l + 1] < hf[l] ? l + 1 : l; if (hf[m] >= f) break; hf[i] = hf[m]; hk[i] = hk[m]; i = m; } hf[i] = f; hk[i] = kk; }
      const x = k % RW, y = (k / RW) | 0, d = dist[k]; if (f0 > d + Math.hypot(x - bx, y - by) * .9 + 1e-3) continue; if (k === goal) break;
      for (let q = 0; q < 8; q++) { const dx = DX[q], dy = DY[q], X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= RW || Y >= RH) continue; const nd = d + roadCost(X, Y) * (dx && dy ? 1.41 : 1), nk = Y * RW + X; if (nd < dist[nk]) { dist[nk] = nd; prev[nk] = k; push(nd + Math.hypot(X - bx, Y - by) * .9, nk); } }
    }
    for (let k = goal; k !== -1; k = prev[k]) { const x = k % RW, y = (k / RW) | 0, onWater = at(x, y) === T.W, ww = onWater ? 2 : w; for (let j = 0; j < ww; j++) for (let i = 0; i < ww; i++) { const X = x - (ww >> 1) + i, Y = y - (ww >> 1) + j, cur = at(X, Y); if (keep.includes(cur) || cur === T.B || cur === T.Z) continue; set(X, Y, cur === T.W && bridge !== null ? bridge : mat); } if (k === start) break; }
  };
  const gates = gatesOf(idx);
  const gx = g_ => (g_.side === 'w' ? 0 : g_.side === 'e' ? RW - 1 : g_.pos), gy = g_ => (g_.side === 'n' ? 0 : g_.side === 's' ? RH - 1 : g_.pos);
  const inGate = (x, y) => gates.some(g_ => (g_.side === 'w' || g_.side === 'e') ? (g_.side === 'w' ? x < 6 : x >= RW - 6) && y >= g_.pos - 3 && y <= g_.pos + 2 : (g_.side === 'n' ? y < 6 : y >= RH - 6) && x >= g_.pos - 3 && x <= g_.pos + 2);
  const ctx = { wcost, rnd, set, at, rect, blob, line, scatter, place, spread, spaced, near4, chest, prop, road, nz, reserve, gates, gx, gy, list, inb };
  let base = T.G, hub = { x: 64, y: 48 };
  const out = (BIOME[idx] || HOOKS.biome?.(idx))(ctx) || {}; if (out.base !== undefined) base = out.base; if (out.hub) hub = out.hub;
  // beirada: paredão de cada bioma, com uma passagem onde há vizinho
  const bar = idx < 12 ? BARRIER[idx] : HOOKS.barrier?.(idx) ?? null;
  if (bar !== null && bar !== undefined) for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) { const d = Math.min(x, y, RW - 1 - x, RH - 1 - y); if (d > 3) { if (y > 3 && y < RH - 4) x = Math.max(x, RW - 5); continue; } if (d < 2 || hash(x + ox, y + oy, 120) < .5) if (!inGate(x, y)) set(x, y, bar); }
  else if (idx === 4) for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) { const d = Math.min(x, y, RW - 1 - x, RH - 1 - y); if (d > 3) { if (y > 3 && y < RH - 4) x = Math.max(x, RW - 5); continue; } if ((d < 2 || hash(x + ox, y + oy, 120) < .5) && !inGate(x, y)) set(x, y, hash(x, y, 121) < .55 ? T.R : T.TR); }
  // passagens e estradas até o centro
  const mat = out.mat ?? T.P, bridge = out.bridge ?? (idx === 6 ? T.B : T.B);
  for (const g_ of gates) { const sx = gx(g_), sy = gy(g_); for (let j = -3; j <= 2; j++) for (let k = 0; k < 6; k++) { const X = g_.side === 'w' ? k : g_.side === 'e' ? RW - 1 - k : g_.pos + j, Y = g_.side === 'n' ? k : g_.side === 's' ? RH - 1 - k : g_.pos + j; const cur = at(X, Y); if (cur === T.TR || cur === T.R || cur === T.C || cur === T.JW) set(X, Y, base); } road(sx, sy, hub.x, hub.y, out.roadW ?? 4, mat, bridge, out.keep || []); }
  if (out.after) out.after(ctx);
  HOOKS.afterRegion?.(ctx, idx, out); // lote 7: chão limpo para bichos e chefões, portas dos interiores
  // placas junto de cada passagem
  for (const g_ of gates) { const t = REGIONS[g_.to], dir = { w: 'Oeste', e: 'Leste', n: 'Norte', s: 'Sul' }[g_.side]; const sx = g_.side === 'w' ? 6 : g_.side === 'e' ? RW - 7 : g_.pos + 4, sy = g_.side === 'n' ? 6 : g_.side === 's' ? RH - 7 : g_.pos - 5; if (g_.side === 'w' || g_.side === 'e') { set(sx, sy, base); } else set(sx, sy, base); props.push({ k: 'placa', x: ox + sx, y: oy + sy, w: 1, h: 1, solid: false, text: `${dir}: ${t.name} — ${t.sub.toLowerCase()}` }); reserve(sx, sy, 1); }
  // recursos
  if (out.nodes) out.nodes(ctx);
  // tira o que ficou preso: só vale o que dá para alcançar a partir do centro
  const seen = new Uint8Array(RW * RH), q = [hub.x + hub.y * RW]; seen[q[0]] = 1; const walk = (x, y) => { const t = at(x, y); return !SOLID.has(t) || (out.sail && BOAT_WATER[t]); }; // no mar aberto vale chegar de barco
  for (let h = 0; h < q.length; h++) { const x = q[h] % RW, y = (q[h] / RW) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (inb(X, Y) && !seen[Y * RW + X] && walk(X, Y)) { seen[Y * RW + X] = 1; q.push(Y * RW + X); } } }
  const reach = out.allReach ? () => true : (x, y) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (inb(x + i, y + j) && seen[(y + j) * RW + x + i]) return true; return false; };
  world.addNodes(list.filter(n => reach(n.x - ox, n.y - oy)));
  world.chests.push(...chests.filter(c => reach(c.x - ox, c.y - oy)));
  world.addProps(props);
}

/* ───── cada bioma ───── */
const BIOME = {
  // 1 · Costa Dourada: grama, areia, mar e uma enseada
  1(c) {
    const { set, at, rect, blob, nz, road, chest, gates, spaced, spread } = c;
    c.wcost.v = 2; // aqui o píer pode atravessar o mar
    const shore = y => 54 + (nz(60, y, 1, .05) - .5) * 40;
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) { const dx = x - shore(y); let t = T.G; if (dx > 5) t = (dx < 24 && nz(x, y, 3, .1) > .72) ? T.S : T.W; else if (dx > -7 - 7 * nz(x, y, 2, .12)) t = (nz(x, y, 4, .15) > .64 && dx < 1) ? T.G : T.S; set(x, y, t); }
    blob(28, 72, 14, 10, T.S, [T.G, T.S], 2, .4); blob(28, 72, 9, 6, T.W, null, 3, .4);
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) { const t = at(x, y), dx = x - shore(y); if (t === T.S && dx > -9 && dx < 3 && hash(x, y, 7) < .09) set(x, y, T.TR); else if (t === T.G && hash(x, y, 8) < .018) set(x, y, hash(x, y, 9) < .8 ? T.TR : T.R); }
    const hy = 48, hx = Math.round(shore(hy)) - 12; rect(hx - 6, hy - 3, 12, 7, T.Z);
    const ge = gates.find(g => g.side === 'e'), sy = ge.pos;
    const ix = Math.round(shore(24)) + 26; blob(ix, 24, 6, 4, T.S, [T.W], 4, .3); chest('costa', ix, 24, T.S);
    return { base: T.G, hub: { x: hx, y: hy }, mat: T.P, bridge: T.B,
      after: () => { road(Math.round(shore(24)) + 3, 24, ix - 4, 24, 2, T.P, T.B); road(hx + 6, hy, RW - 1, sy, 2, T.P, T.B); },
      nodes: () => { spread('arbusto', 10, [T.G], 4, 4, 60, 88); spread('flor', 14, [T.G], 4, 4, 60, 88); spread('pedra', 8, [T.G, T.S], 4, 4, 70, 88); spread('coqueiro', 16, [T.S, T.G], 20, 4, 60, 88); spread('concha', 30, [T.S], 20, 4, 60, 88, (x, y) => Math.abs(x - shore(y)) < 9); spaced('perola', 6, [T.S], T.W, 12); spaced('pesca', 14, [T.S], T.W, 6); } };
  },
  // 2 · Mar das Ilhotas: água com ilhas ligadas por pontes
  2(c) {
    const { set, at, blob, rnd, road, chest, gates, spaced, spread, rect } = c;
    rect(0, 0, RW, RH, T.W);
    const gw = gates.find(g => g.side === 'w'), gs = gates.find(g => g.side === 's'), isl = [{ x: 18, y: gw.pos, r: 7 }, { x: gs.pos, y: RH - 16, r: 7 }];
    for (let t = 0; t < 400 && isl.length < 9; t++) { const x = 14 + Math.floor(rnd() * (RW - 28)), y = 10 + Math.floor(rnd() * (RH - 30)), r = 5 + Math.floor(rnd() * 4); if (isl.every(o => Math.hypot(o.x - x, o.y - y) > o.r + r + 12)) isl.push({ x, y, r }); }
    for (const o of isl) { blob(o.x, o.y, o.r + 2, o.r * .72 + 2, T.S, null, o.x, .35); blob(o.x, o.y, o.r * .7, o.r * .5, T.G, [T.S], o.x + 3, .35); }
    for (let i = 1; i < isl.length; i++) { let bj = 0, bd = 1e9; for (let j = 0; j < i; j++) { const d = Math.hypot(isl[i].x - isl[j].x, isl[i].y - isl[j].y); if (d < bd) { bd = d; bj = j; } } road(isl[bj].x, isl[bj].y, isl[i].x, isl[i].y, 2, T.P, T.B); }
    let far = isl[2] || isl[1], fd = 0; for (const o of isl) { const d = Math.hypot(o.x - isl[0].x, o.y - isl[0].y); if (d > fd) { fd = d; far = o; } }
    chest('ilhas', far.x, far.y, T.G);
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) if (at(x, y) === T.G && hash(x, y, 31) < .1) set(x, y, T.TR);
    return { base: T.W, hub: { x: isl[0].x, y: isl[0].y }, mat: T.P, bridge: T.B, keep: [], roadW: 2,
      after: () => { for (const o of isl) set(o.x, o.y, T.G); },
      nodes: () => { spaced('pesca', 20, [T.S], T.W, 6); spaced('perola', 8, [T.S], T.W, 12); spread('concha', 24, [T.S]); spread('coqueiro', 10, [T.G, T.S]); spread('flor', 8, [T.G]); } };
  },
  // 3 · Mata Fechada: floresta densa com uma clareira antiga no meio
  3(c) {
    const { set, at, rect, blob, nz, chest, spread, spaced } = c;
    rect(0, 0, RW, RH, T.D);
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) if (nz(x, y, 5, .09) > .4 && hash(x, y, 9) < .66) set(x, y, T.TR);
    for (const [px, py] of [[24, 70], [100, 24]]) { blob(px, py, 10, 7, T.S, null, px, .35); blob(px, py, 6, 4, T.W, null, px + 1, .3); }
    blob(64, 48, 11, 9, T.D, null, 5, .2);
    for (let a = 0; a < 360; a += 12) { const x = Math.round(64 + Math.cos(a * Math.PI / 180) * 11), y = Math.round(48 + Math.sin(a * Math.PI / 180) * 9), k = a % 90; if (at(x, y) !== T.W) set(x, y, (k < 14 || k > 76) ? T.D : T.R); }
    chest('mata', 64, 48, T.D);
    return { base: T.D, hub: { x: 64, y: 58 }, mat: T.P,
      nodes: () => { spread('carvalho', 16, [T.D]); spread('arvore', 24, [T.D]); spread('cogumelo', 40, [T.D]); spread('arbusto', 24, [T.D]); spread('colmeia', 6, [T.D]); spread('pinha', 14, [T.D]); spread('flor', 8, [T.D]); spaced('pesca', 4, [T.S], T.W, 6); } };
  },
  // 4 · Deserto do Sol: dunas, oásis e um templo
  4(c) {
    const { set, at, rect, blob, nz, chest, spread, spaced } = c;
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) { const n = nz(x, y, 6, .07); let t = n > .62 ? T.S : T.Q; if (hash(x, y, 4) < .012) t = T.R; else if (t === T.Q && hash(x, y, 5) < .009) t = T.TR; set(x, y, t); }
    blob(34, 66, 14, 10, T.G, null, 1, .3); blob(34, 66, 9, 6, T.W, null, 2, .3);
    for (let y = 50; y < 84; y++) for (let x = 14; x < 56; x++) if (at(x, y) === T.G && hash(x, y, 6) < .1) set(x, y, T.TR);
    rect(56, 28, 28, 18, T.Z); rect(56, 28, 28, 1, T.C); rect(56, 45, 28, 1, T.C); rect(56, 28, 1, 18, T.C); rect(83, 28, 1, 18, T.C); rect(68, 45, 4, 1, T.Z);
    for (const [x, y] of [[60, 32], [79, 32], [60, 41], [79, 41]]) set(x, y, T.R);
    chest('deserto', 70, 32, T.Z); rect(66, 36, 8, 4, T.Z);
    return { base: T.Q, hub: { x: 70, y: 52 }, mat: T.P,
      nodes: () => { spread('ambar', 4, [T.Z], 58, 30, 24, 14); spread('ambar', 4, [T.Q, T.S]); spread('cacto', 30, [T.Q, T.S]); spread('osso', 18, [T.Q, T.S]); spread('pedra', 10, [T.Q, T.S]); spaced('pesca', 4, [T.G], T.W, 5); spread('flor', 6, [T.G]); } };
  },
  // 5 · Picos Gelados: neve, pinheiros e um lago congelado
  5(c) {
    const { set, rect, blob, nz, chest, spread, spaced } = c;
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) set(x, y, nz(x, y, 7, .08) > .5 && hash(x, y, 9) < .55 ? T.TR : T.N);
    blob(70, 50, 24, 13, T.I, null, 1, .35); for (const [hx, hy] of [[56, 44], [72, 40], [84, 54], [64, 58], [76, 62], [50, 52]]) set(hx, hy, T.W);
    rect(18, 20, 11, 8, T.Z); for (let i = 0; i < 11; i++) { set(18 + i, 20, T.C); set(18 + i, 27, T.C); } for (let j = 0; j < 8; j++) { set(18, 20 + j, T.C); set(28, 20 + j, T.C); } set(22, 27, T.Z); set(23, 27, T.Z);
    chest('neve', 24, 23, T.Z);
    return { base: T.N, hub: { x: 34, y: 48 }, mat: T.P, keep: [T.I],
      nodes: () => { spread('gelo', 18, [T.N]); spread('pinha', 24, [T.N]); spread('bagaazul', 22, [T.N]); spread('pedra', 10, [T.N]); spread('cristal', 6, [T.N]); spaced('pesca', 8, [T.I], T.W, 6); } };
  },
  // 6 · Pântano Brumoso: lama, poças e passarelas de madeira
  6(c) {
    const { set, at, rect, nz, chest, spread, spaced } = c;
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) { const n = nz(x, y, 8, .07); let t = T.Y; if (n > .58) t = T.W; else if (n < .38 && nz(x, y, 9, .1) > .5) t = T.D; set(x, y, t); }
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) { const t = at(x, y); if ((t === T.D || t === T.Y) && hash(x, y, 4) < .05) set(x, y, T.TR); }
    rect(60, 40, 8, 5, T.B); chest('pantano', 64, 42, T.B);
    return { base: T.Y, hub: { x: 64, y: 46 }, mat: T.B, bridge: T.B, roadW: 2,
      nodes: () => { spaced('junco', 30, [T.Y, T.D], T.W, 4); spaced('lirio', 16, [T.Y], T.W, 6); spread('lodo', 20, [T.Y]); spread('cogumelo', 30, [T.D, T.Y]); spaced('pesca', 14, [T.Y], T.W, 6); } };
  },
  // 7 · Serra das Cavernas: pedra, paredões e bocas de caverna
  7(c) {
    const { set, at, rect, blob, nz, chest, spread, spaced, prop } = c;
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) { const n = nz(x, y, 9, .06); let t = T.M; if (n > .64) t = T.C; else if (hash(x, y, 4) < .05) t = T.R; else if (hash(x, y, 5) < .006) t = T.TR; set(x, y, t); }
    blob(104, 30, 12, 7, T.S, null, 1, .3); blob(104, 30, 8, 4, T.W, null, 2, .3);
    rect(58, 56, 12, 7, T.Z);
    blob(20, 22, 6, 5, T.M, null, 3, .2); for (let a = 0; a < 360; a += 12) { const x = Math.round(20 + Math.cos(a * Math.PI / 180) * 8), y = Math.round(22 + Math.sin(a * Math.PI / 180) * 7); if (Math.abs(a - 90) > 25) set(x, y, T.C); } chest('serra', 20, 22, T.M); c.line(22, 28, 20, 24, 2, T.M);
    // três bocas de caverna: onde há paredão logo acima de chão livre
    const spots = []; for (let t = 0; t < 4000 && spots.length < 3; t++) { const x = 12 + Math.floor(c.rnd() * (RW - 28)), y = 14 + Math.floor(c.rnd() * (RH - 30)); let ok = true; for (let j = -3; j <= 3 && ok; j++) for (let i = -2; i <= 6 && ok; i++) if (at(x + i, y + j) === T.W) ok = false; if (ok && at(x + 1, y - 2) === T.C && spots.every(s => Math.hypot(s[0] - x, s[1] - y) > 28) && Math.hypot(x - 64, y - 60) > 14) spots.push([x, y]); }
    spots.forEach(([x, y], i) => { rect(x - 1, y - 1, 6, 6, T.M); prop({ k: 'caverna', x, y, w: 4, h: 2, solid: true, id: 'caverna' + i, warp: 'caverna' + i, dest: ['cv25', 'cv27', 'cv32'][i], label: 'Entrar na ' + ['Caverna das Pedras', 'Caverna Cintilante', 'Caverna Profunda'][i], kind: 'caverna', text: ['Caverna das Pedras', 'Caverna Cintilante', 'Caverna Profunda'][i] }); });
    return { base: T.M, hub: { x: 64, y: 60 }, mat: T.P,
      nodes: () => { spread('pedra', 30, [T.M]); spread('ferro', 22, [T.M]); spread('cobre', 18, [T.M]); spread('carvao', 20, [T.M]); spread('cristal', 10, [T.M]); spaced('pesca', 3, [T.S], T.W, 6); } };
  },
  // 8 · Campos do Leste: pomares, trigais, girassóis e um mercado
  8(c) {
    const { set, at, rect, blob, chest, spread, spaced, prop, rnd } = c;
    rect(0, 0, RW, RH, T.G);
    blob(104, 30, 16, 10, T.S, null, 1, .3); blob(104, 30, 11, 6.5, T.W, null, 2, .3);
    const fields = [[18, 54, 18, 8], [40, 58, 16, 8], [18, 68, 18, 8]];
    for (const [x, y, w, h] of fields) { rect(x, y, w, h, T.L); for (let i = 0; i < w + 2; i++) { set(x - 1 + i, y - 1, T.F); set(x - 1 + i, y + h, T.F); } for (let j = 0; j < h + 2; j++) { set(x - 1, y - 1 + j, T.F); set(x + w, y - 1 + j, T.F); } set(x + (w >> 1), y + h, T.L); set(x + (w >> 1), y + h + 1, T.G); }
    rect(52, 40, 24, 12, T.Z);
    prop({ k: 'barraca', x: 54, y: 41, w: 4, h: 3, solid: true, shop: 'campo1' }); prop({ k: 'barraca', x: 69, y: 41, w: 4, h: 3, solid: true, shop: 'campo2' });
    chest('campos', 42, 74, T.G);
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) if (at(x, y) === T.G && hash(x, y, 31) < .022) set(x, y, T.TR);
    return { base: T.G, hub: { x: 64, y: 46 }, mat: T.P,
      nodes: () => { for (const b of BEDS) c.reserve(b.x - 256 + 1, b.y - 192 + 1, 2);
        for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const x = 22 + i * 4, y = 20 + j * 4; if (at(x, y) === T.TR) set(x, y, T.G); c.place('macieira', x, y, [T.G]); }
        for (let k = 0; k < 3; k++) { const cx = 78 + Math.floor(rnd() * 20), cy = 62 + Math.floor(rnd() * 16); for (let j = 0; j < 9; j++) c.place('girassol', cx + Math.floor(rnd() * 8) - 4, cy + Math.floor(rnd() * 6) - 3, [T.G]); }
        spread('trigo', 60, [T.L]); spread('colmeia', 4, [T.G]); spread('ninho', 10, [T.G]); spread('arbusto', 8, [T.G]); spread('flor', 20, [T.G]); spaced('pesca', 4, [T.S], T.W, 6); } };
  },
};

// bairros residenciais (9 e 10): 4×4 lotes de 32×24, ruas largas, praça no meio
function bairro(c, nome) {
  const { set, at, rect, reserve, spread, prop } = c;
  rect(0, 0, RW, RH, T.G);
  rect(61, 0, 4, RH, T.P); rect(29, 0, 3, RH, T.P); rect(93, 0, 3, RH, T.P);
  for (let r = 0; r < 4; r++) rect(0, r * 24 + 19, RW, 3, T.P);
  rect(58, 38, 12, 9, T.Z);
  for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) {
    const x0 = q * 32, y0 = r * 24;
    rect(x0 + 14, y0 + 10, 2, 10, T.P);
    for (let j = 2; j <= 18; j++) for (let i = 2; i <= 29; i++) reserve(x0 + i, y0 + j, 0);
  }
  prop({ k: 'fonte', x: 62, y: 39, w: 4, h: 4, solid: true });
  prop({ k: 'placa', x: 59, y: 42, w: 1, h: 1, solid: false, text: nome + ' — cada Pingo escolhe o seu lote. Evolua a casa para crescer!' });
  return { base: T.G, hub: { x: 62, y: 44 }, mat: T.P, roadW: 3,
    nodes: () => { spread('arvore', 46, [T.G]); spread('arbusto', 34, [T.G]); spread('flor', 70, [T.G]); spread('cogumelo', 6, [T.G]); },
    after: () => { for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) if (x < 2 && c.outer.w || y >= RH - 2 && c.outer.s || x >= RW - 2 && c.outer.e) set(x, y, T.TR); } };
}
BIOME[9] = c => { c.outer = { w: true, s: false, e: false }; return bairro(c, 'Bairro Jardim'); }; // sul: passagem para a Floresta Encantada
BIOME[10] = c => { c.outer = { w: false, s: false, e: false }; return bairro(c, 'Bairro Colina'); }; // sul: Cânion Vermelho
// 11 · Cidade Aurora: praça central, avenidas e quarteirões (o conteúdo da cidade vem nos próximos lotes)
BIOME[11] = c => {
  const { set, at, rect, reserve, spread, prop } = c;
  c.outer = { w: false, s: false, e: false }; // sul: Selva Tropical; leste: Porto da Aurora
  rect(0, 0, RW, RH, T.G);
  rect(36, 26, 56, 40, T.Z); rect(61, 0, 4, RH, T.P); rect(0, 44, RW, 4, T.P);
  for (const [x, y] of [[8, 8], [8, 56], [96, 8], [96, 56], [8, 76], [96, 76], [36, 8], [76, 8]]) { rect(x, y, 22, 12, T.Z); for (let j = 0; j < 12; j++) for (let i = 0; i < 22; i++) reserve(x + i, y + j, 0); }
  prop({ k: 'fonte', x: 62, y: 34, w: 4, h: 4, solid: true });
  prop({ k: 'placa', x: 59, y: 40, w: 1, h: 1, solid: false, text: 'Cidade Aurora: lojas, café e o Mural de Empregos aqui na praça. Trabalhe, ganhe bolotas e suba de carreira!' });
  prop({ k: 'placar', x: 67, y: 40, w: 2, h: 2, solid: true, job: true });
  for (const [x, y, sh] of [[40, 30, 'aurora1'], [48, 30, 'aurora2'], [72, 30, 'aurora3'], [80, 30, 'aurora4'], [40, 58, 'aurora5'], [80, 58, 'aurora6']]) prop({ k: 'barraca', x, y, w: 4, h: 3, solid: true, shop: sh });
  HOOKS.city?.(c, T); // prédios, terrenos de plantio e bancada (shared/city.mjs)
  return { base: T.G, hub: { x: 63, y: 46 }, mat: T.P, roadW: 3,
    nodes: () => { spread('arvore', 30, [T.G]); spread('flor', 50, [T.G]); spread('arbusto', 20, [T.G]); },
    after: () => { for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) if (y >= RH - 2 && c.outer.s || x >= RW - 2 && c.outer.e) set(x, y, T.TR); } };
};

// colisão: pés do Pingo em pixels; casas, nós sólidos e coisas grandes bloqueiam
export function makeCollider(world, houses = [], dead = () => false) {
  const rects = houses.map(h => houseBody(h.plot, h.level));
  return (px, py, boat = 0) => {
    const tx = Math.floor(px / TS), ty = Math.floor(py / TS);
    if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) return true;
    if (!world.gen[regionIdx(tx, ty)]) return true;
    const k = ty * MW + tx;
    { const t = world.g[k]; if (SOLID.has(t) && !(boat && BOAT_WATER[t] && boat >= BOAT_WATER[t])) return true; }
    const sn = world.solidNodes.get(k); if (sn !== undefined && !dead(sn)) return true;
    if (world.solidProps.has(k)) return true;
    for (const b of rects) if (tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h) return true;
    return false;
  };
}

// ───── R2: fome e sede, ferramentas, receitas, preços ─────
export const MONEY = 'Bolotas'; // moeda própria do Mundo
export const NEED_RATE = { hunger: 1 / 80, thirst: 1 / 55 }; // pontos por segundo (100 → 0 em ~2h13 de fome e ~1h32 de sede)
export const BUFFS = { veloz: { name: 'Pés leves', note: 'anda 25% mais rápido' }, sorte: { name: 'Sorte', note: 'mais chance de coletar extra' } };
export const SKILLS = { lenhador: 'Lenhador', mineracao: 'Mineração', coleta: 'Coleta', culinaria: 'Culinária', artesanato: 'Artesanato', pesca: 'Pesca', fazenda: 'Fazenda', combate: 'Combate' };
export const skillLevel = xp => Math.min(10, Math.floor(Math.sqrt(Math.max(0, xp) / 12)));
export const skillOfNode = t => NODE[t]?.skill || (t === 'arvore' || t === 'carvalho' ? 'lenhador' : ['pedra', 'cristal', 'ambar', 'gelo', 'ferro', 'cobre', 'carvao'].includes(t) ? 'mineracao' : 'coleta');
export const TIER_NAME = ['Mãos', 'Madeira', 'Pedra', 'Ferro', 'Cristal'];
export const TOOLS = {
  machado: { name: 'Machado', note: 'corta árvores', cost: [null, null, { lenha: 10, pedra: 8 }, { tabua: 4, barraferro: 3 }, { barraferro: 6, cristal: 5, ambar: 2 }] },
  picareta: { name: 'Picareta', note: 'quebra pedras e minérios', cost: [null, null, { lenha: 10, pedra: 10 }, { tabua: 4, barraferro: 4 }, { barraferro: 8, cristal: 6, ambar: 2 }] },
  vara: { name: 'Vara de pesca', note: 'pesca: barra maior e peixe morde mais rápido', cost: [null, null, { tabua: 4, corda: 2 }, { barraferro: 3, corda: 3, tabua: 4 }, { barraferro: 5, cristal: 3, corda: 4 }] },
  regador: { name: 'Regador', note: 'rega os canteiros: guarda mais água', cost: [null, null, { tabua: 3, corda: 2 }, { barraferro: 3, tabua: 4 }, { barraferro: 5, cristal: 4 }] },
  espada: { name: 'Espada', note: 'luta contra bichos bravos e monstros (tecla R)', cost: [null, null, { lenha: 8, pedra: 10, osso: 2 }, { tabua: 4, barraferro: 4, gosma: 3 }, { barraferro: 8, cristal: 6, essencia: 2 }] },
  foice: { name: 'Foice', note: 'colhe cactos e plantas', cost: [null, null, { lenha: 6, pedra: 6, junco: 4 }, { barraferro: 3, cobre: 4, corda: 2 }, { barraferro: 5, cobre: 8, cristal: 4 }] },
};
export const STARTER_TOOLS = { espada: 1, machado: 1, picareta: 1, foice: 1, vara: 1, regador: 1 };
// o que a bancada e o fogão fazem
export const RECIPES = [
  { id: 'tabua', at: 'bancada', skill: 'artesanato', name: 'Tábuas', cost: { lenha: 3 }, give: { tabua: 2 } },
  { id: 'corda', at: 'bancada', skill: 'artesanato', name: 'Corda', cost: { junco: 4 }, give: { corda: 1 } },
  { id: 'tijolo', at: 'bancada', skill: 'artesanato', name: 'Tijolos', cost: { pedra: 3, lodo: 2 }, give: { tijolo: 2 } },
  { id: 'barraferro', at: 'bancada', skill: 'artesanato', name: 'Barra de ferro', cost: { ferro: 3, carvao: 1 }, give: { barraferro: 1 } },
  { id: 'tocha', at: 'bancada', skill: 'artesanato', name: 'Tochas', cost: { lenha: 1, carvao: 1 }, give: { tocha: 2 } },
  { id: 'pao', at: 'fogao', skill: 'culinaria', name: 'Pão', cost: { trigo: 3 }, give: { pao: 1 } },
  { id: 'omelete', at: 'fogao', skill: 'culinaria', name: 'Omelete', cost: { ovo: 2, cogumelo: 1 }, give: { omelete: 1 } },
  { id: 'torta', at: 'fogao', skill: 'culinaria', name: 'Torta de maçã', cost: { maca: 3, trigo: 2, mel: 1 }, give: { torta: 1 } },
  { id: 'sopa', at: 'fogao', skill: 'culinaria', name: 'Sopa de cogumelo', cost: { cogumelo: 4, junco: 1 }, give: { sopa: 1 } },
  { id: 'suco', at: 'fogao', skill: 'culinaria', name: 'Suco de coco', cost: { coco: 2 }, give: { suco: 1 } },
  { id: 'cha', at: 'fogao', skill: 'culinaria', name: 'Chá de lírio', cost: { lirio: 2, mel: 1 }, give: { cha: 1 } },
  { id: 'geleia', at: 'fogao', skill: 'culinaria', name: 'Geleia de baga', cost: { bagaazul: 4, mel: 1 }, give: { geleia: 1 } },
  { id: 'pocao', at: 'fogao', skill: 'culinaria', name: 'Poção de cura', cost: { gosma: 2, lirio: 1, mel: 1 }, give: { pocao: 1 } },
  { id: 'peixeassado', at: 'fogao', skill: 'culinaria', name: 'Peixe assado', cost: { '@peixe': 2, lenha: 1 }, give: { peixeassado: 1 } },
];
// comida e bebida: quanto enche de fome (h) e de sede (t), e o efeito
export const FOODS = {
  cenoura: { h: 8, t: 4 }, morango: { h: 8, t: 6 }, tomate: { h: 10, t: 8 }, abobora: { h: 16, t: 0 },
  fruta: { h: 10, t: 3 }, maca: { h: 12, t: 5 }, coco: { h: 8, t: 12 }, bagaazul: { h: 8, t: 4 }, cacto: { h: 4, t: 14 }, mel: { h: 12, t: 0 },
  pao: { h: 28, t: 0 }, omelete: { h: 30, t: 0, buff: ['sorte', 240] }, torta: { h: 36, t: 0, buff: ['veloz', 240] }, sopa: { h: 28, t: 12 }, suco: { h: 6, t: 38 },
  cha: { h: 0, t: 28, buff: ['veloz', 180] }, geleia: { h: 22, t: 0, buff: ['sorte', 240] }, peixeassado: { h: 34, t: 0, buff: ['sorte', 180] }, pocao: { h: 0, t: 0, hp: 55 },
};
export const healOf = f => f.hp ?? Math.round((f.h + f.t) * .45);
// quanto vale cada coisa (em Bolotas) quando você vende
export const PRICE = {
  lenha: 2, pedra: 2, fruta: 3, cogumelo: 4, flor: 3, peixe: 6, cristal: 25, estrela: 80, concha: 4, coco: 5, perola: 40, cacto: 4, osso: 6, ambar: 30, gelo: 4, pinha: 3, bagaazul: 5, junco: 2, lirio: 6, lodo: 3,
  ferro: 8, cobre: 10, carvao: 5, mel: 12, ovo: 6, maca: 5, tora: 6, trigo: 4, semente: 3, tabua: 5, corda: 7, tijolo: 8, barraferro: 28, tocha: 6,
  lambari: 6, sardinha: 8, tilapia: 9, carpa: 14, bagre: 16, truta: 18, atum: 30, lula: 26, salmao: 34, peixegelo: 40, enguia: 38, arraia: 45, peixeareia: 22, peixecristal: 90, peixedourado: 200,
  cenoura: 5, morango: 7, tomate: 7, abobora: 12, pao: 14, omelete: 18, torta: 40, sopa: 18, suco: 14, cha: 18, geleia: 22, peixeassado: 20, garrafa: 4, gosma: 6, presa: 14, essencia: 40, nucleo: 36, coroa: 220, pocao: 30,
};
export const SHOPS = {
  vila1: { name: 'Mercadinho da Vila', sells: { fruta: 9, flor: 9, tocha: 18, corda: 21, tabua: 15, pao: 32, semente: 8, garrafa: 10 }, bonus: { fruta: 1.2, flor: 1.2, cogumelo: 1.2, lambari: 1.15, sardinha: 1.15, tilapia: 1.15, carpa: 1.15, bagre: 1.15, truta: 1.15 } },
  vila2: { name: 'Ferragens do Seu Bolota', sells: { tabua: 15, tijolo: 24, tocha: 18, barraferro: 84, corda: 21 }, bonus: { ferro: 1.25, cobre: 1.25, carvao: 1.25, barraferro: 1.15, pedra: 1.2, lenha: 1.2 } },
  campo1: { name: 'Feira do Campo', sells: { semente: 8, trigo: 12, ovo: 18, mel: 36, maca: 15 }, bonus: { trigo: 1.3, ovo: 1.3, mel: 1.25, maca: 1.25, semente: 1.3 } },
  campo2: { name: 'Padaria da Feira', sells: { pao: 30, torta: 120, geleia: 66, suco: 42 }, bonus: { pao: 1.3, torta: 1.3, geleia: 1.3, omelete: 1.25 } },
};
Object.assign(SHOPS, {
  aurora1: { name: 'Mercado Aurora', sells: { fruta: 9, flor: 9, semente: 8, ovo: 18, trigo: 12, pao: 32, garrafa: 10 }, bonus: { fruta: 1.25, flor: 1.25, cogumelo: 1.25, trigo: 1.2, ovo: 1.2, mel: 1.2, maca: 1.2 } },
  aurora2: { name: 'Peixaria da Aurora', sells: { corda: 21, garrafa: 10, tocha: 18 }, bonus: { peixe: 1.5, lambari: 1.5, sardinha: 1.5, tilapia: 1.5, carpa: 1.5, bagre: 1.5, truta: 1.5, atum: 1.5, lula: 1.5, salmao: 1.5, peixegelo: 1.5, enguia: 1.5, arraia: 1.5, peixeareia: 1.5, peixecristal: 1.5, peixedourado: 1.5, peixeassado: 1.4 } },
  aurora3: { name: 'Joalheria Estrela', sells: { cristal: 70, perola: 110 }, bonus: { cristal: 1.5, perola: 1.5, ambar: 1.6, estrela: 1.5, concha: 1.5 } },
  aurora4: { name: 'Café Aurora', sells: { suco: 42, cha: 54, torta: 120, sopa: 54, omelete: 54, pao: 32, geleia: 66 }, bonus: { suco: 1.4, cha: 1.4, torta: 1.4, sopa: 1.4, omelete: 1.4, pao: 1.3, geleia: 1.4, peixeassado: 1.3 } },
  aurora5: { name: 'Hortifruti Urbano', sells: { semente: 8, cenoura: 15, morango: 21, tomate: 21, abobora: 36 }, bonus: { cenoura: 1.4, morango: 1.4, tomate: 1.4, abobora: 1.4, trigo: 1.3 } },
  aurora6: { name: 'Casa de Construção', sells: { tabua: 15, tijolo: 24, barraferro: 84, corda: 21, tocha: 18 }, bonus: { lenha: 1.3, pedra: 1.3, ferro: 1.4, cobre: 1.4, carvao: 1.4, tijolo: 1.2, tora: 1.3 } },
});
export const shopPrice = (shop, item) => Math.max(1, Math.round((PRICE[item] || 1) * (SHOPS[shop]?.bonus?.[item] || 1)));

// ───── R3: pesca estilo Stardew ─────
// d = dificuldade (1 fácil … 10 lendário); regs = regiões onde o peixe aparece; w = chance relativa
export const FISH = {
  lambari: { d: 1, regs: [0, 3, 8], w: 10 }, sardinha: { d: 1, regs: [1, 2], w: 10 }, tilapia: { d: 2, regs: [8, 4], w: 9 }, carpa: { d: 3, regs: [0, 3, 8], w: 6 }, bagre: { d: 3, regs: [6, 8], w: 8 },
  peixeareia: { d: 4, regs: [4], w: 8 }, truta: { d: 5, regs: [0, 3, 7], w: 4 }, atum: { d: 5, regs: [1, 2], w: 5 }, lula: { d: 6, regs: [1, 2], w: 3 }, salmao: { d: 6, regs: [5], w: 5 },
  enguia: { d: 7, regs: [6], w: 3 }, arraia: { d: 8, regs: [2], w: 2 }, peixegelo: { d: 8, regs: [5], w: 3 }, peixecristal: { d: 9, regs: [7, 5], w: 2 }, peixedourado: { d: 10, regs: [0, 1, 2, 3, 4, 5, 6, 7, 8], w: .35 },
};
export const FISH_LIST = Object.keys(FISH);
export const isFish = k => k === 'peixe' || k in FISH;
// peixes que podem aparecer num ponto de pesca, com chance maior de raros para vara boa e nível de pesca alto
export function fishPool(region, tier = 1, lvl = 0, ctx = null) {
  const out = []; for (const [id, f] of Object.entries(FISH)) if (f.regs.includes(region)) {
    let w = f.w * (f.d >= 6 ? 1 + .18 * (tier - 1) + .04 * lvl : 1);
    if (ctx) w *= fishFactor(id, ctx);
    if (w > 0) out.push([id, w]);
  } return out.length ? out : [['lambari', 1]];
}
export function pickFish(region, tier, lvl, rnd = Math.random, ctx = null) { const pool = fishPool(region, tier, lvl, ctx); let t = pool.reduce((a, [, w]) => a + w, 0), r = rnd() * t; for (const [id, w] of pool) { if (r < w) return id; r -= w; } return pool[0]?.[0] || 'lambari'; }
// a barra do minijogo: tamanho da zona verde, ritmo do peixe, quanto enche e quanto esvazia (por segundo)
export function fishParams(id, tier = 1, lvl = 0) {
  const d = FISH[id]?.d || 1;
  return { zone: Math.max(14, Math.min(60, 31 - d * 1.5 + (tier - 1) * 3.2 + lvl * .9)), speed: 14 + d * 7.5, jerk: Math.max(.38, 1.7 - d * .12), gain: 22, drain: 8 + d * 1.1, start: 28 };
}
export const fishMinMs = id => 1800 + (FISH[id]?.d || 1) * 60; // um peixe não é pego mais rápido do que isso
export const BITE_WAIT = tier => [1800, 5600 - (tier - 1) * 450]; // ms até o peixe morder (vara melhor = mais rápido)

// o minijogo (roda no navegador; fica aqui para poder ser testado). Barra de 0 a 100: a zona verde sobe se você segura, desce se solta.
export function fishInit(id, tier = 1, lvl = 0, rnd = Math.random) {
  const p = fishParams(id, tier, lvl); return { id, p, zb: 0, zv: 0, fp: 50, target: 50, jerk: 0.6, prog: p.start, t: 0, inT: 0, done: 0 };
}
// hold = está segurando; devolve 0 (continua), 1 (pegou) ou -1 (escapou)
export function fishStep(m, hold, dt, rnd = Math.random) {
  if (m.done) return m.done;
  const p = m.p, d = FISH[m.id]?.d || 1; m.t += dt;
  m.zv += (hold ? 230 : -170) * dt; m.zv = Math.max(-110, Math.min(120, m.zv)); m.zb += m.zv * dt;
  if (m.zb < 0) { m.zb = 0; m.zv = hold ? 0 : Math.abs(m.zv) * .3; }
  if (m.zb > 100 - p.zone) { m.zb = 100 - p.zone; m.zv = Math.min(0, m.zv); }
  m.jerk -= dt; if (m.jerk <= 0) { m.target = Math.max(5, Math.min(95, m.fp + (rnd() * 2 - 1) * (28 + d * 4.5))); m.jerk = p.jerk * (.6 + rnd() * .8); }
  const mv = p.speed * dt; m.fp += Math.max(-mv, Math.min(mv, m.target - m.fp));
  const inside = m.fp >= m.zb && m.fp <= m.zb + p.zone; if (inside) m.inT += dt;
  m.prog += (inside ? p.gain : -p.drain) * dt; m.inside = inside;
  if (m.prog >= 100) return (m.done = 1);
  if (m.prog <= 0 && m.t > 1.2) return (m.done = -1);
  m.prog = Math.min(100, Math.max(0, m.prog)); return 0;
}

// ───── D1: mensagem na garrafa ─────
// você escreve um recado, joga no mar e outro jogador pode pescar a garrafa. Quem acha pode responder.
export const BOTTLE = { MAX: 140, MIN: 2, DAILY: 3, CHANCE: .12 };
const LINK = /(https?:|www\.|\b[a-z0-9-]{2,}\.(com|net|org|br|gg|io|me|xyz|app|dev|ly)\b)/i;
export const cleanBottleText = s => {
  if (typeof s !== 'string') return null;
  const t = s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, BOTTLE.MAX).trim();
  return t.length < BOTTLE.MIN || LINK.test(t) ? null : t;
};
// garrafas do próprio mar: aparecem quando ainda não há recados de jogadores para pescar
export const SEA_BOTTLES = [
  'Se você achou esta garrafa, o seu dia já está melhor. Boa pesca!',
  'O peixe mais bonito que eu vi tinha cara de quem estava com sono.',
  'Dica: pescar de manhã cedo dá mais calma. Dica 2: é mentira, mas funciona.',
  'Joguei esta garrafa de uma ilhota e o vento me contou que o Pico tem cristais.',
  'Quem achar: cozinhe um peixe assado e divida com um amigo.',
  'Estou aprendendo a ser paciente. A boia ainda não mordeu. Continuo.',
  'O Seu Bolota diz que tudo tem preço. Eu acho que um abraço de Pingo não tem.',
  'Escrevo daqui do mar: se algum dia ficar triste, venha pescar. A água escuta.',
  'Garrafa número 7. As outras 6 devem estar passeando por aí.',
  'Um peixe dourado existe. Só digo isso.',
];

// ───── D3: pesqueiros vivos, clima e estações ─────
// cada área de 16x16 quadrados de água é um pesqueiro. Cada peixe pescado esvazia um pouco; ele enche sozinho com o tempo.
export const LAKE = { MAX: 100, REGEN: 1.2 / 60, COST: 6, PERFECT: 8, CELL: 16 }; // REGEN = pontos por segundo
export const lakeCell = (tx, ty) => regionIdx(tx, ty) + ':' + Math.floor(tx / LAKE.CELL) + ':' + Math.floor(ty / LAKE.CELL);
export const lakeNow = (stock, t, now) => Math.min(LAKE.MAX, Math.max(0, stock + Math.max(0, now - t) / 1000 * LAKE.REGEN));
export const lakeName = s => s >= 75 ? 'cheio' : s >= 45 ? 'tranquilo' : s >= 20 ? 'cansado' : 'esgotado';
export const biteMul = stock => 1 + (1 - Math.min(LAKE.MAX, Math.max(0, stock)) / LAKE.MAX) * 1.2; // pesqueiro vazio: o peixe demora até 2,2x mais
// clima: igual para todo mundo, muda a cada 45 minutos
export const WEATHER = { limpo: 'Céu limpo', nublado: 'Nublado', chuva: 'Chuva', neblina: 'Neblina' };
export const weatherAt = (t = Date.now()) => { let h = Math.floor(t / 2700e3) >>> 0; h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16; const r = (h >>> 0) % 100; return r < 52 ? 'limpo' : r < 68 ? 'nublado' : r < 92 ? 'chuva' : 'neblina'; };
export const SEASON = { verao: 'Verão', outono: 'Outono', inverno: 'Inverno', primavera: 'Primavera' };
export const seasonOf = (t = Date.now()) => { const m = new Date(t).getUTCMonth(); return m === 11 || m < 2 ? 'verao' : m < 5 ? 'outono' : m < 8 ? 'inverno' : 'primavera'; }; // hemisfério sul
export const SEASON_FISH = { verao: { atum: 1.6, sardinha: 1.4, lula: 1.4 }, outono: { carpa: 1.5, truta: 1.4, bagre: 1.3 }, inverno: { salmao: 1.9, peixegelo: 1.9, truta: 1.3 }, primavera: { lambari: 1.4, tilapia: 1.4, peixeareia: 1.3 } };
export const WEATHER_NOTE = { limpo: '', nublado: '', chuva: 'Com chuva os peixes mordem mais rápido e os raros aparecem mais.', neblina: 'Na neblina os peixes raros se aproximam.' };
// quanto o ambiente muda a chance de cada peixe
export function fishFactor(id, ctx) {
  const f = FISH[id]; if (!f) return 1; let m = 1;
  const stock = ctx.stock ?? LAKE.MAX;
  if (f.d >= 8 && stock < 35) return 0; // raros só em pesqueiro saudável
  if (f.d >= 5) m *= stock >= 85 ? 1.25 : stock >= 50 ? 1 : stock >= 20 ? .55 : .25;
  if (ctx.weather === 'chuva') m *= f.d >= 6 ? 1.4 : 1.1; else if (ctx.weather === 'neblina') m *= f.d >= 6 ? 1.25 : 1;
  m *= SEASON_FISH[ctx.season]?.[id] || 1;
  return m;
}
export const biteWeather = w => (w === 'chuva' ? .75 : 1);

// ───── D4: missões de 5 minutos e eventos semanais ─────
// três missões novas por dia (viram à meia-noite do Brasil, como os pedidos). Cada uma é curta de propósito.
export const QUEST_POOL = [
  { id: 'pescar', ev: 'fish', goal: 3, text: 'Pescar 3 peixes', bol: 35 },
  { id: 'perfeito', ev: 'perfect', goal: 1, text: 'Pescar um peixe com pesca perfeita', bol: 40, item: { cristal: 1 } },
  { id: 'colher', ev: 'gather', goal: 10, text: 'Coletar 10 recursos', bol: 25 },
  { id: 'cozinhar', ev: 'cook', goal: 2, text: 'Cozinhar 2 pratos no fogão da praça', bol: 30 },
  { id: 'fabricar', ev: 'make', goal: 2, text: 'Fabricar 2 materiais na bancada', bol: 30 },
  { id: 'beber', ev: 'drink', goal: 3, text: 'Beber água 3 vezes', bol: 15 },
  { id: 'comer', ev: 'eat', goal: 2, text: 'Comer 2 vezes', bol: 15 },
  { id: 'pedido', ev: 'order', goal: 1, text: 'Entregar um pedido de um morador', bol: 40 },
  { id: 'vender', ev: 'sell', goal: 3, text: 'Vender 3 vezes no bazar', bol: 20 },
  { id: 'garrafa', ev: 'bottle', goal: 1, text: 'Jogar uma garrafa com recado no mar', bol: 30 },
  { id: 'recado', ev: 'wall', goal: 1, text: 'Deixar um recado no mural de uma casa', bol: 35 },
];
export const QUEST_BONUS = { bol: 60, item: { cristal: 1 } }; // por completar as três do dia
export const questsOf = (d = dayIndex()) => {
  let s = (d * 2654435761 + 12345) >>> 0; const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const pool = QUEST_POOL.slice(); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, 3);
};
// um evento por semana (vira segunda-feira às 03:00 UTC): todo mundo soma pontos, o servidor tem uma meta junto
export const EVENTS = [
  { id: 'torneio', name: 'Torneio de Pesca', ev: 'fish', how: 'Cada peixe vale pontos pela dificuldade (pesca perfeita vale o dobro).' },
  { id: 'festival', name: 'Festival de Culinária', ev: 'cook', how: 'Cada prato cozinhado no fogão vale pontos pelo preço dele.' },
  { id: 'mutirao', name: 'Mutirão da Vila', ev: 'gather', how: 'Cada recurso coletado vale 1 ponto. Todo mundo junto.' },
];
export const weekIdx = (t = Date.now()) => Math.floor((dayIndex(t) + 3) / 7);
export const eventOf = w => EVENTS[((w % EVENTS.length) + EVENTS.length) % EVENTS.length];
export const weekEnd = w => ((w + 1) * 7 - 3) * 864e5 + 3 * 3600e3;
export const EVENT_REWARD = { min: 30, part: { bol: 60 }, goalItem: { cristal: 1 }, goal: 400, top: [{ bol: 300, item: { estrela: 1 } }, { bol: 180, item: { cristal: 2 } }, { bol: 120, item: { cristal: 1 } }] };
export const eventPoints = (kind, d) => kind === 'fish' ? Math.max(1, FISH[d.fish]?.d || 1) * (d.perfect ? 2 : 1) : kind === 'cook' ? 2 + Math.floor((PRICE[d.item] || 0) / 8) : 1;

// ───── ovos escondidos nos arbustos: raridades, prêmios e roleta ─────
export const PETS = {
  pintinho: ['Pintinho', '#ffe27a', 0], joaninha: ['Joaninha', '#ff5a5f', 1], sapinho: ['Sapinho', '#6fd27a', 2], gatinho: ['Gatinho', '#f0c58a', 3], coelhinho: ['Coelhinho', '#f4f0f0', 4],
  raposinha: ['Raposinha', '#ff9a4a', 3], lobinho: ['Lobinho', '#9aa3b8', 3], ursinho: ['Ursinho', '#b07a4a', 5], dragaozinho: ['Dragãozinho', '#7a4dff', 6], unicornio: ['Unicórnio', '#ffb0f0', 7], fenix: ['Fênix', '#ffb13b', 8],
  passarinho: ['Passarinho', '#7fd8ff', 0], tartaruga: ['Tartaruga', '#58b94f', 2], panda: ['Panda', '#f4f4f4', 5], coruja: ['Coruja', '#a07a55', 3], tigre: ['Tigrinho', '#ffb13b', 3], golem: ['Golem de cristal', '#8be9ff', 5], dragaorei: ['Dragão-rei', '#e8505b', 6], espirito: ['Espírito estelar', '#c9b8ff', 7],
};
export const COSM = { palha: 'Chapéu de palha', laco: 'Laço de fita', oculos: 'Óculos de sol', flores: 'Coroa de flores', capa: 'Capa de explorador', coroa: 'Coroa de estrelas', aura: 'Aura estelar' };
export const ATTRS = { vento: ['Pés de vento', '+2% de velocidade (acumula até 5×)'], sorte: ['Mãos de sorte', '+4% de chance de render mais ao coletar (até 5×)'] };
export const EGG = {
  find: .06, // chance de achar um ovo ao colher um arbusto
  rar: [{ id: 'c', name: 'Comum', col: '#e8dfc8', w: 700 }, { id: 'i', name: 'Incomum', col: '#6ff0b8', w: 200 }, { id: 'r', name: 'Raro', col: '#6ec9ff', w: 75 }, { id: 'e', name: 'Épico', col: '#c78bff', w: 23 }, { id: 'l', name: 'Lendário', col: '#ffd34d', w: 2 }],
  prizes: {
    c: [{ k: 'item', id: 'lenha', n: 8, w: 20 }, { k: 'item', id: 'pedra', n: 6, w: 20 }, { k: 'item', id: 'fruta', n: 5, w: 18 }, { k: 'item', id: 'flor', n: 4, w: 14 }, { k: 'bol', n: 30, w: 18 }, { k: 'pet', id: 'pintinho', w: 6 }, { k: 'pet', id: 'joaninha', w: 4 }, { k: 'pet', id: 'passarinho', w: 4 }],
    i: [{ k: 'item', id: 'cristal', n: 2, w: 16 }, { k: 'item', id: 'mel', n: 3, w: 14 }, { k: 'item', id: 'tabua', n: 4, w: 14 }, { k: 'bol', n: 90, w: 18 }, { k: 'pet', id: 'sapinho', w: 8 }, { k: 'pet', id: 'gatinho', w: 8 }, { k: 'pet', id: 'tartaruga', w: 6 }, { k: 'cos', id: 'palha', w: 6 }, { k: 'cos', id: 'laco', w: 6 }],
    r: [{ k: 'item', id: 'estrela', n: 2, w: 14 }, { k: 'item', id: 'barraferro', n: 3, w: 12 }, { k: 'bol', n: 240, w: 16 }, { k: 'pet', id: 'coelhinho', w: 8 }, { k: 'pet', id: 'raposinha', w: 8 }, { k: 'pet', id: 'lobinho', w: 6 }, { k: 'pet', id: 'panda', w: 5 }, { k: 'pet', id: 'coruja', w: 5 }, { k: 'cos', id: 'oculos', w: 6 }, { k: 'cos', id: 'flores', w: 6 }, { k: 'attr', id: 'vento', w: 5 }, { k: 'attr', id: 'sorte', w: 5 }],
    e: [{ k: 'item', id: 'estrela', n: 5, w: 12 }, { k: 'item', id: 'cristal', n: 10, w: 12 }, { k: 'bol', n: 700, w: 14 }, { k: 'pet', id: 'ursinho', w: 8 }, { k: 'pet', id: 'dragaozinho', w: 7 }, { k: 'pet', id: 'tigre', w: 7 }, { k: 'pet', id: 'golem', w: 6 }, { k: 'cos', id: 'capa', w: 8 }, { k: 'attr', id: 'vento', w: 10 }, { k: 'attr', id: 'sorte', w: 10 }],
    l: [{ k: 'bol', n: 2500, w: 40 }, { k: 'item', id: 'estrela', n: 12, w: 30 }, { k: 'pet', id: 'unicornio', w: 25 }, { k: 'pet', id: 'fenix', w: 20 }, { k: 'pet', id: 'dragaorei', w: 14 }, { k: 'pet', id: 'espirito', w: 14 }, { k: 'cos', id: 'coroa', w: 15 }, { k: 'cos', id: 'aura', w: 15 }, { k: 'attr', id: 'vento', w: 20 }, { k: 'attr', id: 'sorte', w: 20 }, { k: 'wfna', w: 1 }],
  },
};
const wpick = (rnd, arr) => { let t = 0; for (const a of arr) t += a.w; let r = rnd() * t; for (const a of arr) { r -= a.w; if (r < 0) return a; } return arr[arr.length - 1]; };
export const eggFind = rnd => wpick(rnd, EGG.rar).id;
export const eggRoll = (rnd, r) => wpick(rnd, EGG.prizes[r]);
export const prizeView = (pz, r) => {
  const rar = EGG.rar.find(x => x.id === r) || EGG.rar[0];
  let name = '', col = rar.col;
  if (pz.k === 'item') { name = `${pz.n} × ${ITEMS[pz.id]?.[0] || pz.id}`; col = ITEMS[pz.id]?.[1] || col; }
  else if (pz.k === 'bol') name = `${pz.n} ${MONEY}`;
  else if (pz.k === 'pet') { name = 'Mascote: ' + PETS[pz.id][0]; col = PETS[pz.id][1]; }
  else if (pz.k === 'cos') name = 'Adereço: ' + COSM[pz.id];
  else if (pz.k === 'attr') name = 'Atributo: ' + ATTRS[pz.id][0];
  else if (pz.k === 'wfna') { name = 'WFNA grátis por 1 mês!'; col = '#ffd34d'; }
  return { k: pz.k, id: pz.id || '', name, col, r };
};
// faixa da roleta: 41 casas; o prêmio de verdade fica na casa `win`. Casas de enfeite vêm do mesmo ovo e, às vezes, de um ovo melhor (quase!).
export const eggStrip = (rnd, r, pz, win = 34) => {
  const order = EGG.rar.map(x => x.id), up = order[Math.min(order.length - 1, order.indexOf(r) + 1)], out = [];
  for (let i = 0; i < 41; i++) { if (i === win) { out.push(prizeView(pz, r)); continue; } const rr = rnd() < .14 ? up : r; out.push(prizeView(eggRoll(rnd, rr), rr)); }
  return out;
};

// ───── inventário de pets: raridade, bônus ao equipar, variantes e troca ─────
export const PET_SLOTS = 3;
export const PET_VAR = [{ id: 0, name: 'Normal', mul: 1, tag: '' }, { id: 1, name: 'Dourado', mul: 2, tag: '★' }, { id: 2, name: 'Arco-íris', mul: 4, tag: '✦' }];
export const PET_FUSE = 5; // 5 iguais viram 1 da próxima variante
// cada pet tem UMA habilidade só dele: nome, o que faz, teto somado e cor do brilho
export const PET_BONUS = {
  coleta: ['Bicadas', 'chance de render mais em flores, cogumelos e frutinhas', .30, '#ffe27a'],
  sorte: ['Sorte de joaninha', 'chance de render mais ao coletar qualquer coisa', .30, '#ff6a6a'],
  fazenda: ['Dedo verde', 'chance de colher mais na fazenda', .40, '#6fd27a'],
  pesca: ['Olho de águia', 'chance de pescar um peixe a mais', .30, '#7fd8ff'],
  tesouro: ['Faro de tesouro', 'chance de achar tesouro ao pescar', .25, '#f0c58a'],
  sede: ['Casco de água', 'a sede cai mais devagar', .50, '#4ac8ff'],
  ovo: ['Farejador de ovos', 'mais chance de achar ovos nos arbustos', .30, '#fff'],
  venda: ['Barganha', 'vende mais caro nas barracas', .30, '#ff9a4a'],
  escudo: ['Uivo protetor', 'bichos hostis só te notam bem de perto', .60, '#9aa3b8'],
  fome: ['Barriga de bambu', 'a fome cai mais devagar', .50, '#c8f0c0'],
  luz: ['Olhos de coruja', 'enxerga melhor à noite', .60, '#ffd98a'],
  lenha: ['Garras lenhadoras', 'chance de render mais em árvores', .40, '#b07a4a'],
  mina: ['Sopro de fogo', 'chance de render mais ao minerar', .40, '#ff7a3b'],
  cacada: ['Caça de tigre', 'bichos hostis soltam mais itens', .50, '#ffb13b'],
  desconto: ['Corpo de cristal', 'compra mais barato nas barracas', .25, '#8be9ff'],
  xp: ['Brilho de unicórnio', 'ganha mais XP nas habilidades', .50, '#ffb0f0'],
  vel: ['Asas de fênix', 'anda mais rápido', .20, '#ffb13b'],
  domar: ['Voz de dragão', 'mais chance de fazer amizade com bichinhos', .40, '#e8505b'],
  salario: ['Bênção estelar', 'empregos pagam mais bolotas', .50, '#c9b8ff'],
};
export const PET_INFO = {
  pintinho: { r: 'c', b: 'coleta', v: .04 }, joaninha: { r: 'c', b: 'sorte', v: .02 }, sapinho: { r: 'c', b: 'fazenda', v: .03 }, passarinho: { r: 'c', b: 'pesca', v: .04 },
  gatinho: { r: 'i', b: 'tesouro', v: .03 }, tartaruga: { r: 'i', b: 'sede', v: .06 },
  coelhinho: { r: 'r', b: 'ovo', v: .02 }, raposinha: { r: 'r', b: 'venda', v: .04 }, lobinho: { r: 'r', b: 'escudo', v: .08 }, panda: { r: 'r', b: 'fome', v: .07 }, coruja: { r: 'r', b: 'luz', v: .08 },
  ursinho: { r: 'e', b: 'lenha', v: .08 }, dragaozinho: { r: 'e', b: 'mina', v: .08 }, tigre: { r: 'e', b: 'cacada', v: .08 }, golem: { r: 'e', b: 'desconto', v: .04 },
  unicornio: { r: 'l', b: 'xp', v: .10 }, fenix: { r: 'l', b: 'vel', v: .08 }, dragaorei: { r: 'l', b: 'domar', v: .10 }, espirito: { r: 'l', b: 'salario', v: .10 },
};
export const petKey = (id, v = 0) => id + ':' + v;
export const parsePetKey = k => { const [id, v] = String(k).split(':'); return PET_INFO[id] && PET_VAR[+v] ? { id, v: +v } : null; };
// soma dos bônus de uma lista de chaves equipadas
export const petBonuses = keys => { const o = {}; for (const b of Object.keys(PET_BONUS)) o[b] = 0; for (const k of keys) { const p = parsePetKey(k); if (!p) continue; const i = PET_INFO[p.id]; o[i.b] += i.v * PET_VAR[p.v].mul; } for (const b of Object.keys(o)) o[b] = Math.min(PET_BONUS[b][2], o[b]); return o; };
export const TRADE = { range: 140, maxStacks: 10, lockMs: 3000 };

export const ANI = {
  passarinho: {"name":"Passarinho","kind":"dom","sh":"bird","col":"#7fd8ff","acc":"#ffd34d","sz":1,"food":"fruta","pet":"passarinho","chance":0.5,"day":1},
  pato: {"name":"Pato","kind":"neu","sh":"bird","col":"#f6f0e0","acc":"#ff9a2a","sz":1.2,"fact":"O pato mergulha de cabeça, e a pena dele não molha."},
  coelhinho: {"name":"Coelhinho","kind":"dom","sh":"quad","col":"#f4f0f0","acc":"#ffb0c8","sz":1,"food":"cenoura","pet":"coelhinho","chance":0.35,"ears":1},
  borboleta: {"name":"Borboleta","kind":"neu","sh":"bug","col":"#ff9ad5","acc":"#ffe36e","sz":0.9,"fact":"Borboletas sentem o gosto com os pezinhos.","day":1},
  pombo: {"name":"Pombo","kind":"neu","sh":"bird","col":"#b9c0d8","acc":"#6b7396","sz":1,"fact":"Pombos nunca esquecem o caminho de casa."},
  gatinho: {"name":"Gatinho","kind":"dom","sh":"quad","col":"#f0c58a","acc":"#8a5a2a","sz":1,"food":"peixe","pet":"gatinho","chance":0.3,"ears":2},
  caranguejo: {"name":"Caranguejo","kind":"neu","sh":"crab","col":"#ff6a5a","acc":"#ffb0a0","sz":1,"fact":"Caranguejos andam de lado porque as pernas dobram assim."},
  tartaruga: {"name":"Tartaruga","kind":"dom","sh":"shell","col":"#58b94f","acc":"#8a6a3a","sz":1.2,"food":"junco","pet":"tartaruga","chance":0.25},
  gaivota: {"name":"Gaivota","kind":"neu","sh":"bird","col":"#ffffff","acc":"#ffb13b","sz":1.2,"fact":"A gaivota acompanha os barcos de pesca de longe.","day":1},
  raposinha: {"name":"Raposinha","kind":"dom","sh":"quad","col":"#ff9a4a","acc":"#fff3e0","sz":1.1,"food":"ovo","pet":"raposinha","chance":0.2,"ears":2,"tail":1},
  javali: {"name":"Javali","kind":"hos","sh":"quad","col":"#6b5646","acc":"#e8e0c8","sz":1.4,"drop":"carvao","n":2,"ears":1},
  coruja: {"name":"Coruja","kind":"dom","sh":"bird","col":"#a07a55","acc":"#ffe9a0","sz":1.1,"food":"cogumelo","pet":"coruja","chance":0.2,"night":1},
  aranha: {"name":"Aranha","kind":"hos","sh":"bug8","col":"#2a2438","acc":"#ff4a6a","sz":1,"drop":"corda","n":1},
  lobinho: {"name":"Lobinho","kind":"dom","sh":"quad","col":"#9aa3b8","acc":"#e8eef8","sz":1.3,"food":"osso","pet":"lobinho","chance":0.15,"ears":2,"tail":1},
  camelo: {"name":"Camelo","kind":"neu","sh":"quad","col":"#d6a860","acc":"#b88a40","sz":1.7,"fact":"O camelo guarda gordura na corcunda, não água.","hump":1},
  cobra: {"name":"Cobra","kind":"hos","sh":"snake","col":"#6ab04c","acc":"#2f6a2a","sz":1,"drop":"cacto","n":1},
  escorpiao: {"name":"Escorpião","kind":"hos","sh":"crab","col":"#c4803a","acc":"#5a3a1a","sz":1,"drop":"ambar","n":1},
  lagarto: {"name":"Lagarto","kind":"neu","sh":"snake","col":"#d8c050","acc":"#8a7a20","sz":0.8,"fact":"O lagarto toma sol para esquentar o corpo."},
  pinguim: {"name":"Pinguim","kind":"neu","sh":"bird","col":"#2b3250","acc":"#ffffff","sz":1.2,"fact":"Pinguins escorregam de barriga no gelo porque é mais rápido.","belly":1},
  ursinho: {"name":"Ursinho","kind":"dom","sh":"quad","col":"#b07a4a","acc":"#e0b080","sz":1.6,"food":"mel","pet":"ursinho","chance":0.12,"ears":1},
  sapinho: {"name":"Sapinho","kind":"dom","sh":"shell","col":"#6fd27a","acc":"#2f8a4a","sz":0.9,"food":"fruta","pet":"sapinho","chance":0.4},
  jacare: {"name":"Jacaré","kind":"hos","sh":"snake","col":"#4a8a3a","acc":"#cfe8a0","sz":1.8,"drop":"lodo","n":2},
  libelula: {"name":"Libélula","kind":"neu","sh":"bug","col":"#8be9ff","acc":"#ffffff","sz":0.9,"fact":"A libélula pode voar para trás e pairar no ar.","day":1},
  cabra: {"name":"Cabra","kind":"neu","sh":"quad","col":"#e8e0d0","acc":"#8a8070","sz":1.2,"fact":"Cabras sobem em pedras íngremes sem tropeçar.","horns":1},
  morcego: {"name":"Morcego","kind":"hos","sh":"bat","col":"#4a3a66","acc":"#ff7a9a","sz":1,"drop":"pinha","n":1,"night":1},
  panda: {"name":"Panda","kind":"dom","sh":"quad","col":"#f4f4f4","acc":"#1a1a22","sz":1.6,"food":"junco","pet":"panda","chance":0.15,"ears":1},
  vaca: {"name":"Vaca","kind":"neu","sh":"quad","col":"#f6f6f6","acc":"#2a2a30","sz":1.8,"fact":"A vaca passa horas mastigando devagarinho.","horns":1,"spots":1},
  galinha: {"name":"Galinha","kind":"farm","sh":"bird","col":"#fff3d6","acc":"#e8503a","sz":1.1,"give":"ovo","n":1,"cool":600,"fact":"A galinha aprecia um cantinho quieto para botar ovos."},
  gosma: {"name":"Gosma","kind":"hos","sh":"blob","col":"#7ad66a","acc":"#d8ffb0","sz":1,"drop":"gosma","n":1},
  cogumonstro: {"name":"Cogumonstro","kind":"hos","sh":"shroom","col":"#c8503a","acc":"#f4e8d0","sz":1.2,"drop":"cogumelo","n":2},
  esqueleto: {"name":"Esqueleto","kind":"hos","sh":"skel","col":"#e8e4d4","acc":"#6a5a8a","sz":1.4,"drop":"osso","n":1},
  fantasma: {"name":"Fantasma","kind":"hos","sh":"ghost","col":"#cfd8ff","acc":"#6a5aff","sz":1.3,"drop":"essencia","n":1,"night":1},
  lobosombrio: {"name":"Lobo Sombrio","kind":"hos","sh":"quad","col":"#3a3550","acc":"#ff4a5a","sz":1.6,"drop":"presa","n":1,"night":1,"ears":2,"tail":1},
  golempedra: {"name":"Golem de Pedra","kind":"hos","sh":"golem","col":"#8a94a6","acc":"#6ff0b8","sz":2,"drop":"nucleo","n":1},
  reigosma: {"name":"Rei Gosma","kind":"hos","sh":"blob","col":"#58b84a","acc":"#ffd34d","sz":2.6,"drop":"coroa","n":1,"boss":1},
  ovelha: {"name":"Ovelha","kind":"neu","sh":"quad","col":"#f0eee4","acc":"#6a6258","sz":1.3,"fact":"A lã da ovelha cresce o ano inteiro.","wool":1},
};
for (const k of Object.keys(ANI)) ANI[k].id = k;
export const ANI_SPAWNS = [["passarinho",63,30,2.56,2.35,0.099,0.56,5.35],["passarinho",113,70,2.64,2.45,0.12,4.48,3.62],["passarinho",94,43,2.01,1.91,0.161,3.27,5.48],["pato",51,83,3.36,1.29,0.162,2.2,2.25],["pato",98,72,1.94,1.24,0.128,5.49,4.54],["coelhinho",86,50,3.74,2.26,0.19,2.41,4.92],["coelhinho",108,38,3.44,2.44,0.091,4.63,5.29],["borboleta",121,6,3.15,1.04,0.122,0.69,3.21],["borboleta",90,56,2.55,1.69,0.197,4.84,4.12],["borboleta",58,46,2.72,1.75,0.123,5.92,2.4],["pombo",80,43,2.65,2.15,0.123,3.98,0.77],["pombo",37,70,2.17,2.05,0.118,2.59,4.61],["gatinho",88,67,3.64,1.62,0.13,2.47,6.08],["caranguejo",154,53,2.67,1.67,0.152,3.22,4.35],["caranguejo",138,63,2.26,2.35,0.133,2.32,0.03],["caranguejo",165,66,1.5,1.9,0.187,0.11,3.74],["tartaruga",136,25,3.27,2.25,0.113,6.25,2.82],["tartaruga",170,72,2.62,1.06,0.094,4.57,1.99],["gaivota",139,77,1.89,2.01,0.192,2.48,4.32],["gaivota",134,48,2.41,2.95,0.124,3.24,3.62],["gaivota",210,24,2.26,2.05,0.12,2.81,2.38],["passarinho",145,80,3.85,1.04,0.149,3.72,0.14],["passarinho",149,28,2.02,1.52,0.087,1.07,1.18],["tartaruga",338,11,1.73,1.3,0.199,3.91,6.18],["caranguejo",275,74,2.1,2.5,0.115,3.01,0.45],["gaivota",295,57,2.23,2.77,0.181,0.79,4.9],["raposinha",66,140,3.54,1.38,0.132,1.64,0.79],["raposinha",97,155,3.43,2.93,0.082,4.66,5.44],["javali",100,158,1.83,2.56,0.163,1.59,2.32],["javali",68,146,1.84,2.22,0.163,4.66,3.65],["coruja",61,114,1.85,2.96,0.139,2.12,4.52],["coruja",68,143,3.09,1.84,0.092,4.23,6.26],["aranha",64,122,3.83,2.46,0.139,2.11,0.2],["aranha",49,126,2.98,2.78,0.118,6.07,5.28],["lobinho",49,124,1.72,1.49,0.104,2.45,3.71],["borboleta",103,107,2.97,1.27,0.111,5.05,2.88],["borboleta",51,125,2.15,1.18,0.166,3.07,5.94],["camelo",149,166,1.69,2.08,0.095,5.03,3.67],["camelo",203,128,2.26,2.94,0.107,4.57,5.69],["cobra",228,145,2.79,1.7,0.125,5.41,1.93],["cobra",143,154,2.41,1.01,0.089,0.87,0.27],["cobra",192,128,2.46,2.33,0.151,4.22,6.21],["escorpiao",142,129,3.65,2.65,0.16,5.5,5.66],["escorpiao",138,146,3.76,1.09,0.134,2.09,1.13],["escorpiao",199,149,1.98,1.46,0.139,0.28,2.55],["lagarto",239,156,1.86,1.91,0.116,6.07,2.81],["lagarto",218,181,1.86,1.06,0.155,2.96,1.42],["lagarto",140,105,3.88,2.35,0.108,5.85,0.77],["pinguim",366,138,1.54,2.13,0.174,3.16,1.69],["pinguim",316,160,3.59,1.75,0.136,4.37,1.3],["pinguim",354,180,3.13,2.59,0.148,3.28,1.49],["pinguim",350,109,3,2.74,0.088,2.15,2.32],["lobinho",356,178,3.74,1.17,0.126,2.74,1.31],["lobinho",330,139,3.71,1.8,0.174,4.96,5.55],["ursinho",315,123,3.8,1.01,0.113,0.92,0.3],["sapinho",107,212,1.85,2.83,0.095,4.65,3.58],["sapinho",51,259,2.01,2.62,0.175,4.03,2.24],["sapinho",84,264,2.23,2.97,0.117,2.63,5.21],["jacare",21,201,3.54,2.07,0.18,0.41,4.58],["jacare",14,208,3.06,1.96,0.097,6,4.7],["cobra",39,218,2.65,2.83,0.157,5.79,4.85],["cobra",103,221,1.51,1.46,0.186,0.46,1.87],["libelula",108,218,3.22,1.94,0.102,2.07,0.63],["libelula",104,221,2.98,1.53,0.18,0.71,3.86],["libelula",107,214,1.61,1.8,0.086,3.36,2.99],["cabra",228,242,2.71,1.68,0.086,0.88,5.23],["cabra",212,199,2.66,1.79,0.177,4.85,3.69],["cabra",141,265,2.01,2.23,0.149,4.98,5.39],["morcego",220,249,2.73,1.75,0.089,2.63,2.55],["morcego",190,250,1.68,1.4,0.145,2.48,3.53],["morcego",149,249,1.83,1.14,0.138,4.45,4.3],["ursinho",204,249,1.59,1.22,0.16,4.32,2.19],["panda",216,240,2.78,1.14,0.114,5.78,1.82],["vaca",319,265,2.19,2.65,0.124,0.7,0.18],["vaca",373,227,1.57,2.47,0.17,4.1,5.1],["vaca",312,280,2.03,2.29,0.105,3.51,4.83],["galinha",348,270,3.36,1.22,0.164,0.36,0.14],["galinha",302,266,3.76,1.96,0.097,3.59,1.33],["galinha",326,240,2.82,2.47,0.09,3.24,2.74],["galinha",332,232,1.89,2.1,0.147,4.8,0.29],["ovelha",344,210,3.23,1.4,0.173,1.42,2.23],["ovelha",272,278,2.42,2,0.116,5.69,2.97],["ovelha",285,227,3.34,1.49,0.13,4.79,1.59],["coelhinho",348,243,2.07,2.7,0.172,0.17,5.18],["coelhinho",352,274,1.9,1.11,0.082,5.71,4.13],["coelhinho",308,204,1.5,2.99,0.167,5.36,3.12],["pombo",297,336,2.27,2.19,0.112,5.11,1.3],["pombo",354,339,3.31,2.69,0.116,1.47,1.88],["pombo",296,371,2.98,1.32,0.083,0.2,5.77],["gatinho",297,343,3.36,1.79,0.166,5.07,1.43],["gatinho",359,327,3.01,2.72,0.088,4.5,1.53],["passarinho",356,358,3.14,2.16,0.088,3.7,2.15],["passarinho",308,301,3.5,2.82,0.095,3.35,3.58],["gosma",11,105,1.89,1.79,0.17,0.64,2.03],["gosma",66,146,1.51,1.78,0.186,4.04,0.48],["gosma",101,157,1.8,2.69,0.091,5.05,5.75],["gosma",50,126,3.77,1.14,0.174,0,5.98],["gosma",60,258,2.07,1.2,0.123,0.7,2.25],["gosma",83,239,3.59,1.22,0.138,1.42,0.36],["gosma",9,201,3.9,1.11,0.125,2.33,3.44],["gosma",24,203,1.69,1.02,0.134,2.19,6.11],["gosma",286,203,2.7,2.94,0.172,2.34,1],["gosma",268,240,3.98,1.2,0.131,4.31,5.36],["gosma",270,212,3.22,1.7,0.099,6.04,5.28],["cogumonstro",52,157,1.83,2.01,0.101,1.86,3.22],["cogumonstro",69,146,2.91,2.77,0.081,1.24,2.04],["cogumonstro",92,128,1.95,2.26,0.152,2.03,1.39],["cogumonstro",17,262,2.46,1.51,0.184,2.32,4.93],["cogumonstro",53,280,2.64,1.34,0.121,1.39,2.97],["esqueleto",152,198,2.13,1.62,0.082,3.16,1.34],["esqueleto",206,215,2.22,2.44,0.119,0.45,5.27],["esqueleto",186,200,1.66,1.49,0.159,0.51,1.13],["esqueleto",139,240,1.55,1.54,0.085,4.6,4.72],["esqueleto",204,177,2.78,1.84,0.185,4.62,4.06],["esqueleto",221,167,2.56,2.82,0.097,2.06,0.8],["esqueleto",148,179,1.6,1.05,0.154,4.27,1.18],["fantasma",67,222,1.79,1.18,0.163,4.23,1.43],["fantasma",108,218,2.93,1.59,0.176,1.61,1.45],["fantasma",103,206,3.13,2.54,0.149,0.84,5.29],["fantasma",91,156,2.89,2.04,0.169,2.68,3.06],["fantasma",92,154,2.01,1.81,0.132,4.44,2.31],["lobosombrio",59,118,2.74,1.2,0.104,0.54,0.82],["lobosombrio",100,132,1.85,2.08,0.182,6.21,0.64],["lobosombrio",349,112,2.9,2.73,0.113,4.32,0.77],["lobosombrio",321,140,2.37,2.85,0.116,2.88,5.59],["lobosombrio",345,142,1.99,1.84,0.084,2.19,4.85],["golempedra",236,250,1.64,1.08,0.166,2.8,2.86],["golempedra",224,243,2.02,1.28,0.164,2.85,5.1],["golempedra",369,140,2.28,2.98,0.084,0.09,4.38],["reigosma",58,219,2.55,1.07,0.126,5.1,0.99],["reigosma",206,249,2.18,1.4,0.153,1.43,2.19],["javali",327,213,2.99,1.54,0.134,6.06,2.58],["javali",321,261,1.87,1.83,0.127,2.8,0.98],["aranha",139,201,3.57,1.99,0.139,5.42,5.74],["aranha",153,237,3.83,2.05,0.089,1.34,1.47],["morcego",92,134,2,2.51,0.13,3.66,4.95],["morcego",62,143,3.28,2.8,0.13,3.49,4.57]].map(([sp, hx, hy, rx, ry, w, p1, p2], id) => ({ id, sp, hx, hy, rx, ry, w, p1, p2 }));
// posição (em tiles) do bicho no instante t (ms): passeia devagar em volta do ponto de casa, sempre por chão livre
export const aniPos = (a, ms) => { const t = ms / 1000; return { x: a.hx + .5 + a.rx * Math.sin(t * a.w + a.p1), y: a.hy + .5 + a.ry * Math.cos(t * a.w * 1.31 + a.p2), f: Math.cos(t * a.w + a.p1) >= 0 ? 1 : -1 }; };
// aparece nesta hora do dia? (corujas e morcegos só de noite; borboletas, passarinhos e libélulas só de dia)
export const aniAwake = (a, hr) => { const d = ANI[a.sp]; const night = hr >= 19 || hr < 5.5; return d.night ? night : d.day ? !night : true; };

/* ───── combate: vida, armas e monstros ───── */
export const COMBAT = { reach: 36, cd: 430, hp: 100, hpLv: 6, regenAfter: 9000, regenPS: 1.4, touchCd: 1100, deathLoss: .1, deathCap: 40 };
export const maxHp = lvl => COMBAT.hp + COMBAT.hpLv * lvl;
export const WEAPON = { espada: [0, 7, 11, 17, 26], machado: [0, 4, 6, 8, 11], picareta: [0, 3, 5, 6, 8], foice: [0, 3, 4, 5, 6] }; // dano por grau; sem arma = 2
export const weaponDmg = (tool, tier = 1) => WEAPON[tool]?.[Math.max(1, Math.min(4, tier))] || 2;
// hp, atk (dano por toque), xp de Combate, bol (Bolotas), re (s para voltar), spd (velocidade de perseguição), drops [item, chance, min, max]
export const FOE = {
  javali: { hp: 34, atk: 9, xp: 10, bol: 4, re: 90, drops: [['presa', .25, 1, 1]] },
  aranha: { hp: 18, atk: 6, xp: 6, bol: 3, re: 70, drops: [['gosma', .2, 1, 1]] },
  cobra: { hp: 22, atk: 8, xp: 8, bol: 3, re: 80, drops: [['presa', .2, 1, 1]] },
  escorpiao: { hp: 26, atk: 9, xp: 9, bol: 4, re: 80, drops: [['presa', .25, 1, 1]] },
  jacare: { hp: 62, atk: 14, xp: 18, bol: 8, re: 120, drops: [['presa', .5, 1, 2]] },
  morcego: { hp: 16, atk: 6, xp: 6, bol: 3, re: 70, drops: [['essencia', .1, 1, 1]] },
  gosma: { hp: 24, atk: 5, xp: 6, bol: 2, re: 60, drops: [['gosma', 1, 1, 2]] },
  cogumonstro: { hp: 42, atk: 9, xp: 12, bol: 5, re: 90, drops: [['cogumelo', .8, 1, 3], ['gosma', .3, 1, 1]] },
  esqueleto: { hp: 50, atk: 12, xp: 16, bol: 7, re: 100, drops: [['osso', .9, 1, 3], ['presa', .2, 1, 1]] },
  fantasma: { hp: 38, atk: 11, xp: 16, bol: 8, re: 110, drops: [['essencia', .5, 1, 1]] },
  lobosombrio: { hp: 72, atk: 16, xp: 24, bol: 12, re: 140, drops: [['presa', .8, 1, 2], ['essencia', .35, 1, 1]] },
  golempedra: { hp: 150, atk: 22, xp: 40, bol: 25, re: 200, drops: [['nucleo', .9, 1, 1], ['pedra', 1, 3, 6], ['cristal', .2, 1, 1]] },
  reigosma: { hp: 460, atk: 24, xp: 160, bol: 120, re: 600, boss: 1, drops: [['coroa', 1, 1, 1], ['gosma', 1, 6, 10], ['essencia', .8, 1, 3]] },
};
export const ANI_ACT = { reach: 70, hideOk: 25, hideFail: 15, hideHos: 90, hideFarm: 0 };

/* ───── Cidade Aurora: Mural de Empregos ───── */
export const CAREER = [['Estagiário', 0, 1], ['Auxiliar', 3, 1.1], ['Profissional', 8, 1.2], ['Especialista', 15, 1.35], ['Gerente', 30, 1.5], ['Diretor', 60, 1.75]];
export const careerOf = n => { let i = 0; for (let k = 0; k < CAREER.length; k++) if (n >= CAREER[k][1]) i = k; const nx = CAREER[i + 1]; return { lv: i, name: CAREER[i][0], mul: CAREER[i][2], n, next: nx ? nx[1] : null, nextName: nx ? nx[0] : null }; };
export const JOB_POOL = [
  { id: 'cafe1', t: 'Pedido do Café Aurora', d: 'O café está sem estoque para a hora do almoço.', need: { suco: 2, pao: 2 }, pay: 90, at: 'aurora4' },
  { id: 'cafe2', t: 'Sopa e chá para o café', d: 'Um grupo grande acabou de chegar.', need: { sopa: 2, cha: 1 }, pay: 95, at: 'aurora4' },
  { id: 'peix1', t: 'Peixaria sem carpa', d: 'O freguês pediu peixe fresquinho.', need: { carpa: 2 }, pay: 60, at: 'aurora2' },
  { id: 'peix2', t: 'Banquete de peixes', d: 'A peixaria monta uma vitrine variada.', need: { truta: 1, tilapia: 2 }, pay: 85, at: 'aurora2' },
  { id: 'peix3', t: 'Peixe assado para o jantar', d: 'Um restaurante da avenida encomendou.', need: { peixeassado: 2 }, pay: 70, at: 'aurora2' },
  { id: 'obra1', t: 'Obra na avenida', d: 'Faltam materiais para fechar o muro.', need: { tijolo: 6, tabua: 4 }, pay: 110, at: 'aurora6' },
  { id: 'joia1', t: 'Cristais para a vitrine', d: 'A joalheria quer cristais brilhantes.', need: { cristal: 2 }, pay: 80, at: 'aurora3' },
  { id: 'joia2', t: 'Colar de pérola e âmbar', d: 'Uma encomenda especial de aniversário.', need: { perola: 1, ambar: 1 }, pay: 120, at: 'aurora3' },
  { id: 'horta1', t: 'Cesta da horta', d: 'Hortifruti precisa de legumes frescos.', need: { tomate: 4, cenoura: 4 }, pay: 70, at: 'aurora5' },
  { id: 'horta2', t: 'Abóboras para a feira', d: 'A feira de domingo está chegando.', need: { abobora: 2 }, pay: 55, at: 'aurora5' },
  { id: 'pad1', t: 'Pães para o bairro', d: 'A padaria vendeu tudo cedo.', need: { pao: 4 }, pay: 70, at: 'aurora1' },
  { id: 'pad2', t: 'Torta de maçã', d: 'Encomenda de torta para uma festa.', need: { torta: 1 }, pay: 85, at: 'aurora4' },
  { id: 'feira1', t: 'Mel e ovos frescos', d: 'O mercado quer produtos do campo.', need: { mel: 2, ovo: 4 }, pay: 75, at: 'aurora1' },
  { id: 'trip1', t: 'Entrega: bolo do café', d: 'Pegue a caixa no Café Aurora e leve à Joalheria Estrela.', trip: ['aurora4', 'aurora3'], pay: 55 },
  { id: 'trip2', t: 'Entrega: tijolos amostra', d: 'Pegue a caixa na Casa de Construção e leve ao Mercado Aurora.', trip: ['aurora6', 'aurora1'], pay: 50 },
  { id: 'trip3', t: 'Entrega: peixe do dia', d: 'Pegue o isopor na Peixaria e leve ao Café Aurora.', trip: ['aurora2', 'aurora4'], pay: 55 },
  { id: 'trip4', t: 'Entrega: sementes novas', d: 'Pegue o pacote no Hortifruti e leve à Casa de Construção.', trip: ['aurora5', 'aurora6'], pay: 60 },
  { id: 'trip5', t: 'Entrega: brinco de cristal', d: 'Pegue a caixinha na Joalheria e leve ao Hortifruti.', trip: ['aurora3', 'aurora5'], pay: 65 },
];
export const JOB_N = 5, JOB_TRIP_MS = 20 * 60 * 1000;
// 5 vagas por dia, sempre as mesmas para todo mundo naquele dia (3 de entregar itens e 2 entregas a pé)
export const jobsFor = day => {
  const rnd = (() => { let a = (day * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
  const pick = (list, n) => { const l = [...list], o = []; while (o.length < n && l.length) o.push(l.splice(Math.floor(rnd() * l.length), 1)[0]); return o; };
  return [...pick(JOB_POOL.filter(j => !j.trip), 3), ...pick(JOB_POOL.filter(j => j.trip), 2)];
};
