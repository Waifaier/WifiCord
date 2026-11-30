// Roupas e acessórios do Pingo em pixel art: cada forma é desenhada à mão em pixels (moldes e pequenas
// figuras em letras), com luz de pixel e contorno. As variações (cores) vêm da tabela dos itens.
// Coordenadas: camada de 64×64; o corpo ocupa x 20..43 e y 33..56 (topo da cabeça em y 33, eixo em x 31.5).
import { Layer, M, lighten, darken, mix } from './pixel.mjs?v=20261118-pixel1';
import { EXTRA_SPEC } from '../shared/extra.mjs?v=20261116-life2f';

const F = (L, m, c, o) => L.fill(m, c, o);
const R = (x, y, w, h) => M().rect(x, y, w, h);
const E = (cx, cy, rx, ry) => M().ell(cx, cy, rx, ry);
const D = (cx, cy, r) => M().disc(cx, cy, r);
const PO = pts => M().poly(pts);
const LN = (x0, y0, x1, y1, w = 1) => M().line(x0, y0, x1, y1, w);
const pl = ([a, b, d]) => ({
  a, A: lighten(a, .38), z: darken(a, .3), b, B: lighten(b, .38), y: darken(b, .3), d, D: lighten(d, .38), x: darken(d, .3),
  w: '#ffffff', k: '#171433', s: '#cfd6ee', S: '#8f95b8', n: '#8a5a44', N: '#c89a74', o: '#ff9a3d', r: '#e8505b', g: '#4fe3a8', u: '#37b8e8', p: '#ff6fa3', Y: '#ffd34d', c: '#6fd8ff', l: '#a58bff', t: '#3a3f78',
});
// pequenas figuras em letras ('.' = vazio); (x,y) é o canto de cima à esquerda
function spr(L, x, y, rows, P, flip = false) { rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const ch = r[i]; if (ch === '.' || ch === ' ') continue; const c = P[ch]; if (c) L.set(flip ? 63 - (x + i) : x + i, y + j, c); } }); }
const S = s => s.split('/');

