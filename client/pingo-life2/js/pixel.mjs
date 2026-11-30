// Ferramentas de pixel art do Mundo do Pingo.
// Tudo aqui trabalha em quadradinhos inteiros: sem suavização, sem meio-tom. Uma "Camada" é uma imagem
// pequena de pixels; "Molde" é uma forma sem cor (retângulo, círculo, linha, polígono) que a Camada pinta
// com sombra e luz de pixel (borda de cima clara, borda de baixo escura) e contorno colorido.
export const SZ = 64; // lado da camada (o Pingo cabe nela com folga para chapéus, asas e auras)

const num = h => { h = String(h); if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; return parseInt(h.slice(1, 7), 16) || 0; };
export function mix(a, b, t) { const A = num(a), B = num(b), f = (s, i) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t); return '#' + [f(16), f(8), f(0)].map(v => v.toString(16).padStart(2, '0')).join(''); }
export const lighten = (c, t) => mix(c, '#ffffff', t), darken = (c, t) => mix(c, '#0a0820', t);
// 4 tons de uma cor + contorno (do mais claro ao mais escuro)
export function ramp(hex) { return { hi: lighten(hex, .55), lt: lighten(hex, .24), md: hex, dk: darken(hex, .26), dd: darken(hex, .5), ol: darken(hex, .68) }; }
const pack = h => { const n = num(h); return (255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16); }; // ABGR (ImageData little-endian)
const unpack = p => '#' + [p & 255, (p >> 8) & 255, (p >> 16) & 255].map(v => v.toString(16).padStart(2, '0')).join('');

/* ───── Molde: forma sem cor ───── */
export class Mold {
  constructor(w = SZ, h = SZ) { this.w = w; this.h = h; this.m = new Uint8Array(w * h); this.mirrorOn = false; }
  px(x, y) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) { this.m[y * this.w + x] = 1; if (this.mirrorOn) { const mx = this.w - 1 - x; this.m[y * this.w + mx] = 1; } } return this; }
  rect(x, y, w, h) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j); return this; }
  disc(cx, cy, r) { return this.ell(cx, cy, r, r); }
  ell(cx, cy, rx, ry) { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry; if (dx * dx + dy * dy <= 1) this.px(x, y); } return this; }
  line(x0, y0, x1, y1, w = 1) { x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0; const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy; for (;;) { if (w <= 1) this.px(x0, y0); else this.rect(x0 - (w >> 1), y0 - (w >> 1), w, w); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } return this; }
  poly(pts) { let y0 = 1e9, y1 = -1e9; for (const [, y] of pts) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); } for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) { const xs = [], cy = y + .5; for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; if ((ay <= cy && by > cy) || (by <= cy && ay > cy)) xs.push(ax + (cy - ay) / (by - ay) * (bx - ax)); } xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) this.px(x, y); } return this; }
  mirror(fn) { this.mirrorOn = true; fn(this); this.mirrorOn = false; return this; }
  and(o) { for (let i = 0; i < this.m.length; i++) this.m[i] = this.m[i] && o.m[i] ? 1 : 0; return this; }
  minus(o) { for (let i = 0; i < this.m.length; i++) if (o.m[i]) this.m[i] = 0; return this; }
  has(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && !!this.m[y * this.w + x]; }
}
export const M = (w, h) => new Mold(w, h);
// forma + o espelho dela (eixo no meio da camada)
function both(m) { const o = new Mold(m.w, m.h); o.m.set(m.m); for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.m[y * m.w + x]) o.m[y * m.w + (m.w - 1 - x)] = 1; return o; }

