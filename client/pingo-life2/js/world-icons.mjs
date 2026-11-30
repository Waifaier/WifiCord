// Ícones em pixel art do Mundo do Pingo: cada item, ferramenta, ovo, pet e prêmio tem o seu desenho (16×16).
// Os desenhos saem de moldes pequenos (um por tipo de coisa) pintados com a cor do item; um contorno escuro é
// acrescentado sozinho. O resultado vira uma imagem pequena (data URL) guardada na memória, então desenhar de novo é de graça.
import { ITEMS, PETS, PET_INFO, EGG, COSM, TOOLS } from '../shared/world.mjs?v=20261213-veiculo2';

import { VEH } from '../shared/city.mjs?v=20261213-veiculo2';
import { drawVehicle } from './city-art.mjs?v=20261213-veiculo2';
const OUT = '#171433', N = 16;
const hx = h => { const s = h.replace('#', ''); const f = s.length === 3 ? s.split('').map(c => c + c).join('') : s; return [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)]; };
const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const lit = (c, t = .35) => toHex(hx(c).map(v => v + (255 - v) * t));
const dim = (c, t = .3) => toHex(hx(c).map(v => v * (1 - t)));
const hsl = (h, s, l) => { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return toHex([f(0) * 255, f(8) * 255, f(4) * 255]); };

class Px {
  constructor() { this.d = new Array(N * N).fill(null); }
  set(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < N && y < N) this.d[y * N + x] = c; return this; }
  get(x, y) { return x < 0 || y < 0 || x >= N || y >= N ? null : this.d[y * N + x]; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  ell(cx, cy, rx, ry, c) { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.02) this.set(x, y, c); return this; }
  line(x0, y0, x1, y1, c) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let i = 0; i <= n; i++) this.set(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), c); return this; }
  pts(c, ...p) { for (let i = 0; i < p.length; i += 2) this.set(p[i], p[i + 1], c); return this; }
  // bola com luz e sombra
  ball(cx, cy, rx, ry, c) { this.ell(cx, cy, rx, ry, c); for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) if (this.get(x, y) === c) { const u = ((x - cx) / rx) + ((y - cy) / ry); if (u > .75) this.set(x, y, dim(c, .22)); else if (u < -.8) this.set(x, y, lit(c, .38)); } return this; }
  url() {
    const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d');
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!this.d[y * N + x]) { const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => this.get(x + dx, y + dy)); if (near) { g.fillStyle = OUT; g.fillRect(x, y, 1, 1); } }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = this.d[y * N + x]; if (c) { g.fillStyle = c; g.fillRect(x, y, 1, 1); } }
    return cv.toDataURL();
  }
}

/* ───── moldes dos itens ───── */
const leaf = (p, x, y) => p.pts('#4fb36a', x, y, x + 1, y, x + 1, y - 1, x + 2, y - 1).pts('#2f8a4a', x, y + 1);
const fruit = (c, o = {}) => p => { p.ball(8, 9, 5, 5, c); p.pts('#7a4a22', 8, 3, 8, 4); leaf(p, 9, 4); p.pts(lit(c, .6), 5, 7, 5, 8); if (o.dots) p.pts(o.dots, 6, 10, 9, 8, 10, 11, 7, 12); };
const rockish = (base, speck) => p => { p.ell(8, 9, 6, 5, base).rect(3, 11, 10, 2, base); p.pts(lit(base, .4), 5, 6, 6, 6, 7, 6, 4, 7).pts(dim(base, .3), 10, 11, 11, 11, 12, 10, 9, 12).line(8, 5, 9, 8, dim(base, .35)); if (speck) p.rect(4, 8, 2, 2, speck).rect(9, 7, 2, 2, speck).rect(7, 11, 2, 2, speck).rect(11, 10, 1, 1, speck); };
const bottle = (c, fill) => p => { p.rect(7, 2, 2, 3, '#b9936a').rect(6, 5, 4, 2, c).rect(4, 7, 8, 7, c); if (fill) p.rect(5, 9, 6, 4, fill); p.pts(lit(c, .7), 5, 8, 5, 9, 5, 10).rect(4, 13, 8, 1, dim(c, .3)); };
const jar = (c, lid) => p => { p.rect(5, 3, 6, 2, lid).rect(4, 5, 8, 8, c).rect(4, 6, 8, 1, lit(c, .35)).rect(5, 8, 6, 4, lit(c, .5)).pts('#fff', 5, 7, 5, 8).rect(4, 12, 8, 1, dim(c, .3)); };
const cup = (c, liquid, steam) => p => { p.rect(4, 6, 8, 7, '#f2efff').rect(12, 7, 2, 3, '#f2efff').rect(13, 8, 1, 1, null).rect(5, 7, 6, 2, liquid).rect(4, 12, 8, 1, '#c8c2e0').rect(5, 6, 6, 1, dim(liquid, .15)); if (steam) p.pts('#ffffffaa', 6, 3, 7, 4, 8, 3, 9, 4); p.pts(c, 5, 10, 6, 10, 7, 10); };
const fishBody = (c, o = {}) => p => {
  const belly = lit(c, .45), back = dim(c, .25); p.ell(7, 8, 5.5, 3.2, c).rect(4, 9, 7, 1, belly).rect(5, 10, 5, 1, belly).line(3, 6, 10, 6, back);
  p.pts(c, 12, 8, 13, 7, 13, 9, 14, 6, 14, 10, 12, 7, 12, 9).pts(back, 14, 7, 14, 9, 13, 8).pts('#fff', 4, 7).pts(OUT, 4, 7);
  p.pts(back, 7, 5, 8, 5, 9, 5, 8, 4).pts(back, 7, 11, 8, 11);
  if (o.stripe) { p.line(8, 5, 8, 11, o.stripe).line(10, 6, 10, 10, o.stripe); }
  if (o.spots) p.pts(o.spots, 6, 7, 8, 9, 9, 7, 6, 9);
  if (o.glow) p.pts(o.glow, 2, 3, 13, 12, 12, 3, 3, 12);
  if (o.stripeH) p.rect(4, 8, 8, 1, o.stripeH);
};