/* ═══════════ CABEÇA ═══════════ */
export const HEAD = {
  beanie: (L, [a, b, d]) => { F(L, E(32, 44, 10.5, 11).minus(R(0, 46, 64, 20)), a); F(L, R(21, 43, 22, 4), b); for (let x = 22; x < 42; x += 2) { L.set(x, 44, darken(b, .2)); L.set(x, 46, darken(b, .2)); } F(L, D(32, 31, 3), d); L.set(31, 30, lighten(d, .6)); },
  wizard: (L, [a, b, d]) => { F(L, E(32, 43, 13.5, 3), darken(a, .22)); const cone = PO([[25, 43], [30, 28], [33, 24], [34, 27], [39, 43]]); F(L, cone, a); F(L, R(0, 39, 64, 2).and(cone), b); L.set(31, 33, d); L.set(30, 34, d); L.set(32, 34, d); L.set(31, 35, d); L.set(36, 25, a); L.set(36, 24, darken(a, .2)); },
  cap: (L, [a, b, d]) => { const dome = E(32, 45, 10.5, 11).minus(R(0, 46, 64, 20)); F(L, dome, a); F(L, R(31, 33, 3, 14).and(dome), b); F(L, PO([[30, 45], [43, 45], [47, 48], [30, 48]]), d); L.set(32, 32, b); L.set(32, 33, b); },
  tophat: (L, [a, b, d]) => { F(L, R(26, 23, 12, 21), a); F(L, R(26, 38, 12, 3), b); F(L, E(32, 23, 6, 1.6), d); F(L, E(32, 44, 15, 2.6), darken(a, .2)); },
  crown: (L, [a, b, d]) => { F(L, PO([[24, 44], [24, 32], [28, 38], [32, 30], [36, 38], [40, 32], [40, 44]]), a); F(L, R(24, 42, 16, 3), darken(a, .12)); L.set(32, 36, b); L.set(32, 37, b); L.set(27, 43, d); L.set(37, 43, d); L.set(32, 43, b); L.set(25, 32, d); L.set(38, 32, d); },
  spacehelm: (L, [a, b, d]) => { const o = E(32, 46, 13.5, 14).minus(E(32, 46, 11.5, 12)).minus(R(0, 48, 64, 20)); F(L, o, a); F(L, R(18, 47, 28, 3), d); for (const [x, y] of [[24, 37], [25, 36], [23, 39]]) L.set(x, y, lighten(b, .7)); L.set(28, 34, b); L.set(36, 34, b); },
  knight: (L, [a, b, d]) => { F(L, E(32, 47, 12.5, 14).minus(R(0, 48, 64, 20)), a); F(L, R(21, 47, 22, 2), d); F(L, R(31, 49, 2, 5), a); F(L, R(21, 47, 3, 8), a); F(L, R(40, 47, 3, 8), a); F(L, PO([[32, 34], [29, 26], [34, 24], [37, 30], [34, 34]]), b); L.set(24, 38, lighten(a, .7)); L.set(25, 37, lighten(a, .7)); },
  pirate: (L, [a, b, d]) => { F(L, PO([[16, 45], [22, 38], [32, 34], [42, 38], [48, 45], [41, 46], [32, 43], [23, 46]]), a); F(L, LN(17, 45, 23, 40), b); F(L, LN(47, 45, 41, 40), b); L.set(31, 39, d); L.set(32, 39, d); L.set(31, 40, d); L.set(32, 40, d); L.set(30, 40, darken(d, .5)); L.set(33, 40, darken(d, .5)); L.set(31, 41, d); L.set(32, 41, d); },
  cowboy: (L, [a, b, d]) => { F(L, E(32, 44, 17, 3.4).minus(R(0, 46, 64, 20)).minus(R(0, 0, 64, 41)), darken(a, .12)); F(L, PO([[16, 44], [21, 43], [27, 44], [37, 44], [43, 43], [48, 44], [47, 47], [41, 46], [32, 47], [23, 46], [17, 47]]), darken(a, .12)); F(L, E(32, 41, 7.5, 8).minus(R(0, 44, 64, 20)), a); F(L, R(25, 40, 14, 3), b); L.set(32, 41, d); L.set(31, 36, lighten(a, .5)); L.set(30, 37, lighten(a, .5)); },
  party: (L, [a, b, d]) => { const c = PO([[26, 45], [38, 45], [32, 28]]); F(L, c, a); F(L, LN(27, 41, 38, 36, 2).and(c), d); for (const [x, y] of [[31, 40], [34, 41], [32, 34], [29, 43], [35, 38]]) L.set(x, y, b); F(L, D(32, 28, 1.8), b); },
  ninja: (L, [a, b, d]) => { F(L, R(21, 42, 22, 3), a); F(L, R(28, 41, 8, 5), lighten(a, .18)); L.set(31, 43, b); L.set(32, 43, b); L.set(30, 44, b); L.set(33, 44, b); F(L, PO([[42, 43], [49, 42], [47, 45], [50, 49], [44, 46]]), b); L.set(43, 42, lighten(a, .4)); },
  catears: (L, [a, b]) => { L.mirror(l => { F(l, PO([[23, 44], [22, 33], [30, 40]]), a); F(l, PO([[24, 42], [24, 37], [28, 40]]), b); }); },
  bunnyears: (L, [a, b]) => { L.mirror(l => { F(l, E(27, 31, 3.3, 9.5), a); F(l, E(27, 32, 1.6, 7), b); }); },
  horns: (L, [a, b]) => { L.mirror(l => { F(l, PO([[25, 42], [21, 39], [19, 33], [22, 30], [23, 36], [27, 40]]), a); L.set(21, 34, b); L.set(22, 36, b); }); },
  unicorn: (L, [a, b, d]) => { const h = PO([[29, 42], [32, 25], [35, 42]]); F(L, h, a); for (let i = 0; i < 4; i++) F(L, LN(28, 40 - i * 4, 36, 36 - i * 4).and(h), i % 2 ? b : d); L.set(37, 28, d); L.set(26, 33, b); },
  antlers: (L, [a, b]) => { L.mirror(l => { F(l, LN(25, 43, 22, 36, 2), a); F(l, LN(22, 36, 19, 32), a); F(l, LN(22, 36, 23, 31), a); F(l, LN(24, 40, 28, 36), a); F(l, LN(21, 33, 20, 28), a); L.set(23, 38, b); }); },
  flowers: (L, [a, b, d]) => { for (const [x, y] of [[23, 44], [26, 40], [29, 37], [35, 37], [38, 40], [41, 44]]) { L.set(x - 2, y + 1, d); L.set(x + 2, y + 1, d); L.set(x, y - 1, a); L.set(x - 1, y, a); L.set(x + 1, y, a); L.set(x, y + 1, a); L.set(x, y, b); } },
  sprout: (L, [a, b]) => { L.set(31, 32, b); L.set(31, 31, b); L.set(31, 30, b); F(L, PO([[31, 31], [26, 27], [25, 30], [30, 32]]), a); F(L, PO([[32, 30], [38, 26], [39, 29], [33, 31]]), lighten(a, .12)); },
  propeller: (L, [a, b, d]) => { const dome = E(32, 45, 10.5, 11).minus(R(0, 46, 64, 20)); F(L, dome, a); F(L, R(23, 33, 4, 14).and(dome), b); F(L, R(37, 33, 4, 14).and(dome), d); F(L, R(31, 29, 2, 5), darken(a, .3)); F(L, R(24, 28, 16, 2), b); L.set(24, 29, d); L.set(39, 29, d); L.set(31, 27, '#fff'); },
  viking: (L, [a, b, d]) => { L.mirror(l => F(l, PO([[22, 44], [17, 42], [15, 35], [19, 33], [20, 38], [24, 41]]), b)); F(L, E(32, 45, 10.5, 12).minus(R(0, 46, 64, 20)), a); F(L, R(21, 43, 22, 3), d); L.set(32, 44, lighten(d, .5)); },
  headset: (L, [a, b, d]) => { F(L, E(32, 47, 12.5, 15).minus(E(32, 47, 10.5, 13)).minus(R(0, 48, 64, 20)), d); F(L, R(18, 46, 4, 8), a); F(L, R(42, 46, 4, 8), a); L.set(19, 49, b); L.set(44, 49, b); F(L, LN(20, 54, 27, 58), d); F(L, D(28, 58, 1), b); },
  chef: (L, [a, b]) => { F(L, D(27, 37, 4.3), a); F(L, D(32, 34, 5.3), a); F(L, D(37, 37, 4.3), a); F(L, R(24, 40, 16, 5), a); for (const x of [28, 32, 36]) F(L, R(x, 41, 1, 3), b); },
  mushroom: (L, [a, b, d]) => { const c = E(32, 42, 14.5, 9.5).minus(R(0, 45, 64, 20)); F(L, c, a); for (const [x, y, r] of [[25, 40, 2], [33, 36, 2.4], [39, 41, 1.6]]) F(L, D(x, y, r).and(c), b); F(L, R(18, 44, 28, 2), darken(d, .15)); },
  samurai: (L, [a, b, d]) => { F(L, E(32, 46, 12.5, 13).minus(R(0, 47, 64, 20)), a); F(L, R(20, 46, 4, 8), darken(a, .15)); F(L, R(40, 46, 4, 8), darken(a, .15)); for (const y of [40, 43]) F(L, LN(22, y + 2, 32, y - 1).minus(R(0, 0, 0, 0)), d); F(L, PO([[32, 34], [27, 27], [30, 28], [32, 24], [34, 28], [37, 27]]), b); },
  pharaoh: (L, [a, b, d]) => { F(L, PO([[22, 53], [21, 40], [25, 35], [32, 33], [39, 35], [43, 40], [42, 53], [39, 53], [38, 42], [32, 40], [26, 42], [25, 53]]), a); for (let y = 36; y < 53; y += 3) F(L, R(21, y, 22, 1).and(PO([[22, 53], [21, 40], [25, 35], [32, 33], [39, 35], [43, 40], [42, 53], [39, 53], [38, 42], [32, 40], [26, 42], [25, 53]])), b); L.set(32, 38, d); L.set(32, 37, d); L.set(31, 36, d); L.set(32, 36, d); },
  beret: (L, [a, b]) => { F(L, E(33, 41, 11.5, 4.8), a); F(L, E(32, 44, 9, 1.4), b); L.set(34, 36, b); L.set(34, 35, b); },
  santa: (L, [a, b, d]) => { F(L, PO([[22, 45], [41, 45], [37, 34], [42, 32], [46, 38], [44, 40], [40, 38], [35, 40]]), a); F(L, R(21, 43, 22, 3), b); F(L, D(46, 38, 2.4), d); },
  pumpkin: (L, [a, b, d]) => { for (const [x, rx] of [[26, 5.2], [38, 5.2], [32, 6.4]]) F(L, E(x, 40, rx, 5.6), x === 32 ? lighten(a, .08) : a); F(L, R(32, 33, 2, 3), b); F(L, PO([[34, 34], [38, 31], [37, 35]]), d); L.set(32, 38, darken(a, .3)); L.set(32, 42, darken(a, .3)); },
  straw: (L, [a, b, d]) => { F(L, E(32, 44, 18, 3.2).minus(R(0, 46, 64, 20)), d); F(L, E(32, 44, 9.5, 8), a); F(L, R(22, 42, 20, 3), b); F(L, R(0, 0, 0, 0), a); for (let x = 24; x < 40; x += 3) L.set(x, 38, lighten(a, .3)); },
  grad: (L, [a, b, d]) => { F(L, R(25, 40, 14, 5), darken(a, .1)); F(L, PO([[32, 33], [47, 38], [32, 43], [17, 38]]), a); L.set(32, 38, b); F(L, LN(32, 38, 45, 41), b); F(L, R(44, 41, 2, 4), b); L.set(44, 45, d); L.set(45, 45, d); },
  tiara: (L, [a, b, d]) => { F(L, LN(21, 45, 26, 40, 2), a); F(L, LN(26, 40, 32, 37, 2), a); F(L, LN(32, 37, 38, 40, 2), a); F(L, LN(38, 40, 43, 45, 2), a); for (const [x, y] of [[27, 38], [32, 35], [37, 38]]) F(L, D(x, y, 1.6), b); L.set(32, 33, d); return; F(L, LN(22, 44, 26, 41), a); F(L, LN(26, 41, 32, 39), a); F(L, LN(32, 39, 37, 41), a); F(L, LN(37, 41, 42, 44), a); L.set(27, 40, b); L.set(32, 37, b); L.set(32, 38, b); L.set(37, 40, b); L.set(32, 36, d); },
  laurel: (L, [a, b]) => { for (const [x, y, c] of [[21, 44, a], [20, 41, b], [20, 38, a], [21, 35, b], [23, 33, a], [26, 31, b], [42, 44, a], [43, 41, b], [43, 38, a], [42, 35, b], [40, 33, a], [37, 31, b]]) F(L, R(x - 1, y - 1, 3, 3), c); return; L.mirror(l => { for (let i = 0; i < 6; i++) { const x = 22 + i * .8 | 0, y = 46 - i * 2; l.set(x - 1, y, i % 2 ? a : b); l.set(x, y - 1, a); l.set(x - 2, y + 1, i % 2 ? b : a); } }); },
  // ───── antigos (já existiam antes das novas famílias) ─────
  bow: (L, [a, b]) => { spr(L, 36, 37, S('aa..aa/aaabaaa/aa..aa'), pl([a, b, b])); },
  clip: (L, [a]) => { spr(L, 37, 39, S('..a../.aaa./aaaaa/.aaa./.a.a.'), pl([a, a, a])); },
  halo: (L, [a, b]) => { F(L, E(32, 30, 8, 2.4).minus(E(32, 30, 5.5, .9)), a); },
  devil: (L, [a]) => { L.mirror(l => F(l, PO([[26, 42], [22, 39], [21, 33], [24, 36], [28, 40]]), a)); },
  flower1: (L, [a, b]) => { spr(L, 36, 35, S('.a.a./aabaa/.aaa./..g..'), pl([a, b, '#4fe3a8'])); },
};
// itens antigos → forma + cores
const LEGACY = {
  laco: ['bow', ['#ff7aa8', '#ffc2d8']], 'presilha-estrela': ['clip', ['#ffd34d']], gorro: ['beanie', ['#6ff0b8', '#e8fff6', '#e8fff6']], bone: ['cap', ['#e8505b', '#ffffff', '#bf3a46']],
  'orelha-gato': ['catears', ['#262b52', '#ffb0c8']], 'flor-cabeca': ['flower1', ['#ff8fb0', '#ffe36e']], 'chapeu-festa': ['party', ['#a58bff', '#ffe36e', '#ff6f91']], fone: ['headset', ['#3a3f78', '#ff6fa3', '#262b52']],
  chef: ['chef', ['#ffffff', '#dfe6ff']], cartola: ['tophat', ['#262b52', '#ff6fa3', '#33396c']], cowboy: ['cowboy', ['#c8924f', '#7a4a22', '#b9803f']], bruxa: ['wizard', ['#3a2a6a', '#4b3a8a', '#ffd34d']],
  diabinho: ['devil', ['#ff4f4f']], aureola: ['halo', ['#ffd34d', '#ffe36e']], coroa: ['crown', ['#ffd34d', '#ff6f91', '#6fd8ff']],
};

