// Arte em pixel do lote 7 do Mundo do Pingo: chãos novos (mar fundo, calçada, asfalto, lava, cavernas, interiores…),
// árvores novas (encantada, selva, queimada, girassol gigante), coisas do mapa (passagens, farol, túmulos, móveis…),
// recursos novos, barcos e portais. Tudo desenhado quadradinho por quadradinho, como o resto do mundo.
import { Layer, M, ramp, mix, lighten, darken } from './pixel.mjs?v=20261118-pixel1';

const TS = 16;
const r = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x | 0, y | 0, w | 0, h | 0); };
const hs = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const cache = new Map();
function sprite(key, w, h, draw) { let s = cache.get(key); if (!s) { const L = new Layer(w, h); draw(L); s = L.toCanvas(); cache.set(key, s); } return s; }
function canvasSprite(key, w, h, draw) { let s = cache.get(key); if (!s) { s = document.createElement('canvas'); s.width = w; s.height = h; const c = s.getContext('2d'); c.imageSmoothingEnabled = false; draw(c); cache.set(key, s); } return s; }
function shade(L, mold, hex, cx, cy, rad, seed = 0) { const rp = ramp(hex), W = L.w; for (let y = 0; y < L.h; y++) for (let x = 0; x < W; x++) if (mold.m[y * W + x]) { const v = ((x - cx) * .55 + (y - cy) * .85) / rad + (hs(x, y, seed) - .5) * .45; L.set(x, y, v < -.6 ? rp.lt : v < .1 ? rp.md : v < .62 ? rp.dk : rp.dd); } }