const ITEM_ART = {
  gosma: p => { p.ell(8, 10, 5.5, 4, '#7ad66a'); p.rect(3, 10, 10, 3, '#7ad66a'); p.rect(3, 12, 10, 1, '#4a9a44'); p.pts('#b4f09a', 5, 8, 6, 8, 5, 9); p.pts('#171433', 6, 10, 10, 10); },
  pocao: p => { p.rect(6, 1, 4, 3, '#c8a070'); p.rect(7, 4, 2, 3, '#d8f0f0'); p.ell(8, 10.5, 4.6, 4, '#ff5a7a'); p.rect(4, 10, 9, 3, '#ff5a7a'); p.pts('#ffb0c0', 5, 9, 5, 10, 6, 8); p.rect(4, 12, 9, 1, '#b02a4a'); },
  presa: p => { p.rect(6, 2, 4, 3, '#efe6cf'); p.rect(7, 5, 3, 4, '#efe6cf'); p.rect(7, 9, 2, 3, '#efe6cf'); p.rect(8, 12, 1, 2, '#efe6cf'); p.pts('#fff', 7, 3, 7, 5, 8, 7); p.pts('#b8ac90', 9, 4, 9, 7, 8, 10); },
  essencia: p => { p.ell(8, 10, 4, 4.5, '#9a6aff'); p.rect(7, 3, 2, 4, '#9a6aff'); p.rect(7, 5, 2, 3, '#b898ff'); p.pts('#e6d8ff', 6, 9, 6, 10, 7, 8); p.pts('#fff', 9, 2); },
  nucleo: p => { p.ball(8, 8, 5.5, 5.5, '#8aa0b8'); p.rect(6, 6, 4, 4, '#6ff0b8'); p.rect(7, 7, 2, 2, '#e6fff4'); },
  coroa: p => { p.rect(2, 8, 12, 5, '#ffd34d'); p.rect(2, 12, 12, 1, '#c89a20'); for (const x of [2, 6, 10]) p.rect(x, 4, 3, 4, '#ffd34d'); p.pts('#fff0a0', 3, 5, 7, 5, 11, 5); p.pts('#ff4a6a', 4, 10, 12, 10); p.pts('#4ac8ff', 8, 10); },
  lenha: p => { p.rect(2, 5, 10, 7, '#b9783f').ell(12, 8.5, 2, 3.5, '#e0b27a').pts('#8a5a2a', 12, 8, 13, 8, 12, 9).rect(2, 5, 10, 1, '#d29c60').pts('#7a4a22', 4, 8, 5, 8, 7, 10, 8, 10, 9, 7).rect(2, 11, 10, 1, '#8a5a2a'); },
  tora: p => { p.rect(2, 4, 9, 9, '#9a6a3a').ell(11, 8.5, 3, 4.5, '#d9a86a').ell(11, 8.5, 1.8, 2.8, '#c08a4a').pts('#8a5a2a', 11, 8, 12, 8).rect(2, 4, 9, 1, '#bd8a52').pts('#6a4220', 4, 7, 5, 7, 6, 10, 7, 10, 3, 11).rect(2, 12, 9, 1, '#7a4a22'); },
  tabua: p => { p.rect(2, 3, 12, 3, '#d29c60').rect(2, 7, 12, 3, '#c08a50').rect(2, 11, 12, 3, '#d29c60').rect(2, 3, 12, 1, '#ebbd82').rect(2, 7, 12, 1, '#dcaa72').rect(2, 11, 12, 1, '#ebbd82').pts('#9a6a3a', 4, 4, 5, 4, 9, 8, 10, 8, 6, 12, 7, 12).pts('#7a4a22', 3, 5, 13, 9, 3, 13); },
  pedra: rockish('#9aa3b8'),
  cristal: p => { p.pts('#e8fdff', 8, 2).rect(7, 3, 3, 2, '#bff4ff').rect(6, 5, 5, 3, '#8be9ff').rect(5, 8, 7, 3, '#6bd0e8').rect(6, 11, 5, 2, '#52b0cc').rect(7, 13, 3, 1, '#3a8aa8').rect(9, 5, 2, 6, '#6bd0e8').pts('#fff', 7, 4, 7, 5, 6, 6); p.rect(3, 9, 2, 3, '#8be9ff').rect(3, 12, 2, 1, '#52b0cc').pts('#fff', 3, 9); },
  estrela: p => { p.rect(7, 2, 2, 3, '#ffe36e').rect(6, 5, 4, 2, '#ffe36e').rect(2, 6, 12, 3, '#ffe36e').rect(3, 9, 10, 2, '#ffd34d').rect(4, 11, 3, 3, '#ffd34d').rect(9, 11, 3, 3, '#ffd34d').rect(7, 9, 2, 2, '#ffd34d').pts('#fff6b8', 7, 4, 6, 6, 4, 7, 5, 7).pts('#e0a82e', 11, 9, 10, 11, 11, 12); },
  fruta: fruit('#ff6b8b'),
  maca: fruit('#ff5a5f'),
  cogumelo: p => { p.ell(8, 7, 6, 4.2, '#e8505b').rect(2, 8, 12, 1, '#e8505b').rect(6, 9, 4, 5, '#f4e4c8').rect(6, 9, 1, 5, '#fff8e8').rect(9, 12, 1, 2, '#d8c4a0').pts('#fff', 5, 5, 6, 5, 9, 4, 10, 4, 10, 6, 4, 7, 11, 7).rect(2, 8, 12, 1, '#b83a48'); },
  flor: p => { for (const [x, y] of [[8, 3], [4, 6], [12, 6], [5, 10], [11, 10]]) p.ell(x, y, 2.2, 2.2, '#ffb0e0').pts('#ffd9f2', x - 1, y - 1); p.ell(8, 7, 2, 2, '#ffe36e').pts('#e8b020', 8, 8, 9, 8); p.rect(8, 11, 1, 4, '#3f9a5a').pts('#4fb36a', 6, 13, 7, 12, 10, 12, 11, 13); },
  peixe: fishBody('#6ec9ff'),
  concha: p => { p.ell(8, 10, 6, 4.2, '#ffc9c0').rect(2, 10, 12, 3, '#ffc9c0').rect(7, 12, 2, 2, '#e8a090'); for (const x of [4, 6, 8, 10, 12]) p.line(8, 13, x, 7, '#e89a8c'); p.rect(2, 13, 12, 1, '#e89a8c').pts('#fff', 5, 8, 6, 8); },
  coco: p => { p.ball(8, 8, 6, 6, '#b98a5e'); p.pts('#4a2e14', 6, 7, 10, 7, 8, 10).pts('#d8b88a', 4, 5, 5, 4); p.pts('#7a5a38', 7, 2, 9, 2); },
  perola: p => { p.ball(8, 8, 5, 5, '#f1eeff'); p.pts('#fff', 6, 6, 6, 5, 5, 6).pts('#c8c0f0', 10, 10, 9, 11); },
  cacto: p => { p.rect(6, 3, 4, 11, '#4fb36a').rect(3, 6, 3, 2, '#4fb36a').rect(3, 4, 2, 4, '#4fb36a').rect(10, 8, 3, 2, '#4fb36a').rect(11, 6, 2, 4, '#4fb36a').rect(6, 3, 1, 11, '#7fd98f').rect(9, 4, 1, 10, '#2f8a4a').pts('#fff6c8', 7, 5, 8, 8, 7, 11, 4, 5, 12, 7); p.rect(5, 13, 6, 1, '#d8b070'); },
  osso: p => { p.line(4, 12, 12, 4, '#eadfc8').line(5, 12, 12, 5, '#eadfc8').line(4, 11, 11, 4, '#fff6e0').rect(2, 11, 3, 3, '#eadfc8').rect(11, 2, 3, 3, '#eadfc8').pts(OUT, 3, 13, 12, 3).pts('#cdbf9f', 6, 10, 9, 7, 5, 12); },
  ambar: p => { p.ell(8, 8, 5.5, 5.5, '#ffb13b').ell(8, 8, 3.5, 3.5, '#ffd36a').pts('#fff0b0', 5, 5, 6, 5, 5, 6).pts('#7a4a10', 8, 8, 9, 8, 8, 9, 7, 9).pts('#e08a1a', 11, 10, 10, 11); },
  gelo: p => { p.rect(3, 4, 10, 9, '#bfe9ff').rect(3, 4, 10, 2, '#e8f8ff').rect(3, 4, 2, 9, '#e0f4ff').rect(11, 6, 2, 7, '#8ccfee').rect(3, 12, 10, 1, '#7ac0e0').pts('#fff', 6, 7, 7, 7, 6, 8).line(8, 9, 10, 11, '#9ad4f0'); },
  pinha: p => { p.ell(8, 9, 4.5, 5.5, '#a86f45'); for (let y = 5; y < 14; y += 2) for (let x = 4 + (y % 4 ? 0 : 1); x < 12; x += 2) p.pts('#7a4a28', x, y).pts('#c88a58', x + 1, y); p.rect(7, 2, 2, 3, '#4f7a3a').pts('#6aa04a', 6, 3, 9, 3); },
  bagaazul: p => { p.ball(5, 10, 3.2, 3.2, '#7a8cff').ball(11, 10, 3.2, 3.2, '#7a8cff').ball(8, 6, 3.4, 3.4, '#8a9cff'); p.rect(8, 2, 1, 2, '#4f7a3a').pts('#4fb36a', 9, 2, 10, 3, 11, 3).pts('#c8d0ff', 7, 5, 4, 9, 10, 9); },
  junco: p => { for (const [x, h] of [[4, 11], [7, 13], [10, 10]]) { p.rect(x, 14 - h, 1, h, '#8fb85a').rect(x + 1, 14 - h + 2, 1, h - 2, '#6a9a3a'); p.rect(x - 1, 14 - h - 1, 3, 3, '#8a5a2a').pts('#b9783f', x - 1, 14 - h - 1); } p.rect(3, 14, 9, 1, '#6a9a3a'); },
  lirio: p => { p.ell(8, 12, 7, 2.2, '#4fb36a').pts('#2f8a4a', 3, 12, 12, 12); for (const [x, y, w] of [[8, 5, 2], [5, 8, 2], [11, 8, 2]]) { p.ell(x, y, w, 3, '#ff9bd0').pts('#ffd0e8', x, y - 1); } p.ell(8, 9, 2, 2, '#ffe36e').pts('#ff9bd0', 6, 10, 10, 10); },
  lodo: p => { p.ell(8, 10, 6.5, 3.8, '#7a8a4a').rect(3, 11, 10, 2, '#7a8a4a').pts('#9aaa6a', 5, 8, 6, 8, 10, 9).pts('#5a6a30', 4, 12, 9, 12, 12, 11).ell(7, 6, 1.5, 1.5, '#9aaa6a').pts('#d0e0a0', 6, 5).ell(11, 7, 1, 1, '#9aaa6a'); },
  ferro: rockish('#7a8099', '#c8d0e8'),
  cobre: rockish('#7a8099', '#e0894f'),
  carvao: p => { rockish('#3a3f56')(p); p.pts('#8a90a8', 5, 6, 6, 7, 9, 6, 10, 9); },
  mel: jar('#ffcf3d', '#b9783f'),
  ovo: p => { p.ell(8, 9, 4.6, 5.6, '#fff1d0').rect(5, 10, 7, 3, '#fff1d0').pts('#fff', 6, 6, 6, 7, 7, 5).pts('#e0cfa0', 11, 11, 10, 12, 9, 13).rect(6, 13, 4, 1, '#e0cfa0'); },
  trigo: p => { p.line(8, 14, 8, 4, '#c8a040'); for (let i = 0; i < 4; i++) { p.ell(6, 4 + i * 2.3, 1.2, 1.4, '#f0c95a').ell(10, 5 + i * 2.3, 1.2, 1.4, '#f0c95a'); } p.ell(8, 2, 1.2, 1.6, '#f0c95a').pts('#fff0a8', 6, 4, 10, 5); },
  semente: p => { for (const [x, y] of [[5, 9], [9, 8], [7, 11], [11, 11], [4, 12]]) { p.ell(x, y, 1.6, 1, '#d9b25c').pts('#fff0b0', x - 1, y - 1).pts('#a8842c', x + 1, y + 1); } },
  corda: p => { p.ell(8, 8, 5.5, 5.5, '#d8c08a').ell(8, 8, 2.5, 2.5, null); for (let a = 0; a < 6.3; a += .5) p.pts('#a8905a', 8 + Math.cos(a) * 4, 8 + Math.sin(a) * 4); p.line(12, 12, 14, 14, '#d8c08a').pts('#a8905a', 13, 13); p.pts('#f0e0b8', 5, 5, 6, 4); },
  tijolo: p => { p.rect(2, 4, 12, 4, '#c46a4a').rect(2, 9, 12, 4, '#c46a4a').rect(2, 8, 12, 1, '#e8c0a0').rect(8, 4, 1, 4, '#e8c0a0').rect(5, 9, 1, 4, '#e8c0a0').rect(11, 9, 1, 4, '#e8c0a0').rect(2, 4, 12, 1, '#dc8a68').rect(2, 9, 12, 1, '#dc8a68').rect(2, 7, 12, 1, '#9a4a30').rect(2, 12, 12, 1, '#9a4a30'); },
  barraferro: p => { p.rect(3, 6, 10, 6, '#aeb6cf').rect(2, 8, 12, 4, '#aeb6cf').rect(3, 6, 10, 1, '#e8eefc').rect(2, 8, 1, 4, '#cdd4ea').rect(2, 11, 12, 1, '#7a8099').rect(13, 8, 1, 4, '#8a92ac').pts('#fff', 5, 7, 6, 7); },
  tocha: p => { p.rect(7, 8, 2, 7, '#8a5a2a').rect(7, 8, 1, 7, '#b9783f'); p.ell(8, 5, 3, 4, '#ff7a2a').ell(8, 5.5, 1.8, 2.8, '#ffd34d').pts('#fff6c8', 8, 6, 8, 7).pts('#ff7a2a', 8, 1); },
  pao: p => { p.ell(8, 9, 6.5, 4.5, '#e8b86a').rect(2, 10, 12, 3, '#e8b86a').rect(2, 13, 12, 1, '#b8884a').pts('#fff0c8', 4, 7, 5, 6, 6, 6).line(5, 10, 7, 7, '#b8884a').line(8, 10, 10, 7, '#b8884a').line(11, 10, 12, 8, '#b8884a'); },
  omelete: p => { p.ell(8, 10, 7, 4, '#fff').ell(8, 9, 5.5, 3, '#ffe27a').rect(2, 10, 12, 2, '#ffe27a').rect(2, 9, 5, 1, null).pts('#e8b020', 5, 9, 9, 8, 11, 10).pts('#fff6b8', 6, 8, 7, 8).pts('#4fb36a', 8, 9, 10, 9); },
  torta: p => { p.ell(8, 9, 6.5, 4.5, '#e07a4a').rect(2, 10, 12, 3, '#c85a30').ell(8, 8, 5.5, 3.2, '#f0a060'); for (const x of [5, 8, 11]) p.line(x - 2, 6, x + 2, 11, '#c85a30'); for (const x of [5, 8, 11]) p.line(x + 2, 6, x - 2, 11, '#d8743a'); p.pts('#ff5a5f', 8, 8); },
  sopa: p => { p.rect(2, 8, 12, 5, '#cfd3ec').ell(8, 13, 5, 2, '#cfd3ec').ell(8, 8, 6, 2, '#e8ebff').ell(8, 8, 5, 1.4, '#d98a6a').pts('#ffd0b0', 6, 8, 9, 8).pts('#e8505b', 10, 8); p.pts('#ffffffaa', 6, 4, 7, 5, 6, 6, 10, 3, 9, 4, 10, 5); p.rect(2, 8, 12, 1, '#fff'); },
  suco: p => { p.rect(5, 6, 6, 8, '#f4f0d8').rect(5, 6, 1, 8, '#fff').rect(10, 6, 1, 8, '#d8d4b8').rect(5, 13, 6, 1, '#c8c4a8').rect(5, 7, 6, 1, '#fff').rect(11, 2, 1, 6, '#ff6a8a').rect(9, 2, 3, 1, '#ff6a8a').pts('#e8d8a8', 7, 10, 8, 11); },
  cha: cup('#ffb0d8', '#ffb0d8', true),
  geleia: jar('#8a78ff', '#ff6a8a'),
  garrafa: bottle('#9fe6e0', null),
  cenoura: p => { p.rect(6, 3, 5, 3, '#ff9a3d').pts('#ff9a3d', 6, 6, 7, 6, 8, 6, 9, 6, 10, 6).rect(7, 6, 3, 3, '#ff9a3d').rect(7, 9, 2, 3, '#ff9a3d').rect(7, 12, 1, 2, '#e07a1a'); p.pts('#e07a1a', 7, 5, 9, 4, 8, 8, 9, 10).pts('#ffc080', 6, 3, 6, 4); p.rect(5, 0, 1, 3, '#4fb36a').rect(8, 0, 1, 3, '#4fb36a').rect(11, 0, 1, 3, '#4fb36a').pts('#6fd98a', 5, 0, 8, 0); },
  morango: p => { p.rect(4, 5, 8, 3, '#ff4a6a').rect(5, 8, 6, 3, '#ff4a6a').rect(6, 11, 4, 2, '#e8304f').rect(7, 13, 2, 1, '#e8304f').rect(4, 5, 2, 3, '#ff7a90'); p.pts('#ffe9a0', 6, 7, 9, 7, 7, 9, 10, 9, 8, 11); p.rect(4, 3, 8, 2, '#4fb36a').rect(7, 1, 2, 2, '#4fb36a').pts('#6fd98a', 5, 3, 10, 3); },
  tomate: p => { p.ball(8, 9, 6, 5, '#ff4b3b'); p.rect(5, 4, 6, 2, '#4fb36a').pts('#6fd98a', 6, 4, 9, 4).rect(7, 2, 2, 2, '#4fb36a').pts('#ffa090', 4, 8, 5, 7); },
  abobora: p => { p.ell(8, 10, 7, 4.6, '#ffa030').ell(4.5, 10, 3, 4.4, '#ff9020').ell(11.5, 10, 3, 4.4, '#ff9020').rect(7, 6, 2, 9, '#ffb050').pts('#d87810', 5, 7, 5, 13, 11, 7, 11, 13).rect(7, 3, 2, 3, '#5a7a2a').pts('#4fb36a', 9, 4, 10, 3); p.pts('#ffd090', 3, 8, 4, 7); },
};
for (const k of ['ovo_c', 'ovo_i', 'ovo_r', 'ovo_e', 'ovo_l']) {
  const c = ITEMS[k][1]; ITEM_ART[k] = p => { p.ell(8, 8.5, 5, 6.2, c).rect(4, 10, 9, 3, c).rect(5, 13, 6, 1, dim(c, .25)); p.pts(lit(c, .7), 6, 4, 6, 5, 5, 6, 7, 3); p.pts(dim(c, .3), 9, 7, 10, 8, 7, 10, 10, 11, 5, 11, 11, 5); p.pts(k === 'ovo_c' ? '#fff' : lit(c, .7), 8, 6, 9, 10); if (k === 'ovo_l' || k === 'ovo_e') p.pts('#fff', 2, 2, 14, 4, 1, 9, 14, 13).pts(c, 2, 3, 1, 2, 3, 2); };
}
// peixes (cada um com a sua cara)
const FISH_ART = {
  lambari: fishBody('#9fc8e8', { stripeH: '#e8505b' }), sardinha: fishBody('#b8c8d8', { stripeH: '#6a8ab0' }), tilapia: fishBody('#c9a98a', { spots: '#8a6a4a' }), carpa: fishBody('#e8933a', { spots: '#fff3d6' }),
  bagre: p => { fishBody('#8a8f73')(p); p.pts('#6a6f55', 2, 8, 2, 9, 3, 10, 1, 8, 3, 6); p.pts('#d8d8c0', 4, 9, 5, 9); }, truta: fishBody('#d98fa0', { spots: '#7a2a4a' }), atum: fishBody('#4a6fb8', { stripe: '#8ab0e8' }),
  salmao: fishBody('#ff9a8a', { stripeH: '#ffc8bc' }), peixeareia: fishBody('#e8d098', { spots: '#b89860' }), peixegelo: fishBody('#bfe9ff', { glow: '#fff' }), peixecristal: fishBody('#8be9ff', { glow: '#fff', spots: '#fff' }), peixedourado: fishBody('#ffd34d', { glow: '#fff', stripe: '#ffb000' }),
  lula: p => { p.ell(8, 5, 4, 4, '#e8a0c8').pts('#fff', 6, 4, 10, 4).pts(OUT, 6, 5, 10, 5).pts('#c870a0', 8, 1, 8, 2); for (const x of [4, 6, 8, 10, 12]) p.line(x, 9, x + (x < 8 ? -1 : x > 8 ? 1 : 0), 14, '#e8a0c8'); p.pts('#c870a0', 6, 11, 10, 11); },
  enguia: p => { for (let i = 0; i < 14; i++) p.ell(1 + i, 8 + Math.sin(i * .7) * 3, 1.6, 1.6, i % 2 ? '#7a8a4a' : '#8a9a5a'); p.pts('#c8d890', 12, 7, 13, 7).pts('#fff', 13, 6).pts(OUT, 13, 6); p.pts('#4a5a2a', 3, 10, 5, 8); },
  arraia: p => { p.rect(7, 3, 2, 2, '#e8c8a8').rect(5, 5, 6, 2, '#d8a888').rect(2, 7, 12, 2, '#c08a68').rect(4, 9, 8, 2, '#d8a888').rect(6, 11, 4, 1, '#e8c8a8').line(8, 11, 8, 15, '#a06a48').pts('#fff', 6, 7, 10, 7).pts(OUT, 6, 8, 10, 8); },
};
const FISH_COOKED = p => { p.ell(8, 11, 7, 3, '#f4f0ff').ell(8, 11, 5.8, 2.2, '#e0dcf0'); p.ell(7, 9, 5, 2.6, '#c8803a').rect(3, 10, 8, 1, '#e8a860').pts('#ffd090', 5, 8, 6, 8).pts('#8a5020', 6, 9, 8, 9, 10, 8).pts('#c8803a', 12, 8, 13, 7, 13, 9).pts(OUT, 4, 8).pts('#ffb347', 11, 7, 11, 9).pts('#4fb36a', 9, 10, 10, 10); };
ITEM_ART.peixeassado = FISH_COOKED;
Object.assign(ITEM_ART, FISH_ART);

