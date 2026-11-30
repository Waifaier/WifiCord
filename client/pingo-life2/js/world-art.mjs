// Arte em pixel do Mundo do Pingo. Tudo é desenhado quadradinho por quadradinho (sem filtro): o chão tem bordas
// que se encaixam (grama, caminho, areia, água, floresta), árvores e pedras com luz e sombra de pixel, casas
// de cinco jeitos diferentes e a fonte de texto também é de pixel. O chão vira imagens grandes guardadas em
// cache; coisas altas (árvores, postes, casas) entram na fila de desenho junto com os Pingos.
import { TS, MW, MH, RW, RH, NREG, T, NODE, hash, PAL, houseBody, CELL, PLOTS, DECOS, REGIONS, regionIdx, NPC_LOOK } from '../shared/world.mjs?v=20261201-mares7b';
import { Layer, M, ramp, mix, lighten, darken, drawText, drawTextCentered, textWidth } from './pixel.mjs?v=20261118-pixel1';
import { drawPixelPingo } from './pingo-pixel.mjs?v=20261118-pixel1';
import { hasDecoArt, drawDecoNew, drawHousePath, drawPorch, drawStringLights } from './city-art.mjs?v=20261201-mares7b';
import { X_CLS, BASE_X, tileX, treeX, drawPropX, drawNodeX, buildingX } from './world-art-x.mjs?v=20261201-mares7b';
import { regOrigin } from '../shared/world.mjs?v=20261201-mares7b';

const r = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x | 0, y | 0, w | 0, h | 0); };
const C = {
  g1: '#62b24d', g2: '#6cbb55', g3: '#58a643', gl: '#86cf63', gd: '#4a9540', d1: '#3d8a45', d2: '#36803f', d3: '#2f7239', dl: '#53a455', path: '#dcc088', path2: '#cba96e', pathd: '#b48e57', pathl: '#ead2a0',
  sand: '#f0dca0', sand2: '#e6cf8e', sandd: '#d2b878', w1: '#3f9be0', w2: '#3a90d6', w3: '#8fd4ff', wd: '#2f7ec2', foam: '#d9f2ff', m1: '#8b90a4', m2: '#80859a', m3: '#a1a7ba', md: '#5f647a', z1: '#d2c8b6', z2: '#bcb19c', zd: '#a89d88', u1: '#8f9d7b', u2: '#7d8c6c', ud: '#66765a',
  ink: '#1c1f3a', trunk: '#8a5a3c', wood: '#b98450', woodl: '#d29c60', woodd: '#8a5d33', woodk: '#5e3d22',
};

/* ───── pequenas ferramentas ───── */
const cache = new Map();
function sprite(key, w, h, draw) { let s = cache.get(key); if (!s) { const L = new Layer(w, h); draw(L); s = L.toCanvas(); cache.set(key, s); } return s; }
function bands(L, mold, hex, cx, cy, rad, seed = 0, k = 1) { // luz de pixel: claro em cima à esquerda, escuro embaixo à direita, com ruído
  const rp = ramp(hex), W = L.w;
  for (let y = 0; y < L.h; y++) for (let x = 0; x < W; x++) if (mold.m[y * W + x]) {
    const v = ((x - cx) * .55 + (y - cy) * .85) / rad + (hash(x, y, seed) - .5) * .5 * k;
    L.set(x, y, v < -.62 ? rp.lt : v < .08 ? rp.md : v < .62 ? rp.dk : rp.dd);
  }
}
const sparkle = (L, x, y, col) => { L.set(x, y, col); };

/* ═════════ chão ═════════ */
const CLS = []; for (const [t, k] of [[T.G, 'g'], [T.TR, 'g'], [T.R, 'g'], [T.F, 'g'], [T.D, 'd'], [T.P, 'p'], [T.S, 's'], [T.W, 'w'], [T.B, 'b'], [T.M, 'm'], [T.C, 'c'], [T.Z, 'z'], [T.U, 'u'], [T.N, 'n'], [T.I, 'i'], [T.Y, 'y'], [T.Q, 'q'], [T.L, 'l']]) CLS[t] = k;
for (const [t, k] of Object.entries(X_CLS)) CLS[+t] = k; // chãos do lote 7
const clsOf = t => CLS[t] || 'g';
const TALL_X = new Set(['farol', 'girassolgigante', 'moinho', 'cogugigante', 'cristalluz', 'tumulo', 'colmeiax', 'altar', 'bigorna', 'predioX', 'redemoinho', 'movel']); // desenhados na fila (por cima/por baixo do Pingo)
const REG_BASE = ['g', 'g', 'w', 'd', 'q', 'n', 'y', 'm', 'g'], NB4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// o chão "embaixo" de árvores, pedras e cercas: na Vila é grama; nas outras regiões copia o vizinho mais próximo
function groundCls(world, x, y) {
  if (x < 0 || y < 0 || x >= MW || y >= MH) return 'g';
  const t = world.g[y * MW + x]; if (t !== T.TR && t !== T.R && t !== T.F) return clsOf(t);
  const idx = regionIdx(x, y); if (idx === 0) return 'g';
  for (const [dx, dy] of NB4) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= MW || Y >= MH) continue; const u = world.g[Y * MW + X]; if (u !== T.TR && u !== T.R && u !== T.F && u !== T.C && u !== T.W && u !== T.B) return clsOf(u); }
  return REG_BASE[idx] ?? BASE_X[idx] ?? 'g';
}
const RANK = { s: 1, q: 2, g: 3, d: 4, y: 5, n: 6, l: 7 }, EDGE = { n: ['#f6faff', '#d3e3f4'], q: ['#e8b97a', '#d1a064'], y: ['#5d6b41', '#46552f'], l: ['#8a5a3c', '#6e4528'], d: ['#3d8a45', '#2f7239'] };
function fringe(c, px, py, x, y, me, n, s, w, e) { // franja irregular do vizinho "mais forte" invadindo este quadradinho (mistura de biomas)
  if (!(me in RANK)) return;
  const sides = [[n, 0], [s, 1], [w, 2], [e, 3]];
  for (const [q, side] of sides) { if (!(q in RANK) || RANK[q] <= RANK[me] || (me === 'g' && q === 'd') || !EDGE[q]) continue; const [c1, c2] = EDGE[q];
    for (let i = 0; i < TS; i++) { const d = 1 + (hash(x * 16 + i, y, side + 40) * 3 | 0); for (let j = 0; j < d; j++) { const X = side < 2 ? i : side === 2 ? j : TS - 1 - j, Y = side === 0 ? j : side === 1 ? TS - 1 - j : i; r(c, px + X, py + Y, 1, 1, j === d - 1 ? c2 : c1); } } }
}
function grassPix(c, px, py, h, c1, c2, c3, cl) {
  r(c, px, py, TS, TS, c1);
  for (let k = 0; k < 11; k++) { const x = (hash(px >> 4, py >> 4, k) * 16) | 0, y = (hash(px >> 4, py >> 4, k + 9) * 16) | 0; r(c, px + x, py + y, 1, 1, k % 3 === 0 ? c3 : k % 3 === 1 ? c2 : cl); }
}
function tile(c, world, x, y, px, py) {
  const t = world.g[y * MW + x], k = groundCls(world, x, y), K = (a, b) => groundCls(world, a, b);
  const n = K(x, y - 1), s = K(x, y + 1), w = K(x - 1, y), e = K(x + 1, y), h = hash(x, y), h2 = hash(x, y, 7), h3 = hash(x, y, 13);
  const solid = q => q !== 'w' && q !== 'b' && q !== 'o' && q !== 'co', reg = regionIdx(x, y);
  if (tileX(c, k, x, y, px, py, n, s, w, e, h, h2, h3)) return;
  switch (k) {
    case 'g': {
      grassPix(c, px, py, h, C.g1, C.g2, C.g3, C.gl);
      if (h2 < .16) { const bx = 3 + (h * 9 | 0), by = 5 + (h3 * 6 | 0); r(c, px + bx, py + by, 1, 3, C.gd); r(c, px + bx - 1, py + by + 1, 1, 2, C.gl); r(c, px + bx + 1, py + by + 1, 1, 2, C.gl); }
      if (h2 > .93) { const col = ['#ffffff', '#ffd54a', '#ff8fb8', '#b9a0ff'][(h * 4) | 0], fx = 4 + (h3 * 8 | 0), fy = 4 + (h * 8 | 0); r(c, px + fx, py + fy + 1, 1, 2, '#3f8a3d'); r(c, px + fx - 1, py + fy, 3, 1, col); r(c, px + fx, py + fy - 1, 1, 3, col); r(c, px + fx, py + fy, 1, 1, '#ffe36e'); }
      // margem de água: barranco escuro; de floresta: franja irregular; de pedra/caminho: pontinhas
      const strip = (side, col, col2, jag) => { for (let i = 0; i < TS; i++) { const d = 1 + (jag ? (hash(x * 16 + i, y, side) * 3 | 0) : 0); for (let j = 0; j < d; j++) { const X = side === 0 || side === 1 ? i : side === 2 ? j : TS - 1 - j, Y = side === 0 ? j : side === 1 ? TS - 1 - j : i; r(c, px + X, py + Y, 1, 1, j === d - 1 && col2 ? col2 : col); } } };
      if (n === 'w') strip(0, '#3d7a36', '#4d8f3d'); if (s === 'w') strip(1, '#3d7a36', '#4d8f3d'); if (w === 'w') strip(2, '#3d7a36', '#4d8f3d'); if (e === 'w') strip(3, '#3d7a36', '#4d8f3d');
      if (n === 'd') strip(0, C.d1, C.d2, true); if (s === 'd') strip(1, C.d1, C.d2, true); if (w === 'd') strip(2, C.d1, C.d2, true); if (e === 'd') strip(3, C.d1, C.d2, true);
      for (const [q, side] of [[n, 0], [s, 1], [w, 2], [e, 3]]) if (q === 'm' || q === 'c') strip(side, '#58704a', '#4a6340');
      break;
    }
    case 'd': {
      grassPix(c, px, py, h, C.d1, C.d2, C.d3, C.dl);
      if (h2 < .1) { r(c, px + 5, py + 8, 1, 3, C.dl); r(c, px + 4, py + 9, 1, 2, C.d3); r(c, px + 6, py + 9, 1, 2, C.d3); }
      if (h2 > .96) { r(c, px + 7, py + 7, 2, 2, '#e8505b'); r(c, px + 7, py + 7, 1, 1, '#ffb0b0'); }
      if (h2 > .88 && h2 <= .9) { r(c, px + 3, py + 10, 3, 1, '#2a6a38'); r(c, px + 9, py + 5, 2, 1, '#6bbb6a'); }
      break;
    }
    case 'p': {
      r(c, px, py, TS, TS, h < .5 ? C.path : C.path2);
      for (let q = 0; q < 6; q++) { const X = (hash(x, y, q + 20) * 14 | 0) + 1, Y = (hash(x, y, q + 30) * 14 | 0) + 1; r(c, px + X, py + Y, q % 2 ? 2 : 1, 1, q % 3 ? C.pathl : C.path2); }
      if (h2 < .18) { r(c, px + 4 + (h * 7 | 0), py + 6 + (h3 * 6 | 0), 2, 2, '#b8b0a0'); r(c, px + 4 + (h * 7 | 0), py + 6 + (h3 * 6 | 0), 1, 1, '#d8d0c0'); }
      const edgeP = (side, q) => { if (q === 'p' || q === 'z' || q === 'b') return; const col = q === 'w' ? '#a98350' : C.pathd; for (let i = 0; i < TS; i++) { const X = side === 0 || side === 1 ? i : side === 2 ? 0 : TS - 1, Y = side === 0 ? 0 : side === 1 ? TS - 1 : i; r(c, px + X, py + Y, 1, 1, col); const X2 = side === 2 ? 1 : side === 3 ? TS - 2 : X, Y2 = side === 0 ? 1 : side === 1 ? TS - 2 : Y; if ((i + x + y) % 3 === 0) r(c, px + X2, py + Y2, 1, 1, C.path2); } };
      edgeP(0, n); edgeP(1, s); edgeP(2, w); edgeP(3, e);
      // cantos arredondados: onde dois lados são borda, o pixel do canto some (vira a cor do vizinho)
      const gcol = C.g1, corner = (cx, cy, a, b) => { if (a !== 'p' && a !== 'z' && a !== 'b' && b !== 'p' && b !== 'z' && b !== 'b') { r(c, px + cx, py + cy, 1, 1, gcol); r(c, px + cx + (cx ? -1 : 1), py + cy, 1, 1, gcol); r(c, px + cx, py + cy + (cy ? -1 : 1), 1, 1, gcol); r(c, px + cx + (cx ? -1 : 1), py + cy + (cy ? -1 : 1), 1, 1, C.pathd); } };
      corner(0, 0, n, w); corner(TS - 1, 0, n, e); corner(0, TS - 1, s, w); corner(TS - 1, TS - 1, s, e);
      break;
    }
    case 's': {
      r(c, px, py, TS, TS, h < .5 ? C.sand : C.sand2);
      for (let q = 0; q < 5; q++) r(c, px + (hash(x, y, q + 40) * 15 | 0), py + (hash(x, y, q + 50) * 15 | 0), 1, 1, q % 2 ? C.sandd : '#fbefc8');
      if (h2 < .08) { r(c, px + 6, py + 8, 3, 2, '#f0b0a0'); r(c, px + 7, py + 8, 1, 1, '#ffd8cc'); }
      for (const [q, side] of [[n, 0], [s, 1], [w, 2], [e, 3]]) if (q !== 's' && q !== 'w' && q !== 'b') for (let i = 0; i < TS; i++) { const X = side === 0 || side === 1 ? i : side === 2 ? 0 : TS - 1, Y = side === 0 ? 0 : side === 1 ? TS - 1 : i; r(c, px + X, py + Y, 1, 1, C.sandd); }
      break;
    }
    case 'w': {
      r(c, px, py, TS, TS, reg === 6 ? '#3d8277' : C.w1); for (let q = 0; q < 7; q++) r(c, px + (hash(x, y, q + 60) * 16 | 0), py + (hash(x, y, q + 70) * 16 | 0), 1, 1, q % 2 ? (reg === 6 ? '#37766c' : C.w2) : (reg === 6 ? '#2d665e' : C.wd));
      if (reg === 6 && h2 < .2) { const lx = 2 + (h * 8 | 0), ly = 3 + (h3 * 8 | 0); r(c, px + lx, py + ly, 6, 3, '#4f9a45'); r(c, px + lx + 1, py + ly - 1, 4, 1, '#4f9a45'); r(c, px + lx + 3, py + ly + 1, 3, 1, '#3d8277'); if (h3 > .5) r(c, px + lx + 2, py + ly, 2, 2, '#ff9bd0'); }
      if (h2 < .45) { const wx = 2 + (h * 6 | 0), wy = 3 + (h3 * 9 | 0); r(c, px + wx, py + wy, 5, 1, C.w3); r(c, px + wx + 1, py + wy + 1, 2, 1, C.wd); }
      if (h2 > .6) { const wx = 6 + (h3 * 6 | 0), wy = 2 + (h * 10 | 0); r(c, px + wx, py + wy, 3, 1, C.w3); }
      for (const [q, side] of [[n, 0], [s, 1], [w, 2], [e, 3]]) if (solid(q)) for (let i = 0; i < TS; i++) { const X = side === 0 || side === 1 ? i : side === 2 ? 0 : TS - 1, Y = side === 0 ? 0 : side === 1 ? TS - 1 : i; r(c, px + X, py + Y, 1, 1, (i + x * 3 + y) % 4 === 0 ? C.w3 : C.foam); const X2 = side === 2 ? 1 : side === 3 ? TS - 2 : X, Y2 = side === 0 ? 1 : side === 1 ? TS - 2 : Y; if ((i + x + y * 2) % 3 === 0) r(c, px + X2, py + Y2, 1, 1, C.w3); }
      break;
    }
    case 'b': {
      r(c, px, py, TS, TS, C.wood); for (let i = 0; i < TS; i += 4) r(c, px, py + i, TS, 1, C.woodd); r(c, px, py, TS, 1, C.woodl);
      const horiz = K(x - 1, y) === 'b' || K(x + 1, y) === 'b';
      if (horiz) { for (let i = (hash(x, y, 4) * 5 | 0); i < TS; i += 8) { r(c, px + i, py, 1, TS, C.woodd); } if (n === 'w') { r(c, px, py, TS, 3, C.woodd); r(c, px, py, TS, 1, C.woodk); r(c, px, py + 2, TS, 1, C.woodk); } if (s === 'w') { r(c, px, py + TS - 3, TS, 3, C.woodd); r(c, px, py + TS - 1, TS, 1, C.woodk); } }
      else { for (let i = 0; i < TS; i += 4) r(c, px + 1 + (i % 8), py + i, 2, 1, C.woodk); }
      break;
    }
    case 'm': {
      r(c, px, py, TS, TS, h < .5 ? C.m1 : C.m2);
      for (let q = 0; q < 6; q++) r(c, px + (hash(x, y, q + 60) * 14 | 0), py + (hash(x, y, q + 70) * 14 | 0), q % 2 ? 2 : 1, 1, q % 3 ? C.m3 : C.md);
      if (h2 < .25) { r(c, px + 3 + (h * 8 | 0), py + 4 + (h3 * 8 | 0), 3, 2, C.m3); r(c, px + 3 + (h * 8 | 0), py + 6 + (h3 * 8 | 0), 3, 1, C.md); }
      if (n === 'g' || n === 'd' || n === 'w') r(c, px, py, TS, 1, C.md);
      break;
    }
    case 'c': { // parede de pedra (cliff): tijolos grandes
      r(c, px, py, TS, TS, C.m2); r(c, px, py, TS, 3, C.m3); r(c, px, py + 3, TS, 1, C.md);
      for (let row = 0; row < 3; row++) { const yy = py + 4 + row * 4; r(c, px, yy + 3, TS, 1, C.md); const off = (row + x) % 2 ? 4 : 10; r(c, px + off, yy, 1, 3, C.md); r(c, px + (off + 8) % 16, yy, 1, 3, C.md); }
      r(c, px, py + TS - 1, TS, 1, 'rgba(0,0,0,.2)');
      break;
    }
    case 'z': {
      r(c, px, py, TS, TS, C.z1); r(c, px, py + 7, TS, 1, C.z2); r(c, px + 7, py, 1, 7, C.z2); r(c, px + 3, py + 8, 1, 8, C.z2); r(c, px + 12, py + 8, 1, 8, C.z2);
      r(c, px + 1, py + 1, 2, 1, '#e6ddc9'); r(c, px + 9, py + 9, 2, 1, '#e6ddc9'); if (h2 < .12) r(c, px + 4, py + 3, 2, 1, C.zd);
      for (const [q, side] of [[n, 0], [s, 1], [w, 2], [e, 3]]) if (q !== 'z' && q !== 'p') for (let i = 0; i < TS; i++) { const X = side === 0 || side === 1 ? i : side === 2 ? 0 : TS - 1, Y = side === 0 ? 0 : side === 1 ? TS - 1 : i; r(c, px + X, py + Y, 1, 1, C.zd); }
      break;
    }
    case 'n': {
      r(c, px, py, TS, TS, h < .5 ? '#eef5ff' : '#e4eefa');
      for (let q = 0; q < 6; q++) r(c, px + (hash(x, y, q + 80) * 15 | 0), py + (hash(x, y, q + 90) * 15 | 0), 1, 1, q % 3 ? '#ffffff' : '#c8dcf0');
      if (h2 < .14) { const bx = 2 + (h * 8 | 0), by = 8 + (h3 * 5 | 0); r(c, px + bx, py + by, 7, 2, '#d3e3f4'); r(c, px + bx + 1, py + by - 1, 5, 1, '#ffffff'); r(c, px + bx + 2, py + by + 2, 4, 1, '#b9cfe6'); }
      if (h2 > .96) { r(c, px + 6, py + 6, 2, 3, '#9ad0f0'); r(c, px + 6, py + 6, 1, 1, '#e2f6ff'); }
      break;
    }
    case 'i': {
      r(c, px, py, TS, TS, h < .5 ? '#bfe6f7' : '#b3dcf1');
      for (let q = 0; q < 4; q++) r(c, px + (hash(x, y, q + 100) * 14 | 0), py + (hash(x, y, q + 110) * 14 | 0), 3, 1, '#d8f2ff');
      if (h2 < .34) { let cx = 2 + (h * 10 | 0), cy = 2 + (h3 * 6 | 0); for (let q = 0; q < 6; q++) { r(c, px + cx, py + cy, 1, 1, '#f4fcff'); cx += (q % 2 ? 1 : 2); cy += (q % 3 === 0 ? 2 : 1); } }
      r(c, px, py, TS, 1, '#cdeefb');
      for (const [q, side] of [[n, 0], [s, 1], [w, 2], [e, 3]]) if (q !== 'i') for (let i = 0; i < TS; i++) { const X = side < 2 ? i : side === 2 ? 0 : TS - 1, Y = side === 0 ? 0 : side === 1 ? TS - 1 : i; r(c, px + X, py + Y, 1, 1, '#8fcbe6'); }
      break;
    }
    case 'y': {
      r(c, px, py, TS, TS, h < .5 ? '#5d6b41' : '#54623b');
      for (let q = 0; q < 7; q++) r(c, px + (hash(x, y, q + 120) * 15 | 0), py + (hash(x, y, q + 130) * 15 | 0), q % 2 ? 2 : 1, 1, q % 3 ? '#46552f' : '#6c7d4a');
      if (h2 < .22) { const bx = 2 + (h * 6 | 0), by = 5 + (h3 * 6 | 0); r(c, px + bx, py + by, 8, 3, '#3e6a5e'); r(c, px + bx + 1, py + by - 1, 6, 1, '#3e6a5e'); r(c, px + bx + 1, py + by + 3, 6, 1, '#3e6a5e'); r(c, px + bx + 2, py + by + 1, 4, 1, '#6fa597'); }
      if (h2 > .92) { r(c, px + 7, py + 3, 1, 9, '#6a8a38'); r(c, px + 9, py + 5, 1, 7, '#8fb85a'); r(c, px + 5, py + 6, 1, 6, '#7c9a45'); r(c, px + 7, py + 2, 1, 2, '#6e4528'); }
      break;
    }
    case 'q': {
      r(c, px, py, TS, TS, h < .5 ? '#e9bb7c' : '#e0b070');
      for (let q = 0; q < 3; q++) { const yy = 2 + ((hash(x, y, q + 140) * 12) | 0), xx = (hash(x, y, q + 150) * 6) | 0, ww = 5 + ((hash(x, y, q + 160) * 7) | 0); r(c, px + xx, py + yy, ww, 1, '#c99556'); r(c, px + xx + 1, py + yy - 1, Math.max(1, ww - 3), 1, '#f6d6a0'); }
      for (let q = 0; q < 4; q++) r(c, px + (hash(x, y, q + 170) * 15 | 0), py + (hash(x, y, q + 180) * 15 | 0), 1, 1, q % 2 ? '#f8dcae' : '#c58c52');
      if (h2 < .06) { r(c, px + 5, py + 9, 3, 2, '#b98a5a'); r(c, px + 5, py + 9, 2, 1, '#d8b080'); }
      break;
    }
    case 'l': {
      r(c, px, py, TS, TS, h < .5 ? '#7a4f32' : '#704629');
      for (let i = 2; i < TS; i += 4) { r(c, px, py + i, TS, 1, '#5e3b24'); r(c, px, py + i - 1, TS, 1, '#8f6040'); }
      for (let q = 0; q < 3; q++) r(c, px + (hash(x, y, q + 190) * 15 | 0), py + (hash(x, y, q + 200) * 14 | 0), 2, 1, '#a07048');
      break;
    }
    case 'u': {
      r(c, px, py, TS, TS, h < .5 ? C.u1 : C.u2); r(c, px, py, TS, 1, C.ud); r(c, px, py, 1, TS, C.ud);
      if (h2 < .3) { r(c, px + 3, py + 4, 4, 3, '#639a58'); r(c, px + 3, py + 4, 4, 1, '#7ab86d'); } if (h3 < .2) { r(c, px + 9, py + 9, 3, 2, C.ud); }
      break;
    }
  }
  fringe(c, px, py, x, y, k, n, s, w, e);
}

