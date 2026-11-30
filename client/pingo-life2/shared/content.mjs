// Conteúdo do Pingo Life 2: catálogo, comidas, missões, conquistas, níveis.
// Módulo puro (sem DOM, sem Node): o servidor decide, o cliente só exibe.

import { EXTRA_ROWS, EXTRA_FOODS, EXTRA_SKINS, EXTRA_OUTLINES, FOOD_CATS } from './extra.mjs?v=20261116-life2f';
import { SECRET_ROWS, SECRET_IDS, SECRET_SKINS, SECRET_OUTLINES } from './secret.mjs?v=20261116-life2f';
export { FOOD_CATS, SECRET_IDS };

export const SLOTS = {
  room: ['bed', 'rug', 'plant', 'lamp', 'screen', 'wall'],
  wear: ['head', 'face', 'neck', 'back', 'hand'],
  // Aparência do corpo: cada espaço sempre tem uma opção padrão (grátis).
  body: ['skin', 'pattern', 'outline', 'eyes', 'mouth', 'cheeks', 'tip', 'aura'],
  skin: ['skin'],
};
export const SLOT_LABEL = {
  bed: 'Cama', rug: 'Tapete', plant: 'Planta', lamp: 'Luz', screen: 'Tela', wall: 'Parede',
  head: 'Cabeça', face: 'Rosto', neck: 'Pescoço', back: 'Costas', hand: 'Mãos',
  skin: 'Cor', pattern: 'Estampa', outline: 'Contorno', eyes: 'Olhos', mouth: 'Boca', cheeks: 'Bochechas', tip: 'Antena', aura: 'Aura',
};
// Grupos usados nas abas de Quarto e da Loja.
export const GROUPS = [
  ['corpo', 'Corpo', ['skin', 'pattern', 'outline']],
  ['rosto', 'Rosto', ['eyes', 'mouth', 'cheeks', 'face']],
  ['roupas', 'Roupas', ['head', 'neck', 'back', 'hand']],
  ['efeitos', 'Efeitos', ['tip', 'aura']],
  ['quarto', 'Quarto', ['bed', 'rug', 'plant', 'lamp', 'screen', 'wall']],
];
export const ALL_SLOTS = [...SLOTS.room, ...SLOTS.wear, ...SLOTS.body];
export const NAME_RE = /^[\p{L}\p{N} .'-]{1,14}$/u;
export const HEX_RE = /^#[0-9a-fA-F]{6}$/;

// [id, nome, preço, slot, nível mínimo, legado?]
// Os quatro itens "legado" já existiam; os ids são preservados para que quem
// já comprou continue com eles.
const RAW = [
  ['cama-azul', 'Cama de lençol azul', 0, 'bed', 1],
  ['cama-nuvem', 'Cama nuvem', 30, 'bed', 3],
  ['cama-foguete', 'Cama foguete', 60, 'bed', 8],

  ['tapete-liso', 'Tapete liso', 0, 'rug', 1],
  ['tapete-listrado', 'Tapete listrado', 6, 'rug', 1, true],
  ['tapete-bordado', 'Tapete bordado', 8, 'rug', 1, true],
  ['tapete-menta', 'Tapete menta', 10, 'rug', 2],
  ['tapete-lua', 'Tapete lua', 24, 'rug', 5],
  ['tapete-arco', 'Tapete arco-íris', 40, 'rug', 10],

  ['vaso-broto', 'Broto no vaso', 0, 'plant', 1],
  ['vaso-flor', 'Vaso florido', 6, 'plant', 1, true],
  ['vaso-cacto', 'Cacto do sol', 8, 'plant', 1, true],
  ['vaso-jiboia', 'Jiboia pendente', 12, 'plant', 2],
  ['vaso-samambaia', 'Samambaia', 14, 'plant', 3],
  ['bonsai', 'Bonsai', 30, 'plant', 7],

  ['luz-abajur', 'Abajur', 0, 'lamp', 1],
  ['luz-lava', 'Lâmpada de lava', 28, 'lamp', 4],
  ['luz-estrela', 'Luz de estrela', 36, 'lamp', 6],
  ['luz-wifi', 'Neon Wi-Fi', 50, 'lamp', 9],

  ['tv-tubo', 'TV de tubo', 20, 'screen', 3],
  ['tv-plana', 'TV de tela plana', 45, 'screen', 6],
  ['arcade', 'Fliperama', 80, 'screen', 12],

  ['poster-pingo', 'Retrato do Pingo', 0, 'wall', 1],
  ['poster-onda', 'Pôster onda', 10, 'wall', 1],
  ['poster-lua', 'Pôster lua', 14, 'wall', 2],
  ['bandeirola', 'Bandeirola', 12, 'wall', 3],
  ['relogio', 'Relógio de parede', 18, 'wall', 4],

  // Cabeça
  ['laco', 'Laço', 12, 'head', 1],
  ['presilha-estrela', 'Presilha de estrela', 18, 'head', 2],
  ['gorro', 'Gorro', 15, 'head', 3],
  ['bone', 'Boné', 16, 'head', 2],
  ['orelha-gato', 'Orelhas de gato', 22, 'head', 4],
  ['flor-cabeca', 'Florzinha', 14, 'head', 2],
  ['chapeu-festa', 'Chapéu de festa', 18, 'head', 3],
  ['fone', 'Fones de ouvido', 26, 'head', 5],
  ['chef', 'Chapéu de chef', 24, 'head', 5],
  ['cartola', 'Cartola', 34, 'head', 6],
  ['cowboy', 'Chapéu de cowboy', 34, 'head', 7],
  ['bruxa', 'Chapéu de bruxa', 36, 'head', 8],
  ['diabinho', 'Chifrinhos', 30, 'head', 9],
  ['aureola', 'Auréola', 50, 'head', 11],
  ['coroa', 'Coroa', 80, 'head', 10],

  // Rosto
  ['oculos-redondo', 'Óculos redondos', 16, 'face', 1],
  ['oculos-angular', 'Óculos angulares', 16, 'face', 2],
  ['curativo', 'Curativo no nariz', 8, 'face', 1],
  ['oculos-sol', 'Óculos de sol', 24, 'face', 4],
  ['oculos-estrela', 'Óculos de estrela', 30, 'face', 6],
  ['bigode', 'Bigodão', 20, 'face', 5],
  ['mascara', 'Máscara de herói', 32, 'face', 8],

  // Pescoço
  ['cachecol', 'Cachecol', 14, 'neck', 2],
  ['gravata', 'Gravata-borboleta', 12, 'neck', 1],
  ['sino', 'Coleira com sino', 14, 'neck', 2],
  ['lenco', 'Lenço', 16, 'neck', 3],
  ['perolas', 'Colar de pérolas', 28, 'neck', 6],
  ['medalha', 'Medalha de ouro', 40, 'neck', 9],

  // Costas
  ['mochila', 'Mochilinha', 20, 'back', 3],
  ['capa', 'Capa de herói', 30, 'back', 5],
  ['asas-anjo', 'Asas de anjo', 48, 'back', 8],
  ['asas-morcego', 'Asas de morcego', 48, 'back', 8],
  ['asas-borboleta', 'Asas de borboleta', 55, 'back', 10],

  // Mãos
  ['pirulito', 'Pirulito', 8, 'hand', 1],
  ['balao', 'Balão', 10, 'hand', 2],
  ['flor-mao', 'Flor', 10, 'hand', 2],
  ['controle', 'Controle de videogame', 22, 'hand', 4],
  ['microfone', 'Microfone', 24, 'hand', 5],
  ['varinha', 'Varinha mágica', 36, 'hand', 7],
  ['sorvete-mao', 'Casquinha de sorvete', 18, 'hand', 3],

  // Cor do corpo
  ['skin-azul', 'Azul Pingo', 0, 'skin', 1],
  ['skin-cyan', 'Ciano', 8, 'skin', 1],
  ['skin-rose', 'Rosa', 10, 'skin', 1],
  ['skin-mint', 'Menta', 10, 'skin', 1],
  ['skin-violet', 'Violeta', 12, 'skin', 2],
  ['skin-laranja', 'Laranja', 12, 'skin', 2],
  ['skin-vermelho', 'Vermelho', 12, 'skin', 2],
  ['skin-lima', 'Lima', 14, 'skin', 3],
  ['skin-turquesa', 'Turquesa', 14, 'skin', 3],
  ['skin-lavanda', 'Lavanda', 16, 'skin', 3],
  ['skin-pessego', 'Pêssego', 16, 'skin', 4],
  ['skin-chocolate', 'Chocolate', 18, 'skin', 4],
  ['skin-gelo', 'Gelo', 20, 'skin', 5],
  ['skin-grafite', 'Grafite', 20, 'skin', 5],
  ['skin-gold', 'Dourado', 60, 'skin', 5],
  ['skin-sunset', 'Pôr do sol', 40, 'skin', 8],
  ['skin-galaxia', 'Galáxia', 70, 'skin', 12],
  ['skin-arco', 'Arco-íris', 120, 'skin', 18],
  ['skin-personalizada', 'Cor livre (você escolhe)', 60, 'skin', 5],

  // Estampa
  ['estampa-nenhuma', 'Lisa', 0, 'pattern', 1],
  ['estampa-barriga', 'Barriguinha clara', 6, 'pattern', 1],
  ['estampa-bolinhas', 'Bolinhas', 12, 'pattern', 2],
  ['estampa-listras', 'Listras', 12, 'pattern', 2],
  ['estampa-manchas', 'Manchas', 14, 'pattern', 3],
  ['estampa-ondas', 'Ondas', 16, 'pattern', 4],
  ['estampa-coracoes', 'Corações', 18, 'pattern', 4],
  ['estampa-xadrez', 'Xadrez', 20, 'pattern', 6],
  ['estampa-estrelas', 'Estrelas', 24, 'pattern', 7],
  ['estampa-raios', 'Raios', 28, 'pattern', 9],

  // Contorno
  ['contorno-auto', 'Combina com a cor', 0, 'outline', 1],
  ['contorno-tinta', 'Tinta escura', 8, 'outline', 1],
  ['contorno-branco', 'Branco', 8, 'outline', 1],
  ['contorno-rosa', 'Rosa neon', 12, 'outline', 2],
  ['contorno-lima', 'Verde neon', 12, 'outline', 2],
  ['contorno-ouro', 'Dourado', 20, 'outline', 4],
  ['contorno-fogo', 'Fogo', 20, 'outline', 5],
  ['contorno-arco', 'Arco-íris', 60, 'outline', 10],

  // Olhos
  ['olhos-ovais', 'Olhos clássicos', 0, 'eyes', 1],
  ['olhos-pontinhos', 'Pontinhos', 6, 'eyes', 1],
  ['olhos-grandes', 'Olhões', 12, 'eyes', 2],
  ['olhos-sonolentos', 'Sonolentos', 12, 'eyes', 2],
  ['olhos-gato', 'Olhos de gato', 16, 'eyes', 3],
  ['olhos-brilhantes', 'Brilhantes', 20, 'eyes', 4],
  ['olhos-estrela', 'Olhos de estrela', 28, 'eyes', 6],
  ['olhos-coracao', 'Olhos de coração', 28, 'eyes', 6],

  // Boca
  ['boca-padrao', 'Boquinha', 0, 'mouth', 1],
  ['boca-gato', 'Boca de gatinho', 8, 'mouth', 1],
  ['boca-dentinho', 'Dentinho', 10, 'mouth', 2],
  ['boca-sorrisao', 'Sorrisão', 12, 'mouth', 2],
  ['boca-lingua', 'Língua de fora', 14, 'mouth', 3],
  ['boca-pequena', 'Bolinha', 8, 'mouth', 1],

  // Bochechas
  ['bochecha-auto', 'Só quando feliz', 0, 'cheeks', 1],
  ['bochecha-sempre', 'Sempre coradinho', 6, 'cheeks', 1],
  ['bochecha-sardas', 'Sardas', 10, 'cheeks', 2],
  ['bochecha-bigodes', 'Bigodes de gato', 12, 'cheeks', 2],
  ['bochecha-estrelas', 'Estrelinhas', 16, 'cheeks', 4],
  ['bochecha-listras', 'Listras de guerra', 16, 'cheeks', 5],
  ['bochecha-nenhuma', 'Sem bochechas', 4, 'cheeks', 1],

  // Antena
  ['ponta-mola', 'Mola clássica', 0, 'tip', 1],
  ['ponta-bolinha', 'Bolinha', 6, 'tip', 1],
  ['ponta-folha', 'Folhinha', 8, 'tip', 1],
  ['ponta-estrela', 'Estrela', 14, 'tip', 3],
  ['ponta-coracao', 'Coração', 14, 'tip', 3],
  ['ponta-flor', 'Florzinha', 16, 'tip', 4],
  ['ponta-lampada', 'Lâmpada', 20, 'tip', 5],
  ['ponta-wifi', 'Sinal Wi-Fi', 30, 'tip', 7],
  ['ponta-raio', 'Raio', 24, 'tip', 6],
  ['ponta-nenhuma', 'Sem antena', 4, 'tip', 1],

  // Aura (efeito animado em volta do Pingo)
  ['aura-nenhuma', 'Sem aura', 0, 'aura', 1],
  ['aura-bolhas', 'Bolhas', 20, 'aura', 3],
  ['aura-coracoes', 'Corações', 24, 'aura', 4],
  ['aura-folhas', 'Folhinhas', 24, 'aura', 4],
  ['aura-estrelas', 'Brilhos', 30, 'aura', 6],
  ['aura-notas', 'Notas musicais', 30, 'aura', 7],
  ['aura-neve', 'Neve', 34, 'aura', 8],
  ['aura-wifi', 'Ondas de sinal', 40, 'aura', 10],
  ['aura-fogo', 'Brasas azuis', 50, 'aura', 13],
];

export const CATALOG = Object.freeze(Object.fromEntries([...RAW, ...EXTRA_ROWS, ...SECRET_ROWS].map(([id, name, price, slot, minLevel, legacy]) => {
  const secret = SECRET_IDS.has(id);
  return [id, Object.freeze({ id, name, price, slot, minLevel, legacy: !!legacy, free: price === 0 && !secret, secret })];
})));

export const DEFAULTS = Object.freeze({
  bed: 'cama-azul', rug: 'tapete-liso', plant: 'vaso-broto', lamp: 'luz-abajur', wall: 'poster-pingo',
  skin: 'skin-azul', pattern: 'estampa-nenhuma', outline: 'contorno-auto', eyes: 'olhos-ovais', mouth: 'boca-padrao',
  cheeks: 'bochecha-auto', tip: 'ponta-mola', aura: 'aura-nenhuma',
});
export const CUSTOM_DEFAULT = '#3d7bff';

// ───────── Cores do corpo ─────────
// O Pingo é preenchido (corpo) com um degradê e contornado com brilho neon.
const toRgb = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const mixHex = (a, b, t) => { const A = toRgb(a), B = toRgb(b); return toHex(A.map((v, i) => v + (B[i] - v) * t)); };
export const shadeHex = (c, amt) => (amt >= 0 ? mixHex(c, '#ffffff', amt) : mixHex(c, '#000000', -amt));
const hsl = (h, s, l) => { h = ((h % 360) + 360) % 360; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return toHex([f(0) * 255, f(8) * 255, f(4) * 255]); };

function paletteFrom(hex, o = {}) {
  const dark = o.dark; // corpo escuro: olhos claros
  return {
    hex, body0: o.body0 || shadeHex(hex, 0.28), body1: o.body1 || shadeHex(hex, -0.24),
    line: o.line || shadeHex(hex, 0.6), glow: o.glow || shadeHex(hex, 0.1),
    eye: o.eye || (dark ? '#d9ecff' : shadeHex(hex, -0.8)), cheek: o.cheek || '#ff8fb0',
    patA: o.patA || shadeHex(hex, dark ? 0.35 : 0.5), patB: o.patB || shadeHex(hex, dark ? -0.2 : -0.38),
    stars: !!o.stars, anim: !!o.anim, dark: !!dark,
  };
}
const SKIN_BASE = {
  'skin-azul': ['#3d7bff', { eye: '#0a1555', line: '#8fe0ff', glow: '#26c6ff' }],
  'skin-cyan': ['#19c8e6'], 'skin-rose': ['#ff6fa3'], 'skin-mint': ['#4fe3a8'], 'skin-violet': ['#8f6bff'],
  'skin-laranja': ['#ff9a3d'], 'skin-vermelho': ['#f2515f'], 'skin-lima': ['#b6e83f'], 'skin-turquesa': ['#1fb8a6'],
  'skin-lavanda': ['#c3a8ff'], 'skin-pessego': ['#ffb08a'], 'skin-chocolate': ['#8a5a44', { line: '#e0b79e' }],
  'skin-gelo': ['#dff3ff', { line: '#ffffff', glow: '#9fdcff' }],
  'skin-grafite': ['#3a4256', { dark: true, line: '#9fb3ff', glow: '#7f93ff' }],
  'skin-gold': ['#ffc83d', { line: '#fff2b0' }],
  'skin-sunset': ['#ff8a4c', { body0: '#ffc15e', body1: '#ff4f9a', line: '#ffd9a8', glow: '#ff6fa0' }],
  'skin-galaxia': ['#5b3bc4', { dark: true, body0: '#4b2a9e', body1: '#0a0f3d', line: '#b9a2ff', glow: '#7f5cff', stars: true }],
  'skin-arco': ['#ff6fa3', { anim: true }],
  ...EXTRA_SKINS,
  ...SECRET_SKINS,
};
// Paleta final de uma cor. `custom` é o #rrggbb da cor livre; `t` anima o arco-íris.
export function palette(id, custom, t = 0) {
  if (id === 'skin-personalizada') { const hex = HEX_RE.test(custom || '') ? custom : CUSTOM_DEFAULT; const lum = toRgb(hex).reduce((a, v, i) => a + v * [0.3, 0.59, 0.11][i], 0); return paletteFrom(hex, { dark: lum < 70 }); }
  const [hex, o] = SKIN_BASE[id] || SKIN_BASE['skin-azul'];
  const p = paletteFrom(hex, o || {});
  if (p.anim) { const h = (t * 40) % 360; const c0 = hsl(h, 0.9, 0.62), c1 = hsl(h + 70, 0.9, 0.5); return paletteFrom(c0, { body0: c0, body1: c1, line: hsl(h + 30, 1, 0.82), glow: hsl(h, 1, 0.6), anim: true }); }
  return p;
}
export const SKINS = Object.fromEntries(Object.keys(SKIN_BASE).map(id => [id, palette(id)]));

// Contornos alternativos (o padrão acompanha a cor do corpo).
export const OUTLINES = {
  'contorno-tinta': { line: '#141a3c', glow: '#2a3270' }, 'contorno-branco': { line: '#ffffff', glow: '#cfe6ff' },
  'contorno-rosa': { line: '#ff6fe0', glow: '#ff3dcb' }, 'contorno-lima': { line: '#b6ff4d', glow: '#7dff2e' },
  'contorno-ouro': { line: '#ffd75a', glow: '#ffb400' }, 'contorno-fogo': { line: '#ffb066', glow: '#ff5a1f' },
  'contorno-arco': { anim: true },
  ...EXTRA_OUTLINES,
  ...SECRET_OUTLINES,
};

const BASE_FOODS = {
  biscoito: { id: 'biscoito', name: 'Biscoito', price: 1, hunger: 12, happy: 0, energy: 0, minLevel: 1, plural: 'biscoitos', shape: 'cookie', cat: 'doces' },
  morango: { id: 'morango', name: 'Morango', price: 2, hunger: 16, happy: 3, energy: 0, minLevel: 1, plural: 'morangos', shape: 'strawberry', cat: 'frutas' },
  torrada: { id: 'torrada', name: 'Torrada', price: 3, hunger: 24, happy: 0, energy: 0, minLevel: 1, plural: 'torradas', shape: 'toast', cat: 'lanches' },
  sorvete: { id: 'sorvete', name: 'Sorvete', price: 5, hunger: 10, happy: 14, energy: 0, minLevel: 4, plural: 'sorvetes', shape: 'icecreamold', cat: 'doces' },
};
export const FOODS = Object.freeze({ ...BASE_FOODS, ...EXTRA_FOODS });
export const FOOD_ORDER = Object.freeze(Object.values(FOODS).sort((a, b) => a.minLevel - b.minLevel || a.price - b.price).map(f => f.id));
export const MAX_FOOD_STOCK = 20;

// Níveis: cada nível custa um pouco mais que o anterior.
export const MAX_LEVEL = 30;
export const xpForNext = level => 60 + 25 * (level - 1);
export function levelFromXp(xp) {
  let level = 1, left = Math.max(0, Math.floor(xp));
  while (level < MAX_LEVEL && left >= xpForNext(level)) { left -= xpForNext(level); level++; }
  return { level, into: level >= MAX_LEVEL ? 0 : left, need: level >= MAX_LEVEL ? 0 : xpForNext(level) };
}

// Valores do cuidado (autoridade do servidor).
export const CARE = Object.freeze({
  wash: { hygiene: 30, xp: 6 },
  petFull: { affection: 6, happiness: 3, xp: 2 },
  petSoft: { affection: 1.5, happiness: 0.5, xp: 0 },
  petCooldownMs: 60000,
  play: { happiness: 10, energy: -6, hunger: -3, xp: 5, minEnergy: 15 },
  wakeMinSleepMs: 3600000, wakeXp: 8,
  xpDailyCap: 120,
});

// Missões diárias: três por dia, sorteadas por (usuário, dia).
export const QUESTS = Object.freeze([
  { id: 'feed2', text: 'Dar 2 lanches ao Pingo', key: 'feed', target: 2, coins: 4, xp: 15 },
  { id: 'pet5', text: 'Fazer 5 carinhos', key: 'pet', target: 5, coins: 4, xp: 15 },
  { id: 'wash1', text: 'Dar um banho', key: 'wash', target: 1, coins: 4, xp: 15 },
  { id: 'play3', text: 'Brincar 3 vezes com a bolinha', key: 'play', target: 3, coins: 5, xp: 20 },
  { id: 'run2', text: 'Jogar 2 partidas na Sala de Jogos', key: 'run', target: 2, coins: 6, xp: 20 },
  { id: 'rhythm', text: 'Acertar 70% no Ritmo do Sinal', key: 'rhythm70', target: 1, coins: 8, xp: 25 },
  { id: 'rain80', text: 'Fazer 80 pontos na Chuva de Lanches', key: 'rain80', target: 1, coins: 8, xp: 25 },
  { id: 'tower', text: 'Fazer 60 pontos na Torre de Nuvens', key: 'tower60', target: 1, coins: 8, xp: 25 },
  { id: 'buy1', text: 'Comprar algo na loja', key: 'buy', target: 1, coins: 3, xp: 15 },
]);
export const QUEST_BONUS = { coins: 10, xp: 30 };
export const STREAK_REWARDS = { 3: 5, 7: 12, 14: 25, 30: 50 };

export const ACHIEVEMENTS = Object.freeze([
  { id: 'first-bite', text: 'Primeiro lanche', hint: 'Dê um lanche ao Pingo.', key: 'feed', target: 1, coins: 3 },
  { id: 'cuddles', text: 'Chamego', hint: 'Faça 50 carinhos.', key: 'pet', target: 50, coins: 10 },
  { id: 'squeaky', text: 'Cheirosinho', hint: 'Dê 10 banhos.', key: 'wash', target: 10, coins: 8 },
  { id: 'level5', text: 'Pingo crescido', hint: 'Chegue ao nível 5.', key: 'level', target: 5, coins: 10 },
  { id: 'level10', text: 'Pingo veterano', hint: 'Chegue ao nível 10.', key: 'level', target: 10, coins: 25 },
  { id: 'shopper', text: 'Freguês da casa', hint: 'Compre 5 itens.', key: 'items', target: 5, coins: 10 },
  { id: 'streak7', text: 'Visita fiel', hint: 'Visite o Pingo 7 dias seguidos.', key: 'streak', target: 7, coins: 15 },
  { id: 'rhythm90', text: 'Ouvido absoluto', hint: 'Acerte 90% no Ritmo do Sinal.', key: 'rhythm90', target: 1, coins: 15 },
  { id: 'rain150', text: 'Guarda-chuva humano', hint: 'Faça 150 pontos na Chuva de Lanches.', key: 'rain150', target: 1, coins: 15 },
  { id: 'tower150', text: 'Acima das nuvens', hint: 'Faça 150 pontos na Torre de Nuvens.', key: 'tower150', target: 1, coins: 15 },
  { id: 'toca80', text: 'Mestre da Toca', hint: 'Faça 80 pontos na Toca do Pingo.', key: 'toca80', target: 1, coins: 15 },
  { id: 'eco8', text: 'Memória de elefante', hint: 'Complete 8 rodadas no Eco Musical.', key: 'eco8', target: 1, coins: 15 },
  { id: 'corrida150', text: 'Estrela cadente', hint: 'Faça 150 pontos na Corrida Estelar.', key: 'corrida150', target: 1, coins: 15 },
  { id: 'collector', text: 'Colecionador', hint: 'Tenha 15 itens.', key: 'owned', target: 15, coins: 20 },
  { id: 'night', text: 'Boa noite, Pingo', hint: 'Deixe o Pingo dormir por uma hora e acorde-o.', key: 'sleeps', target: 1, coins: 5 },
]);

// Jogos da Sala de Jogos.
export const GAMES = Object.freeze({
  rain: { id: 'rain', name: 'Chuva de Lanches', blurb: 'Pegue os lanches, desvie dos espinhos.', maxCoins: 10, coinsPer: 14 },
  rhythm: { id: 'rhythm', name: 'Ritmo do Sinal', blurb: 'Acerte as notas no compasso.', maxCoins: 12 },
  tower: { id: 'tower', name: 'Torre de Nuvens', blurb: 'Pule o mais alto que conseguir.', maxCoins: 10, coinsPer: 35 },
  toca: { id: 'toca', name: 'Toca do Pingo', blurb: 'Acerte os Pingos nos buracos. Cuidado com as bombas!', maxCoins: 10, coinsPer: 16 },
  eco: { id: 'eco', name: 'Eco Musical', blurb: 'Repita a sequência de sons sem errar.', maxCoins: 10, coinsPer: 16 },
  corrida: { id: 'corrida', name: 'Corrida Estelar', blurb: 'Pule as pedras, abaixe sob os pássaros e pegue estrelas.', maxCoins: 10, coinsPer: 32 },
});
export const DAILY_GAME_COIN_CAP = 60;

// Humor derivado das necessidades (usado só para exibir; o servidor não decide humor).
export function moodOf(s) {
  if (s.sleeping) return 'sleep';
  const low = Math.min(s.hunger, s.hygiene, s.happiness, s.affection);
  if (s.hunger < 25) return 'hungry';
  if (s.energy < 20) return 'tired';
  if (s.hygiene < 20) return 'dirty';
  if (low < 30) return 'sad';
  const avg = (s.hunger + s.hygiene + s.happiness + s.affection + s.energy) / 5;
  if (avg > 78) return 'joy';
  return 'calm';
}

export const NEEDS = [
  ['hunger', 'Fome', '#ffb454'],
  ['energy', 'Energia', '#7aa8ff'],
  ['hygiene', 'Banho', '#5fe0ff'],
  ['happiness', 'Alegria', '#ff8fb0'],
  ['affection', 'Carinho', '#ff6f91'],
];

// O "dia" do jogo vira à meia-noite de Brasília (UTC-3), não à meia-noite UTC.
export const dayIndex = ms => Math.floor((ms - 3 * 3600000) / 86400000);