/* ═════════ chão ═════════ */
// T → classe de desenho (as antigas continuam no world-art.mjs)
export const X_CLS = { 18: 'o', 19: 'k', 20: 'a', 21: 'x', 22: 'v', 23: 'j', 24: 'jw', 25: 'ms', 26: 'cr', 27: 'wd', 28: 'wl', 29: 'tl', 30: 'as', 31: 'co', 32: 'rs', 33: 'jg', 34: 'mg', 35: 'en', 36: 'ob', 37: 'ru' };
// chão "de baixo" de cada região nova (para árvores e pedras)
export const BASE_X = { 12: 'o', 13: 'jg', 14: 'o', 15: 'as', 16: 'y', 17: 'o', 18: 'k', 19: 'g', 20: 'en', 21: 'rs', 22: 'jg', 23: 'mg', 24: 'en', 40: 'wd', 49: 'g', 50: 'g' };
for (let i = 25; i < 40; i++) BASE_X[i] = 'j';
for (let i = 41; i < 49; i++) BASE_X[i] = 'o';
// cores do minimapa
export const MINI_X = { 18: [26, 74, 140], 19: [196, 192, 186], 20: [70, 72, 86], 21: [230, 230, 236], 22: [255, 106, 42], 23: [76, 70, 96], 24: [28, 24, 44], 25: [70, 140, 110], 26: [150, 210, 255], 27: [176, 120, 72], 28: [90, 70, 60], 29: [220, 220, 230], 30: [90, 84, 92], 31: [255, 140, 150], 32: [196, 98, 58], 33: [52, 120, 60], 34: [96, 90, 60], 35: [120, 96, 200], 36: [40, 30, 64], 37: [150, 140, 120] };
const isWater = q => q === 'w' || q === 'o' || q === 'co';
const edge = (c, px, py, side, col, d = 1) => { for (let j = 0; j < d; j++) { if (side === 0) r(c, px, py + j, TS, 1, col); else if (side === 1) r(c, px, py + TS - 1 - j, TS, 1, col); else if (side === 2) r(c, px + j, py, 1, TS, col); else r(c, px + TS - 1 - j, py, 1, TS, col); } };
function speckle(c, px, py, x, y, n, cols, seed) { for (let q = 0; q < n; q++) r(c, px + (hs(x, y, q + seed) * 15 | 0), py + (hs(x, y, q + seed + 50) * 15 | 0), q % 3 === 0 ? 2 : 1, 1, cols[q % cols.length]); }
export function tileX(c, k, x, y, px, py, n, s, w, e, h, h2, h3, t = 0) {
  const sides = [[n, 0], [s, 1], [w, 2], [e, 3]];
  switch (k) {
    case 'o': { // mar fundo: azul escuro com ondas compridas; borda clara onde encontra o raso
      r(c, px, py, TS, TS, h < .5 ? '#1f5fa8' : '#1d58a0'); speckle(c, px, py, x, y, 5, ['#174e90', '#2a6cb8'], 300);
      if (h2 < .35) { const wx = 1 + (h * 7 | 0), wy = 3 + (h3 * 9 | 0); r(c, px + wx, py + wy, 7, 1, '#3f86d0'); r(c, px + wx + 2, py + wy + 1, 3, 1, '#134680'); }
      for (const [q, sd] of sides) if (q === 'w' || q === 'co') edge(c, px, py, sd, '#2f7ac2');
      return true; }
    case 'co': { // recife: água turquesa com corais coloridos
      r(c, px, py, TS, TS, '#3fb8d0'); speckle(c, px, py, x, y, 4, ['#58d0e0', '#2fa0bc'], 310);
      const cols = ['#ff7a8a', '#ffb13b', '#c78bff', '#ff5a9a'];
      for (let q = 0; q < 3; q++) { const cx = 2 + (hs(x, y, q + 320) * 11 | 0), cy = 3 + (hs(x, y, q + 330) * 10 | 0), col = cols[(hs(x, y, q + 340) * 4) | 0]; r(c, px + cx, py + cy, 3, 2, col); r(c, px + cx + 1, py + cy - 1, 1, 1, lighten(col, .4)); r(c, px + cx, py + cy + 2, 3, 1, darken(col, .3)); }
      return true; }
    case 'k': { // calçada: pedra portuguesa clara em quadradinhos com junta
      r(c, px, py, TS, TS, '#d6d2ca'); for (let i = 0; i < TS; i += 4) { r(c, px, py + i, TS, 1, '#bdb8ae'); r(c, px + ((i / 4) % 2 ? 2 : 0) + i % 8, py, 1, TS, '#c6c1b8'); }
      if (h2 < .1) r(c, px + 5, py + 6, 2, 2, '#a8a39a'); if (h2 > .9) { r(c, px + 9, py + 9, 3, 1, '#b8b4ac'); }
      for (const [q, sd] of sides) if (q === 'a' || q === 'x') { edge(c, px, py, sd, '#8f8a82', 2); edge(c, px, py, sd, '#efebe4', 1); }
      return true; }
    case 'a': case 'x': { // asfalto (faixa central tracejada) e faixa de pedestre
      r(c, px, py, TS, TS, '#46485a'); speckle(c, px, py, x, y, 6, ['#3c3e4e', '#52556a'], 350);
      if (k === 'x') { const vert = n === 'k' || s === 'k' ? false : true; for (let i = 1; i < TS; i += 4) vert ? r(c, px + i, py + 2, 2, 12, '#eeeef4') : r(c, px + 2, py + i, 12, 2, '#eeeef4'); return true; }
      const hor = (w === 'a' || e === 'a') && !(n === 'a' && s === 'a');
      if (hor && n !== 'a' && s === 'a' && (x % 4) < 2) r(c, px, py + TS - 1, TS / 2, 1, '#ffd34d');
      if (!hor && w !== 'a' && e === 'a' && (y % 4) < 2) r(c, px + TS - 1, py, 1, TS / 2, '#ffd34d');
      return true; }
    case 'v': { // lava: brilha e borbulha
      const f = (Math.sin(t * 2 + x * .7 + y * .4) + 1) / 2;
      r(c, px, py, TS, TS, mix('#e8501f', '#ff7a2a', f)); speckle(c, px, py, x, y, 6, ['#ffd34d', '#ffb13b', '#c2381a'], 360);
      if (h2 < .3) { r(c, px + 4 + (h * 6 | 0), py + 5 + (h3 * 5 | 0), 3, 3, '#ffe36e'); r(c, px + 5 + (h * 6 | 0), py + 6 + (h3 * 5 | 0), 1, 1, '#fff7c4'); }
      for (const [q, sd] of sides) if (q !== 'v') edge(c, px, py, sd, '#3a1a20', 2);
      return true; }
    case 'j': case 'ms': case 'cr': case 'as': case 'ru': { // chãos de caverna e afins
      const P = { j: ['#4c4660', '#443f57', '#5a5470', '#38334a'], ms: ['#2f5a4a', '#2a5143', '#3f7a5e', '#22402f'], cr: ['#5a6a9a', '#52628f', '#8fb0e8', '#43507a'], as: ['#5a545c', '#524c55', '#6a646c', '#3e3940'], ru: ['#8a8270', '#7e7765', '#a09884', '#6a6352'] }[k];
      r(c, px, py, TS, TS, h < .5 ? P[0] : P[1]); speckle(c, px, py, x, y, 7, [P[2], P[3]], 370);
      if (k === 'ru') { r(c, px, py + 7, TS, 1, P[3]); r(c, px + 7, py, 1, 7, P[3]); r(c, px + 3, py + 8, 1, 8, P[3]); }
      if (k === 'ms' && h2 < .35) { r(c, px + 3 + (h * 8 | 0), py + 4 + (h3 * 8 | 0), 2, 2, '#7affd8'); r(c, px + 10 - (h * 4 | 0), py + 10, 1, 1, '#b0ffe0'); }
      if (k === 'cr' && h2 < .3) { const cx = 3 + (h * 9 | 0), cy = 3 + (h3 * 8 | 0); r(c, px + cx, py + cy, 2, 4, '#bfe8ff'); r(c, px + cx, py + cy, 1, 1, '#ffffff'); r(c, px + cx + 2, py + cy + 2, 2, 2, '#8bc8ff'); }
      if (k === 'as' && h2 < .12) { r(c, px + 6, py + 7, 2, 1, '#ff7a2a'); }
      if (k === 'j' && h2 < .08) { r(c, px + 5, py + 9, 3, 2, '#6a6480'); r(c, px + 5, py + 9, 3, 1, '#7a7492'); }
      for (const [q, sd] of sides) if (q === 'jw' || q === 'ob') edge(c, px, py, sd, 'rgba(10,6,20,.45)', 2);
      return true; }
    case 'jw': case 'ob': { // parede de caverna (rocha escura com veios) / obsidiana
      const ob = k === 'ob', base = ob ? '#241a3a' : '#2a2438';
      r(c, px, py, TS, TS, base); speckle(c, px, py, x, y, 6, ob ? ['#3a2a5a', '#160f26', '#6a4aa8'] : ['#1f1a2c', '#3a3350', '#332c46'], 380);
      if (!ob && h2 < .2) { r(c, px + 2 + (h * 8 | 0), py + 3 + (h3 * 8 | 0), 3, 1, '#4a4262'); }
      if (ob && h2 < .25) r(c, px + 4 + (h * 6 | 0), py + 4, 1, 6, '#8a6ad8');
      if (s !== 'jw' && s !== 'ob') { r(c, px, py + TS - 4, TS, 4, ob ? '#3a2a5a' : '#3d3652'); r(c, px, py + TS - 4, TS, 1, ob ? '#5a4a8a' : '#5a5274'); for (let i = 1; i < TS; i += 5) r(c, px + i, py + TS - 3, 1, 3, '#221c30'); }
      if (n !== 'jw' && n !== 'ob') r(c, px, py, TS, 1, '#5a5274');
      return true; }
    case 'wd': { r(c, px, py, TS, TS, '#b98a5a'); for (let i = 0; i < TS; i += 4) { r(c, px, py + i, TS, 1, '#a07448'); r(c, px + ((x * 5 + i) % 13), py + i + 1, 1, 3, '#8a6038'); } r(c, px, py + 1, TS, 1, '#c99a68'); return true; }
    case 'tl': { r(c, px, py, TS, TS, (x + y) % 2 ? '#e8e6ee' : '#d8d6e2'); r(c, px, py, TS, 1, '#c4c2d0'); r(c, px, py, 1, TS, '#c4c2d0'); if (h2 < .1) r(c, px + 4, py + 5, 2, 1, '#f8f8ff'); return true; }
    case 'wl': { // parede de interior: rodapé + papel de parede
      r(c, px, py, TS, TS, '#6a4a3a'); r(c, px, py, TS, 10, '#8a6a58'); for (let i = 2; i < TS; i += 4) r(c, px + i, py, 1, 10, '#7a5a48'); r(c, px, py + 10, TS, 2, '#4a3226'); r(c, px, py + 12, TS, 4, '#3a261c');
      if (n !== 'wl') r(c, px, py, TS, 1, '#a88a74');
      return true; }
    case 'rs': { r(c, px, py, TS, TS, h < .5 ? '#c8643a' : '#be5c34'); for (let q = 0; q < 3; q++) { const yy = 2 + (hs(x, y, q + 390) * 12 | 0); r(c, px, py + yy, TS, 1, '#a8502c'); r(c, px + (hs(x, y, q + 395) * 8 | 0), py + yy - 1, 6, 1, '#de7a4a'); } speckle(c, px, py, x, y, 3, ['#e8905a', '#9a4626'], 398); return true; }
    case 'jg': { r(c, px, py, TS, TS, h < .5 ? '#2f7a3a' : '#2a7034'); speckle(c, px, py, x, y, 9, ['#3f9a45', '#1f5a2a', '#4aa84e'], 400); if (h2 < .2) { r(c, px + 3, py + 6, 5, 2, '#3f9a45'); r(c, px + 4, py + 5, 3, 1, '#58b95a'); r(c, px + 9, py + 10, 4, 2, '#1f5a2a'); } return true; }
    case 'mg': { r(c, px, py, TS, TS, h < .5 ? '#5e5a3a' : '#565234'); speckle(c, px, py, x, y, 7, ['#4a462a', '#6e6a48', '#3e3a22'], 410); if (h2 < .18) { r(c, px + 4, py + 9, 7, 2, '#4a6a5a'); r(c, px + 5, py + 8, 5, 1, '#5a7a6a'); } for (const [q, sd] of sides) if (isWater(q)) edge(c, px, py, sd, '#3a3620'); return true; }
    case 'en': { // grama encantada: violeta com pontinhos que brilham
      r(c, px, py, TS, TS, h < .5 ? '#5a4aa8' : '#5446a0'); speckle(c, px, py, x, y, 9, ['#6a5ac0', '#4a3a90', '#7a6ad0'], 420);
      if (h2 < .16) { const bx = 3 + (h * 9 | 0), by = 5 + (h3 * 6 | 0); r(c, px + bx, py + by, 1, 3, '#3a2a78'); r(c, px + bx - 1, py + by + 1, 1, 2, '#7a6ad0'); }
      if (h2 > .9) { const fx = 4 + (h3 * 8 | 0), fy = 4 + (h * 8 | 0), tw = (Math.sin(t * 3 + x + y) + 1) / 2; r(c, px + fx, py + fy, 1, 1, mix('#7affd8', '#ffffff', tw)); }
      for (const [q, sd] of sides) if (isWater(q)) edge(c, px, py, sd, '#3a2a78');
      return true; }
  }
  return false;
}