/* ═════════ coisas ═════════ */
function treeSprite(kind) { // 'r' redonda, 'p' pinheiro, 'f' com frutas, 't' toco
  return sprite('tree' + kind, 40, 52, L => {
    const cx = 20, base = 50;
    if (kind === 't') { L.fill(M(40, 52).rect(14, 40, 12, 10).minus(M(40, 52).rect(14, 40, 2, 2)).minus(M(40, 52).rect(24, 40, 2, 2)), C.trunk); L.fill(M(40, 52).ell(20, 40, 6.2, 2.2), '#d6a56d'); L.set(18, 40, '#8a5a3c'); L.set(19, 40, '#8a5a3c'); L.set(21, 40, '#8a5a3c'); L.set(22, 41, '#8a5a3c'); L.fill(M(40, 52).rect(10, 48, 4, 2).rect(26, 48, 4, 2), C.trunk); return L.outline({ k: .55 }); }
    if (kind === 'palm' || kind === 'palmc') return palmSprite(L, kind === 'palmc');
    if (kind === 'cactus' || kind === 'cactusb') return cactusSprite(L, kind === 'cactus');
    if (kind === 'swamp') return swampSprite(L);
    // tronco primeiro; a copa vem por cima e desce até cobrir o topo dele (sem vão)
    const tr = M(40, 52).rect(16, 30, 8, 20).rect(13, 46, 14, 4).minus(M(40, 52).rect(13, 46, 1, 1)).minus(M(40, 52).rect(26, 46, 1, 1));
    L.fill(tr, C.trunk); for (const y of [34, 38, 42]) L.set(18, y, C.woodk); L.set(21, 36, '#6e4528'); L.set(20, 40, '#6e4528'); L.set(17, 32, '#b6784f'); L.set(17, 36, '#b6784f');
    if (kind === 'p' || kind === 's') {
      const snow = kind === 's', tiers = [[20, 6, 9, 16], [20, 14, 12, 22], [20, 22, 15, 30], [20, 29, 17, 36]];
      const m = M(40, 52); for (const [x, y0, hw, y1] of tiers) m.poly([[x, y0 - 4], [x + hw, y1], [x - hw, y1]]);
      bands(L, m, snow ? '#2d6f62' : '#2c7a42', 17, 18, 18, 3, .9);
      for (let y = 8; y < 38; y += 7) for (let x = 12; x < 28; x += 3) if (m.has(x, y) && hash(x, y, 5) < .5) L.set(x, y, snow ? '#4f9a88' : '#58b06a');
      if (snow) for (const [x, y0, hw, y1] of tiers) { const cap = M(40, 52).poly([[x, y0 - 4], [x + hw * .62, y0 + (y1 - y0) * .5], [x - hw * .62, y0 + (y1 - y0) * .5]]).and(m); L.fill(cap, '#f1f7ff', { flat: true }); for (let i = -hw; i <= hw; i += 3) if (m.has(x + i, y1 - 1) && hash(i, y0, 8) < .7) L.set(x + i, y1 - 1, '#e2eefa'); for (const [dx, dy] of [[-3, 3], [2, 5], [4, 1]]) if (m.has(x + dx, y0 + dy)) L.set(x + dx, y0 + dy, '#ffffff'); }
    } else {
      const m = M(40, 52).disc(20, 17, 12.5).disc(11, 23, 8.5).disc(29, 23, 8.5).disc(20, 26, 8.5).disc(14, 12, 7.5).disc(27, 12, 7.5);
      bands(L, m, kind === 'a' ? '#e08a2e' : kind === 'o' ? '#2e7b3c' : '#3f9a45', 17, 15, 17, 4, 1);
      if (kind === 'a') for (let i = 0; i < 26; i++) { const x = 8 + (hash(i, 3, 6) * 24 | 0), y = 6 + (hash(i, 4, 6) * 26 | 0); if (m.has(x, y)) L.set(x, y, hash(i, 5, 6) < .5 ? '#f5c15a' : '#b8622a'); }
      if (kind !== 'a') for (const [x, y, rr] of [[14, 11, 3.2], [23, 8, 2.8], [10, 20, 2.6], [20, 17, 2.4]]) { const cm = M(40, 52).disc(x, y, rr).and(m); L.fill(cm, kind === 'o' ? '#4aa056' : '#5cbc54'); }
      if (kind === 'o') for (const [x, y] of [[12, 22], [26, 16], [21, 25], [16, 15]]) { L.set(x, y, '#c9964a'); L.set(x + 1, y, '#8a5a3c'); L.set(x, y + 1, '#8a5a3c'); }
      for (let i = 0; i < 18; i++) { const x = 8 + (hash(i, 1, 6) * 24 | 0), y = 6 + (hash(i, 2, 6) * 26 | 0); if (m.has(x, y) && m.has(x + 1, y + 1)) { L.set(x, y, '#2a7a3a'); L.set(x + 1, y + 1, '#2a7a3a'); } }
      if (kind === 'f') for (const [x, y] of [[13, 24], [24, 19], [29, 26], [17, 29], [9, 18]]) { L.set(x, y, '#e8505b'); L.set(x + 1, y, '#e8505b'); L.set(x, y + 1, '#b83a46'); L.set(x + 1, y + 1, '#b83a46'); L.set(x, y, '#ff8a8a'); }
    }
    L.outline({ k: .5 });
  });
}
export function drawTree(c, px, py, kind = 'r') { const s = treeX(kind) || treeSprite(kind); const sx = px + 8 - 20, sy = py + 16 - 50; // pé do tronco no fundo do quadradinho
  c.drawImage(s, sx, sy); }