/* ───── ferramentas (a cor da cabeça muda com o nível) ───── */
const TIER_COL = [null, '#c08a50', '#9aa3b8', '#d6dcec', '#8be9ff'];
const toolArt = (id, tier = 1) => p => {
  const h = TIER_COL[tier] || '#c08a50', hi = lit(h, .45), lo = dim(h, .3), wood = '#8a5a2a', wl = '#b9783f';
  if (id === 'espada') { p.line(7, 9, 13, 3, h).line(8, 9, 14, 3, h).line(6, 9, 12, 3, hi).pts(hi, 13, 2, 14, 2).pts(lo, 8, 10, 14, 4); p.line(4, 8, 8, 12, '#d8b04a').line(5, 8, 9, 12, '#b88a2a'); p.line(5, 11, 2, 14, wood).line(6, 11, 3, 14, wl).pts('#d8b04a', 1, 15, 2, 15); }
  else if (id === 'machado') { p.line(4, 14, 11, 4, wood).line(5, 14, 12, 4, wl); p.rect(8, 2, 5, 4, h).rect(11, 3, 3, 6, h).rect(8, 2, 5, 1, hi).rect(12, 8, 2, 1, lo).pts(hi, 13, 4, 13, 5); }
  else if (id === 'picareta') { p.line(3, 14, 11, 5, wood).line(4, 14, 12, 5, wl); p.rect(3, 2, 10, 2, h).pts(h, 2, 3, 13, 3, 2, 4, 13, 4, 1, 5, 14, 5).rect(3, 2, 10, 1, hi).pts(lo, 4, 3, 11, 3).pts(h, 7, 4, 8, 4, 6, 3); }
  else if (id === 'vara') { p.line(2, 14, 12, 2, wood).line(3, 14, 13, 2, wl); p.line(13, 2, 14, 11, '#e8e8f4'); p.pts('#ff5a5f', 14, 12).pts('#fff', 14, 13).ell(8, 8, .1, .1, null); p.rect(7, 7, 2, 2, h).pts(hi, 7, 7); }
  else if (id === 'foice') { p.line(3, 14, 9, 7, wood).line(4, 14, 10, 7, wl); p.ell(9.5, 5.5, 5, 3.6, h).ell(9.5, 6.8, 3.8, 2.4, null).rect(2, 8, 7, 4, null); p.line(5, 3, 12, 3, hi).line(11, 3, 14, 7, h).pts(lo, 13, 6, 14, 7); p.rect(8, 6, 2, 2, wood); }
  else if (id === 'regador') { p.rect(3, 6, 8, 7, h).rect(3, 6, 8, 1, hi).rect(3, 12, 8, 1, lo).line(11, 8, 14, 4, h).line(11, 9, 14, 5, h).rect(13, 2, 3, 3, h).pts(hi, 13, 2).pts('#6ec9ff', 15, 6, 14, 7, 15, 8).line(3, 7, 2, 11, lo); p.rect(5, 3, 4, 1, lo).pts(lo, 4, 4, 9, 4, 4, 5, 9, 5); }
};