/* ═════════ árvores novas (40×52, pé no fundo) ═════════ */
export function treeX(kind) {
  if (kind === 'magic') return sprite('tx-magic', 40, 52, L => { // cogumelo-árvore encantado
    L.fill(M(40, 52).rect(17, 26, 6, 24).rect(14, 46, 12, 4), '#d8d0ff'); for (const y of [30, 36, 42]) L.set(19, y, '#b8a8e8');
    const cap = M(40, 52).ell(20, 20, 17, 10).minus(M(40, 52).rect(0, 24, 40, 30)); shade(L, cap, '#8a5ad8', 16, 14, 16, 5);
    for (const [x, y] of [[10, 16], [20, 12], [29, 17], [15, 21], [25, 21]]) { L.set(x, y, '#7affd8'); L.set(x + 1, y, '#b0ffe0'); L.set(x, y + 1, '#4ad0b0'); }
    L.fill(M(40, 52).rect(5, 22, 30, 2), '#5a3aa0'); L.outline({ k: .5 }); });
  if (kind === 'jungle') return sprite('tx-jungle', 40, 52, L => { // árvore larga da selva com folhas grandes
    L.fill(M(40, 52).rect(17, 24, 6, 26).rect(12, 46, 16, 4), '#6a4a2a'); for (const y of [28, 34, 40]) L.set(18, y, '#4a3018');
    const m = M(40, 52).disc(20, 16, 12).disc(9, 22, 8).disc(31, 22, 8).disc(14, 10, 7).disc(27, 10, 7); shade(L, m, '#2a8a3a', 16, 12, 16, 6);
    for (let i = 0; i < 14; i++) { const x = 6 + (hs(i, 1, 9) * 28 | 0), y = 6 + (hs(i, 2, 9) * 22 | 0); if (m.has(x, y)) { L.set(x, y, '#58c05a'); L.set(x + 1, y + 1, '#1f6a2a'); } }
    L.fill(M(40, 52).line(24, 26, 33, 38, 1), '#3a8a3a'); L.outline({ k: .5 }); });
  if (kind === 'dead') return sprite('tx-dead', 40, 52, L => { // árvore queimada do vulcão
    const m = M(40, 52).rect(18, 18, 4, 32).rect(14, 46, 12, 4).line(20, 26, 10, 14, 1).line(20, 22, 30, 10, 1).line(12, 16, 8, 10, 1).line(28, 12, 33, 8, 1);
    L.fill(m, '#3a3036'); for (const [x, y] of [[19, 30], [20, 38], [11, 15], [29, 11]]) L.set(x, y, '#ff7a2a'); L.outline({ k: .5 }); });
  if (kind === 'sunflower') return sprite('tx-sun', 40, 52, L => { // girassol gigante
    L.fill(M(40, 52).rect(19, 18, 3, 32), '#3f9a45'); L.fill(M(40, 52).ell(13, 32, 6, 2.5).ell(27, 26, 6, 2.5), '#58b95a'); L.set(13, 32, '#2f7a35'); L.set(27, 26, '#2f7a35');
    const petals = M(40, 52); for (let a = 0; a < 14; a++) { const an = a / 14 * Math.PI * 2; petals.disc(20 + Math.cos(an) * 8.5, 12 + Math.sin(an) * 7.5, 3.2); }
    shade(L, petals, '#ffd23a', 16, 8, 12, 7); const core = M(40, 52).disc(20, 12, 5.5); L.fill(core, '#6a3a1a');
    for (let i = 0; i < 10; i++) { const x = 16 + (hs(i, 3, 7) * 8 | 0), y = 8 + (hs(i, 4, 7) * 8 | 0); if (core.has(x, y)) L.set(x, y, '#3a1f0a'); } L.set(18, 9, '#8a5a2a');
    L.outline({ k: .5 }); });
  if (kind === 'cave') return sprite('tx-cave', 40, 52, L => { L.fill(M(40, 52).poly([[14, 50], [20, 14], [26, 50]]), '#5a5470'); L.fill(M(40, 52).poly([[17, 40], [20, 22], [21, 40]]), '#7a7492'); L.outline({ k: .5 }); });
  return null;
}