const treeKind = (x, y, dark) => { const h = hash(x, y, 3); return dark ? (h < .55 ? 'p' : h > .93 ? 'f' : 'r') : (h > .86 ? 'f' : h < .15 ? 'p' : 'r'); };
function kindAt(world, x, y) { // que árvore nasce neste quadradinho: depende da região
  const tr = REGIONS[Math.max(0, regionIdx(x, y))].tree, h = hash(x, y, 3);
  if (tr === 'v') return treeKind(x, y, clsOf(world.at(x, y - 1)) === 'd' || clsOf(world.at(x - 1, y)) === 'd' || clsOf(world.at(x + 1, y)) === 'd');
  if (tr === 'dark') return h < .66 ? 'p' : h > .95 ? 'f' : 'r';
  return { palm: 'palm', cactus: h < .5 ? 'cactus' : 'cactusb', snow: 's', swamp: 'swamp', autumn: h < .8 ? 'a' : 'f', magic: h < .55 ? 'magic' : 'p', jungle: h < .7 ? 'jungle' : 'palm', dead: 'dead', sunflower: 'sunflower', cave: 'cave' }[tr] || 'r';
}
function palmSprite(L, nuts) {
  const m = () => M(40, 52), tr = m(); for (let y = 49; y >= 19; y--) { const t = (49 - y) / 30, x = Math.round(17 + t * 6 + Math.sin(t * 3.2) * 1.6), w = y > 43 ? 5 : 3; tr.rect(x - (w >> 1), y, w, 1); }
  L.fill(tr, '#a8774a'); for (let y = 46; y > 22; y -= 3) for (let x = 10; x < 34; x++) if (tr.has(x, y)) L.set(x, y, '#7a5230'); for (let y = 24; y < 48; y += 2) for (let x = 10; x < 34; x++) if (tr.has(x, y) && !tr.has(x - 1, y)) L.set(x, y, '#c8975f');
  const fr = m(), tx = 23, ty = 18; for (const [dx, dy] of [[-16, 6], [-11, -3], [-4, -7], [6, -6], [14, 0], [17, 8], [-13, 14], [11, 13]]) { fr.line(tx, ty, tx + dx * .55, ty + dy * .55 - 2, 2); fr.line(tx + dx * .55, ty + dy * .55 - 2, tx + dx, ty + dy + 2, 2); fr.rect(tx + dx - 1, ty + dy + 2, 3, 1); }
  bands(L, fr, '#3fae4d', 18, 8, 16, 8, .8); for (let i = 0; i < 14; i++) { const x = 6 + (hash(i, 2, 61) * 34 | 0), y = 6 + (hash(i, 3, 61) * 22 | 0); if (fr.has(x, y)) L.set(x, y, '#7ad46a'); }
  if (nuts) { L.fill(m().disc(21, 21, 2.4).disc(26, 22, 2.4).disc(23, 24, 2.4), '#7a4a28'); L.set(20, 20, '#c28a55'); L.set(25, 21, '#c28a55'); } else L.fill(m().disc(23, 20, 2), '#6a8a3a');
  return L.outline({ k: .5 });
}
function cactusSprite(L, flower) {
  const m = () => M(40, 52), b = m().rect(17, 16, 7, 34).disc(20.5, 16, 3.5).rect(16, 46, 9, 4).minus(m().rect(16, 49, 1, 1)).minus(m().rect(24, 49, 1, 1));
  b.rect(8, 28, 9, 4).rect(8, 19, 4, 13).disc(10, 19, 2.2).rect(24, 23, 8, 4).rect(28, 14, 4, 13).disc(30, 14, 2.2);
  bands(L, b, '#3f9a55', 15, 14, 16, 5, .6); for (const x of [19, 22]) for (let y = 10; y < 50; y++) if (b.has(x, y) && hash(x, y, 4) < .85) L.set(x, y, '#2c7a42');
  for (let i = 0; i < 22; i++) { const x = 8 + (hash(i, 1, 62) * 24 | 0), y = 12 + (hash(i, 2, 62) * 36 | 0); if (b.has(x, y)) L.set(x, y, '#e6f4c8'); }
  if (flower) { L.rect(19, 10, 3, 2, '#ff8fb8'); L.set(20, 9, '#ffd54a'); L.rect(29, 10, 3, 2, '#ff8fb8'); }
  return L.outline({ k: .5 });
}
function swampSprite(L) {
  const m = () => M(40, 52); L.fill(m().rect(17, 26, 6, 24).rect(13, 46, 14, 4).minus(m().rect(13, 46, 1, 1)).minus(m().rect(26, 46, 1, 1)), '#5a4a36'); L.rect(18, 30, 1, 14, '#3e3224'); L.set(21, 34, '#75634a'); L.set(20, 40, '#75634a');
  const cr = m().ell(20, 17, 17, 9).disc(9, 21, 6).disc(31, 21, 6).disc(20, 12, 8); bands(L, cr, '#4a7a3a', 14, 12, 18, 6, .8);
  for (let i = 0; i < 14; i++) { const x = 6 + (hash(i, 1, 63) * 28 | 0), y = 8 + (hash(i, 2, 63) * 14 | 0); if (cr.has(x, y)) L.set(x, y, '#8fb85a'); }
  for (const x of [5, 9, 13, 17, 23, 27, 31, 35]) { const len = 7 + (hash(x, 4, 64) * 12 | 0); for (let y = 21; y < 21 + len; y++) L.set(x + (y % 5 === 0 ? 1 : 0), y, y > 21 + len - 3 ? '#8fb85a' : '#5f8f46'); }
  return L.outline({ k: .5 });
}
function rockSprite(v = 0, tone = '') { return sprite('rock' + v + tone, 24, 22, L => { const m = M(24, 22).poly([[3, 19], [2, 12], [6, 6], [12, 3], [18, 6], [22, 12], [21, 19]]); bands(L, m, tone === 'sand' ? '#c9a272' : tone === 'dark' ? '#767b92' : '#8f95aa', 9, 8, 11, 2 + v, .6); L.set(10, 6, '#d6dbe8'); L.set(11, 6, '#d6dbe8'); L.set(9, 7, '#c4c9d8'); for (const [x, y] of [[14, 15], [15, 15], [7, 16]]) L.set(x, y, tone === 'sand' ? '#8a6a44' : '#5f647a'); if (tone === '') { L.set(5, 12, '#6fae5a'); L.set(6, 11, '#6fae5a'); L.set(6, 12, '#5a9a4c'); } if (tone === 'snow') { L.fill(M(24, 22).poly([[4, 10], [6, 6], [12, 3], [18, 6], [20, 10], [16, 8], [12, 9], [8, 8]]).and(m), '#f1f7ff', { flat: true }); L.set(9, 10, '#e2eefa'); L.set(15, 9, '#e2eefa'); } L.outline({ k: .5 }); }); }
export function drawRock(c, px, py, v = 0, tone = '') { r(c, px + 1, py + 13, 14, 3, 'rgba(0,40,30,.22)'); c.drawImage(rockSprite(v, tone), px - 4, py - 6); }
const ROCK_TONE = ['', '', '', '', 'sand', 'snow', 'dark', 'dark', ''];

function lampSprite() { return sprite('lamp', 16, 40, L => { L.fill(M(16, 40).rect(7, 14, 2, 24), '#2f3a6b'); L.fill(M(16, 40).rect(5, 36, 6, 3), '#2f3a6b'); L.fill(M(16, 40).rect(4, 5, 8, 9), '#ffe27a'); L.set(5, 6, '#fff7c4'); L.set(5, 7, '#fff7c4'); L.fill(M(16, 40).rect(3, 3, 10, 3), '#2f3a6b'); L.fill(M(16, 40).rect(6, 1, 4, 3), '#2f3a6b'); L.outline({ k: .5 }); }); }
const lampDraw = (c, px, py) => { r(c, px + 4, py + 13, 8, 2, 'rgba(0,0,0,.18)'); c.drawImage(lampSprite(), px, py - 24); };
function benchSprite() { return sprite('bench', 32, 22, L => { L.fill(M(32, 22).rect(3, 4, 26, 3), C.woodl); L.fill(M(32, 22).rect(3, 8, 26, 4), C.wood); L.fill(M(32, 22).rect(4, 12, 3, 6).rect(25, 12, 3, 6), C.woodd); L.fill(M(32, 22).rect(3, 1, 2, 8).rect(27, 1, 2, 8), C.woodd); L.outline({ k: .5 }); }); }
const benchDraw = (c, px, py) => { r(c, px + 2, py + 12, 28, 3, 'rgba(0,0,0,.15)'); c.drawImage(benchSprite(), px, py - 6); };
function potSprite() { return sprite('pot', 16, 18, L => { L.fill(M(16, 18).rect(3, 9, 10, 7).minus(M(16, 18).rect(3, 9, 1, 1)), '#c46a3a'); L.fill(M(16, 18).rect(2, 8, 12, 2), '#d9803f'); for (const [x, y, c] of [[4, 5, '#ff8fb8'], [8, 3, '#ffd54a'], [11, 6, '#b9a0ff'], [6, 7, '#fff']]) { L.set(x, y, c); L.set(x - 1, y, c); L.set(x + 1, y, c); L.set(x, y - 1, c); L.set(x, y + 1, '#3f9a45'); L.set(x, y, '#ffe36e'); } L.outline({ k: .55 }); }); }
const potDraw = (c, px, py) => c.drawImage(potSprite(), px, py - 2);
function signSprite() { return sprite('sign', 16, 26, L => { L.fill(M(16, 26).rect(7, 8, 2, 16), C.woodd); L.fill(M(16, 26).rect(1, 3, 14, 7), C.woodl); L.rect(3, 5, 6, 1, C.woodk); L.rect(3, 7, 9, 1, C.woodk); L.outline({ k: .5 }); }); }
const signDraw = (c, px, py) => c.drawImage(signSprite(), px, py - 10);
function barrelSprite() { return sprite('barrel', 14, 18, L => { L.fill(M(14, 18).ell(7, 9, 5.8, 7.5), C.wood); L.rect(2, 5, 10, 1, '#6e7a99'); L.rect(2, 12, 10, 1, '#6e7a99'); L.set(5, 3, C.woodl); L.set(6, 3, C.woodl); L.outline({ k: .5 }); }); }
function logSprite() { return sprite('log', 24, 12, L => { L.fill(M(24, 12).rect(2, 3, 20, 7), C.trunk); L.fill(M(24, 12).ell(3, 6.5, 2.4, 3.4), '#d6a56d'); L.set(3, 6, '#8a5a3c'); L.rect(8, 4, 3, 1, '#b6784f'); L.rect(14, 8, 4, 1, '#6e4528'); L.outline({ k: .5 }); }); }
function flowerClump(c, px, py, h) { const cols = ['#ff8fb8', '#ffd54a', '#b9a0ff', '#ffffff', '#ff9a6b'], col = cols[(h * 5) | 0]; for (const [dx, dy] of [[2, 6], [7, 3], [10, 8]]) { r(c, px + dx, py + dy + 1, 1, 3, '#3f8a3d'); r(c, px + dx - 1, py + dy, 3, 1, col); r(c, px + dx, py + dy - 1, 1, 3, col); r(c, px + dx, py + dy, 1, 1, '#ffe36e'); } }