/* ───── pets: carinhas, uma para cada ───── */
const critter = (c, o = {}) => p => {
  const ear = o.ear || 'round', inner = o.inner || lit(c, .5), muzzle = o.muzzle || lit(c, .55);
  if (o.wings) { p.rect(0, 5, 3, 5, o.wings).rect(13, 5, 3, 5, o.wings).pts(lit(o.wings, .4), 1, 6, 14, 6); }
  if (ear === 'round') { p.ell(4, 4, 2.3, 2.3, c).ell(12, 4, 2.3, 2.3, c).ell(4, 4, 1, 1, inner).ell(12, 4, 1, 1, inner); }
  else if (ear === 'point') { p.rect(3, 2, 3, 4, c).rect(10, 2, 3, 4, c).pts(c, 3, 1, 12, 1).rect(4, 3, 1, 3, inner).rect(11, 3, 1, 3, inner); }
  else if (ear === 'long') { p.rect(4, 0, 3, 7, c).rect(9, 0, 3, 7, c).rect(5, 1, 1, 5, inner).rect(10, 1, 1, 5, inner); }
  if (o.horn) { p.rect(7, 0, 2, 4, o.horn).pts(lit(o.horn, .5), 7, 0, 7, 1).pts(dim(o.horn, .3), 8, 2, 8, 3); }
  if (o.hornsSide) { p.rect(3, 1, 2, 4, o.hornsSide).rect(11, 1, 2, 4, o.hornsSide).pts(lit(o.hornsSide, .5), 3, 1, 11, 1); }
  p.ell(8, 9, 6.2, 5.6, c).rect(3, 10, 10, 3, c);
  p.ball(8, 9, 6.2, 5.6, c);
  if (o.stripes) { p.pts(o.stripes, 3, 7, 4, 8, 12, 7, 11, 8, 8, 4, 8, 5, 7, 4, 9, 4); }
  if (o.patch) { p.ell(4.5, 8, 1.8, 2.2, o.patch).ell(11.5, 8, 1.8, 2.2, o.patch); }
  p.ell(8, 11.2, 3.2, 2.4, muzzle);
  const eyeC = o.eye || OUT; if (o.bigEyes) { p.rect(3, 6, 4, 4, '#fff').rect(9, 6, 4, 4, '#fff').rect(4, 7, 2, 2, eyeC).rect(10, 7, 2, 2, eyeC).pts('#fff', 4, 7, 10, 7); } else { p.rect(4, 7, 2, 3, eyeC).rect(10, 7, 2, 3, eyeC).pts('#fff', 4, 7, 10, 7); }
  p.rect(7, 10, 2, 1, o.nose || '#e8505b'); p.pts(OUT, 7, 12, 8, 12);
  if (o.whisk) p.pts(lit(c, .7), 1, 10, 2, 11, 14, 10, 13, 11);
  if (o.fang) p.pts('#fff', 6, 12, 9, 12);
  if (o.crown) p.rect(5, 2, 6, 2, '#ffd34d').pts('#ffd34d', 5, 1, 8, 0, 10, 1).pts('#ff5a5f', 8, 3);
  if (o.cheek) p.pts(o.cheek, 3, 10, 12, 10);
};
const PET_ART = {
  pintinho: p => { p.ball(8, 9, 5.8, 5.4, '#ffe27a'); p.pts('#ffe27a', 8, 3, 9, 2, 7, 2); p.rect(4, 7, 2, 2, OUT).rect(10, 7, 2, 2, OUT).pts('#fff', 4, 7, 10, 7).rect(7, 9, 3, 2, '#ff9a2a').pts('#ff7a1a', 8, 11).rect(2, 9, 2, 3, '#ffcf4a').rect(12, 9, 2, 3, '#ffcf4a').rect(6, 14, 1, 1, '#ff9a2a').rect(10, 14, 1, 1, '#ff9a2a').pts('#ffb0a0', 4, 10, 11, 10); },
  passarinho: p => { p.ball(8, 9, 5.8, 5, '#7fd8ff'); p.rect(5, 11, 6, 2, '#e8f8ff').pts('#7fd8ff', 7, 3, 8, 2, 9, 3).rect(4, 7, 2, 2, OUT).rect(10, 7, 2, 2, OUT).pts('#fff', 4, 7, 10, 7).rect(7, 9, 2, 2, '#ffb13b').rect(1, 8, 3, 3, '#4aa8e0').rect(12, 8, 3, 3, '#4aa8e0').pts('#ffb13b', 6, 14, 10, 14); },
  joaninha: p => { p.rect(5, 1, 1, 3, OUT).rect(10, 1, 1, 3, OUT).ell(8, 4, 3.4, 2.4, '#2a2438').pts('#fff', 6, 4, 10, 4); p.ball(8, 10, 6.4, 5.2, '#ff5a5f'); p.rect(8, 6, 1, 9, OUT).rect(4, 8, 3, 3, OUT).rect(10, 8, 3, 3, OUT).rect(5, 12, 2, 2, OUT).rect(10, 12, 2, 2, OUT).pts('#ff9a9f', 5, 8, 11, 8); },
  sapinho: p => { p.ball(8, 10, 6.6, 4.8, '#6fd27a'); p.ell(4, 5, 2.8, 2.8, '#6fd27a').ell(12, 5, 2.8, 2.8, '#6fd27a').ell(4, 5, 1.8, 1.8, '#fff').ell(12, 5, 1.8, 1.8, '#fff').rect(4, 5, 2, 2, OUT).rect(11, 5, 2, 2, OUT); p.rect(4, 11, 8, 1, '#2f8a4a').rect(3, 8, 2, 2, '#ff9bb0').rect(12, 8, 2, 2, '#ff9bb0').pts('#a8f0b0', 6, 8, 9, 8); },
  tartaruga: p => { p.ell(8, 9, 6.6, 4.6, '#58b94f').ell(8, 8, 5.4, 3.4, '#6fd06a').rect(7, 5, 2, 8, '#3f8a38').rect(4, 8, 8, 1, '#3f8a38').pts('#9af090', 5, 6, 10, 6); p.rect(1, 9, 3, 4, '#c8d070').rect(12, 9, 3, 4, '#c8d070').rect(6, 12, 4, 3, '#c8d070').rect(6, 2, 4, 4, '#c8d070').pts(OUT, 7, 3, 9, 3).rect(5, 13, 2, 2, '#c8d070').rect(9, 13, 2, 2, '#c8d070'); },
  gatinho: critter('#f0c58a', { ear: 'point', inner: '#ffb0b8', whisk: true, stripes: '#c8884a', muzzle: '#fff3e0' }),
  coelhinho: critter('#f4f0f0', { ear: 'long', inner: '#ffb0c8', muzzle: '#fff', cheek: '#ffc0d0' }),
  raposinha: critter('#ff9a4a', { ear: 'point', inner: '#2a2438', muzzle: '#fff3e0', patch: '#fff3e0' }),
  lobinho: critter('#9aa3b8', { ear: 'point', inner: '#e8eef8', muzzle: '#e8eef8', nose: '#2a2438', fang: true, eye: '#ffd34d' }),
  ursinho: critter('#b07a4a', { ear: 'round', muzzle: '#e0b080', nose: '#2a2438' }),
  panda: critter('#f4f4f4', { ear: 'round', inner: '#1a1a22', muzzle: '#fff', patch: '#1a1a22', nose: '#1a1a22', eye: '#fff', bigEyes: false }),
  coruja: p => { p.rect(2, 1, 3, 3, '#a07a55').rect(11, 1, 3, 3, '#a07a55'); p.ball(8, 9, 6.2, 6, '#a07a55'); p.ell(8, 12, 3.5, 2.6, '#e0c8a0'); p.ell(5, 7, 2.8, 2.8, '#ffe9a0').ell(11, 7, 2.8, 2.8, '#ffe9a0').rect(5, 7, 2, 2, OUT).rect(10, 7, 2, 2, OUT).pts('#fff', 5, 7, 10, 7).rect(7, 9, 2, 2, '#ff9a2a').pts('#7a5a38', 4, 12, 11, 12, 6, 13, 9, 13); },
  tigre: critter('#ffb13b', { ear: 'round', inner: '#fff3e0', muzzle: '#fff3e0', stripes: '#2a2438', whisk: true, nose: '#e8505b' }),
  unicornio: critter('#ffb0f0', { ear: 'point', inner: '#fff', horn: '#ffe36e', muzzle: '#ffe0f8', cheek: '#ff7ac0' }),
  dragaozinho: critter('#7a4dff', { ear: 'round', hornsSide: '#ffe36e', muzzle: '#c8a8ff', wings: '#5a2de0', eye: '#ffe36e', nose: '#2a2438' }),
  dragaorei: critter('#e8505b', { ear: 'point', inner: '#ffd34d', hornsSide: '#ffd34d', muzzle: '#ffb0a0', wings: '#b8303c', eye: '#ffe36e', crown: true, fang: true, nose: '#2a2438' }),
  fenix: p => { p.rect(0, 5, 3, 6, '#ff7a2a').rect(13, 5, 3, 6, '#ff7a2a').pts('#ffd34d', 0, 6, 15, 6, 1, 8, 14, 8); p.rect(7, 0, 2, 3, '#ffd34d').pts('#ff7a2a', 6, 1, 9, 1, 5, 2, 10, 2); p.ball(8, 9, 5.4, 5.4, '#ffb13b'); p.ell(8, 12, 3, 2, '#ffd34d'); p.rect(5, 7, 2, 2, OUT).rect(10, 7, 2, 2, OUT).pts('#fff', 5, 7, 10, 7).rect(7, 9, 2, 2, '#e8505b').pts('#ff5a2a', 6, 14, 9, 14, 8, 15); },
  golem: p => { p.rect(3, 3, 10, 10, '#8be9ff').rect(3, 3, 10, 2, '#cff6ff').rect(3, 3, 2, 10, '#bff0ff').rect(11, 5, 2, 8, '#52b0cc').rect(3, 12, 10, 1, '#3a8aa8').rect(1, 7, 2, 5, '#6bd0e8').rect(13, 7, 2, 5, '#6bd0e8').rect(4, 7, 3, 2, OUT).rect(9, 7, 3, 2, OUT).pts('#fff', 4, 7, 9, 7).pts('#3a8aa8', 6, 10, 7, 10, 8, 10, 9, 10).pts('#fff', 5, 4, 6, 4, 11, 11); p.pts('#e8fdff', 7, 1, 8, 2, 8, 1).rect(7, 2, 2, 1, '#bff4ff'); },
  espirito: p => { p.ell(8, 8, 5.4, 6, '#c9b8ff').rect(3, 9, 10, 5, '#c9b8ff').pts(null, 5, 14, 8, 14, 11, 14); p.ell(8, 8, 3.8, 4.4, '#e8e0ff').rect(5, 7, 2, 3, '#4a3a8a').rect(10, 7, 2, 3, '#4a3a8a').pts('#fff', 5, 7, 10, 7).rect(7, 11, 2, 1, '#8a78d8'); for (const [x, y] of [[1, 3], [14, 2], [2, 12], [14, 11], [8, 0]]) p.pts('#fff', x, y).pts('#ffe9f8', x - 1, y, x + 1, y, x, y - 1, x, y + 1); },
};