/* ═════════ coisas do mapa ═════════ */
const furnCol = { balcao: ['#8a5a3a', '#c08a50'], mesa: ['#a0703a', '#d29c60'], cadeira: ['#8a5a3a', '#b98450'], cama: ['#e8e0f0', '#c24b4b'], sofa: ['#4e6bff', '#7a90ff'], estante: ['#6a4a2a', '#c24b4b'], forno: ['#8a8a9a', '#ff7a2a'], vitrine: ['#bfe8ff', '#e8b86a'],
  cofre: ['#6a7090', '#ffd34d'], caixas: ['#c08a50', '#8a5a3a'], maca: ['#f0f0f8', '#6ac0ff'], armario: ['#7a8090', '#a0a8b8'], carteira: ['#c08a50', '#5a7a4a'], lousa: ['#2f5a3a', '#ffffff'], carro: ['#e8505b', '#2a2d3a'], ferramentas: ['#6a7090', '#ffb13b'],
  pneus: ['#2a2d3a', '#5a5d6a'], palco: ['#8a3a3a', '#ffd34d'], camera: ['#2a2d3a', '#8be9ff'], luzes: ['#ffe36e', '#2a2d3a'], fundo: ['#8be9ff', '#ffffff'], bancadaint: ['#a0703a', '#6a7090'], serra: ['#6a7090', '#c8ccd8'], toras: ['#8a5a2a', '#c08a50'],
  barcomod: ['#c08a50', '#ffffff'], tubos: ['#8be9ff', '#6ff0b8'], maquina: ['#6a7090', '#ff4a6a'], vaso: ['#c46a4a', '#ff8fb8'], barril: ['#8a5a2a', '#5a3a1a'], lareira: ['#8a8a9a', '#ff7a2a'], expositor: ['#bfe8ff', '#ffd34d'], fossil: ['#e8dcc8', '#a89a80'],
  planta: ['#c46a4a', '#3f9a45'], quadro: ['#8a5a3a', '#6ac0ff'], tapete: ['#c24b4b', '#ffd34d'], fila: ['#ffd34d', '#2a2d3a'], fogaoind: ['#8a8a9a', '#ffd34d'] };