/* ───── casas ───── */
const shade = (hex, k) => k >= 1 ? mix(hex, '#ffffff', Math.min(1, k - 1)) : mix(hex, '#0a0820', 1 - k);
function windowSprite(L, x, y, w, h, o) { // janela de pixel: moldura, vidro com brilho, divisões, parapeito, venezianas e floreira
  L.fill(M(L.w, L.h).rect(x - 2, y - 2, w + 4, h + 4), '#6b4f3a', { flat: true });
  L.rect(x, y, w, h, o.glass || '#a9defa'); L.rect(x, y, w, Math.ceil(h / 3), '#d4f1ff'); L.rect(x + (w >> 1) - 1 + (w & 1 ? 0 : 0), y, 1, h, '#6b4f3a'); L.rect(x, y + (h >> 1), w, 1, '#6b4f3a');
  for (let i = 0; i < 3; i++) L.set(x + 1 + i, y + 1 + i, '#ffffff');
  if (o.arch) { L.set(x - 2, y - 2, 0); }
  L.rect(x - 3, y + h + 1, w + 6, 2, '#b8a68c'); L.rect(x - 3, y + h + 1, w + 6, 1, '#d6c8ae');
  if (o.shutter) { const sc = o.shutter; L.fill(M(L.w, L.h).rect(x - 6, y - 2, 4, h + 4).rect(x + w + 2, y - 2, 4, h + 4), sc); for (let j = 1; j < h + 3; j += 3) { L.rect(x - 5, y - 2 + j, 2, 1, shade(sc, .75)); L.rect(x + w + 3, y - 2 + j, 2, 1, shade(sc, .75)); } }
  if (o.box) { L.fill(M(L.w, L.h).rect(x - 2, y + h + 3, w + 4, 4), '#8a5d33'); for (let i = 0; i < w + 2; i += 3) { L.set(x - 1 + i, y + h + 2, i % 2 ? '#ff8fb8' : '#ffd54a'); L.set(x - 1 + i, y + h + 1, '#3f9a45'); } }
  o.lights?.push({ x, y, w, h });
}
function buildHouse(plot, level, facade, name) {
  const b = houseBody(plot, level), TOP = level >= 12 ? 120 : level >= 5 ? 72 : 56, W = (b.w + 12) * TS, H = TOP + b.h * TS + 72, gen = level >= 6;
  const L = new Layer(W, H), mm = () => M(W, H), lights = [];
  const ox = 6 * TS, oy = TOP, bw = b.w * TS, bh = b.h * TS, cx = ox + bw / 2;
  const wall = PAL.wall[facade.wall], roof = PAL.roof[facade.roof], door = PAL.door[facade.door], st = level >= 5 ? 0 : facade.style, dx = (b.door.x - b.x) * TS + ox;
  const stone = level >= 4, castle = level >= 5, baseCol = castle ? mix(wall, '#9aa0b4', .55) : wall;
  // cerca de trás (apenas sombra do terreno)
  L.fill(mm().ell(cx, oy + bh + 2, bw / 2 + 8, 6), '#2c6a34', { flat: true });
  // ───── paredes ─────
  L.rect(ox, oy, bw, bh, baseCol);
  if (level === 1) { for (let x = ox; x < ox + bw; x += 6) L.rect(x, oy, 1, bh, shade(baseCol, .88)); for (let y = oy + 4; y < oy + bh; y += 12) L.rect(ox, y, bw, 1, shade(baseCol, .9)); }
  else { for (let row = 0, y = oy; y < oy + bh; row++, y += 6) { L.rect(ox, y + 5, bw, 1, shade(baseCol, .86)); for (let x = ox + (row % 2 ? 6 : 0); x < ox + bw; x += 12) L.rect(x, y, 1, 6, shade(baseCol, .9)); } }
  for (let i = 0; i < Math.floor(bw * bh / 260); i++) L.set(ox + 3 + (hash(i, plot, 8) * (bw - 6) | 0), oy + 10 + (hash(i, plot, 9) * (bh - 22) | 0), shade(baseCol, 1.1));
  // base de pedra
  const sb = stone ? 16 : 8; L.rect(ox, oy + bh - sb, bw, sb, '#8f95a8'); for (let row = 0, y = oy + bh - sb; y < oy + bh; row++, y += 4) { L.rect(ox, y + 3, bw, 1, '#6e7488'); for (let x = ox + (row % 2 ? 5 : 0); x < ox + bw; x += 10) L.rect(x, y, 1, 4, '#6e7488'); } L.rect(ox, oy + bh - sb, bw, 1, '#b9bfd0');
  L.rect(ox, oy, 3, bh, shade(baseCol, 1.12)); L.rect(ox + bw - 4, oy, 4, bh, shade(baseCol, .78)); L.rect(ox, oy + bh - 1, bw, 1, '#3f4660');
  L.rect(ox, oy, bw, 4, shade(baseCol, .72)); // sombra do beiral
  if (gen) for (let y = oy + bh - 56; y > oy + 14; y -= 44) { L.rect(ox, y, bw, 3, shade(baseCol, .7)); L.rect(ox, y, bw, 1, shade(baseCol, 1.15)); }
  else if (level >= 3) { L.rect(ox, oy + 36, bw, 3, shade(baseCol, .7)); L.rect(ox, oy + 36, bw, 1, shade(baseCol, 1.15)); }
  // ───── porta ─────
  const doorH = castle ? 38 : 32, doorW = castle ? 26 : 16, dxl = dx + 8 - (doorW >> 1), dy0 = oy + bh - doorH;
  const dm = mm().rect(dxl, dy0 + 4, doorW, doorH - 4); if (level >= 2) dm.ell(dxl + doorW / 2, dy0 + 5, doorW / 2, 6).rect(dxl, dy0 + 5, doorW, 1); else dm.rect(dxl, dy0, doorW, 4);
  L.fill(mm().rect(dxl - 2, dy0 - 1 + (level >= 2 ? -2 : 0), doorW + 4, doorH + 2), shade(baseCol, .62), { flat: true }); L.fill(dm, door);
  for (let x = dxl + 4; x < dxl + doorW - 2; x += 5) L.rect(x, dy0 + 8, 1, doorH - 10, shade(door, .78));
  if (castle) L.rect(dxl + (doorW >> 1), dy0 + 6, 1, doorH - 8, shade(door, .6));
  if (level >= 2) { L.rect(dxl + 3, dy0 + 6, doorW - 6, 5, '#a9defa'); L.rect(dxl + 3, dy0 + 6, doorW - 6, 1, '#e6f6ff'); L.rect(dxl + (doorW >> 1), dy0 + 6, 1, 5, shade(door, .6)); }
  L.set(dxl + doorW - 4, oy + bh - 14, '#ffd54a'); L.set(dxl + doorW - 4, oy + bh - 13, '#c9962a');
  L.fill(mm().rect(dxl - 4, oy + bh, doorW + 8, 3).rect(dxl - 7, oy + bh + 3, doorW + 14, 3), '#b6b9c8');
  // ───── janelas ─────
  const wopt = { shutter: door, box: level >= 2 && level < 5, lights, glass: '#a9defa' };
  const cols = level === 1 ? 1 : level === 2 ? 2 : level === 3 ? 2 : level === 4 ? 3 : 2, side = (bw - 56) / 2;
  const slots = []; if (level === 1) slots.push([ox + 14, oy + 26]); else { const n = Math.max(2, Math.floor((bw - 8) / 40)); for (let i = 0; i < n; i++) slots.push([ox + 10 + i * ((bw - 20 - 12) / Math.max(1, n - 1)), oy + (level >= 3 ? 46 : 28)]); }
  void cols; void side;
  const okX = x => Math.abs(x + 6 - (dx + 8)) > 26;
  if (gen) { const n = Math.max(2, Math.floor((bw - 8) / 40)); for (let y = oy + bh - 46, k = 0; y > oy + 6; y -= 44, k++) for (let i = 0; i < n; i++) { const x = ox + 10 + i * ((bw - 20 - 12) / Math.max(1, n - 1)); if (k === 0 && !okX(x)) continue; windowSprite(L, x | 0, y - (k ? 4 : 0), 12, k ? 18 : 14, { shutter: door, box: false, lights }); } }
  else for (const [x, y] of slots) { if (level === 1) { windowSprite(L, ox + bw - 30, oy + 26, 12, 14, wopt); windowSprite(L, ox + 18, oy + 26, 12, 14, wopt); break; } if (okX(x)) windowSprite(L, x | 0, y, 12, 14, wopt); }
  if (level >= 3 && !gen) { const n = Math.max(2, Math.floor((bw - 8) / 44)); for (let i = 0; i < n; i++) { const x = ox + 12 + i * ((bw - 24 - 12) / Math.max(1, n - 1)); windowSprite(L, x | 0, oy + 10, 12, 18, { shutter: door, box: false, lights }); } }
  if (level === 2) { /* uma janelinha redonda acima da porta */ L.fill(mm().disc(dx + 8, oy + 12, 5), '#a9defa', { flat: true }); L.fill(mm().disc(dx + 8, oy + 12, 5).minus(mm().disc(dx + 8, oy + 12, 3.6)), '#6b4f3a', { flat: true }); lights.push({ x: dx + 5, y: oy + 9, w: 6, h: 6 }); }
  // colunas e frontão (casarão)
  if (level === 4) { for (const x of [dxl - 12, dxl + doorW + 6]) { L.fill(mm().rect(x, oy + bh - 40, 6, 40), '#e8e2d4'); L.rect(x - 1, oy + bh - 42, 8, 3, '#cfc8b6'); L.rect(x - 1, oy + bh - 3, 8, 3, '#cfc8b6'); } L.fill(mm().poly([[dxl - 16, oy + bh - 42], [dx + 8, oy + bh - 56], [dxl + doorW + 20, oy + bh - 42]]), '#d8d0be'); L.rect(dx + 6, oy + bh - 50, 4, 4, door); }
  // ───── telhado ─────
  const rw = bw + 16, rx0 = ox - 8;
  const shingle = (poly, col, rows = 4) => { const m = mm().poly(poly); L.fill(m, col, { flat: true }); const miny = Math.min(...poly.map(q => q[1])), maxy = Math.max(...poly.map(q => q[1])); for (let y = Math.floor(miny); y < maxy; y += rows) { for (let x = 0; x < W; x++) if (m.has(x, y + rows - 1)) L.set(x, y + rows - 1, shade(col, .74)); for (let x = rx0 + (((y - miny) / rows | 0) % 2 ? 3 : 0); x < rx0 + rw; x += 6) for (let j = 0; j < rows - 1; j++) if (m.has(x, y + j)) L.set(x, y + j, shade(col, .84)); for (let x = 0; x < W; x++) if (m.has(x, y) && (x + y) % 7 === 0) L.set(x, y, shade(col, 1.14)); } return m; };
  let chimney = null;
  if (castle) {
    // ameias no alto da muralha e duas torres com cones
    for (let x = ox; x < ox + bw; x += 10) L.fill(mm().rect(x, oy - 8, 6, 9), baseCol);
    L.rect(ox, oy - 2, bw, 5, shade(baseCol, .8));
    for (const tx of [ox - 12, ox + bw - 14]) { L.fill(mm().rect(tx, oy - 34, 26, bh + 34), mix(wall, '#9aa0b4', .45)); for (let y = oy - 34; y < oy + bh; y += 5) { L.rect(tx, y + 4, 26, 1, '#7e849a'); for (let x = tx + ((y - oy) % 10 ? 4 : 10); x < tx + 26; x += 12) L.rect(x, y, 1, 4, '#7e849a'); } L.fill(mm().poly([[tx - 4, oy - 34], [tx + 13, oy - 64], [tx + 30, oy - 34]]), roof); for (let y = oy - 62; y < oy - 34; y += 4) L.rect(tx + 4, y, 18, 1, shade(roof, .75)); L.rect(tx + 12, oy - 76, 2, 14, '#4a4f6a'); L.fill(mm().rect(tx + 14, oy - 76, 9, 6), '#ffd34d'); L.fill(mm().rect(tx + 8, oy - 12, 10, 14), '#2a2f55'); L.fill(mm().ell(tx + 13, oy - 12, 5, 5), '#2a2f55'); lights.push({ x: tx + 9, y: oy - 10, w: 8, h: 10 }); }
    if (level >= 12) { const kw = 44, kx = cx - kw / 2, kt = oy - 78; L.fill(mm().rect(kx, kt, kw, 80), mix(wall, '#9aa0b4', .4)); for (let y = kt; y < oy; y += 5) { L.rect(kx, y + 4, kw, 1, '#7e849a'); for (let x = kx + ((y - kt) % 10 ? 4 : 10); x < kx + kw; x += 12) L.rect(x, y, 1, 4, '#7e849a'); } for (let x = kx; x < kx + kw; x += 10) L.fill(mm().rect(x, kt - 6, 6, 7), mix(wall, '#9aa0b4', .4)); windowSprite(L, cx - 6, kt + 22, 12, 18, { shutter: null, lights }); L.fill(mm().poly([[kx - 4, kt - 6], [cx, kt - 40], [kx + kw + 4, kt - 6]]), roof); for (let y = kt - 38; y < kt - 6; y += 4) L.rect(cx - (y - kt + 40) * .6, y + 3, (y - kt + 40) * 1.2, 1, shade(roof, .74)); L.rect(cx - 1, kt - 56, 2, 18, '#4a4f6a'); L.fill(mm().poly([[cx + 1, kt - 56], [cx + 14, kt - 51], [cx + 1, kt - 46]]), level >= 18 ? '#ffd34d' : '#e8505b'); }
    else {
    L.fill(mm().poly([[cx - 18, oy - 4], [cx, oy - 28], [cx + 18, oy - 4]]), roof); L.rect(cx - 1, oy - 40, 2, 14, '#4a4f6a'); L.fill(mm().poly([[cx + 1, oy - 40], [cx + 12, oy - 36], [cx + 1, oy - 32]]), '#e8505b');
    }
  } else if (st === 2) {
    const dome = mm().ell(cx, oy - 2, rw / 2, 40).minus(mm().rect(0, oy - 2, W, 80)); bands(L, dome, roof, cx - 12, oy - 26, 40, 7, .5); for (let a = -3; a <= 3; a++) L.line(cx, oy - 42, cx + a * (rw / 7), oy - 2, shade(roof, .7)); L.rect(rx0, oy - 4, rw, 4, '#e8c872'); L.rect(rx0, oy - 4, rw, 1, '#fff0b0');
    L.fill(mm().rect(cx - 1, oy - 56, 2, 16), '#e8c872'); L.fill(mm().disc(cx, oy - 58, 3), '#ffd34d');
  } else if (st === 3) {
    L.fill(mm().rect(ox - 6, oy - 16, bw + 12, 18), shade(baseCol, .85), { flat: true }); for (let x = ox - 6; x < ox + bw + 6; x += 8) L.rect(x, oy - 16, 1, 18, shade(baseCol, .7));
    const sod = mm().rect(ox - 8, oy - 24, bw + 16, 9); bands(L, sod, '#5fae4b', cx, oy - 20, 40, 6, 1); for (let x = ox - 6; x < ox + bw + 6; x += 9) { const col = ['#ff8fb8', '#ffd54a', '#b9a0ff', '#fff'][((x / 9) | 0) % 4]; L.set(x, oy - 26, col); L.set(x - 1, oy - 25, col); L.set(x + 1, oy - 25, col); L.set(x, oy - 25, '#ffe36e'); L.set(x, oy - 24, '#3f8a3d'); }
    L.fill(mm().rect(ox - 8, oy - 15, bw + 16, 3), shade(baseCol, .6), { flat: true });
  } else if (st === 1) {
    const hgt = 50, sh = shingle([[rx0 - 2, oy - 2], [cx, oy - hgt], [rx0 + rw + 2, oy - 2]], roof, 4);
    L.fill(mm().line(rx0 - 2, oy - 2, cx, oy - hgt, 3), shade(roof, .62), { flat: true }); L.fill(mm().line(cx, oy - hgt, rx0 + rw + 2, oy - 2, 3), shade(roof, .62), { flat: true });
    L.fill(mm().disc(cx, oy - 24, 6), '#6b4f3a', { flat: true }); L.fill(mm().disc(cx, oy - 24, 4.4), '#a9defa', { flat: true }); L.set(cx - 2, oy - 26, '#fff'); lights.push({ x: cx - 4, y: oy - 28, w: 8, h: 8 }); void sh;
    for (const x of [ox + 6, ox + bw - 8]) L.fill(mm().rect(x, oy - 8, 3, 10), shade(roof, .5));
    chimney = { x: ox + bw - 30, top: oy - 40 };
  } else {
    const hgt = level >= 3 ? 46 : 36;
    shingle([[rx0, oy - 2], [rx0 + 14, oy - hgt], [rx0 + rw - 14, oy - hgt], [rx0 + rw, oy - 2]], roof, 4);
    L.rect(rx0, oy - 5, rw, 4, shade(roof, .62)); L.rect(rx0 + 14, oy - hgt, rw - 28, 3, shade(roof, 1.2));
    if (level >= 3) { const wx = cx - 8; L.fill(mm().rect(wx - 2, oy - hgt + 10, 20, 20), baseCol); L.fill(mm().poly([[wx - 5, oy - hgt + 10], [wx + 8, oy - hgt - 2], [wx + 21, oy - hgt + 10]]), shade(roof, .86)); windowSprite(L, wx + 2, oy - hgt + 14, 12, 12, { lights, shutter: null }); }
    chimney = { x: ox + bw - 32, top: oy - hgt - 6 };
  }
  if (facade.chimney && chimney && !castle) {
    const cxm = chimney.x, ct = chimney.top; L.fill(mm().rect(cxm, ct, 11, oy - ct), '#a65b4a'); for (let y = ct; y < oy; y += 4) { L.rect(cxm, y + 3, 11, 1, '#7a3f34'); L.rect(cxm + ((y - ct) % 8 ? 3 : 7), y, 1, 3, '#7a3f34'); } L.fill(mm().rect(cxm - 2, ct - 3, 15, 4), '#7a3f34'); L.rect(cxm - 2, ct - 3, 15, 1, '#b5604f');
    var smoke = { x: cxm + 5, y: ct - 4 };
  }
  L.outline({ k: .55 });
  // ───── jardim e cerca (por cima do contorno) ─────
  const fy = oy + bh + 14, gx = [ox - 4, ox + bw - 8];
  const bushes = new Layer(W, H);
  for (const x of gx) { bushes.fill(mm().disc(x + 4, oy + bh - 2, 5).disc(x + 9 * (x < cx ? -1 : 1), oy + bh, 3.6), '#3f9a45'); bushes.set(x + 2, oy + bh - 5, '#ff8fb8'); bushes.set(x + 5, oy + bh - 4, '#ffd54a'); bushes.set(x + 4, oy + bh - 1, '#fff'); }
  bushes.outline({ k: .5 }); L.blit(bushes);
  if (facade.fence) {
    const f = facade.fence, F = new Layer(W, H);
    for (let x = 6; x < W - 6; x += 12) { if (x > cx - 22 && x < cx + 22) continue; if (f === 1) { F.fill(mm().rect(x, fy, 4, 14).rect(x + 1, fy - 1, 2, 1), C.woodl); } else if (f === 2) { F.fill(mm().rect(x, fy + 3, 11, 11), '#9aa0b4'); F.rect(x, fy + 8, 11, 1, '#6e7488'); F.rect(x + 5, fy + 3, 1, 5, '#6e7488'); } else { F.fill(mm().disc(x + 6, fy + 8, 6.4), '#3f9a45'); F.set(x + 4, fy + 5, '#6bc45a'); F.set(x + 8, fy + 9, '#2a7a3a'); } }
    if (f === 1) { F.fill(mm().rect(6, fy + 4, W - 12, 3).rect(6, fy + 9, W - 12, 2), C.woodd); }
    F.outline({ k: .5 }); L.blit(F);
  }
  const cv = L.toCanvas(), c = cv.getContext('2d');
  // caminho até a porta, varanda e luzinhas (Cidade Aurora)
  if (facade.path) drawHousePath(c, facade.path, dx, oy + bh, H);
  if (facade.porch) drawPorch(c, facade.porch, dx, oy + bh);
  if (facade.lights) drawStringLights(c, ox + 4, ox + bw - 4, oy + 6, 0);
  // placa com o nome
  if (facade.sign) { const w = Math.min(120, textWidth(name.slice(0, 15)) + 10), sx = Math.round(dx + 8 - w / 2), sy = oy + bh + 8; r(c, sx + 2, sy - 3, 1, 3, '#6b4f3a'); r(c, sx + w - 3, sy - 3, 1, 3, '#6b4f3a'); r(c, sx, sy, w, 13, '#5e3d22'); r(c, sx + 1, sy + 1, w - 2, 11, '#e8c892'); r(c, sx + 1, sy + 1, w - 2, 1, '#f6dfb4'); drawText(c, name.slice(0, 15), sx + 5, sy + 4, '#3a2a1a', { shadow: false }); }
  // decorações nos quatro cantos
  const spots = [[ox - 24, oy + bh - 20], [ox + bw + 8, oy + bh - 20], [ox - 6, oy + bh + 14], [ox + bw - 14, oy + bh + 14], [ox - 56, oy + bh - 8], [ox + bw + 40, oy + bh - 8], [ox - 44, oy + bh + 22], [ox + bw + 26, oy + bh + 22]];
  for (const cx2 of [ox - 84, ox - 70, ox + bw + 60, ox + bw + 74]) for (const dy2 of [-30, -8, 14, 34]) spots.push([cx2, oy + bh + dy2]);
  facade.deco.slice(0, 24).forEach((d, i) => { if (!spots[i]) return; if (hasDecoArt(d)) drawDecoNew(c, d, spots[i][0], spots[i][1] + 22); else deco(c, d, spots[i][0], spots[i][1]); });
  return { cv, lights, smoke: smoke ? { x: smoke.x, y: smoke.y } : null, TOP, W, H, ox, oy, bw, bh };
}
function deco(c, d, x, y) {
  const S = (key, w, h, draw, dx = 0, dy = 0) => { c.drawImage(sprite('deco-' + key, w, h, draw), x + dx, y + dy); };
  switch (d) {
    case 'flores': S(d, 24, 14, L => { L.fill(M(24, 14).rect(1, 8, 22, 5), C.woodl); L.rect(2, 9, 20, 1, C.woodd); for (const [dx, col] of [[3, '#ff8fb8'], [8, '#ffd54a'], [13, '#b9a0ff'], [18, '#fff']]) { L.set(dx, 5, col); L.set(dx - 1, 4, col); L.set(dx + 1, 4, col); L.set(dx, 3, col); L.set(dx, 4, '#ffe36e'); L.set(dx, 6, '#3f9a45'); L.set(dx, 7, '#3f9a45'); } L.outline({ k: .5 }); }); break;
    case 'arvore': drawTree(c, x - 2, y - 2, 'f'); break;
    case 'lanterna': lampDraw(c, x, y + 4); break;
    case 'correio': S(d, 16, 22, L => { L.fill(M(16, 22).rect(7, 9, 2, 12), C.woodd); L.fill(M(16, 22).rect(2, 3, 12, 8).minus(M(16, 22).rect(2, 3, 1, 1)), '#c24b4b'); L.rect(3, 4, 10, 1, '#e2706e'); L.fill(M(16, 22).rect(12, 0, 2, 5), '#ffd34d'); L.rect(5, 7, 5, 1, '#7a2e2e'); L.outline({ k: .5 }); }, 0, -8); break;
    case 'banco': benchDraw(c, x - 4, y + 8); break;
    case 'bandeira': S(d, 24, 36, L => { L.fill(M(24, 36).rect(5, 2, 2, 32), '#6e4528'); L.fill(M(24, 36).rect(7, 2, 14, 9), '#7a4dff'); L.rect(8, 3, 12, 1, '#a58bff'); L.fill(M(24, 36).rect(12, 5, 4, 4), '#ffe36e'); L.fill(M(24, 36).disc(6, 2, 2), '#ffd34d'); L.outline({ k: .5 }); }, 0, -22); break;
    case 'espantalho': S(d, 24, 34, L => { L.fill(M(24, 34).rect(11, 10, 2, 22), C.woodd); L.fill(M(24, 34).rect(2, 14, 20, 2), C.woodd); L.fill(M(24, 34).rect(8, 4, 8, 7), '#f0c15a'); L.rect(9, 7, 2, 1, '#2a2f55'); L.rect(13, 7, 2, 1, '#2a2f55'); L.fill(M(24, 34).rect(6, 2, 12, 3).rect(9, -1, 6, 4), '#8a5a3c'); L.fill(M(24, 34).rect(5, 16, 3, 5).rect(16, 16, 3, 5), '#e8c872'); L.outline({ k: .5 }); }, 0, -18); break;
    case 'balanco': S(d, 32, 34, L => { L.fill(M(32, 34).rect(2, 2, 2, 30).rect(28, 2, 2, 30).rect(2, 2, 28, 2), C.woodd); L.rect(9, 4, 1, 20, '#ddd'); L.rect(22, 4, 1, 20, '#ddd'); L.fill(M(32, 34).rect(7, 24, 18, 3), C.wood); L.outline({ k: .5 }); }, -4, -18); break;
    case 'fonte': S(d, 32, 28, L => { L.fill(M(32, 28).ell(16, 22, 15, 5), '#9aa0b4'); L.fill(M(32, 28).ell(16, 21, 12.5, 3.6), '#4aa8e6'); L.rect(10, 20, 4, 1, '#8fd4ff'); L.fill(M(32, 28).rect(14, 8, 4, 13), '#b9bfd0'); L.fill(M(32, 28).ell(16, 8, 7, 2.4), '#9aa0b4'); L.fill(M(32, 28).ell(16, 7.5, 5.4, 1.4), '#4aa8e6'); L.rect(15, 2, 2, 5, '#8fd4ff'); L.set(12, 9, '#8fd4ff'); L.set(20, 9, '#8fd4ff'); L.outline({ k: .5 }); }, -4, -14); break;
    case 'moinho': S(d, 44, 54, L => { L.fill(M(44, 54).poly([[12, 50], [15, 18], [29, 18], [32, 50]]), '#d9b98c'); for (let yy = 20; yy < 50; yy += 5) L.rect(14 + (yy - 20) / 10, yy, 16, 1, '#b99b6e'); L.fill(M(44, 54).poly([[10, 18], [22, 4], [34, 18]]), '#c24b4b'); L.fill(M(44, 54).rect(19, 38, 6, 12), '#6b4f3a'); L.fill(M(44, 54).rect(19, 24, 6, 6), '#a9defa'); for (const [x1, y1] of [[2, 2], [42, 8], [42, 34], [2, 30]]) L.line(22, 17, x1, y1, '#f4f4ff'); L.fill(M(44, 54).disc(22, 17, 2.4), '#6e4528'); L.outline({ k: .5 }); }, Math.max(-x, Math.min(-10, c.canvas.width - 44 - x)), -32); break;
  }
}
const houseCache = new Map();
export function houseSprite(plot, level, facade, name) {
  const key = `${plot}|${level}|${JSON.stringify(facade)}|${name}`; let s = houseCache.get(key); if (s) return s;
  const hb = houseBody(plot, level), b = buildHouse(plot, level, facade, name);
  s = { cv: b.cv, ox: (hb.x - 6) * TS, oy: hb.y * TS - b.TOP, base: (hb.y + hb.h) * TS, lights: b.lights, smoke: b.smoke };
  houseCache.set(key, s); if (houseCache.size > 40) houseCache.delete(houseCache.keys().next().value); return s;
}
export const houseSigOf = h => `${h.plot}|${h.level}|${JSON.stringify(h.facade)}|${h.name}`;
// luzes das janelas à noite e fumaça da chaminé (desenhadas a cada quadro)
export function houseFx(c, s, night, t) {
  if (night > .25) { c.fillStyle = 'rgba(255,214,110,.85)'; for (const q of s.lights) c.fillRect(s.ox + q.x, s.oy + q.y, q.w, q.h); c.fillStyle = 'rgba(255,255,255,.45)'; for (const q of s.lights) c.fillRect(s.ox + q.x + 1, s.oy + q.y + 1, 2, 2); }
  if (s.smoke) for (let i = 0; i < 4; i++) { const f = ((t * .35 + i / 4) % 1), x = s.ox + s.smoke.x + Math.sin(f * 6 + i) * 3 + f * 6, y = s.oy + s.smoke.y - f * 22, sz = f < .4 ? 3 : 4; c.globalAlpha = (1 - f) * .75; c.fillStyle = '#eef0f8'; c.fillRect(Math.round(x), Math.round(y), sz, sz); c.fillStyle = '#c9cde0'; c.fillRect(Math.round(x) + 1, Math.round(y) + sz - 1, sz - 1, 1); c.globalAlpha = 1; }
}