/* ───── Camada: imagem de pixels ───── */
export class Layer {
  constructor(w = SZ, h = SZ) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); this.mirrorOn = false; }
  set(x, y, hex) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this; const p = pack(hex); this.d[y * this.w + x] = p; if (this.mirrorOn) this.d[y * this.w + (this.w - 1 - x)] = p; return this; }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[y * this.w + x]; }
  rect(x, y, w, h, hex) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, hex); return this; }
  line(x0, y0, x1, y1, hex) { const m = new Mold(this.w, this.h).line(x0, y0, x1, y1); return this.flat(m, hex); }
  mirror(fn) { this.mirrorOn = true; fn(this); this.mirrorOn = false; return this; }
  flat(mold, hex) { if (this.mirrorOn) mold = both(mold); const p = pack(hex); for (let i = 0; i < mold.m.length; i++) if (mold.m[i]) this.d[i] = p; return this; }
  // pinta o molde com luz de pixel: o de cima e da esquerda mais claro, o de baixo e da direita mais escuro
  fill(mold, hex, o = {}) {
    if (this.mirrorOn) mold = both(mold);
    const r = o.ramp || ramp(hex), m = mold.m, W = this.w, H = this.h, at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && m[y * W + x];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) {
      const up = !at(x, y - 1), dn = !at(x, y + 1), lf = !at(x - 1, y), rt = !at(x + 1, y);
      let c = r.md;
      if (o.flat) c = r.md;
      else if (up && !dn) c = r.lt; else if (dn && !up) c = r.dk; else if (lf && !rt && !up) c = r.lt; else if (rt && !lf && !dn) c = r.dk;
      this.d[y * W + x] = pack(c);
    }
    return this;
  }
  // contorno de 1 pixel em volta de tudo que está pintado; a cor sai de cada vizinho (contorno "seletivo")
  outline(o = {}) {
    const W = this.w, H = this.h, d = this.d, out = new Uint32Array(d), solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && (d[y * W + x] >>> 24) > 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!solid(x, y)) {
      let n = null;
      for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) if (solid(x + dx, y + dy)) { n = d[(y + dy) * W + x + dx]; break; }
      if (n === null && o.diag) for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) if (solid(x + dx, y + dy)) { n = d[(y + dy) * W + x + dx]; break; }
      if (n !== null) out[y * W + x] = o.color ? pack(o.color) : pack(darken(unpack(n), o.k ?? .6));
    }
    this.d = out; return this;
  }
  blit(o, dx = 0, dy = 0) { for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) { const p = o.d[y * o.w + x]; if (p >>> 24) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < this.w && Y < this.h) this.d[Y * this.w + X] = p; } } return this; }
  clear() { this.d.fill(0); return this; }
  toCanvas(cv) { cv = cv || document.createElement('canvas'); cv.width = this.w; cv.height = this.h; const c = cv.getContext('2d'), img = c.createImageData(this.w, this.h); new Uint32Array(img.data.buffer).set(this.d); c.putImageData(img, 0, 0); return cv; }
}