/* ───── adereços e atributos, bolota, bilhete ───── */
const COSM_ART = {
  palha: p => { p.ell(8, 10, 7, 2.6, '#e8c870').ell(8, 7, 3.8, 3.8, '#f0d488').rect(4, 9, 8, 1, '#c8501a').rect(4, 10, 8, 1, '#e08a3a').pts('#c8a050', 3, 11, 5, 12, 8, 12, 11, 12, 13, 11); },
  laco: p => { p.ell(4.5, 8, 3.4, 3.4, '#ff6fa3').ell(11.5, 8, 3.4, 3.4, '#ff6fa3').rect(7, 6, 2, 5, '#e8407a').ell(8, 8, 1.6, 1.6, '#ff9ac0').pts('#ffc0d8', 3, 6, 11, 6).rect(5, 11, 2, 3, '#ff6fa3').rect(9, 11, 2, 3, '#ff6fa3'); },
  oculos: p => { p.rect(1, 6, 6, 5, '#2a2438').rect(9, 6, 6, 5, '#2a2438').rect(7, 7, 2, 1, '#2a2438').pts('#6a8aff', 2, 7, 3, 7, 10, 7, 11, 7).pts('#fff', 2, 7, 10, 7).rect(1, 6, 1, 2, '#2a2438').pts('#2a2438', 0, 7, 15, 7); },
  flores: p => { for (const [x, y, c] of [[3, 9, '#ffb0e0'], [6, 6, '#ffe36e'], [10, 6, '#ff9bd0'], [13, 9, '#b0e0ff'], [8, 10, '#ffd0f0']]) { p.ell(x, y, 2, 2, c).pts('#ffe36e', x, y); } for (let x = 1; x < 15; x += 2) p.pts('#4fb36a', x, 12 - (x > 4 && x < 12 ? 2 : 0) + 1); },
  capa: p => { p.rect(5, 2, 6, 2, '#ffe36e').pts('#ffe36e', 4, 3, 11, 3); p.rect(4, 4, 8, 3, '#e8505b').rect(3, 7, 10, 3, '#e8505b').rect(2, 10, 12, 4, '#c8303c').rect(4, 4, 1, 10, '#ff7a80').rect(11, 6, 1, 8, '#a02030').pts('#ffd34d', 7, 4, 8, 4).pts('#8a2030', 5, 13, 8, 13, 11, 13); },
  coroa: p => { p.rect(2, 8, 12, 5, '#ffd34d').rect(2, 8, 12, 1, '#ffe98a').rect(2, 12, 12, 1, '#c89a20').rect(2, 4, 2, 4, '#ffd34d').rect(7, 2, 2, 6, '#ffd34d').rect(12, 4, 2, 4, '#ffd34d').pts('#fff6b8', 2, 4, 7, 2, 12, 4).pts('#ff5a5f', 4, 10).pts('#6ec9ff', 8, 10).pts('#ff5a5f', 11, 10).pts('#fff', 5, 3, 10, 3); },
  aura: p => { p.ell(8, 8, 6.6, 6.6, '#c9b8ff').ell(8, 8, 4.4, 4.4, null); p.ell(8, 8, 6.6, 6.6, null); for (let a = 0; a < 6.28; a += .35) p.pts(a % 1 < .5 ? '#c9b8ff' : '#fff', 8 + Math.cos(a) * 6, 8 + Math.sin(a) * 6); for (const [x, y] of [[8, 2], [14, 8], [8, 14], [2, 8]]) p.pts('#ffe9f8', x, y); p.pts('#ffd34d', 8, 7, 7, 8, 9, 8, 8, 9, 8, 8); },
};
const ATTR_ART = {
  vento: p => { p.rect(4, 8, 8, 5, '#6ec9ff').rect(2, 12, 11, 2, '#4a9fd0').rect(4, 8, 8, 1, '#a8e0ff').rect(10, 4, 3, 5, '#6ec9ff'); p.pts('#fff', 2, 3, 3, 3, 4, 3).pts('#fff', 1, 6, 2, 6, 3, 6, 4, 6).pts('#c8f0ff', 5, 1, 6, 1); p.rect(12, 8, 2, 4, '#fff').pts('#fff', 12, 5, 13, 5); },
  sorte: p => { for (const [x, y] of [[5, 5], [11, 5], [5, 10], [11, 10]]) { p.ell(x, y, 2.8, 2.8, '#4fb36a'); p.pts('#8ae8a0', x - 1, y - 1); } p.rect(7, 7, 2, 2, '#2f8a4a').line(8, 10, 10, 15, '#2f8a4a'); },
};
const EXTRA_ART = {
  bolota: p => { p.ell(8, 10, 5, 4.6, '#c8864a').rect(3, 10, 10, 2, '#c8864a'); p.rect(3, 3, 10, 4, '#7a4a28').rect(3, 3, 10, 1, '#a8683a').pts('#5a3418', 4, 5, 6, 5, 8, 5, 10, 5, 12, 5).rect(7, 1, 2, 3, '#5a3418').pts('#e8a870', 5, 9, 5, 10); p.pts('#8a5a2a', 9, 12, 10, 12, 11, 11); },
  wfna: p => { p.rect(1, 4, 14, 8, '#ffd34d').rect(1, 4, 14, 1, '#fff0a0').rect(1, 11, 14, 1, '#c89a20').rect(5, 4, 1, 8, '#c89a20').pts(null, 5, 6, 5, 8, 5, 10); p.pts('#fff', 3, 6, 4, 7, 3, 8).pts('#8a5a10', 8, 6, 10, 6, 12, 6, 8, 8, 9, 8, 11, 8, 8, 10, 10, 10, 12, 10); p.pts('#fff', 2, 2, 14, 3, 13, 13, 1, 13); },
};