/* ═════════ construção do chão em blocos grandes ═════════ */
const chunks = new Map();
const CH = 16; let chunkMax = 48;
export const setChunkLimit = n => { chunkMax = Math.max(12, n | 0); };
export function chunk(world, cx, cy) { // pedaço do chão de 16×16 quadradinhos; guarda os mais recentes e esquece os distantes
  const k = cx + ',' + cy; let ch = chunks.get(k); if (ch) { chunks.delete(k); chunks.set(k, ch); return ch; }
  ch = document.createElement('canvas'); ch.width = ch.height = CH * TS; const c = ch.getContext('2d'); let ok = true;
  for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) { const x = cx * CH + i, y = cy * CH + j; if (x < MW && y < MH) { if (world.gen[regionIdx(x, y)]) tile(c, world, x, y, i * TS, j * TS); else { r(c, i * TS, j * TS, TS, TS, '#1c1f3a'); ok = false; } } }
  // sombras de árvore e pedras, flores, tufos, cogumelos soltos (coisas baixas); as altas ficam para a fila de desenho
  for (let j = -1; j < CH + 1; j++) for (let i = 0; i < CH; i++) {
    const x = cx * CH + i, y = cy * CH + j; if (x < 0 || y < 0 || x >= MW || y >= MH || !world.gen[regionIdx(x, y)]) continue; const t = world.g[y * MW + x], px = i * TS, py = j * TS;
    if (t === T.TR) { r(c, px - 2, py + 11, 20, 6, 'rgba(10,50,30,.28)'); r(c, px + 1, py + 14, 14, 2, 'rgba(10,50,30,.18)'); }
    else if (t === T.R && j >= 0) drawRock(c, px, py, hash(x, y, 3) > .5 ? 1 : 0, ROCK_TONE[regionIdx(x, y)] || '');
    else if (t === T.F) { r(c, px, py + 5, TS, 3, C.wood); r(c, px, py + 5, TS, 1, C.woodl); r(c, px + 2, py + 2, 3, 12, C.woodd); r(c, px + 11, py + 2, 3, 12, C.woodd); r(c, px + 2, py + 2, 3, 1, C.woodl); r(c, px + 11, py + 2, 3, 1, C.woodl); }
    else if (t === T.G && j >= 0 && hash(x, y, 11) > (regionIdx(x, y) === 8 ? .9 : .965)) flowerClump(c, px, py, hash(x, y, 12));
    else if (t === T.D && j >= 0 && hash(x, y, 14) > .975) { r(c, px + 7, py + 9, 2, 4, '#f4ead2'); r(c, px + 5, py + 6, 6, 4, '#e8505b'); r(c, px + 7, py + 7, 1, 1, '#fff'); r(c, px + 5, py + 6, 6, 1, '#ff8a8a'); }
  }
  for (const p of world.props) if (p.x + p.w >= cx * CH && p.x <= (cx + 1) * CH && p.y + p.h >= cy * CH - 2 && p.y <= (cy + 1) * CH + 2) drawProp(c, p, p.x * TS - cx * CH * TS, p.y * TS - cy * CH * TS, false);
  // decoração do chão: bancos, vasos e placas sem colisão
  for (const d of DECOR) if (d.x >= cx * CH - 2 && d.x < (cx + 1) * CH + 2 && d.y >= cy * CH - 2 && d.y < (cy + 1) * CH + 2 && !d.tall) drawDecor(c, d, (d.x - cx * CH) * TS, (d.y - cy * CH) * TS);
  if (ok) { chunks.set(k, ch); if (chunks.size > chunkMax) chunks.delete(chunks.keys().next().value); }
  return ch;
}
export const clearChunks = () => chunks.clear();
const DECOR = [];
(function buildDecor() {
  for (const [x, y] of [[57, 59], [69, 59], [56, 62], [70, 62]]) DECOR.push({ k: 'bench', x, y });
  for (const [x, y] of [[49, 50], [76, 50], [49, 63], [76, 63], [60, 52], [65, 52]]) DECOR.push({ k: 'pot', x, y });
  for (const [x, y] of [[59, 33], [64, 33], [59, 43], [64, 43], [59, 69], [64, 69], [59, 79], [64, 79], [48, 47], [77, 47], [109, 40], [109, 60], [112, 70], [112, 50]]) DECOR.push({ k: 'lamp', x, y, tall: true });
  for (const [x, y] of [[61, 30], [65, 66], [33, 37], [108, 29], [48, 12]]) DECOR.push({ k: 'sign', x, y });
  for (const [x, y] of [[55, 52], [73, 52]]) DECOR.push({ k: 'barrel', x, y });
  for (const [x, y] of [[6, 30], [12, 52], [18, 74], [24, 40]]) DECOR.push({ k: 'log', x, y });
})();
function drawDecor(c, d, px, py) { switch (d.k) { case 'bench': benchDraw(c, px, py); break; case 'pot': potDraw(c, px, py); break; case 'lamp': lampDraw(c, px, py); break; case 'sign': signDraw(c, px, py); break; case 'barrel': c.drawImage(barrelSprite(), px + 1, py - 2); break; case 'log': c.drawImage(logSprite(), px - 4, py + 2); break; } }