function drawMovel(c, p, px, py) {
  const [a, b] = furnCol[p.m] || ['#a0703a', '#d29c60'], W = p.w * TS, H = p.h * TS;
  if (p.m === 'tapete') { r(c, px + 2, py + 2, W - 4, H - 4, a); r(c, px + 4, py + 4, W - 8, H - 8, b); r(c, px + 6, py + 6, W - 12, H - 12, a); return; }
  if (p.m === 'quadro') { r(c, px + 2, py + 2, W - 4, 11, a); r(c, px + 4, py + 4, W - 8, 7, b); r(c, px + 5, py + 8, W - 12, 2, '#6fd27a'); return; }
  if (p.m === 'fila') { r(c, px + 6, py + 2, 2, H - 4, b); r(c, px + 5, py + 1, 4, 2, a); r(c, px + 5, py + H - 3, 4, 2, a); return; }
  if (p.m === 'lousa') { r(c, px, py + 1, W, 12, '#5e3d22'); r(c, px + 2, py + 3, W - 4, 8, a); for (let i = 6; i < W - 6; i += 9) r(c, px + i, py + 6, 5, 1, b); return; }
  // móvel com volume: tampo claro, frente escura, contorno
  r(c, px, py + H - 3, W, 3, 'rgba(0,0,0,.25)'); r(c, px, py - 6, W, H + 3, '#1c1f3a'); r(c, px + 1, py - 5, W - 2, 6, lighten(a, .25)); r(c, px + 1, py + 1, W - 2, H - 4, a);
  if (p.m === 'cama') { r(c, px + 2, py - 4, W - 4, 4, '#ffffff'); r(c, px + 2, py + 2, W - 4, H - 6, b); }
  else if (p.m === 'estante') for (let i = 0; i < W - 4; i += 3) { r(c, px + 2 + i, py - 3, 2, 4, ['#c24b4b', '#4e6bff', '#ffd34d', '#3aa57a'][(i / 3 | 0) % 4]); r(c, px + 2 + i, py + 3, 2, 4, ['#7a4dff', '#ff9a3d', '#3aa57a', '#c24b4b'][(i / 3 | 0) % 4]); }
  else if (p.m === 'balcao') { r(c, px + 2, py + 3, W - 4, 2, darken(a, .3)); r(c, px + 6, py - 4, 6, 3, '#ffd34d'); r(c, px + W - 14, py - 5, 4, 4, '#8be9ff'); }
  else if (p.m === 'forno' || p.m === 'lareira' || p.m === 'fogaoind') { r(c, px + 4, py + 3, W - 8, H - 8, '#2a1a1a'); r(c, px + 6, py + H - 8, W - 12, 3, b); r(c, px + 8, py + H - 9, W - 16, 1, '#ffe36e'); }
  else if (p.m === 'cofre') { r(c, px + 4, py + 2, W - 8, H - 6, darken(a, .2)); r(c, px + W / 2 - 3, py + H / 2 - 4, 6, 6, b); }
  else if (p.m === 'carro' || p.m === 'barcomod') { r(c, px + 3, py + 2, W - 6, H - 8, b); r(c, px + 6, py + 4, W - 12, 4, '#bfe8ff'); r(c, px + 4, py + H - 6, 5, 4, '#2a2d3a'); r(c, px + W - 9, py + H - 6, 5, 4, '#2a2d3a'); }
  else if (p.m === 'planta' || p.m === 'vaso') { r(c, px + 4, py - 12, 8, 10, '#3f9a45'); r(c, px + 6, py - 14, 4, 3, '#58b95a'); if (p.m === 'vaso') r(c, px + 6, py - 13, 3, 3, b); }
  else if (p.m === 'expositor' || p.m === 'vitrine') { r(c, px + 2, py - 4, W - 4, 4, 'rgba(191,232,255,.8)'); r(c, px + W / 2 - 2, py - 3, 4, 2, b); }
  else if (p.m === 'barril' || p.m === 'pneus' || p.m === 'toras') { for (let i = 3; i < H; i += 5) r(c, px + 1, py + i, W - 2, 1, b); }
  else r(c, px + 2, py + 2, W - 4, 2, b);
}
export function drawPropX(c, p, px, py, t = 0) {
  switch (p.k) {
    case 'warp': {
      if (p.kind === 'porta') { r(c, px, py - 2, 32, 18, '#5e3d22'); r(c, px + 2, py, 28, 14, '#8a5a3a'); r(c, px + 15, py, 2, 14, '#5e3d22'); r(c, px + 11, py + 6, 2, 2, '#ffd34d'); r(c, px + 19, py + 6, 2, 2, '#ffd34d'); return true; }
      const lava = p.dest === 'cv34' || p.warp === 'cv34', glow = p.need ? '#bfa8ff' : lava ? '#ff7a2a' : '#8be9ff';
      if (p.kind === 'escada') { r(c, px - 2, py - 6, 36, 22, '#1c1f3a'); r(c, px, py - 4, 32, 18, '#3d3652'); for (let i = 0; i < 4; i++) { r(c, px + 4, py - 2 + i * 4, 24, 2, '#a07048'); } r(c, px + 3, py - 4, 2, 18, '#7a5230'); r(c, px + 27, py - 4, 2, 18, '#7a5230'); r(c, px + 12, py - 10, 8, 4, glow); return true; }
      // boca de caverna no chão
      r(c, px - 4, py - 6, 40, 22, '#1c1f3a'); r(c, px - 2, py - 4, 36, 18, '#4c4660'); r(c, px + 2, py - 1, 28, 13, '#0a0814'); r(c, px + 6, py + 2, 20, 8, '#050310');
      r(c, px + 4, py - 1, 24, 1, glow); for (let i = 0; i < 4; i++) r(c, px + 8 + i * 5, py + 4 + (i % 2), 1, 1, glow);
      return true; }
    case 'farol': c.drawImage(sprite('farol', 48, 112, L => {
      const tw = M(48, 112).poly([[14, 108], [17, 30], [31, 30], [34, 108]]); shade(L, tw, '#f4f4ff', 18, 40, 40, 3);
      for (let y = 40; y < 108; y += 18) L.fill(M(48, 112).poly([[14, y + 8], [15, y], [33, y], [34, y + 8]]).and(tw), '#e8505b');
      L.fill(M(48, 112).rect(12, 22, 24, 8), '#2a2d3a'); L.fill(M(48, 112).rect(15, 12, 18, 10), '#ffe36e'); L.fill(M(48, 112).poly([[12, 12], [24, 2], [36, 12]]), '#c24b4b'); L.fill(M(48, 112).rect(20, 98, 8, 10), '#5e3d22'); L.outline({ k: .55 });
    }), px - 2, py - 16); return true;
    case 'tumulo': c.drawImage(sprite('tumulo', 16, 22, L => { L.fill(M(16, 22).rect(3, 6, 10, 14).disc(8, 6, 5), '#8a8ea0'); L.fill(M(16, 22).rect(7, 8, 2, 7).rect(5, 10, 6, 2), '#5a5e70'); L.fill(M(16, 22).rect(1, 19, 14, 3), '#4a5a3a'); L.outline({ k: .5 }); }), px, py - 6); return true;
    case 'redemoinho': { const cx = px + 24, cy = py + 24; for (let i = 0; i < 4; i++) { const a = t * 2 + i * 1.57; for (let k = 0; k < 10; k++) { const rr = 4 + k * 1.8, an = a + k * .5; r(c, cx + Math.cos(an) * rr, cy + Math.sin(an) * rr * .7, 2, 1, k % 2 ? '#bfe6ff' : '#4a8ad0'); } } r(c, cx - 2, cy - 1, 4, 3, '#0a2a5a'); return true; }
    case 'altar': c.drawImage(sprite('altar', 32, 36, L => { L.fill(M(32, 36).rect(4, 16, 24, 18), '#8a94a6'); L.fill(M(32, 36).rect(2, 12, 28, 5), '#a8b0c0'); L.fill(M(32, 36).poly([[16, 0], [22, 10], [16, 13], [10, 10]]), '#c78bff'); L.set(15, 4, '#ffffff'); L.fill(M(32, 36).rect(8, 20, 16, 2).rect(8, 26, 16, 2), '#6a7486'); L.outline({ k: .5 }); }), px, py - 8); return true;
    case 'cogugigante': c.drawImage(treeX('magic'), px + 8 - 20, py + 16 - 50); return true;
    case 'trilho': r(c, px, py + 5, TS, 2, '#6a5a4a'); r(c, px, py + 10, TS, 2, '#6a5a4a'); r(c, px + 3, py + 4, 3, 9, '#8a6a4a'); r(c, px + 11, py + 4, 3, 9, '#8a6a4a'); return true;
    case 'bigorna': c.drawImage(sprite('bigorna', 32, 22, L => { L.fill(M(32, 22).rect(4, 4, 22, 6).rect(10, 10, 10, 6).rect(6, 16, 18, 4).poly([[26, 4], [31, 6], [26, 8]]), '#5a5e70'); L.fill(M(32, 22).rect(5, 4, 20, 2), '#8a90a6'); L.set(18, 3, '#ff7a2a'); L.outline({ k: .5 }); }), px, py - 4); return true;
    case 'cristalluz': { const g = (Math.sin(t * 2 + px * .1) + 1) / 2; c.drawImage(sprite('cluz', 18, 28, L => { L.fill(M(18, 28).poly([[9, 0], [14, 10], [12, 26], [6, 26], [4, 10]]), '#8be9ff'); L.fill(M(18, 28).poly([[9, 2], [11, 10], [9, 24], [7, 10]]), '#e0faff'); L.outline({ k: .45 }); }), px - 1, py - 12); c.globalAlpha = .25 + g * .25; r(c, px - 4, py - 10, 24, 26, '#8be9ff'); c.globalAlpha = 1; return true; }
    case 'girassolgigante': c.drawImage(sprite('girgig', 72, 96, L => {
      L.fill(M(72, 96).rect(33, 36, 6, 58), '#3f9a45'); L.fill(M(72, 96).ell(22, 62, 12, 4).ell(50, 52, 12, 4), '#58b95a');
      const p = M(72, 96); for (let a = 0; a < 18; a++) { const an = a / 18 * Math.PI * 2; p.disc(36 + Math.cos(an) * 19, 24 + Math.sin(an) * 17, 6.5); } shade(L, p, '#ffd23a', 30, 14, 26, 11);
      const core = M(72, 96).disc(36, 24, 12); L.fill(core, '#6a3a1a'); for (let i = 0; i < 30; i++) { const x = 26 + (hs(i, 5, 3) * 20 | 0), y = 14 + (hs(i, 6, 3) * 20 | 0); if (core.has(x, y)) L.set(x, y, i % 2 ? '#3a1f0a' : '#8a5a2a'); }
      L.outline({ k: .55 }); }), px - 12, py - 48); return true;
    case 'moinho': c.drawImage(sprite('moinho', 72, 104, L => {
      L.fill(M(72, 104).poly([[22, 100], [26, 40], [46, 40], [50, 100]]), '#e8dcc8'); L.fill(M(72, 104).poly([[20, 42], [36, 26], [52, 42]]), '#c24b4b'); L.fill(M(72, 104).rect(32, 82, 8, 18), '#8a5a3a'); L.fill(M(72, 104).rect(30, 56, 6, 6), '#6ac0ff');
      for (let a = 0; a < 4; a++) { const an = a * Math.PI / 2 + .4; L.fill(M(72, 104).line(36, 34, 36 + Math.cos(an) * 30, 34 + Math.sin(an) * 30, 2), '#c08a50'); } L.fill(M(72, 104).disc(36, 34, 3), '#5e3d22'); L.outline({ k: .55 }); }), px - 4, py - 40); return true;
    case 'colmeiax': c.drawImage(sprite('colmx', 20, 26, L => { L.fill(M(20, 26).rect(9, 14, 2, 12), '#8a5a3a'); const m = M(20, 26).ell(10, 9, 7, 8); L.fill(m, '#ffcf3d'); for (const y of [5, 9, 13]) L.fill(M(20, 26).rect(3, y, 14, 1).and(m), '#c8902a'); L.fill(M(20, 26).rect(9, 12, 2, 2), '#3a2a1a'); L.outline({ k: .5 }); }), px - 2, py - 10); return true;
    case 'predioX': return false; // desenhado pela fila (é alto), ver drawBuildingX
    case 'movel': drawMovel(c, p, px, py); return true;
  }
  return false;
}
// prédios do Porto (fachada de madeira com placa)
export function buildingX(p) {
  return canvasSprite('bx-' + p.id, p.w * TS, (p.h + 3) * TS, c => {
    const W = p.w * TS, H = (p.h + 3) * TS, wall = { taverna: '#a0703a', estaleiro: '#8a6a4a', capitania: '#e8dcc8', museu: '#c8ccd8' }[p.id] || '#c08a50', roof = { taverna: '#7a3a2a', estaleiro: '#3a5a7a', capitania: '#2a4a8a', museu: '#5a5e70' }[p.id] || '#7a3a2a';
    r(c, 2, 26, W - 4, H - 26, wall); for (let y = 30; y < H; y += 6) r(c, 2, y, W - 4, 1, darken(wall, .15)); r(c, 0, 10, W, 18, roof); r(c, 4, 4, W - 8, 8, roof); r(c, 0, 26, W, 3, darken(roof, .3));
    for (let x = 10; x < W - 20; x += 26) { r(c, x, 40, 14, 12, '#2a3a5a'); r(c, x + 1, 41, 12, 10, '#6ac0ff'); r(c, x + 6, 41, 1, 10, '#2a3a5a'); }
    r(c, W / 2 - 9, H - 30, 18, 30, '#5e3d22'); r(c, W / 2 - 7, H - 28, 14, 28, '#8a5a3a'); r(c, 12, 30, W - 24, 8, '#3a2a1a');
    c.strokeStyle = '#1c1f3a'; c.lineWidth = 2; c.strokeRect(1, 1, W - 2, H - 2);
  });
}
/* ═════════ recursos novos ═════════ */
const NODE_ART = {
  coral: ['#ff7a8a', 'coral'], obsidiana: ['#3a2a5a', 'rock'], enxofre: ['#e8e04a', 'gem'], rubi: ['#ff3a5a', 'gem'], safira: ['#3a6aff', 'gem'], esmeraldag: ['#2fd07a', 'gem'], mitril: ['#bfe8ff', 'rock'], cristalazul: ['#6ab8ff', 'gem'],
  cogubrilho: ['#7affd8', 'shroom'], florlua: ['#d8c8ff', 'flower'], cacaueiro: ['#8a5a3a', 'tree'], bananeira: ['#ffe14a', 'tree'], abacaxi: ['#ffcf3d', 'plant'], raiz: ['#b0ff7a', 'root'], teia: ['#f4f4ff', 'web'], ossada: ['#d8ccb2', 'bones'],
  velas: ['#fff0c0', 'candle'], ostranegra: ['#3a3a4a', 'oyster'], ninhomar: ['#5ad0ff', 'nest'], ninhoselva: ['#3fc06a', 'nest'], ninhovulcao: ['#ff6a3a', 'nest'], ninhocristal: ['#bfe8ff', 'nest'], ninhonevoa: ['#b0b4d8', 'nest'],
};
function nodeSprite(type, ready) {
  const [col, kind] = NODE_ART[type]; return sprite('nx-' + type + ready, 24, 30, L => {
    const C = ready ? col : mix(col, '#6a6a7a', .6), rp = ramp(C);
    if (kind === 'rock') { const m = M(24, 30).ell(12, 22, 10, 7); shade(L, m, ready ? '#5a5470' : '#4a4660', 8, 18, 10, 3); for (const [x, y] of [[8, 19], [14, 22], [11, 25], [17, 20]]) { L.set(x, y, C); L.set(x + 1, y, rp.lt); } }
    else if (kind === 'gem') { L.fill(M(24, 30).ell(12, 25, 10, 4), '#4a4660'); L.fill(M(24, 30).poly([[8, 26], [9, 14], [12, 9], [15, 14], [16, 26]]), C); L.fill(M(24, 30).poly([[4, 26], [5, 19], [8, 17], [9, 26]]), rp.dk); L.fill(M(24, 30).poly([[15, 26], [16, 18], [19, 16], [20, 26]]), rp.dk); L.set(11, 13, '#ffffff'); }
    else if (kind === 'coral') { for (const [x, h2] of [[6, 10], [11, 14], [16, 9]]) { L.fill(M(24, 30).rect(x, 28 - h2, 2, h2).rect(x - 2, 28 - h2 + 2, 2, 3).rect(x + 2, 28 - h2 + 4, 2, 2), C); } }
    else if (kind === 'shroom') { for (const [x, y, s] of [[7, 22, 4], [15, 20, 5], [11, 26, 3]]) { L.fill(M(24, 30).rect(x - 1, y, 2, 5), '#e0f0e8'); L.fill(M(24, 30).ell(x, y, s, s * .7).minus(M(24, 30).rect(0, y + 1, 24, 10)), C); L.set(x - 1, y - 2, '#ffffff'); } }
    else if (kind === 'flower') { for (const [x, y] of [[6, 18], [13, 14], [18, 20]]) { L.fill(M(24, 30).rect(x, y + 2, 1, 26 - y), '#3f8a3d'); L.fill(M(24, 30).disc(x, y, 2.4), C); L.set(x, y, '#fff7c4'); } }
    else if (kind === 'tree') { L.fill(M(24, 30).rect(10, 12, 4, 17), '#7a5230'); const m = M(24, 30).disc(12, 9, 8).disc(6, 12, 5).disc(18, 12, 5); shade(L, m, '#3f9a45', 9, 6, 9, 4); if (ready) for (const [x, y] of [[7, 12], [15, 10], [11, 14], [18, 14]]) { L.set(x, y, C); L.set(x + 1, y, C); L.set(x, y + 1, rp.dk); } }
    else if (kind === 'plant') { for (let i = 0; i < 5; i++) L.fill(M(24, 30).line(12, 26, 4 + i * 4, 16, 1), '#3f9a45'); if (ready) { L.fill(M(24, 30).ell(12, 19, 4, 5), C); for (let y = 15; y < 24; y += 2) L.set(11 + (y % 4 ? 1 : 0), y, rp.dk); L.fill(M(24, 30).rect(11, 12, 2, 3), '#3f9a45'); } }
    else if (kind === 'root') { for (let i = 0; i < 4; i++) L.fill(M(24, 30).line(4 + i * 5, 28, 8 + i * 3, 16 + (i % 2) * 3, 1), C); }
    else if (kind === 'web') { for (let i = 0; i < 6; i++) { const an = i / 6 * Math.PI * 2; L.fill(M(24, 30).line(12, 18, 12 + Math.cos(an) * 10, 18 + Math.sin(an) * 9, 0), C); } for (const rr of [4, 8]) for (let i = 0; i < 12; i++) { const an = i / 12 * Math.PI * 2; L.set(Math.round(12 + Math.cos(an) * rr), Math.round(18 + Math.sin(an) * rr * .9), C); } }
    else if (kind === 'bones') { L.fill(M(24, 30).disc(8, 22, 4), C); L.set(7, 21, '#3a3a4a'); L.set(9, 21, '#3a3a4a'); L.fill(M(24, 30).line(12, 26, 20, 22, 1).line(13, 22, 19, 26, 1), C); }
    else if (kind === 'candle') { for (const [x, h2] of [[6, 8], [11, 12], [16, 6]]) { L.fill(M(24, 30).rect(x, 28 - h2, 3, h2), C); if (ready) { L.set(x + 1, 26 - h2, '#ffb13b'); L.set(x + 1, 25 - h2, '#ffe36e'); } } }
    else if (kind === 'oyster') { L.fill(M(24, 30).ell(12, 22, 9, 5), '#2a2a3a'); if (ready) { L.fill(M(24, 30).ell(12, 21, 6, 2.6), '#5a5a6a'); L.fill(M(24, 30).disc(12, 20, 2.4), '#1a1a2a'); L.set(11, 19, '#8a8aa0'); } }
    else if (kind === 'nest') { L.fill(M(24, 30).ell(12, 25, 10, 4), '#8a6a3a'); for (let x = 3; x < 22; x += 2) L.set(x, 23 + (x % 4 ? 0 : 1), '#c8a060'); if (ready) { L.fill(M(24, 30).ell(12, 19, 5, 6.5), C); L.set(10, 16, '#ffffff'); L.set(14, 20, rp.dk); } }
    L.outline({ k: .5 });
  });
}
export function drawNodeX(c, n, ready, t) { if (!NODE_ART[n.type]) return false; const px = n.x * TS, py = n.y * TS, s = nodeSprite(n.type, ready); c.drawImage(s, px - 4, py - 14); if (ready && (n.type === 'cogubrilho' || n.type === 'cristalazul' || n.type === 'raiz')) { c.globalAlpha = .18 + Math.sin(t * 3 + n.x) * .08; r(c, px - 4, py - 8, 24, 24, NODE_ART[n.type][0]); c.globalAlpha = 1; } return true; }
export const glowsOf = type => (type === 'cogubrilho' || type === 'raiz' || type === 'cristalazul' || type === 'cristal' || type === 'mitril' ? NODE_ART[type]?.[0] || '#8be9ff' : null);