/* ───── interface pública ───── */
const cache = new Map();
const memo = (key, fn) => { let u = cache.get(key); if (!u) { try { const p = new Px(); fn(p); u = p.url(); } catch { u = ''; } cache.set(key, u); } return u; };
const memoCv = (key, w, h, fn) => { let u = cache.get(key); if (!u) { try { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d')); u = cv.toDataURL(); } catch { u = ''; } cache.set(key, u); } return u; };
const generic = col => p => { p.ball(8, 8, 5, 5, col || '#9aa3b8'); };

// ovos das raridades novas (Cidade Aurora): cada um com o seu desenho
const eggBase = (p, c) => { p.ell(8, 8.5, 5, 6.2, c).rect(4, 10, 9, 3, c).rect(5, 13, 6, 1, dim(c, .25)); p.pts(lit(c, .7), 6, 4, 6, 5, 5, 6, 7, 3); p.pts(dim(c, .3), 9, 7, 10, 8, 7, 10, 10, 11, 5, 11, 11, 5); };
const EGG_NEW = {
  mi: (p, c) => { eggBase(p, c); for (const y of [5, 8, 11]) p.pts(lit(c, .75), 5 + (y % 3), y, 6 + (y % 3), y, 7 + (y % 3), y, 8 + (y % 3), y, 9 + (y % 3), y); p.pts('#fff', 11, 3, 12, 2, 12, 4, 13, 3); },
  ce: (p, c) => { eggBase(p, c); p.pts('#fff', 8, 4, 6, 7, 10, 8, 8, 11, 5, 10, 11, 5).pts(lit(c, .9), 7, 7, 9, 7, 8, 6, 8, 8); p.pts('#fff', 2, 2, 14, 3, 1, 8, 14, 12); },
  di: (p, c) => { eggBase(p, c); for (let a = 0; a < 6.28; a += .4) p.pts('#fff6c0', 8 + Math.cos(a) * 7.2, 7.5 + Math.sin(a) * 7.2); p.pts('#fff', 7, 4, 8, 4, 8, 3, 6, 5, 9, 6); },
  co: (p, c) => { eggBase(p, c); for (let t = 0; t < 7; t++) p.pts(lit(c, .8), 8 + Math.cos(t * .9) * (1 + t * .55), 8 + Math.sin(t * .9) * (1 + t * .5)); p.pts('#fff', 4, 5, 11, 4, 10, 11, 5, 11, 8, 2); },
  an: (p, c) => { eggBase(p, c); p.pts('#ffd34d', 5, 13, 7, 13, 9, 13, 11, 13, 6, 12, 8, 12, 10, 12, 7, 11, 9, 11).pts('#fff0a0', 8, 12, 8, 11, 7, 13, 9, 13).pts('#ff5a2a', 4, 12, 12, 12, 8, 10); },
  pr: (p, c) => { eggBase(p, c); p.line(8, 3, 6, 6, '#fff').line(6, 6, 9, 8, '#fff').line(9, 8, 7, 12, '#fff').pts('#ffe6a0', 7, 7, 8, 9, 8, 10); p.pts('#ff9a3d', 3, 8, 13, 9, 4, 4, 12, 5); },
  se: (p, c) => { eggBase(p, c); const rb = ['#ff5a5f', '#ffb13b', '#ffe36e', '#6ff0b8', '#5fb0ff', '#c78bff']; rb.forEach((col, i) => { const y = 3 + i * 2; for (let x = 4; x <= 12; x++) if (((x - 8) / 5) ** 2 + ((y - 8.5) / 6.2) ** 2 <= .92) p.pts(col, x, y); }); p.pts('#fff', 7, 3, 6, 4, 11, 3); },
};
// ícone de veículo na mochila: o próprio desenho do veículo, pequeno
const vehIcon = id => memoCv('v:' + id, 34, 26, c => { const v = VEH[id]; if (v) drawVehicle(c, v, 17, 22, 1, false, 0, id); });
export const itemIcon = id => (id.startsWith('veh_') && VEH[id.slice(4)] ? vehIcon(id.slice(4)) : memo('i:' + id, ITEM_ART[id] || (EGG_NEW[id.slice(4)] && id.startsWith('ovo_') ? p => EGG_NEW[id.slice(4)](p, ITEMS[id]?.[1] || '#fff') : generic(ITEMS[id]?.[1]))));
export const toolIcon = (id, tier = 1) => memo(`t:${id}:${tier}`, toolArt(id, tier));
export const eggIcon = r => itemIcon('ovo_' + r);
export const cosIcon = id => memo('c:' + id, COSM_ART[id] || generic('#ffd34d'));
export const attrIcon = id => memo('a:' + id, ATTR_ART[id] || generic('#6ff0b8'));
export const miscIcon = id => memo('m:' + id, EXTRA_ART[id] || generic('#fff'));
// pets: v = 0 normal, 1 dourado (brilho e estrelinhas douradas), 2 arco-íris (cores girando e estrelinhas)
export const petIcon = (id, v = 0) => memo(`p:${id}:${v}`, p => {
  (PET_ART[id] || critter(PETS[id]?.[1] || '#aaa'))(p);
  if (v === 1) { for (let i = 0; i < p.d.length; i++) if (p.d[i]) p.d[i] = toHex(hx(p.d[i]).map((c, k) => k === 2 ? c * .55 : Math.min(255, c * 1.05 + 22))); p.pts('#fff6b8', 1, 1, 14, 2, 15, 12, 0, 13).pts('#ffd34d', 2, 1, 0, 1, 1, 0, 1, 2); }
  else if (v === 2) { for (let i = 0; i < p.d.length; i++) if (p.d[i]) { const [r, g, b] = hx(p.d[i]), y = (i / N | 0), h = (y * 24 + (i % N) * 8) % 360, lum = (r + g + b) / 3 / 255; p.d[i] = hsl(h, 80, 30 + lum * 45); } p.pts('#fff', 1, 1, 14, 2, 15, 12, 0, 13).pts(hsl(200, 90, 75), 2, 1, 0, 1, 1, 0, 1, 2).pts(hsl(320, 90, 75), 14, 3, 15, 13, 0, 12); }
});
export const prizeIcon = pz => pz.k === 'item' ? itemIcon(pz.id) : pz.k === 'pet' ? petIcon(pz.id, 0) : pz.k === 'cos' ? cosIcon(pz.id) : pz.k === 'attr' ? attrIcon(pz.id) : pz.k === 'wfna' ? miscIcon('wfna') : miscIcon('bolota');
export const img = (src, cls = 'ico', alt = '') => `<img class="${cls}" src="${src}" alt="${alt}" width="16" height="16" draggable="false">`;
export const itemImg = (id, cls = 'ico') => img(itemIcon(id), cls);
export const petImg = (id, v = 0, cls = 'ico') => img(petIcon(id, v), cls);