/* ═══════════ ROSTO ═══════════ */
// aros em volta dos olhos: esquerdo em x 24..30 e direito em x 33..39 (y 46..52)
const ring = (L, col, o = {}) => { const rows = o.rows || ['.####.', '#....#', '#....#', '#....#', '#....#', '.####.']; for (const fl of [false, true]) rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') L.set(fl ? 63 - (25 + i) : 25 + i, 46 + j, col); }); L.set(31, 48, col); L.set(32, 48, col); L.set(24, 47, col); L.set(39, 47, col); L.set(23, 46, col); L.set(40, 46, col); };
const glint = (L, c) => { L.set(26, 47, c); L.set(37, 47, c); };
export const FACE = {
  round: (L, [a, b]) => { ring(L, a); glint(L, lighten(b, .6)); },
  square: (L, [a, b]) => { ring(L, a, { rows: ['######', '#....#', '#....#', '#....#', '#....#', '######'] }); glint(L, lighten(b, .6)); },
  shades: (L, [a, b, d]) => { for (const fl of [false, true]) { const x = fl ? 63 - 30 : 25; F(L, R(x, 47, 6, 4), a); } F(L, R(31, 47, 2, 1), a); F(L, R(23, 47, 2, 1), a); F(L, R(39, 47, 2, 1), a); L.set(26, 48, b); L.set(27, 47, b); L.set(36, 48, b); L.set(37, 47, b); },
  hearts: (L, [a, b]) => { for (const fl of [false, true]) { const rows = ['.#.#.', '#####', '#...#', '.#.#.', '..#..']; rows.forEach((r, j) => { for (let i = 0; i < 5; i++) if (r[i] === '#') L.set(fl ? 63 - (25 + i) : 25 + i, 46 + j, a); }); } L.set(31, 47, a); L.set(32, 47, a); glint(L, lighten(b, .5)); },
  stars: (L, [a, b]) => { for (const fl of [false, true]) { const rows = ['..#..', '#####', '.#.#.', '#...#']; rows.forEach((r, j) => { for (let i = 0; i < 5; i++) if (r[i] === '#') L.set(fl ? 63 - (25 + i) : 25 + i, 46 + j, a); }); } L.set(31, 48, a); L.set(32, 48, a); },
  goggles: (L, [a, b, d]) => { ring(L, a, { rows: ['######', '#....#', '#....#', '#....#', '#....#', '######'] }); F(L, R(20, 47, 3, 1), d); F(L, R(41, 47, 3, 1), d); L.set(26, 47, lighten(b, .6)); L.set(37, 47, lighten(b, .6)); },
  visor: (L, [a, b, d]) => { F(L, R(22, 46, 20, 6), a); for (let x = 23; x < 41; x++) L.set(x, 48, b); for (let x = 23; x < 41; x += 2) L.set(x, 49, d); L.set(23, 47, lighten(b, .6)); L.set(24, 47, lighten(b, .6)); },
  monocle: (L, [a, b, d]) => { for (const [x, y] of [[34, 46], [35, 46], [36, 46], [37, 46], [33, 47], [38, 47], [33, 48], [38, 48], [33, 49], [38, 49], [33, 50], [38, 50], [34, 51], [35, 51], [36, 51], [37, 51]]) L.set(x, y, a); L.set(38, 52, d); L.set(39, 53, d); L.set(39, 54, d); L.set(40, 55, d); L.set(36, 47, lighten(b, .6)); },
  eyepatch: (L, [a, b]) => { F(L, R(25, 47, 5, 5), a); L.set(26, 48, lighten(a, .3)); F(L, LN(23, 46, 41, 41), b); F(L, LN(30, 47, 40, 42), b); },
  domino: (L, [a]) => { F(L, R(22, 46, 20, 6).minus(R(25, 47, 4, 4)).minus(R(35, 47, 4, 4)), a); L.set(22, 46, 0 || a); L.set(23, 45, a); L.set(40, 45, a); },
  anaglyph: (L, [a, b]) => { F(L, R(24, 47, 7, 5), a); F(L, R(33, 47, 7, 5), b); F(L, R(23, 46, 18, 1), '#ffffff'); F(L, R(23, 52, 18, 1), '#ffffff'); L.set(23, 47, '#fff'); L.set(40, 47, '#fff'); },
  mustache: (L, [a, b]) => { L.mirror(l => { F(l, PO([[31, 51], [27, 50], [24, 52], [25, 54], [28, 53], [31, 53]]), a); }); L.set(32, 50, b); },
  beard: (L, [a, b]) => { F(L, PO([[22, 52], [27, 54], [32, 53], [37, 54], [42, 52], [41, 58], [36, 61], [32, 62], [28, 61], [23, 58]]), a); L.set(27, 57, b); L.set(36, 57, b); L.set(32, 59, b); },
  clown: (L, [a, b]) => { F(L, D(32, 51, 2.3), a); L.set(31, 50, lighten(a, .6)); for (const x of [24, 38]) { L.set(x, 52, b); L.set(x + 1, 52, b); } },
  warpaint: (L, [a, b]) => { for (const [x, y] of [[22, 52], [23, 52], [24, 52], [22, 53], [23, 53], [41, 52], [40, 52], [39, 52], [41, 53], [40, 53]]) L.set(x, y, a); for (let x = 27; x <= 36; x++) L.set(x, 44, a); L.set(31, 43, a); L.set(32, 43, a); },
  surgical: (L, [a, b, d]) => { F(L, R(25, 51, 14, 6), a); F(L, R(25, 52, 14, 1), d); F(L, R(25, 54, 14, 1), d); F(L, R(23, 52, 2, 1), b); F(L, R(39, 52, 2, 1), b); },
  nosecat: (L, [a, b, d]) => { L.set(31, 50, a); L.set(32, 50, a); L.set(31, 51, a); L.set(32, 51, a); L.set(31, 49, lighten(a, .4)); for (const y of [51, 53]) { L.set(24, y, d); L.set(23, y, d); L.set(39, y, d); L.set(40, y, d); } },
  // antigos
  sunglasses: (L, [a, b]) => { FACE.shades(L, [a, b, a]); },
  starglasses: (L, [a, b]) => { FACE.stars(L, [a, b]); },
  bandaid: (L, [a, b, d]) => { F(L, LN(37, 50, 41, 54, 3), a); L.set(39, 52, d); L.set(40, 52, d); },
  moustache: (L, [a, b]) => { FACE.mustache(L, [a, b]); },
  bmask: (L, [a]) => { F(L, R(22, 46, 20, 6).minus(R(25, 47, 4, 4)).minus(R(35, 47, 4, 4)), a); },
};
const LEGACY_FACE = { 'oculos-redondo': ['round', ['#ffd966', '#bfe0ff']], 'oculos-angular': ['shades', ['#1b1f3a', '#7f93ff', '#1b1f3a']], curativo: ['bandaid', ['#ffd0a8', '#f0b283', '#c98a5e']], 'oculos-sol': ['shades', ['#0b0e24', '#37e3d0', '#0b0e24']], 'oculos-estrela': ['stars', ['#ff6fa3', '#ffd3e0']], bigode: ['mustache', ['#4a2a1c', '#7a5a46']], mascara: ['bmask', ['#e8505b']] };

/* ═══════════ PESCOÇO ═══════════ */
const band = (y0, h, x0 = 22, x1 = 41) => R(x0, y0, x1 - x0 + 1, h);
export const NECK = {
  scarf: (L, [a, b, d]) => { F(L, band(53, 3), a); F(L, PO([[37, 55], [42, 55], [43, 61], [38, 62]]), a); for (let x = 24; x < 42; x += 4) F(L, R(x, 53, 2, 3), b); for (let y = 58; y < 62; y += 2) F(L, R(38, y, 5, 1), b); L.set(23, 54, d); },
  bowtie: (L, [a, b, d]) => { F(L, PO([[24, 52], [31, 54.5], [24, 58]]), a); F(L, PO([[39, 52], [32, 54.5], [39, 58]]), a); F(L, R(30, 53, 4, 3), b); L.set(26, 54, lighten(a, .5)); L.set(37, 54, lighten(a, .5)); },
  tie: (L, [a, b, d]) => { F(L, R(30, 52, 4, 3), a); F(L, PO([[30, 55], [34, 55], [35, 60], [32, 63], [29, 60]]), a); L.set(31, 57, lighten(a, .5)); L.set(32, 59, b); L.set(32, 57, b); },
  pendant: (L, [a, b, d], id = '') => {
    for (const [x, y] of [[26, 52], [27, 53], [28, 54], [29, 54], [30, 54], [37, 52], [36, 53], [35, 54], [34, 54], [33, 54]]) L.set(x, y, '#ffd34d');
    const k = /estrela/.test(id) ? S('.a./aaa/.a.') : /lua/.test(id) ? S('aa./.aa/aa.') : /chave/.test(id) ? S('aa./aa./.a./.aa') : /gema|cristal/.test(id) ? S('.a./aAa/.a.') : S('a.a/aaa/.a.');
    spr(L, 31, 54, k.map(r => r.padEnd(3, '.')), pl([a, b, d])); },
  dogtag: (L, [a, b]) => { for (const [x, y] of [[26, 52], [27, 53], [28, 54], [29, 55], [37, 52], [36, 53], [35, 54], [34, 55]]) L.set(x, y, b); F(L, R(30, 56, 4, 5), a); L.set(31, 58, b); L.set(32, 58, b); },
  bandana: (L, [a, b]) => { const t = PO([[22, 52], [42, 52], [32, 62]]); F(L, t, a); for (const [x, y] of [[26, 54], [30, 55], [35, 54], [32, 58], [29, 57], [34, 57]]) L.set(x, y, b); },
  lei: (L, [a, b, d]) => { const pts = [[22, 52], [24, 54], [26, 55], [29, 56], [32, 57], [35, 56], [38, 55], [40, 54], [42, 52]]; pts.forEach(([x, y], i) => { L.set(x, y, [a, b, d][i % 3]); L.set(x, y - 1, [a, b, d][(i + 1) % 3]); }); },
  headphonesneck: (L, [a, b, d]) => { F(L, E(32, 53, 12, 5).minus(E(32, 53, 10.2, 3.6)).and(R(0, 53, 64, 10)), a); F(L, R(19, 51, 4, 7), a); F(L, R(41, 51, 4, 7), a); L.set(20, 54, b); L.set(43, 54, b); },
  ruff: (L, [a, b]) => { for (let x = 22; x < 42; x += 2) { F(L, D(x + 1, 55, 2.2), (x / 2) % 2 ? a : lighten(b, .3)); } },
  boa: (L, [a, b]) => { for (let x = 22; x < 42; x++) { const y = 53 + ((x * 7) % 3); F(L, R(x, y, 1, 3), (x % 3) ? a : lighten(a, .35)); } L.set(23, 57, a); L.set(39, 58, a); L.set(41, 57, a); },
  champion: (L, [a, b]) => { F(L, LN(26, 52, 31, 57), b); F(L, LN(37, 52, 32, 57), b); F(L, D(32, 59, 2.6), a); L.set(31, 58, lighten(a, .6)); L.set(32, 60, darken(a, .3)); },
  // antigos
  bell: (L, [a, b]) => { F(L, band(53, 2), a); F(L, D(32, 58, 2.4), b); L.set(32, 59, darken(b, .5)); L.set(31, 57, lighten(b, .6)); },
  pearls: (L) => { for (const [x, y] of [[24, 52], [26, 54], [28, 55], [30, 56], [32, 56], [34, 56], [36, 55], [38, 54], [40, 52]]) { L.set(x, y, '#fff7fb'); L.set(x, y + 1, '#d9cce0'); } },
};
const LEGACY_NECK = { cachecol: ['scarf', ['#ff6f6f', '#ffd3d3', '#ff6f6f']], gravata: ['tie', ['#ff6fa3', '#ffb0cc', '#ff6fa3']], sino: ['bell', ['#e8505b', '#ffd34d']], lenco: ['bandana', ['#ff5f6d', '#ffffff']], perolas: ['pearls', ['#fff7fb']], medalha: ['champion', ['#ffd34d', '#e8505b']] };

/* ═══════════ COSTAS (desenhadas atrás do corpo) ═══════════ */
export const BACK = {
  cape: (L, [a, b, d]) => { F(L, PO([[21, 44], [42, 44], [48, 60], [34, 62], [30, 62], [15, 60]]), a); F(L, R(15, 58, 34, 3), b); L.set(21, 46, lighten(a, .4)); L.set(22, 46, lighten(a, .4)); },
  wings: (L, [a, b, d]) => { L.mirror(l => { F(l, PO([[22, 44], [14, 34], [8, 32], [6, 38], [9, 45], [15, 50], [22, 52]]), a); F(l, LN(21, 45, 10, 37), b); F(l, LN(21, 48, 9, 42), b); l.set(8, 35, lighten(a, .7)); }); },
  pack: (L, [a, b, d]) => { F(L, R(38, 42, 9, 14), a); F(L, R(40, 49, 5, 5), b); F(L, R(38, 42, 9, 2), darken(a, .15)); L.set(46, 50, d); },
  jetpack: (L, [a, b, d]) => { for (const x of [13, 46]) { F(L, R(x, 40, 5, 14), a); F(L, R(x, 40, 5, 2), d); F(L, R(x + 1, 55, 3, 2), '#ffd34d'); L.set(x + 2, 57, '#ff8a2b'); L.set(x + 2, 58, '#e8505b'); } },
  guitar: (L, [a, b, d]) => { F(L, E(45, 54, 5.4, 6), a); F(L, D(45, 54, 1.6), darken(a, .5)); F(L, LN(44, 49, 50, 32, 2), d); F(L, R(49, 29, 3, 4), d); },
  swordback: (L, [a, b, d]) => { F(L, LN(41, 52, 51, 30, 2), a); F(L, LN(39, 49, 44, 53, 2), b); F(L, D(40, 54, 1.4), d); },
  balloons: (L, [a, b, d]) => { for (const [x, y, c] of [[22, 22, a], [32, 17, b], [42, 23, d]]) { F(L, E(x, y, 4, 5), c); L.set(x - 2, y - 2, lighten(c, .6)); F(L, LN(x, y + 5, 32, 38), '#ffffff'); } },
  quiver: (L, [a, b, d]) => { F(L, PO([[40, 52], [44, 52], [51, 36], [47, 34]]), a); L.set(48, 33, b); L.set(50, 34, b); L.set(52, 35, b); L.set(47, 32, d); L.set(49, 32, d); L.set(51, 33, d); },
  surf: (L, [a, b, d]) => { F(L, E(42, 44, 4.4, 15), a); F(L, R(41, 31, 2, 28), b); F(L, R(0, 0, 0, 0), a); },
  shell: (L, [a, b, d]) => { F(L, E(32, 48, 16, 14), a); for (const [x, y] of [[26, 42], [32, 40], [38, 42], [23, 50], [41, 50], [28, 56], [36, 56]]) F(L, D(x, y, 2), b); },
  tail: (L, [a, b]) => { F(L, LN(42, 55, 47, 57, 3), a); F(L, LN(47, 57, 52, 53, 3), a); F(L, LN(52, 53, 53, 47, 3), a); L.set(53, 46, b); L.set(53, 47, b); },
  // antigos
  backpack: (L, [a, b]) => { BACK.pack(L, [a, b, b]); },
  bats: (L, [a, b]) => { L.mirror(l => { F(l, PO([[22, 45], [13, 38], [8, 40], [10, 44], [13, 43], [14, 48], [18, 47], [19, 50], [22, 50]]), a); }); },
};
const LEGACY_BACK = { mochila: ['pack', ['#e87a1b', '#ffd34d', '#c25a0b']], capa: ['cape', ['#7a4dff', '#ffd34d', '#fff']], 'asas-anjo': ['wings', ['#ffffff', '#cfe6ff', '#fff']], 'asas-morcego': ['bats', ['#4b3a8a', '#262b52']], 'asas-borboleta': ['wings', ['#ff8fd0', '#ffd34d', '#fff']] };

/* ═══════════ MÃOS (seguradas ao lado direito do corpo) ═══════════ */
const H = (x, y, rows, c, flip) => (L, cols) => spr(L, x, y, S(rows), pl(c ? c(cols) : cols), flip);
export const HAND = {
  energysword: (L, [a, b, d]) => { for (let y = 36; y < 52; y++) { L.set(46, y, a); L.set(48, y, a); L.set(47, y, '#ffffff'); } L.set(47, 35, '#ffffff'); F(L, R(45, 52, 5, 1), d); F(L, R(46, 53, 3, 3), darken(d, .1)); L.set(47, 54, a); },
  sword: (L, [a, b, d]) => spr(L, 45, 40, S('..A../..Aa./..aa./..aa./..aa./..aa./..aa./..aa./.bbbb/..bb./..d..'), pl([a, b, d])),
  wand: (L, [a, b, d]) => spr(L, 45, 42, S('..a../.aAa./aaaaa/.aaa./..b../..b../..b../..b../..b..'), pl([a, b, d])),
  staff: (L, [a, b, d]) => spr(L, 45, 34, S('.aaa./aAaaa/aaaaa/.aaa./..b../..b../..b../..b../..b../..b../..b../..b../..b../..b..'), pl([a, b, d])),
  mic: (L, [a, b, d]) => spr(L, 45, 46, S('.aaa./aAaaa/aaaaa/.aaa./..b../..b../..b..'), pl([a, b, d])),
  guitarhand: (L, [a, b, d]) => spr(L, 44, 38, S('.....b/....bb./....b../...b.../..aa..../.aaaa.../aaAaaa../aakaaa../.aaaa.../..aa....'), pl([a, b, d])),
  pad: (L, [a, b, d]) => spr(L, 43, 50, S('.aaaaaa./aAaaaaaa/aaaaaaaa/a.aaoaaa/..aaaaa./.aa..aa.'.replace('o', 'b')), pl([a, b, d])),
  balloon: (L, [a, b, d]) => { F(L, E(47, 38, 4, 5), a); L.set(45, 36, lighten(a, .65)); L.set(45, 37, lighten(a, .65)); F(L, LN(47, 43, 46, 55), '#ffffff'); },
  icecream: (L, [a, b, d]) => spr(L, 45, 44, S('.aaa./aAaaa/aaaaa/.aaa./.bbb./..b../..b..'), pl([a, b, d])),
  flag: (L, [a, b, d]) => { F(L, R(46, 37, 1, 19), b); spr(L, 47, 37, S('aaaaaa/aAaaaa/aaaaa./aaaa../aaa...'), pl([a, b, d])); },
  umbrella: (L, [a, b, d]) => { F(L, E(47, 43, 8, 5).minus(R(0, 44, 64, 20)), a); for (const x of [43, 47, 51]) F(L, R(x, 40, 1, 4), lighten(a, .4)); F(L, R(47, 44, 1, 12), b); L.set(46, 56, b); L.set(45, 56, b); },
  lantern: (L, [a, b, d]) => spr(L, 45, 47, S('.bbb./baaab/bAaab/baaab/.bbb./..b..'), pl([a, b, d])),
  book: (L, [a, b, d]) => spr(L, 44, 48, S('aaaaaa/aAbbba/aabbaa/aaaaaa/zzzzzz'), pl([a, b, d])),
  potion: (L, [a, b, d]) => spr(L, 45, 46, S('..s../..s../.sss./saaas/aAaaa/aaaaa/.aaa.'), pl([a, b, d])),
  magnifier: (L, [a, b, d]) => { F(L, D(47, 46, 4.2).minus(D(47, 46, 2.6)), a); F(L, LN(44, 50, 41, 55, 2), b); L.set(46, 45, lighten(d, .6)); },
  trophy: (L, [a, b, d]) => spr(L, 44, 46, S('aaaaaa/aAaaaa/.aaaa./..aa../..aa../.bbbb./.bbbb.'), pl([a, b, d])),
  boombox: (L, [a, b, d]) => spr(L, 43, 49, S('.aaaaaa./aaaaaaaa/abbaabba/abbaabba/aaaaaaaa'), pl([a, b, d])),
  pizza: (L, [a, b, d]) => spr(L, 44, 47, S('dddddd/.aaaa./.aroa./..aa../..a...'), pl([a, b, d])),
  popcorn: (L, [a, b, d]) => spr(L, 44, 46, S('.dwdw./wdwdwd/aaaaaa/awawaw/aaaaaa/.aaaa.'), pl([a, b, d])),
  shield: (L, [a, b, d]) => { F(L, PO([[38, 49], [48, 49], [48, 55], [43, 60], [38, 55]]), a); F(L, R(42, 50, 2, 9), d); F(L, R(39, 52, 8, 2), d); L.set(39, 50, lighten(a, .6)); },
  camera: (L, [a, b, d]) => spr(L, 43, 50, S('..bb../aaaaaaa/abbbaaa/abkbaaa/abbbaaa/aaaaaaa'.replace(/k/g, 'w')), pl([a, b, d])),
  telescope: (L, [a, b, d]) => { F(L, LN(44, 54, 53, 44, 3), a); F(L, LN(50, 47, 54, 43, 3), b); F(L, LN(44, 54, 42, 58, 1), d); },
  cupcake: (L, [a, b, d]) => spr(L, 45, 47, S('..d../.aaa./aAaaa/aaaaa/bbbbb/.bbb./.bbb.'), pl([a, b, d])),
  brush: (L, [a, b, d]) => { F(L, LN(45, 56, 52, 42, 1), b); F(L, PO([[51, 43], [54, 40], [55, 43], [52, 45]]), a); },
  fan: (L, [a, b, d]) => { F(L, E(47, 46, 6, 5).minus(R(0, 47, 64, 20)), a); F(L, R(47, 47, 1, 8), b); for (const x of [43, 47, 51]) L.set(x, 44, lighten(a, .5)); },
  hammer: (L, [a, b, d]) => { F(L, R(46, 44, 1, 12), d); F(L, R(43, 40, 7, 5), a); L.set(44, 41, lighten(a, .6)); F(L, R(49, 40, 1, 5), b); },
  bubble: (L, [a, b]) => { for (const [x, y, r] of [[47, 42, 4.2], [51, 48, 2.4]]) { F(L, D(x, y, r).minus(D(x, y, r - 1.2)), a); L.set(Math.round(x - r / 2), Math.round(y - r / 2), '#ffffff'); } },
  // antigos
  lollipop: (L, [a, b]) => { F(L, D(47, 44, 3.6), a); F(L, R(47, 48, 1, 8), '#ffffff'); L.set(46, 43, lighten(a, .6)); L.set(48, 45, b); },
  flowerhand: (L, [a, b]) => { F(L, R(47, 46, 1, 10), '#2f9a68'); spr(L, 45, 41, S('.a.a./aabaa/.aaa./..a..'), pl([a, b, b])); },
  mic2: (L, [a, b]) => HAND.mic(L, ['#cfd6ee', '#262b52', b]),
};
const LEGACY_HAND = { pirulito: ['lollipop', ['#ff6fa3', '#ffe36e']], balao: ['balloon', ['#ff6f91', '#fff', '#fff']], 'flor-mao': ['flowerhand', ['#ff8fb0', '#ffe36e']], controle: ['pad', ['#3a3f78', '#e8505b', '#ffd34d']], microfone: ['mic2', ['#cfd6ee', '#ff6fa3']], varinha: ['wand', ['#ffd34d', '#4a3b7a', '#fff']], 'sorvete-mao': ['icecream', ['#ff9fc8', '#e8b36a', '#fff']] };

/* ═══════════ montagem ═══════════ */
const FAM = { head: HEAD, face: FACE, neck: NECK, back: BACK, hand: HAND };
const LEG = { head: LEGACY, face: LEGACY_FACE, neck: LEGACY_NECK, back: LEGACY_BACK, hand: LEGACY_HAND };

/* ═══════════ ITENS SECRETOS (um desenho por item; o id escolhe) ═══════════ */
HEAD.secret = (L, [a, b, d], id) => {
  if (id === 'x-secret-coroabiscoito') {
    F(L, PO([[24, 44], [23, 33], [28, 38], [32, 30], [36, 38], [41, 33], [40, 44]]), a); F(L, R(24, 42, 16, 3), darken(a, .18));
    for (const [x, y] of [[27, 40], [32, 36], [36, 40], [30, 42], [34, 43], [25, 36]]) { L.set(x, y, b); L.set(x + 1, y, b); }
    L.set(23, 33, d); L.set(32, 30, d); L.set(41, 33, d); L.set(26, 38, lighten(a, .35)); L.set(31, 34, lighten(a, .35));
  } else { // halo caído: anel torto de glitch
    F(L, E(32, 29, 11, 3.4).minus(E(32, 29, 7.4, 1.6)), a); F(L, R(36, 28, 7, 1), b); F(L, R(21, 31, 6, 1), b); L.set(30, 27, d); L.set(33, 27, d); L.set(41, 30, d); L.set(23, 30, d);
  }
};
FACE.secret = (L, [a, b, d]) => { // máscara de grade
  F(L, R(21, 43, 22, 11).minus(R(23, 45, 18, 7)), a); for (let x = 25; x < 41; x += 5) F(L, R(x, 45, 1, 7), a); F(L, R(23, 48, 18, 1), a);
  L.set(21, 43, lighten(a, .5)); L.set(22, 43, lighten(a, .5)); for (const x of [25, 31, 37]) L.set(x, 52, d);
};
NECK.secret = (L, [a, b, d]) => { // cachecol arco-íris
  F(L, band(52, 1), a); F(L, band(53, 1), b); F(L, band(54, 1), d); F(L, PO([[37, 55], [42, 55], [43, 62], [38, 63]]), a);
  for (let y = 57; y < 63; y++) { const c = [b, d, a][y % 3]; for (let x = 38; x < 43; x++) if (L.get ? true : true) L.set(x + (y > 59 ? 1 : 0), y, c); }
  L.set(23, 54, lighten(a, .4));
};
BACK.secret = (L, [a, b, d]) => { // asas de glitch
  L.mirror(l => { F(l, PO([[22, 44], [14, 33], [7, 30], [5, 38], [8, 45], [14, 51], [22, 52]]).minus(R(0, 40, 12, 1)).minus(R(0, 46, 9, 1)), a); F(l, LN(21, 45, 9, 36), b); F(l, LN(21, 48, 8, 42), b); l.set(7, 31, d); l.set(6, 39, d); l.set(12, 41, d); l.set(16, 35, lighten(b, .6)); });
};
HAND.secret = (L, [a, b, d]) => { // lanterna do duto
  spr(L, 45, 43, S('..S../.bbb./baaab/bAaab/baaab/baaab/.bbb./..b..'), pl([a, b, d])); L.set(44, 48, mix(a, '#ffffff', .2)); L.set(50, 48, mix(a, '#ffffff', .2)); L.set(47, 41, a);
};

export function wearFor(slot, id) {
  if (!id) return null;
  const leg = LEG[slot][id]; if (leg) return { shape: leg[0], c: leg[1], id };
  const sp = EXTRA_SPEC[id]; if (sp && sp.slot === slot && FAM[slot][sp.shape]) return { shape: sp.shape, c: sp.c, id };
  return null;
}
export const handled = (slot, id) => !!wearFor(slot, id);
function item(slot, id, sk) {
  const w = wearFor(slot, id); if (!w) return null;
  const L = new Layer(); FAM[slot][w.shape](L, w.c, w.id);
  L.outline({ k: .62 });
  return L;
}
export function drawWear(back, front, wear, sk, phase) {
  if (phase === 'behind') { const b = item('back', wear.back, sk); if (b) back.blit(b); return; }
  for (const slot of ['neck', 'face', 'head', 'hand']) { const it = item(slot, wear[slot], sk); if (it) front.blit(it); }
}