const SHOP_LOOK = {
  vila1: { c: '#e8505b', d: '#c0394a', l: '#ff8a8a', goods: ['#ffd54a', '#ff8fb8', '#8be9ff', '#ff9a3d'], top: ['#e8505b', '#ffd54a'] },
  vila2: { c: '#3d7be0', d: '#2a58a8', l: '#8fb6ff', goods: ['#aeb6cf', '#d29c60', '#ffb347', '#8a5d33'], top: ['#aeb6cf', '#ffb347'] },
  campo1: { c: '#4caf50', d: '#2f7d3a', l: '#9fe29a', goods: ['#f0c95a', '#ffe9a0', '#d9b25c', '#e07a4a'], top: ['#f0c95a', '#e07a4a'] },
  campo2: { c: '#ffb62e', d: '#c88416', l: '#ffe08a', goods: ['#e8b86a', '#e07a4a', '#8a78ff', '#f4f0d8'], top: ['#e8b86a', '#8a78ff'] },
  aurora1: { c: '#2fb59a', d: '#1f8a76', l: '#8ae8d4', goods: ['#ff6b8b', '#ffb0e0', '#f0c95a', '#ff9a3d'], top: ['#ff6b8b', '#f0c95a'] },
  aurora2: { c: '#3a8ad8', d: '#2a64a8', l: '#9fd0ff', goods: ['#9fc8e8', '#e8933a', '#d98fa0', '#4a6fb8'], top: ['#9fc8e8', '#e8933a'] },
  aurora3: { c: '#9a5ae0', d: '#6e3aa8', l: '#d0a8ff', goods: ['#8be9ff', '#f1eeff', '#ffb13b', '#ffe36e'], top: ['#8be9ff', '#ffe36e'] },
  aurora4: { c: '#c8603a', d: '#9a4426', l: '#f0a888', goods: ['#e07a4a', '#f4f0d8', '#ffb0d8', '#e8b86a'], top: ['#e07a4a', '#f4f0d8'] },
  aurora5: { c: '#5cb83a', d: '#3f8a28', l: '#a8e888', goods: ['#ff9a3d', '#ff4a6a', '#ff4b3b', '#ffa030'], top: ['#ff9a3d', '#ff4b3b'] },
  aurora6: { c: '#d0902a', d: '#9a6a18', l: '#f0c878', goods: ['#c46a4a', '#d29c60', '#aeb6cf', '#ffb347'], top: ['#c46a4a', '#aeb6cf'] },
};
function drawProp(c, p, px, py) {
  if (TALL_X.has(p.k)) return; if (drawPropX(c, p, px, py)) return;
  if (p.k === 'predio' || p.k === 'lote') return; // a cidade desenha os prédios e terrenos como objetos próprios
  if (p.k === 'fonte') c.drawImage(sprite('fonte-grande', 72, 80, L => {
    const m = () => M(72, 80);
    L.fill(m().ell(36, 58, 33, 19), '#a1a7ba'); L.fill(m().ell(36, 56, 30, 16), '#c6ccdc'); L.fill(m().ell(36, 56, 27, 13.5), '#4aa8e6'); for (const [x, y, w] of [[18, 54, 7], [38, 60, 8], [47, 52, 6], [26, 62, 5], [52, 59, 5]]) { L.rect(x, y, w, 1, '#8fd4ff'); L.rect(x + 1, y + 1, w - 3, 1, '#2f86c8'); }
    L.fill(m().rect(32, 26, 8, 28), '#b9bfd0'); L.fill(m().ell(36, 38, 14, 4.5), '#a1a7ba'); L.fill(m().ell(36, 37, 11.5, 3), '#4aa8e6'); L.fill(m().ell(36, 24, 8, 3), '#a1a7ba'); L.fill(m().ell(36, 23.5, 6, 2), '#4aa8e6');
    L.fill(m().rect(34, 10, 4, 14), '#d6f1ff'); L.fill(m().disc(36, 9, 4), '#8fd4ff'); for (const [x, y] of [[26, 30], [46, 30], [22, 40], [50, 40]]) { L.set(x, y, '#d6f1ff'); L.set(x, y + 1, '#8fd4ff'); }
    L.outline({ k: .5 });
  }), px - 4, py - 22);
  else if (p.k === 'barraca') { const A = SHOP_LOOK[p.shop] || SHOP_LOOK.vila1; c.drawImage(sprite('barraca-' + (p.shop || 'x'), 72, 60, L => {
    const m = () => M(72, 60);
    L.fill(m().rect(4, 28, 62, 28), C.wood); for (let x = 8; x < 66; x += 8) L.rect(x, 30, 1, 24, C.woodd); L.rect(4, 28, 62, 3, C.woodl); L.rect(4, 52, 62, 4, C.woodd);
    for (let i = 0; i < 9; i++) L.fill(m().rect(2 + i * 7, 8, 7, 20), i % 2 ? '#ffffff' : A.c, { flat: true });
    for (let i = 0; i < 9; i++) L.fill(m().ell(5.5 + i * 7, 28, 3.5, 3), i % 2 ? '#ffffff' : A.c, { flat: true });
    L.fill(m().rect(0, 4, 68, 6), A.d); L.rect(0, 4, 68, 1, A.l);
    L.fill(m().rect(2, 6, 2, 50).rect(64, 6, 2, 50), C.woodd);
    A.goods.forEach((col, i) => { const x = 10 + i * 14; L.fill(m().rect(x, 38, 9, 7), col); L.rect(x, 38, 9, 1, lighten(col, .5)); L.set(x + 3, 36, A.top[0]); L.set(x + 6, 36, A.top[1]); });
    L.outline({ k: .5 });
  }), px - 4, py - 8); }
  else if (p.k === 'bancada') { r(c, px + 2, py + 24, 46, 6, 'rgba(0,0,0,.2)'); c.drawImage(sprite('bancada', 56, 46, L => {
    const m = () => M(56, 46);
    L.fill(m().rect(6, 2, 44, 16), C.woodd); L.rect(6, 2, 44, 2, C.wood); for (let x = 12; x < 50; x += 10) L.set(x, 16, C.woodk);
    L.fill(m().rect(10, 6, 15, 4), '#cdd3e6'); for (let x = 10; x < 25; x += 2) L.set(x, 10, '#cdd3e6'); L.fill(m().rect(7, 5, 4, 7), C.woodk);
    L.fill(m().rect(31, 5, 2, 11), C.woodl); L.fill(m().rect(28, 4, 8, 4), '#9aa3bb');
    L.fill(m().rect(41, 5, 3, 10).disc(42, 5, 3), '#aeb6cf');
    L.fill(m().rect(2, 18, 52, 9), C.woodl); L.rect(2, 22, 52, 1, C.wood); L.rect(2, 18, 52, 1, '#ecc58c');
    L.fill(m().rect(4, 27, 48, 6), C.wood); L.fill(m().rect(4, 33, 6, 11).rect(46, 33, 6, 11), C.woodd); L.fill(m().rect(10, 38, 36, 3), C.wood);
    L.fill(m().rect(6, 12, 17, 6), '#e9bf84'); L.rect(6, 15, 17, 1, C.woodd); L.rect(6, 12, 17, 1, '#fbe0b0');
    L.fill(m().rect(40, 11, 10, 7), '#7d869f'); L.rect(40, 11, 10, 1, '#b3bbd0'); L.rect(44, 8, 2, 4, '#aeb6cf');
    for (const [x, y] of [[27, 21], [30, 20], [33, 22]]) L.set(x, y, '#d0d4e4');
    L.outline({ k: .5 });
  }), px - 4, py - 14); }
  else if (p.k === 'fogao') { r(c, px + 1, py + 24, 32, 6, 'rgba(0,0,0,.2)'); c.drawImage(sprite('fogao', 40, 58, L => {
    const m = () => M(40, 58);
    L.fill(m().rect(24, 4, 8, 24), '#6f7590'); L.fill(m().rect(22, 2, 12, 4), '#555b74'); for (const [x, y] of [[26, 0], [28, 0]]) L.set(x, y, '#e6eaf5');
    L.fill(m().rect(2, 27, 32, 27), '#8d93a8'); for (let y = 31; y < 54; y += 6) { L.rect(2, y, 32, 1, '#6a7088'); for (let x = (y / 6 | 0) % 2 ? 8 : 14; x < 34; x += 12) L.rect(x, y - 5, 1, 5, '#6a7088'); }
    L.fill(m().rect(0, 24, 36, 5), '#4a4e63'); L.rect(0, 24, 36, 1, '#7a8098');
    L.fill(m().rect(10, 36, 16, 14), '#1a1626'); L.rect(13, 43, 10, 6, '#ff9a3d'); L.rect(16, 40, 4, 6, '#ffe36e'); L.rect(10, 36, 16, 1, '#4a4e63');
    L.fill(m().ell(14, 20, 9, 6), '#555b74'); L.fill(m().ell(14, 18, 8, 4), '#7fbf6a'); L.rect(6, 17, 16, 1, '#9fd88a'); L.rect(3, 19, 3, 2, '#3a3e58'); L.rect(23, 19, 3, 2, '#3a3e58');
    for (const [x, y] of [[10, 10], [14, 7], [17, 11]]) L.rect(x, y, 3, 3, '#e6eaf5');
    L.outline({ k: .5 });
  }), px - 2, py - 26); }
  else if (p.k === 'placar') c.drawImage(sprite('placar', 40, 52, L => {
    const m = () => M(40, 52);
    L.fill(m().rect(6, 20, 3, 26).rect(31, 20, 3, 26), C.woodd); L.fill(m().rect(2, 4, 36, 28), C.wood); L.rect(2, 4, 36, 2, C.woodl); L.fill(m().rect(5, 8, 30, 21), '#ecd3a0');
    for (const [x, y, w, h, col] of [[7, 10, 11, 8, '#ffffff'], [20, 10, 12, 6, '#fff3c4'], [8, 20, 9, 7, '#fff3c4'], [19, 18, 13, 9, '#ffffff']]) { L.rect(x, y, w, h, col); for (let i = 2; i < h - 1; i += 2) L.rect(x + 1, y + i, w - 3, 1, '#a88a5a'); L.set(x + (w >> 1), y, '#e8505b'); }
    L.outline({ k: .5 });
  }), px - 4, py - 6);
  else if (p.k === 'poste') { lampDraw(c, px, py + 2); }
  else if (p.k === 'placa') { r(c, px + 2, py + 12, 12, 3, 'rgba(0,0,0,.18)'); c.drawImage(sprite('placa-seta', 20, 30, L => { L.fill(M(20, 30).rect(9, 10, 2, 18), C.woodd); L.fill(M(20, 30).poly([[1, 3], [15, 3], [19, 7], [15, 11], [1, 11]]), C.woodl); L.rect(2, 4, 12, 1, '#e8c892'); L.rect(3, 6, 9, 1, C.woodk); L.rect(3, 8, 7, 1, C.woodk); L.outline({ k: .5 }); }), px - 2, py - 14); }
  else if (p.k === 'caverna') c.drawImage(sprite('caverna', 76, 64, L => {
    const m = () => M(76, 64), body = m().poly([[2, 60], [4, 30], [14, 12], [28, 4], [48, 4], [62, 12], [72, 30], [74, 60]]);
    bands(L, body, '#7a8098', 30, 14, 40, 4, .7); for (let i = 0; i < 30; i++) { const x = 4 + (hash(i, 1, 70) * 68 | 0), y = 6 + (hash(i, 2, 70) * 50 | 0); if (body.has(x, y)) L.set(x, y, hash(i, 3, 70) < .5 ? '#5a5f78' : '#b3b8cc'); }
    const mouth = m().rect(24, 36, 28, 24).ell(38, 36, 14, 12); L.fill(mouth, '#14152a', { flat: true }); L.fill(m().rect(28, 42, 20, 18).ell(38, 42, 10, 8), '#232540', { flat: true });
    L.fill(m().rect(20, 32, 4, 28).rect(52, 32, 4, 28).rect(20, 30, 36, 4), C.woodd, { flat: true }); L.rect(20, 30, 36, 1, C.woodl); for (const x of [21, 53]) L.rect(x, 34, 1, 24, C.woodl);
    L.fill(m().rect(33, 24, 10, 6), C.woodl, { flat: true }); L.rect(34, 25, 8, 1, C.woodk); L.rect(34, 27, 6, 1, C.woodk);
    for (const [x, y] of [[26, 52], [48, 54], [38, 56]]) { L.set(x, y, '#3a3e58'); L.set(x + 1, y, '#3a3e58'); }
    L.outline({ k: .5 });
  }), px - 6, py - 30);
}
// coisas altas: entram na fila junto com os Pingos
const tallDone = new Set(), tallByRow = new Map();
export function buildTall(world, idx = 0) { // a lista de coisas altas de cada região é montada só quando a região nasce
  if (tallDone.has(idx)) return; tallDone.add(idx);
  const { x: x0, y: y0 } = regOrigin(idx), add = (y, t) => { let row = tallByRow.get(y); if (!row) tallByRow.set(y, row = []); row.push(t); };
  for (let y = y0; y < y0 + RH; y++) for (let x = x0; x < x0 + RW; x++) if (world.g[y * MW + x] === T.TR) add(y, { x, y, k: T.TR, kind: kindAt(world, x, y) });
  if (idx === 0) for (const d of DECOR) if (d.tall) add(d.y, { x: d.x, y: d.y, k: 'lamp', kind: 'lamp' });
  for (const p of world.props) if (p.k === 'poste' && regionIdx(p.x, p.y) === idx) add(p.y, { x: p.x, y: p.y, k: 'lamp', kind: 'lamp' });
  for (const p of world.props) if (TALL_X.has(p.k) && regionIdx(p.x, p.y) === idx) add(p.y + p.h - 1, { x: p.x, y: p.y + p.h - 1, k: 'prop', kind: 'prop', p });
}
export function tallInView(camX, camY, VW, VH, out) {
  const y0 = Math.floor(camY / TS) - 1, y1 = Math.ceil((camY + VH) / TS) + 4, x0 = Math.floor(camX / TS) - 3, x1 = Math.ceil((camX + VW) / TS) + 3;
  for (let y = Math.max(0, y0); y <= Math.min(MH - 1, y1); y++) { const row = tallByRow.get(y); if (row) for (const t of row) if (t.x >= x0 && t.x <= x1) out.push({ y: (t.y + 1) * TS, fn: c => t.kind === 'lamp' ? c.drawImage(lampSprite(), t.x * TS, t.y * TS - 24) : t.kind === 'prop' ? drawTallProp(c, t.p) : drawTree(c, t.x * TS, t.y * TS, t.kind) }); }
}
function drawTallProp(c, p) { if (p.k === 'predioX') { const b = buildingX(p); c.drawImage(b, p.x * TS, (p.y + p.h) * TS - b.height); return; } drawPropX(c, p, p.x * TS, p.y * TS, performance.now() / 1000); }
// brilho da água e das flores, a cada quadro
export function waterFx(c, world, camX, camY, VW, VH, t) {
  const x0 = Math.max(0, Math.floor(camX / TS)), x1 = Math.min(MW - 1, Math.ceil((camX + VW) / TS)), y0 = Math.max(0, Math.floor(camY / TS)), y1 = Math.min(MH - 1, Math.ceil((camY + VH) / TS));
  c.fillStyle = '#e8f7ff';
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (world.g[y * MW + x] === T.W) { const k = hash(x, y, 77), ph = ((t * .8 + k * 7) % 3); if (ph < .35) c.fillRect(x * TS + 2 + (k * 11 | 0), y * TS + 3 + ((k * 97) % 9 | 0), ph < .17 ? 3 : 2, 1); }
}