/* ───── fonte de pixel 3×5 (letras maiúsculas, números e sinais) ───── */
/* cada letra é 3 colunas × 5 linhas, escritas à mão */
const ROWS = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'], C: ['.##', '#..', '#..', '#..', '.##'], D: ['##.', '#.#', '#.#', '#.#', '##.'], E: ['###', '#..', '##.', '#..', '###'], F: ['###', '#..', '##.', '#..', '#..'],
  G: ['.##', '#..', '#.#', '#.#', '.##'], H: ['#.#', '#.#', '###', '#.#', '#.#'], I: ['###', '.#.', '.#.', '.#.', '###'], J: ['..#', '..#', '..#', '#.#', '.#.'], K: ['#.#', '#.#', '##.', '#.#', '#.#'], L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#.#', '###', '###', '#.#', '#.#'], N: ['##.', '#.#', '#.#', '#.#', '#.#'], O: ['.#.', '#.#', '#.#', '#.#', '.#.'], P: ['##.', '#.#', '##.', '#..', '#..'], Q: ['.#.', '#.#', '#.#', '##.', '.##'], R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['.##', '#..', '.#.', '..#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'], U: ['#.#', '#.#', '#.#', '#.#', '###'], V: ['#.#', '#.#', '#.#', '#.#', '.#.'], W: ['#.#', '#.#', '###', '###', '#.#'], X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'], Z: ['###', '..#', '.#.', '#..', '###'],
  0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'], 3: ['##.', '..#', '.#.', '..#', '##.'], 4: ['#.#', '#.#', '###', '..#', '..#'],
  5: ['###', '#..', '##.', '..#', '##.'], 6: ['.##', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'], 9: ['###', '#.#', '###', '..#', '##.'],
  '.': ['...', '...', '...', '...', '.#.'], ',': ['...', '...', '...', '.#.', '#..'], '!': ['.#.', '.#.', '.#.', '...', '.#.'], '?': ['##.', '..#', '.#.', '...', '.#.'], '-': ['...', '...', '###', '...', '...'],
  ':': ['...', '.#.', '...', '.#.', '...'], '+': ['...', '.#.', '###', '.#.', '...'], '/': ['..#', '..#', '.#.', '#..', '#..'], "'": ['.#.', '.#.', '...', '...', '...'], '(': ['.##', '#..', '#..', '#..', '.##'], ')': ['##.', '..#', '..#', '..#', '##.'],
  '*': ['#.#', '.#.', '###', '.#.', '#.#'], '_': ['...', '...', '...', '...', '###'], '#': ['#.#', '###', '#.#', '###', '#.#'],
};
const ACC = { Á: ['A', 'a'], À: ['A', 'g'], Â: ['A', 'c'], Ã: ['A', 't'], É: ['E', 'a'], Ê: ['E', 'c'], Í: ['I', 'a'], Ó: ['O', 'a'], Ô: ['O', 'c'], Õ: ['O', 't'], Ú: ['U', 'a'], Ü: ['U', 'u'], Ç: ['C', 'k'] };
const MARK = { a: ['..#'], g: ['#..'], c: ['.#.'], t: ['#.#'], u: ['#.#'], k: [] };
const ICON = { '♥': ['.#.#.', '#####', '#####', '.###.', '..#..'], '♪': ['..##', '..#.', '..#.', '##..', '##..'].map(r => r.padEnd(4, '.')), '★': ['..#..', '.###.', '#####', '.###.', '#.#.#'], '…': ['...', '...', '...', '...', '#.#.#'].map(r => r.padEnd(5, '.')) };
export function glyph(ch) {
  const up = ch.toUpperCase();
  if (ICON[ch]) return { rows: ICON[ch], w: ICON[ch][0].length, mark: null };
  if (ACC[up]) { const [b, m] = ACC[up]; return { rows: ROWS[b], w: 3, mark: m }; }
  if (ROWS[up]) return { rows: ROWS[up], w: 3, mark: null };
  return null;
}
export function textWidth(s) { let w = 0; for (const ch of s) { if (ch === ' ') { w += 3; continue; } const g = glyph(ch); w += (g ? g.w : 3) + 1; } return Math.max(0, w - 1); }
// desenha o texto no contexto; (x,y) é o canto de cima à esquerda do texto. Contorno escuro de 1 px em volta.
export function drawText(c, s, x, y, col = '#ffffff', o = {}) {
  s = String(s); x = Math.round(x); y = Math.round(y);
  const cells = []; let cx = 0;
  for (const ch of s) {
    if (ch === ' ') { cx += 3; continue; }
    const g = glyph(ch); if (!g) { cx += 4; continue; }
    g.rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') cells.push([cx + i, j]); });
    if (g.mark === 'k') cells.push([cx + 1, 5]); else if (g.mark) MARK[g.mark].forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') cells.push([cx + i, -1 + j]); });
    cx += g.w + 1;
  }
  if (o.shadow !== false) { c.fillStyle = o.ol || '#171433'; for (const [i, j] of cells) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) c.fillRect(x + i + dx, y + j + dy, 1, 1); }
  c.fillStyle = col; for (const [i, j] of cells) c.fillRect(x + i, y + j, 1, 1);
  return cx - 1;
}
export function drawTextCentered(c, s, cx, y, col, o) { return drawText(c, s, cx - Math.floor(textWidth(String(s)) / 2), y, col, o); }