/* ═════════ barcos ═════════ */
// desenha o barco com a linha d'água em (x, y); devolve quanto o Pingo sobe para sentar
export function drawBoat(c, v, x, y, f, moving, t, part = 'all') {
  x = Math.round(x); y = Math.round(y); const bob = Math.round(Math.sin(t * 3) * 1), sh = v.shape;
  c.save(); c.translate(x, y + bob); c.scale(f < 0 ? -1 : 1, 1);
  if (part === 'front') { // borda da frente por cima do Pingo: ele fica "dentro" do barco
    if (sh === 'raft') { r(c, -14, -1, 28, 3, '#a8774a'); r(c, -14, -1, 28, 1, '#d8a868'); }
    else { const hull = sh === 'ship' ? '#1a3a6a' : sh === 'speed' ? '#f4f4ff' : sh === 'sail' ? '#8a5a3a' : '#a0703a', len = sh === 'ship' ? 22 : sh === 'canoe' ? 15 : 18; r(c, -len - 1, -3, len * 2 + 2, 6, '#1c1f3a'); r(c, -len, -2, len * 2, 4, hull); r(c, -len, -2, len * 2, 1, lighten(hull, .3)); if (sh === 'speed') r(c, -len, 0, len * 2, 1, v.col || '#e8505b'); }
    c.restore(); return 0; }
  if (moving) { c.globalAlpha = .7; for (let i = 0; i < 3; i++) r(c, -22 - i * 5, 1 + (i % 2), 4, 1, '#e8f7ff'); c.globalAlpha = 1; }
  r(c, -18, 2, 36, 2, 'rgba(10,40,80,.35)');
  if (sh === 'raft') { for (let i = -14; i < 14; i += 4) { r(c, i, -4, 4, 6, '#c08a50'); r(c, i, -4, 4, 1, '#d8a868'); r(c, i + 3, -4, 1, 6, '#7a5230'); } r(c, -14, -2, 28, 1, '#5e3d22'); }
  else { const hull = sh === 'ship' ? '#1a3a6a' : sh === 'speed' ? '#f4f4ff' : sh === 'sail' ? '#8a5a3a' : '#a0703a', len = sh === 'ship' ? 22 : sh === 'canoe' ? 15 : 18;
    r(c, -len - 1, -7, len * 2 + 2, 9, '#1c1f3a'); r(c, -len, -6, len * 2, 7, hull); r(c, -len + 2, 1, len * 2 - 4, 1, '#1c1f3a'); r(c, -len, -6, len * 2, 1, lighten(hull, .3)); r(c, len - 4, -9, 6, 4, hull);
    if (sh === 'speed') { r(c, -len, -3, len * 2, 2, v.col || '#e8505b'); r(c, -4, -12, 10, 6, '#6ac0ff'); }
    if (sh === 'sail' || sh === 'ship') { r(c, -1, -40, 2, 34, '#5e3d22'); const sail = sh === 'ship' ? '#e8e0ff' : '#f4f0e0'; for (let i = 0; i < 26; i++) r(c, 1, -38 + i, Math.round(14 - Math.abs(i - 13) * .5), 1, sail); r(c, 1, -38, 2, 26, darken(sail, .12)); if (sh === 'ship') r(c, -1, -44, 10, 4, '#6ae8ff'); }
    if (sh === 'canoe') { r(c, -len, -6, 4, 2, darken(hull, .3)); r(c, len - 4, -6, 4, 2, darken(hull, .3)); } }
  c.restore(); return sh === 'raft' ? 6 : 8;
}

/* ═════════ portal ═════════ */
export function drawPortal(c, x, y, t, mine, name) {
  x = Math.round(x); y = Math.round(y);
  r(c, x - 12, y - 2, 24, 5, '#2a2438'); r(c, x - 10, y - 1, 20, 2, '#4c4660');
  for (const [dx, h] of [[-11, 26], [9, 26]]) { r(c, x + dx, y - h, 3, h, '#5a5470'); r(c, x + dx, y - h, 3, 1, '#8a84a0'); }
  r(c, x - 11, y - 29, 23, 4, '#5a5470'); r(c, x - 3, y - 33, 6, 5, mine ? '#c78bff' : '#8be9ff');
  for (let i = 0; i < 22; i++) { const k = (t * 1.6 + i / 22) % 1, a = i * 2.4 + t * 3; c.globalAlpha = .9 - k * .7; r(c, x - 1 + Math.cos(a) * (7 - k * 5), y - 13 + Math.sin(a) * (10 - k * 7), 2, 2, i % 3 ? '#c78bff' : '#8be9ff'); }
  c.globalAlpha = .35 + Math.sin(t * 4) * .1; r(c, x - 8, y - 25, 16, 23, '#7a4dff'); c.globalAlpha = 1;
  void name;
}