/* ═════════ recursos ═════════ */
function bushSprite(ready, tone = '') { return sprite('bush' + ready + tone, 24, 20, L => { const m = M(24, 20).disc(12, 11, 7.5).disc(6, 13, 5).disc(18, 13, 5).disc(12, 7, 5.5), bl = tone === 'blue'; bands(L, m, bl ? '#3f7f8a' : '#3f9a45', 10, 8, 11, 12, .8); if (bl) for (const [x, y] of [[6, 7], [16, 6], [11, 5]]) L.set(x, y, '#f4f9ff'); if (ready) for (const [x, y] of [[6, 11], [13, 8], [17, 14], [10, 15], [20, 11]]) { const a = bl ? '#6a7cff' : '#ff4d6d', b = bl ? '#3a45c8' : '#b82a45', h = bl ? '#c8d0ff' : '#ffb0c0'; L.set(x, y, a); L.set(x + 1, y, a); L.set(x, y + 1, b); L.set(x + 1, y + 1, b); L.set(x, y, h); } L.outline({ k: .5 }); }); }
function shroomSprite(ready) { return sprite('shroom' + ready, 24, 18, L => { const col = ready ? '#e8505b' : '#a07a7a'; L.fill(M(24, 18).rect(4, 11, 3, 5), '#f4ead2'); L.fill(M(24, 18).ell(5.5, 10, 5.5, 4).minus(M(24, 18).rect(0, 11, 24, 8)), col); if (ready) { L.set(4, 8, '#fff'); L.set(7, 9, '#fff'); L.fill(M(24, 18).rect(15, 9, 3, 7), '#f4ead2'); L.fill(M(24, 18).ell(16.5, 8, 6.5, 5).minus(M(24, 18).rect(0, 9, 24, 12)), '#f0a23a'); L.set(15, 6, '#fff'); L.set(18, 7, '#fff'); L.set(13, 8, '#fff'); } L.outline({ k: .5 }); }); }
function crystalSprite(ready, glow, tone = '') { return sprite('crystal' + ready + glow + tone, 24, 24, L => { const am = tone === 'amber', A = ready ? (am ? '#ffb13b' : '#8be9ff') : (am ? '#7a6a4a' : '#5c7a86'); L.fill(M(24, 24).poly([[9, 21], [8, 8], [12, 2], [16, 8], [15, 21]]), A); L.fill(M(24, 24).poly([[3, 21], [4, 12], [7, 8], [9, 21]]), ready ? (am ? '#d98a1c' : '#5fb7e6') : '#4a6674'); L.fill(M(24, 24).poly([[15, 21], [16, 10], [20, 12], [21, 21]]), ready ? (am ? '#ffd98a' : '#b9f3ff') : '#546f7b'); if (ready) { L.set(11, 7, '#ffffff'); L.set(11, 8, '#ffffff'); L.set(18, 13, '#ffffff'); L.set(5, 13, '#d6f6ff'); } if (glow) { L.set(12, 0, '#fff'); L.set(11, 1, '#fff'); L.set(13, 1, '#fff'); L.set(12, 2, '#fff'); } L.outline({ k: .5 }); }); }
function flowersSprite(ready) { return sprite('flores' + ready, 24, 18, L => { for (const [x, y, col] of [[3, 7, '#ff8fb8'], [10, 4, '#ffd54a'], [16, 9, '#b9a0ff'], [7, 11, '#ffffff'], [19, 5, '#ff9a6b']]) { const cc = ready ? col : '#8aa27a'; L.set(x, y, cc); L.set(x - 1, y, cc); L.set(x + 1, y, cc); L.set(x, y - 1, cc); L.set(x, y + 1, cc); L.set(x, y, ready ? '#ffe36e' : '#6f8a60'); L.set(x, y + 2, '#2f8a3e'); L.set(x, y + 3, '#2f8a3e'); L.set(x + 1, y + 3, '#3f9a45'); } L.outline({ k: .55 }); }); }
function shellSprite(ready) { return sprite('shell' + ready, 20, 14, L => { const p = ready ? '#ffc9c0' : '#c9aa9c'; L.fill(M(20, 14).ell(6, 8, 5, 3.6).minus(M(20, 14).rect(0, 9, 20, 6)), p); for (let i = 0; i < 4; i++) L.line(6, 10, 2 + i * 3, 5, ready ? '#e89a90' : '#a88a7c'); L.fill(M(20, 14).ell(14, 9, 3.6, 2.6).minus(M(20, 14).rect(0, 10, 20, 6)), ready ? '#fff0e6' : '#c9b8aa'); L.set(5, 5, '#ffffff'); L.outline({ k: .55 }); }); }
function oysterSprite(ready) { return sprite('oyster' + ready, 20, 14, L => { L.fill(M(20, 14).ell(10, 8, 8, 4.6), '#8a7f78'); L.rect(4, 6, 12, 1, '#6e645e'); if (ready) { L.fill(M(20, 14).ell(10, 7, 6, 2.6), '#e8dcd6'); L.fill(M(20, 14).disc(10, 6, 2.2), '#ffffff'); L.set(9, 5, '#ffffff'); L.set(11, 7, '#d6d0ff'); } else L.rect(5, 8, 10, 1, '#5a504a'); L.outline({ k: .55 }); }); }
function boneSprite(ready) { return sprite('bone' + ready, 24, 14, L => { const b = ready ? '#eadfc8' : '#bfb6a2'; L.fill(M(24, 14).line(3, 10, 19, 4, 2), b); L.fill(M(24, 14).disc(3, 10, 2).disc(5, 12, 2).disc(19, 3, 2).disc(21, 5, 2), b); L.fill(M(24, 14).line(7, 12, 15, 11, 1).line(9, 3, 14, 7, 1), ready ? '#d8ccb2' : '#a89f8a'); L.outline({ k: .5 }); }); }
function iceSprite(ready) { return sprite('ice' + ready, 22, 22, L => { const a = ready ? '#bfe9ff' : '#8fb0c4'; L.fill(M(22, 22).poly([[3, 20], [2, 10], [7, 4], [15, 3], [20, 9], [20, 20]]), a); L.fill(M(22, 22).poly([[3, 20], [2, 10], [7, 4], [9, 6], [7, 12], [8, 20]]), ready ? '#8fd0f0' : '#7090a4'); if (ready) { L.rect(10, 6, 5, 1, '#ffffff'); L.rect(10, 7, 2, 1, '#ffffff'); L.set(16, 12, '#e8f8ff'); L.set(14, 15, '#ffffff'); } L.outline({ k: .5 }); }); }
function coneSprite(ready) { return sprite('cone' + ready, 22, 16, L => { const col = ready ? '#a86f45' : '#7a6a5a'; for (const [x, y, f] of [[5, 6, 1], [14, 9, 0]]) { L.fill(M(22, 16).poly([[x, y - 4], [x + 4, y + 1], [x + 1, y + 5], [x - 2, y + 4], [x - 4, y]]), col); for (let i = 0; i < 4; i++) L.set(x - 2 + i * 1.4, y - 1 + i, ready ? '#d4a070' : '#9a8a7a'); L.set(x, y - 3, '#4a3a2a'); if (f) L.set(x + 1, y - 2, '#f1f7ff'); } L.outline({ k: .5 }); }); }
function reedSprite(ready) { return sprite('reed' + ready, 22, 22, L => { for (const [x, h, tip] of [[4, 16, 1], [8, 20, 1], [12, 14, 0], [16, 18, 1]]) { L.rect(x, 21 - h, 1, h, ready ? '#7c9a45' : '#6a7a48'); L.rect(x + 1, 21 - h + 5, 1, h - 5, ready ? '#8fb85a' : '#7a8a58'); if (tip && ready) { L.rect(x - 1, 21 - h - 3, 3, 5, '#6e4528'); L.set(x, 21 - h - 3, '#9a6a3a'); } } L.outline({ k: .55 }); }); }
function lilySprite(ready) { return sprite('lily' + ready, 22, 12, L => { L.fill(M(22, 12).ell(10, 7, 8, 3.6), ready ? '#4f9a45' : '#5a7a48'); L.fill(M(22, 12).poly([[10, 7], [18, 4], [18, 8]]), '#3d8277'); L.rect(5, 6, 5, 1, ready ? '#7ad46a' : '#6a8a58'); if (ready) { L.fill(M(22, 12).disc(9, 4, 2.4), '#ff9bd0'); L.set(9, 3, '#fff0f8'); L.set(8, 4, '#ffd0ea'); L.set(9, 4, '#ffe36e'); } L.outline({ k: .5 }); }); }
function mudSprite(ready) { return sprite('mud' + ready, 22, 12, L => { L.fill(M(22, 12).ell(10, 6, 9, 4.4), ready ? '#5a4632' : '#6a5a46'); L.fill(M(22, 12).ell(10, 6, 6.5, 2.8), ready ? '#7a6044' : '#7a6a56'); if (ready) { L.set(6, 5, '#a98a62'); L.set(12, 7, '#a98a62'); L.set(14, 5, '#a98a62'); } L.outline({ k: .5 }); }); }
function veinSprite(ready, fleck) { return sprite('vein' + ready + fleck, 24, 22, L => { const m = M(24, 22).poly([[3, 19], [2, 12], [6, 6], [12, 3], [18, 6], [22, 12], [21, 19]]); bands(L, m, ready ? '#6e7390' : '#585c70', 9, 8, 11, 7, .6); if (ready) for (const [x, y] of [[8, 9], [9, 10], [14, 7], [15, 8], [16, 14], [10, 15], [6, 14], [18, 11]]) { L.set(x, y, fleck); L.set(x + 1, y, fleck); L.set(x, y + 1, fleck); } L.set(11, 5, '#c4c9d8'); L.outline({ k: .5 }); }); }
function hiveSprite(ready) { return sprite('hive' + ready, 20, 22, L => { L.fill(M(20, 22).rect(3, 18, 14, 3), '#8a5d33'); const m = M(20, 22).ell(10, 12, 7, 7.4).rect(3, 12, 14, 6); bands(L, m, ready ? '#f0b83a' : '#b09a64', 8, 8, 10, 5, .5); for (const y of [9, 13, 17]) for (let x = 3; x < 17; x++) if (m.has(x, y)) L.set(x, y, ready ? '#b98a1c' : '#8a7a4a'); L.fill(M(20, 22).ell(10, 15, 2.4, 2.8), '#3a2a1a'); L.set(10, 3, '#8a5d33'); L.outline({ k: .5 }); }); }
function nestSprite(ready) { return sprite('nest' + ready, 22, 14, L => { L.fill(M(22, 14).ell(11, 9, 9, 4.6), '#8a6038'); for (let i = 0; i < 18; i++) L.set(3 + (hash(i, 1, 71) * 16 | 0), 6 + (hash(i, 2, 71) * 7 | 0), hash(i, 3, 71) < .5 ? '#b98450' : '#5e3d22'); if (ready) for (const x of [7, 11, 15]) { L.fill(M(22, 14).ell(x, 6, 2.2, 2.8), '#fff1d0'); L.set(x - 1, 5, '#ffffff'); } L.outline({ k: .5 }); }); }
function wheatSprite(ready, id) { return sprite('wheat' + ready + (id % 3), 24, 22, L => { for (let i = 0; i < 6; i++) { const x = 3 + i * 3 + ((id + i) % 2), h = ready ? 14 + ((id * 7 + i * 3) % 6) : 5; L.rect(x, 21 - h, 1, h, ready ? '#c9a83a' : '#8a9a48'); if (ready) { L.rect(x - 1, 21 - h - 4, 3, 5, '#f0c95a'); L.set(x, 21 - h - 4, '#ffe9a0'); L.set(x - 1, 21 - h - 2, '#d9ac3c'); L.set(x + 1, 21 - h, '#d9ac3c'); } } L.outline({ k: .55 }); }); }
function sunflowerSprite(ready) { return sprite('sunf' + ready, 24, 30, L => { L.rect(11, 12, 2, 17, '#3f8a3d'); L.fill(M(24, 30).poly([[12, 22], [19, 18], [18, 23]]).poly([[11, 25], [4, 21], [6, 26]]), '#4fa047'); if (ready) { for (let a = 0; a < 12; a++) L.fill(M(24, 30).disc(12 + Math.cos(a * .52) * 6, 8 + Math.sin(a * .52) * 6, 2.4), '#ffd54a'); L.fill(M(24, 30).disc(12, 8, 4.2), '#6e4528'); L.set(11, 7, '#9a6a3a'); L.set(13, 9, '#9a6a3a'); } else { L.fill(M(24, 30).disc(12, 10, 3), '#6a9a48'); } L.outline({ k: .5 }); }); }
export function drawNode(c, n, ready, t) {
  if (drawNodeX(c, n, ready, t)) return;
  const px = n.x * TS, py = n.y * TS;
  switch (n.type) {
    case 'coqueiro': drawTree(c, px, py, ready ? 'palmc' : 'palm'); break;
    case 'cacto': drawTree(c, px, py, ready ? 'cactus' : 'cactusb'); break;
    case 'macieira': drawTree(c, px, py, ready ? 'f' : 'r'); break;
    case 'carvalho': drawTree(c, px, py, ready ? 'o' : 't'); break;
    case 'concha': r(c, px + 2, py + 11, 12, 2, 'rgba(120,80,40,.2)'); c.drawImage(shellSprite(ready ? 1 : 0), px - 2, py - 2); break;
    case 'perola': r(c, px + 1, py + 11, 14, 2, 'rgba(120,80,40,.2)'); c.drawImage(oysterSprite(ready ? 1 : 0), px - 2, py - 2); break;
    case 'osso': c.drawImage(boneSprite(ready ? 1 : 0), px - 4, py + 1); break;
    case 'ambar': r(c, px + 2, py + 12, 12, 3, 'rgba(60,30,0,.25)'); c.drawImage(crystalSprite(ready ? 1 : 0, ready && ((t * 2) | 0) % 2 ? 1 : 0, 'amber'), px - 4, py - 8); break;
    case 'gelo': r(c, px + 1, py + 12, 14, 3, 'rgba(0,30,60,.22)'); c.drawImage(iceSprite(ready ? 1 : 0), px - 3, py - 6); break;
    case 'pinha': c.drawImage(coneSprite(ready ? 1 : 0), px - 3, py - 1); break;
    case 'bagaazul': r(c, px + 1, py + 11, 14, 3, 'rgba(0,30,60,.2)'); c.drawImage(bushSprite(ready ? 1 : 0, 'blue'), px - 4, py - 5); break;
    case 'junco': c.drawImage(reedSprite(ready ? 1 : 0), px - 3, py - 8); break;
    case 'lirio': c.drawImage(lilySprite(ready ? 1 : 0), px - 3, py + 1); break;
    case 'lodo': { c.drawImage(mudSprite(ready ? 1 : 0), px - 3, py + 2); if (ready && ((t * 2 + n.x) | 0) % 3 === 0) r(c, px + 6, py + 3, 2, 2, '#a5b873'); break; }
    case 'ferro': r(c, px + 1, py + 13, 14, 3, 'rgba(0,0,0,.22)'); c.drawImage(veinSprite(ready ? 1 : 0, '#d9def0'), px - 4, py - 6); break;
    case 'cobre': r(c, px + 1, py + 13, 14, 3, 'rgba(0,0,0,.22)'); c.drawImage(veinSprite(ready ? 1 : 0, '#ee9a5c'), px - 4, py - 6); break;
    case 'carvao': r(c, px + 1, py + 13, 14, 3, 'rgba(0,0,0,.22)'); c.drawImage(veinSprite(ready ? 1 : 0, '#2a2c3a'), px - 4, py - 6); break;
    case 'colmeia': r(c, px + 2, py + 12, 12, 3, 'rgba(0,0,0,.2)'); c.drawImage(hiveSprite(ready ? 1 : 0), px - 2, py - 8); if (ready) { const a = t * 3 + n.x; r(c, px + 8 + Math.round(Math.cos(a) * 8), py - 4 + Math.round(Math.sin(a * 1.3) * 5), 2, 2, '#ffd54a'); r(c, px + 8 + Math.round(Math.cos(a) * 8), py - 4 + Math.round(Math.sin(a * 1.3) * 5), 1, 1, '#1c1f3a'); } break;
    case 'ninho': r(c, px + 1, py + 11, 14, 2, 'rgba(0,0,0,.2)'); c.drawImage(nestSprite(ready ? 1 : 0), px - 3, py - 2); break;
    case 'trigo': c.drawImage(wheatSprite(ready ? 1 : 0, n.id), px - 4, py - 6); break;
    case 'girassol': c.drawImage(sunflowerSprite(ready ? 1 : 0), px - 4, py - 14); break;
    case 'arvore': drawTree(c, px, py, ready ? 'f' : 't'); if (ready && ((t * 1.5) | 0) % 2) { r(c, px + 12, py - 14, 1, 3, '#fff3a0'); r(c, px + 11, py - 13, 3, 1, '#fff3a0'); } break;
    case 'arbusto': r(c, px + 1, py + 11, 14, 3, 'rgba(10,50,30,.25)'); c.drawImage(bushSprite(ready ? 1 : 0), px - 4, py - 5); break;
    case 'cogumelo': c.drawImage(shroomSprite(ready ? 1 : 0), px - 4, py - 1); break;
    case 'pedra': drawRock(c, px, py, 1, ROCK_TONE[Math.max(0, regionIdx(n.x, n.y))] || ''); if (ready) { r(c, px + 10, py + 2, 2, 2, '#fff'); r(c, px + 9, py + 3, 4, 1, '#fff'); } else { r(c, px + 3, py + 11, 10, 4, 'rgba(0,0,0,.28)'); } break;
    case 'cristal': r(c, px + 2, py + 12, 12, 3, 'rgba(0,20,40,.25)'); c.drawImage(crystalSprite(ready ? 1 : 0, ready && ((t * 2) | 0) % 2 ? 1 : 0), px - 4, py - 8); break;
    case 'flor': c.drawImage(flowersSprite(ready ? 1 : 0), px - 4, py - 2); break;
    case 'pesca': { const w = ((t * 2) | 0) % 2; c.fillStyle = '#ffffff'; c.fillRect(px + 2, py + 3 + w, 12, 1); c.fillStyle = '#d8f1ff'; c.fillRect(px + 4, py + 8 - w, 8, 1); c.fillStyle = '#bfe6ff'; c.fillRect(px + 6, py + 12 + w, 5, 1); r(c, px + 7, py + 5, 3, 3, '#ff4d6d'); r(c, px + 7, py + 5, 3, 1, '#fff'); break; }
  }
}
function chestSprite(open) { return sprite('chest' + open, 20, 20, L => { L.fill(M(20, 20).rect(2, 9, 16, 9), '#8a5a3c'); L.fill(M(20, 20).rect(2, 5, 16, 5).minus(M(20, 20).rect(2, 5, 1, 1)).minus(M(20, 20).rect(17, 5, 1, 1)), open ? '#5e3a24' : '#a8703f'); L.rect(2, 11, 16, 1, '#3d2a1a'); L.rect(2, 8, 16, 1, '#c4894f'); L.fill(M(20, 20).rect(9, 9, 3, 5), '#ffd54a'); L.fill(M(20, 20).rect(2, 5, 2, 13).rect(16, 5, 2, 13), '#b8bfd0'); if (open) { L.fill(M(20, 20).rect(4, 2, 12, 4), '#ffe36e'); L.set(6, 2, '#fff'); L.set(12, 3, '#fff'); } L.outline({ k: .5 }); }); }
export function drawChest(c, x, y, open) { const px = x * TS, py = y * TS; r(c, px + 1, py + 12, 14, 3, 'rgba(0,0,0,.22)'); c.drawImage(chestSprite(open ? 1 : 0), px - 2, py - 3); }
export function drawFlag(c, x, y, col, t) { const px = x * TS, py = y * TS, w = ((t * 3) | 0) % 2; r(c, px + 7, py - 10, 2, 26, '#6e4528'); r(c, px + 7, py - 10, 1, 26, '#8a5a3c'); r(c, px + 9, py - 10, 11 + w, 8, col); r(c, px + 9, py - 10, 11 + w, 1, 'rgba(255,255,255,.55)'); r(c, px + 9, py - 3, 11 + w, 1, 'rgba(0,0,0,.25)'); r(c, px + 6, py - 12, 4, 3, '#ffd34d'); }
// moradores do mundo: pingos com roupa própria (usam o mesmo desenho de pixel)
export function drawNpc(c, n, t, st = {}) {
  const look = NPC_LOOK[n.id] || NPC_LOOK.bolota, x = Math.round(n.x * TS + 8), y = Math.round(n.y * TS + 15 - (st.moving ? Math.abs(Math.sin(t * 9 + n.id.length)) * 2 : 0));
  drawPixelPingo(c, x, y, { skin: look.skin, appearance: look.appearance, wear: look.wear }, { t, mood: 'joy', f: st.f || (n.id === 'linus' ? -1 : 1), seed: n.id.length, moving: !!st.moving, phase: t * 9 + n.id.length });
  const b = ((t * 2) | 0) % 2; r(c, x - 2, y - 44 - b, 5, 6, '#ffe36e'); r(c, x - 2, y - 44 - b, 5, 1, '#fff7c4'); r(c, x, y - 42 - b, 1, 3, '#1c1f3a'); r(c, x, y - 38 - b, 1, 1, '#1c1f3a'); // "!"
}

export { DECOS, drawText, drawTextCentered, textWidth };
