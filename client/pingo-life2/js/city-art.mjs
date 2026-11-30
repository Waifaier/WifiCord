// Mundo do Pingo — arte da Cidade Aurora: prédios, terrenos, plantas, veículos, piscinas e decorações novas.
// Tudo em pixels inteiros (sem suavização), no mesmo estilo do resto do mundo.
import { mix, lighten, darken, drawText, textWidth } from './pixel.mjs?v=20261118-pixel1';

const OL = '#1c1f3a';
const cache = new Map();
const hash = (a, b = 0, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function mk(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; return [cv, c]; }
const R = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
// contorno de 1 pixel em volta de tudo que foi desenhado
function outline(cv, col = OL) {
  const c = cv.getContext('2d'), w = cv.width, h = cv.height, d = c.getImageData(0, 0, w, h), o = new Uint8ClampedArray(d.data), n = parseInt(col.slice(1), 16);
  const a = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d.data[(y * w + x) * 4 + 3]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a(x, y) < 128 && (a(x - 1, y) > 128 || a(x + 1, y) > 128 || a(x, y - 1) > 128 || a(x, y + 1) > 128)) { const i = (y * w + x) * 4; o[i] = n >> 16; o[i + 1] = (n >> 8) & 255; o[i + 2] = n & 255; o[i + 3] = 255; }
  c.putImageData(new ImageData(o, w, h), 0, 0); return cv;
}
export function spr(key, w, h, fn, ol = true) { let s = cache.get(key); if (!s) { const [cv, c] = mk(w, h); fn(c, w, h); if (ol) outline(cv); s = cv; cache.set(key, s); } return s; }
const disc = (c, cx, cy, r, col) => { c.fillStyle = col; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * .4) c.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1); };
const ell = (c, cx, cy, rx, ry, col) => { c.fillStyle = col; for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1.05) c.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1); };
const tri = (c, x0, y0, x1, y1, x2, y2, col) => { c.fillStyle = col; const ys = [y0, y1, y2], top = Math.min(...ys), bot = Math.max(...ys), P = [[x0, y0], [x1, y1], [x2, y2]]; for (let y = top; y <= bot; y++) { const xs = []; for (let i = 0; i < 3; i++) { const [ax, ay] = P[i], [bx, by] = P[(i + 1) % 3]; if ((ay <= y && by > y) || (by <= y && ay > y)) xs.push(ax + (y - ay) / (by - ay) * (bx - ax)); } if (xs.length >= 2) { const a = Math.min(...xs), b = Math.max(...xs); c.fillRect(Math.round(a), y, Math.max(1, Math.round(b - a)), 1); } } };

/* ═════════ prédios ═════════ */
const BW = 96, BH = 128, BODY = 80;
function rooftop(c, b, y) {
  const m = BW / 2, a = b.acc;
  switch (b.icon) {
    case 'cross': R(c, m - 4, y - 18, 8, 18, '#e8505b'); R(c, m - 9, y - 13, 18, 8, '#e8505b'); R(c, m - 3, y - 17, 6, 16, '#fff'); R(c, m - 8, y - 12, 16, 6, '#fff'); R(c, m - 2, y - 16, 4, 14, '#e8505b'); R(c, m - 7, y - 11, 14, 4, '#e8505b'); break;
    case 'coin': disc(c, m, y - 10, 11, '#ffd34d'); disc(c, m, y - 10, 8, '#f0b020'); R(c, m - 1, y - 16, 2, 12, '#ffe58a'); R(c, m - 4, y - 12, 8, 2, '#ffe58a'); break;
    case 'mail': R(c, m - 12, y - 16, 24, 15, '#fff'); R(c, m - 12, y - 16, 24, 2, '#c24b4b'); tri(c, m - 12, y - 16, m + 12, y - 16, m, y - 6, '#e8e8f0'); break;
    case 'book': R(c, m - 14, y - 14, 13, 13, '#c24b4b'); R(c, m + 1, y - 14, 13, 13, '#4e6bff'); R(c, m - 1, y - 14, 2, 13, '#222'); R(c, m - 12, y - 12, 9, 2, '#fff'); R(c, m + 3, y - 12, 9, 2, '#fff'); break;
    case 'star': tri(c, m, y - 22, m - 8, y - 4, m + 8, y - 4, '#ffd34d'); tri(c, m - 12, y - 14, m + 12, y - 14, m, y, '#ffd34d'); break;
    case 'fire': tri(c, m, y - 24, m - 9, y - 2, m + 9, y - 2, '#ff8a2a'); tri(c, m, y - 15, m - 5, y - 2, m + 5, y - 2, '#ffe27a'); break;
    case 'badge': tri(c, m - 11, y - 18, m + 11, y - 18, m, y - 2, '#d8dcf0'); R(c, m - 11, y - 20, 22, 4, '#d8dcf0'); R(c, m - 3, y - 14, 6, 6, '#2f3a6b'); break;
    case 'mask': disc(c, m - 7, y - 11, 8, '#ffd34d'); disc(c, m + 7, y - 11, 8, '#e8c8ff'); R(c, m - 10, y - 14, 4, 3, OL); R(c, m + 5, y - 14, 4, 3, OL); R(c, m - 9, y - 8, 6, 2, OL); R(c, m + 4, y - 8, 6, 2, OL); break;
    case 'cam': R(c, m - 13, y - 16, 26, 14, '#2a2a3a'); R(c, m - 13, y - 16, 26, 3, '#6a6a80'); disc(c, m, y - 9, 5, '#9fd0ff'); disc(c, m, y - 9, 2, '#fff'); R(c, m + 8, y - 14, 3, 2, '#ff5a5f'); break;
    case 'wrench': R(c, m - 12, y - 4, 24, 4, '#c8ccd8'); R(c, m - 3, y - 20, 6, 18, '#c8ccd8'); disc(c, m, y - 20, 6, '#c8ccd8'); R(c, m - 2, y - 26, 4, 7, b.roof); break;
    case 'bus': R(c, m - 16, y - 18, 32, 16, '#ffd34d'); R(c, m - 14, y - 15, 28, 6, '#9fd0ff'); R(c, m - 16, y - 7, 32, 2, '#c8a020'); disc(c, m - 9, y - 1, 3, OL); disc(c, m + 9, y - 1, 3, OL); break;
    case 'hammer': R(c, m - 2, y - 20, 4, 18, '#8a5a3c'); R(c, m - 11, y - 24, 22, 8, '#c8ccd8'); R(c, m - 11, y - 24, 22, 2, '#fff'); break;
    case 'flask': R(c, m - 3, y - 22, 6, 10, '#e8f4ff'); tri(c, m - 3, y - 12, m + 3, y - 12, m + 10, y - 1, '#e8f4ff'); tri(c, m - 3, y - 12, m - 10, y - 1, m + 3, y - 12, '#e8f4ff'); R(c, m - 9, y - 4, 18, 3, '#7a4dff'); disc(c, m - 2, y - 7, 2, '#c8a0ff'); break;
    case 'flower': for (let k = 0; k < 6; k++) disc(c, m + Math.cos(k * 1.047) * 7, y - 12 + Math.sin(k * 1.047) * 7, 4, '#ff8fb8'); disc(c, m, y - 12, 4, '#ffd34d'); R(c, m - 1, y - 6, 2, 6, '#3fae5a'); break;
    case 'car': R(c, m - 16, y - 8, 32, 7, b.acc); tri(c, m - 9, y - 8, m + 9, y - 8, m + 5, y - 16, '#9fd0ff'); R(c, m - 7, y - 15, 14, 7, '#9fd0ff'); disc(c, m - 10, y - 1, 3, OL); disc(c, m + 10, y - 1, 3, OL); break;
    case 'bread': ell(c, m, y - 8, 14, 7, '#e8b86a'); for (const x of [-7, 0, 7]) R(c, m + x - 1, y - 14, 2, 8, '#c8904a'); break;
    case 'dish': ell(c, m, y - 6, 15, 5, '#f4f4ff'); ell(c, m, y - 8, 10, 4, '#ffb454'); R(c, m - 1, y - 20, 2, 8, '#d8d8e0'); break;
    case 'bed': R(c, m - 15, y - 9, 30, 7, '#f4f4ff'); R(c, m - 15, y - 14, 8, 6, '#ffd34d'); R(c, m - 15, y - 2, 3, 3, '#8a5a3c'); R(c, m + 12, y - 2, 3, 3, '#8a5a3c'); break;
    default: disc(c, m, y - 10, 8, a);
  }
}
// retângulos das janelas (para acender à noite)
export const winRects = b => { const o = [], ys = [BH - BODY + 28, BH - BODY + 52]; for (const y of ys) for (const x of [8, 28, 60, 80]) if (!(y > BH - 34 && x > 28 && x < 70)) o.push({ x, y, w: 10, h: 12 }); return o; };
export function buildingSprite(b) {
  return spr('bld-' + b.id, BW, BH, c => {
    const wall = b.wall, y0 = BH - BODY;
    R(c, 0, y0, BW, BODY, wall); for (let y = y0 + 8; y < BH - 6; y += 8) R(c, 0, y, BW, 1, darken(wall, .1));
    for (let y = y0, row = 0; y < BH - 6; y += 8, row++) for (let x = (row % 2) * 6; x < BW; x += 12) R(c, x, y, 1, 8, darken(wall, .06));
    R(c, 0, y0, 3, BODY, lighten(wall, .2)); R(c, BW - 4, y0, 4, BODY, darken(wall, .22)); R(c, 0, BH - 6, BW, 6, '#7a8094'); R(c, 0, BH - 6, BW, 1, '#a8aec0');
    R(c, -2, y0 - 10, BW + 4, 10, b.roof); R(c, -2, y0 - 10, BW + 4, 2, lighten(b.roof, .25)); R(c, -2, y0 - 2, BW + 4, 2, darken(b.roof, .3));
    for (let x = 2; x < BW; x += 10) R(c, x, y0 - 14, 6, 4, darken(b.roof, .15));
    rooftop(c, b, y0 - 10);
    // placa com o nome
    const nm = b.name.length > 17 ? b.name.slice(0, 17) : b.name, tw = Math.min(88, textWidth(nm) + 8), sx = Math.round((BW - tw) / 2);
    R(c, sx, y0 + 5, tw, 14, darken(b.roof, .3)); R(c, sx + 1, y0 + 6, tw - 2, 12, lighten(b.roof, .08)); drawText(c, nm, sx + 4, y0 + 9, '#ffffff', { shadow: false });
    // janelas
    for (const w of winRects(b)) { R(c, w.x - 1, w.y - 1, w.w + 2, w.h + 2, darken(wall, .45)); R(c, w.x, w.y, w.w, w.h, '#a9defa'); R(c, w.x, w.y, w.w, 2, '#e6f6ff'); R(c, w.x + (w.w >> 1), w.y, 1, w.h, darken(wall, .45)); R(c, w.x, w.y + 6, w.w, 1, darken(wall, .45)); }
    // porta com toldo listrado
    const dx = 36, dw = 24, dh = 30, dy = BH - 6 - dh;
    R(c, dx - 2, dy - 2, dw + 4, dh + 2, darken(wall, .5)); R(c, dx, dy, dw, dh, mix(b.roof, '#5a3a22', .5)); R(c, dx + 3, dy + 4, dw - 6, 9, '#a9defa'); R(c, dx + (dw >> 1), dy + 4, 1, 26, darken(b.roof, .5)); R(c, dx + dw - 5, dy + 16, 2, 2, '#ffd54a');
    for (let i = 0; i < 8; i++) R(c, dx - 5 + i * 4, dy - 9, 4, 8, i % 2 ? '#ffffff' : b.acc === '#ffffff' ? b.roof : b.acc);
    R(c, dx - 5, dy - 2, 34, 2, darken(b.roof, .4));
    R(c, dx - 8, BH - 4, dw + 16, 4, '#b6b9c8');
  });
}
// brilho amarelo nas janelas à noite (algumas apagadas)
export function lightWindows(c, b, px, py, night, t) {
  if (night < .15) return; const y0 = BH - BODY; c.save(); c.globalAlpha = Math.min(.9, night * 1.2);
  winRects(b).forEach((w, i) => { if (hash(i, b.x, b.y) < .72) { c.fillStyle = '#ffe9a0'; c.fillRect(px + w.x, py + w.y, w.w, w.h); c.fillStyle = '#ffd05a'; c.fillRect(px + w.x, py + w.y + 6, w.w, 1); } });
  c.restore(); void y0; void t;
}
export const BUILDING_SPRITE = { w: BW, h: BH };

/* ═════════ terrenos e plantas ═════════ */
const FENCE = '#b88a50';
export function drawLotGround(c, lx, ly, owner, mine, now) {
  const x = lx * 16, y = ly * 16, w = 96, h = 80;
  R(c, x - 2, y - 2, w + 4, h + 4, '#6b8a3a'); R(c, x, y, w, h, '#7a5a38');
  for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) { const bx = x + i * 32 + 2, by = y + 16 + j * 32 + 2; R(c, bx, by, 28, 28, '#5a3e28'); R(c, bx, by, 28, 2, '#6d4c32'); for (let k = 0; k < 3; k++) R(c, bx + 3, by + 6 + k * 8, 22, 1, '#47301f'); }
  R(c, x - 2, y - 2, w + 4, 3, FENCE); R(c, x - 2, y + h - 1, w + 4, 3, FENCE); R(c, x - 2, y - 2, 3, h + 4, FENCE); R(c, x + w - 1, y - 2, 3, h + 4, FENCE);
  for (let i = 0; i <= w; i += 12) { R(c, x + i - 1, y - 5, 3, 6, '#9a6e38'); R(c, x + i - 1, y + h - 3, 3, 6, '#9a6e38'); }
  // placa
  const nm = owner ? owner.slice(0, 10) : 'À venda', col = owner ? (mine ? '#ffe36e' : '#ffffff') : '#7fe8a0';
  R(c, x + 2, y - 3, 1, 5, '#6b4f3a'); R(c, x + 6, y + 1, textWidth(nm) + 8, 11, '#5e3d22'); R(c, x + 7, y + 2, textWidth(nm) + 6, 9, owner ? '#3a2a1a' : '#1f5a38'); drawText(c, nm, x + 10, y + 4, col, { shadow: false }); void now;
}
// planta no canteiro: frac 0..1; pronta = ripe
export function drawCrop(c, x, y, col, frac, ripe, now, seed = 0) {
  const cx = Math.round(x + 14), by = Math.round(y + 26), st = Math.max(1, Math.round(2 + frac * 10)), sway = ripe ? Math.round(Math.sin(now * 3 + seed) * 1) : 0;
  for (const dx of [-8, 0, 8]) {
    const h = st + (dx === 0 ? 2 : 0); R(c, cx + dx, by - h, 2, h, '#3f9a45'); R(c, cx + dx - 2, by - h + 2, 2, 2, '#58b95a'); R(c, cx + dx + 2, by - h + 4, 2, 2, '#58b95a');
    if (frac > .55) { const r = ripe ? 4 : 2; R(c, cx + dx - r / 2 + sway, by - h - r, r + 1, r + 1, col); if (ripe) R(c, cx + dx - 1 + sway, by - h - r, 1, 1, lighten(col, .6)); }
  }
}

/* ═════════ veículos ═════════ */
const spin = (c, x, y, r, now, col = '#2a2d3a') => { disc(c, x, y, r, col); disc(c, x, y, Math.max(1, r - 2), '#9aa0b4'); const a = now * 14; c.fillStyle = col; c.fillRect(Math.round(x + Math.cos(a) * (r - 2)), Math.round(y + Math.sin(a) * (r - 2)), 1, 1); };
// desenha o veículo com o pingo em (x,y) (pés); f = lado; devolve o quanto o pingo sobe (para sentar em cima)
export function drawVehicle(c, v, x, y, f, moving, now, id = '') {
  x = Math.round(x); y = Math.round(y); const s = v.shape, col = v.col, col2 = v.col2, bob = moving ? Math.round(Math.sin(now * 18) * .6) : 0; let lift = 0;
  c.save(); c.translate(x, y); c.scale(f < 0 ? -1 : 1, 1); c.imageSmoothingEnabled = false;
  if (v.rainbow) { for (let i = 0; i < 6; i++) { c.globalAlpha = .55 - i * .07; R(c, -20 - i * 4, -4 + ((i + now * 8 | 0) % 2), 4, 3, ['#ff5a5f', '#ffb13b', '#ffe36e', '#6ff0b8', '#5fb0ff', '#a58bff'][i]); } c.globalAlpha = 1; }
  if (s === 'cloud') { const fl = Math.round(Math.sin(now * 3) * 2); lift = 8 + fl; ell(c, 0, -lift + 2, 18, 6, 'rgba(0,0,0,.18)'); ell(c, 0, -lift + 4, 16, 6, col); ell(c, -9, -lift + 2, 8, 6, col); ell(c, 9, -lift + 2, 8, 6, col); ell(c, 0, -lift - 1, 10, 5, lighten(col, .3)); ell(c, 0, -lift + 7, 13, 3, col2); }
  else if (s === 'scooter') { lift = 6; R(c, -12, -3 + bob, 24, 3, col); R(c, 8, -16, 2, 14, col2); R(c, 5, -17, 8, 2, col2); spin(c, -11, -3, 3, now); spin(c, 11, -3, 3, now); }
  else if (s === 'soap') { lift = 5; R(c, -13, -6 + bob, 26, 4, col); R(c, -13, -6, 26, 1, lighten(col, .3)); R(c, 8, -9, 6, 4, col2); spin(c, -9, -3, 3, now); spin(c, 9, -3, 3, now); }
  else if (s === 'bike') { lift = 9; spin(c, -11, -6, 6, now); spin(c, 11, -6, 6, now); R(c, -11, -6 + bob, 22, 1, col); R(c, -2, -14, 1, 9, col); R(c, 4, -14, 1, 8, col); R(c, -5, -14, 8, 2, col2); R(c, 9, -18, 4, 2, col2); R(c, 10, -18, 1, 12, col); }
  else if (s === 'kart') { lift = 6; R(c, -16, -9 + bob, 32, 5, col); R(c, -16, -9, 32, 1, lighten(col, .35)); R(c, 8, -13, 8, 4, col2); R(c, -14, -13, 6, 4, col2); spin(c, -11, -4, 4, now); spin(c, 11, -4, 4, now); if (v.shine) disc(c, 0, -10, 1, '#fff'); }
  else if (s === 'buggy') { lift = 9; R(c, -17, -12 + bob, 34, 6, col); R(c, -14, -22, 2, 10, col2); R(c, 12, -22, 2, 10, col2); R(c, -14, -23, 28, 2, col2); R(c, 12, -15, 6, 3, '#ffe36e'); spin(c, -12, -5, 5, now); spin(c, 12, -5, 5, now); }
  else if (s === 'moto') { lift = 10; spin(c, -11, -6, 6, now); spin(c, 11, -6, 6, now); R(c, -10, -13 + bob, 21, 5, col); R(c, -3, -15, 8, 3, col2); R(c, 8, -19, 3, 7, col2); R(c, 6, -20, 7, 2, '#ddd'); }
  else if (s === 'car' || s === 'sport') { const lo = s === 'sport'; lift = lo ? 8 : 10; R(c, -19, -9 + bob, 38, 7, col); R(c, -19, -9, 38, 1, lighten(col, .4)); R(c, -19, -3, 38, 2, col2); R(c, -9, -15 + bob, 16, 7, lighten(col, .1)); R(c, -7, -14 + bob, 12, 5, '#a9defa'); R(c, 15, -8, 4, 2, '#ffe36e'); R(c, -20, -7, 2, 3, '#ff5a5f'); spin(c, -12, -3, 4, now); spin(c, 12, -3, 4, now); if (lo) R(c, -19, -11, 6, 2, col2); if (v.shine) { c.globalAlpha = .6 + Math.sin(now * 5) * .3; R(c, -6 + ((now * 20) % 20 | 0), -9, 2, 6, '#fff'); c.globalAlpha = 1; } }
  else if (s === 'wagon') { R(c, 4, -14 + bob, 26, 10, col); R(c, 4, -14, 26, 2, lighten(col, .3)); R(c, 6, -20, 22, 6, col2); R(c, 8, -22, 18, 2, '#e8c872'); spin(c, 10, -4, 5, now); spin(c, 26, -4, 5, now); R(c, -6, -9, 10, 2, col2); }
  else if (s === 'barrow') { R(c, 6, -13 + bob, 16, 8, col); R(c, 6, -13, 16, 2, lighten(col, .3)); R(c, 0, -9, 7, 2, col2); R(c, -6, -14, 8, 2, col2); spin(c, 22, -4, 4, now); R(c, 8, -17, 4, 4, '#ff6b8b'); R(c, 13, -17, 4, 4, '#f0c95a'); }
  c.restore(); void id; return v.kind === 'cart' ? 0 : lift;
}

/* ═════════ piscinas ═════════ */
export function drawPool(c, r, now) {
  const x = r.x * 16, y = r.y * 16, w = r.w * 16, h = r.h * 16, st = r.style;
  const stone = '#b6b9c8', stoneD = '#8f95a8', water = st === 3 ? '#3f9a8a' : '#43b4f0', water2 = st === 3 ? '#5fb8a0' : '#7fd8ff';
  if (st === 2) { ell(c, x + w / 2, y + h / 2, w / 2, h / 2, stoneD); ell(c, x + w / 2, y + h / 2 - 1, w / 2 - 1, h / 2 - 2, stone); ell(c, x + w / 2, y + h / 2, w / 2 - 5, h / 2 - 5, water); }
  else if (st === 3) { ell(c, x + w / 2, y + h / 2 + 1, w / 2, h / 2, '#5a6a4a'); ell(c, x + w / 2, y + h / 2, w / 2 - 3, h / 2 - 3, water); for (const [px, py] of [[.15, .3], [.85, .6], [.3, .9], [.7, .1]]) ell(c, x + w * px, y + h * py, 5, 3, '#8f95a8'); }
  else { R(c, x, y, w, h, stoneD); R(c, x, y, w, h - 2, stone); R(c, x + 4, y + 4, w - 8, h - 9, water); R(c, x + 4, y + 4, w - 8, 3, darken(water, .12)); for (let i = x + 8; i < x + w - 8; i += 12) R(c, i, y + 8, 1, h - 16, 'rgba(255,255,255,.18)'); }
  // ondas
  c.save(); c.beginPath(); if (st === 2 || st === 3) c.ellipse(x + w / 2, y + h / 2, w / 2 - 6, h / 2 - 6, 0, 0, 7); else c.rect(x + 5, y + 7, w - 10, h - 14); c.clip();
  for (let i = 0; i < 8; i++) { const wx = x + 6 + ((i * 23 + now * (10 + i)) % (w - 12)), wy = y + 8 + ((i * 17) % Math.max(6, h - 16)); R(c, wx, wy, 5, 1, water2); R(c, wx + 2, wy + 1, 3, 1, '#e6f8ff'); }
  c.restore();
  if (st === 1 || st === 4 || st === 5) { R(c, x + w - 9, y + 3, 2, 10, '#d8dcf0'); R(c, x + w - 5, y + 3, 2, 10, '#d8dcf0'); R(c, x + w - 9, y + 3, 6, 2, '#d8dcf0'); }
  if (st === 4) { R(c, x - 6, y + 4, 22, 3, '#c24b4b'); R(c, x - 6, y + 7, 4, 8, '#6b4f3a'); R(c, x - 4, y + 2, 20, 1, '#ff8a8a'); }
  if (st === 5) { R(c, x + 4, y - 8, w - 8, 10, '#8a8f9c'); for (let i = 0; i < 6; i++) R(c, x + 8 + i * ((w - 20) / 5), y - 9 + (i % 2) * 2, 8, 5, '#a0a6b4'); for (const fx of [.25, .5, .75]) for (let k = 0; k < 8; k++) R(c, x + w * fx + (k % 2), y + 2 + ((k * 5 + now * 20) % 14), 2, 3, '#e6f8ff'); R(c, x - 14, y + h - 12, 12, 8, '#e8d8a0'); R(c, x + w + 2, y + h - 12, 12, 8, '#ffb0c8'); }
  if (st === 3) { disc(c, x + w * .3, y + h * .45, 3, '#4fb35a'); disc(c, x + w * .62, y + h * .6, 3, '#4fb35a'); R(c, x + w * .62 - 1, y + h * .6 - 4, 2, 2, '#ff8fb8'); }
}
export const inPool = (r, px, py) => { if (!r) return false; const x = px / 16, y = py / 16; if (r.style === 2 || r.style === 3) { const dx = (x - (r.x + r.w / 2)) / (r.w / 2 - .5), dy = (y - (r.y + r.h / 2)) / (r.h / 2 - .5); return dx * dx + dy * dy <= 1; } return x > r.x + .3 && x < r.x + r.w - .3 && y > r.y + .45 && y < r.y + r.h - .45; };
// pingo nadando: ondas em volta e a água cobrindo as pernas
export function drawSwim(c, x, y, now, front) {
  x = Math.round(x); y = Math.round(y);
  if (!front) { c.save(); c.globalAlpha = .6; for (let i = 0; i < 2; i++) { const k = (now * 1.4 + i * .5) % 1; c.strokeStyle = '#e6f8ff'; c.lineWidth = 1; c.beginPath(); c.ellipse(x, y - 2, 10 + k * 12, 3 + k * 4, 0, 0, 7); c.globalAlpha = .55 * (1 - k); c.stroke(); } c.restore(); return; }
  c.save(); c.globalAlpha = .55; R(c, x - 11, y - 9, 22, 10, '#43b4f0'); c.globalAlpha = .9; R(c, x - 11, y - 9, 22, 1, '#e6f8ff'); c.restore();
}

/* ═════════ decorações novas (sprites com a base em y) ═════════ */
const D = {
  roseiral: [26, 18, c => { for (const [x, col] of [[3, '#ff5a8a'], [9, '#ff8fb8'], [15, '#e8505b'], [21, '#ffd0e0']]) { disc(c, x + 1, 12, 5, '#3f9a45'); R(c, x, 5, 3, 3, col); R(c, x - 1, 8, 5, 1, col); } }],
  poco: [24, 28, c => { R(c, 3, 14, 18, 12, '#9aa0b4'); R(c, 3, 14, 18, 2, '#c6ccdc'); R(c, 6, 15, 12, 3, '#2a5a8a'); for (let i = 0; i < 3; i++) R(c, 4, 18 + i * 3, 16, 1, '#7a8094'); R(c, 3, 2, 2, 12, '#8a5a3c'); R(c, 19, 2, 2, 12, '#8a5a3c'); tri(c, 1, 5, 23, 5, 12, -1, '#c24b4b'); R(c, 11, 6, 1, 8, '#ddd'); R(c, 10, 14, 3, 2, '#8a5a3c'); }],
  casinha: [26, 24, c => { R(c, 3, 10, 20, 13, '#c46a4a'); tri(c, 1, 10, 25, 10, 13, 0, '#8a3a2a'); ell(c, 13, 18, 4, 5, '#3a2a22'); R(c, 4, 22, 18, 1, '#8a4a2a'); R(c, 1, 22, 5, 2, '#ddd'); }],
  hortinha: [28, 18, c => { R(c, 1, 8, 26, 9, '#5a3e28'); for (let i = 0; i < 4; i++) { R(c, 4 + i * 6, 3, 2, 6, '#3f9a45'); disc(c, 5 + i * 6, 3, 2, ['#ff4b3b', '#ffa030', '#7fe07a', '#ff9a3d'][i]); } R(c, 0, 7, 28, 2, '#b88a50'); }],
  bandeirinhas: [34, 18, c => { c.strokeStyle = '#6b4f3a'; c.beginPath(); c.moveTo(0, 3); c.quadraticCurveTo(17, 10, 34, 3); c.stroke(); ['#ff5a5f', '#ffe36e', '#6ff0b8', '#5fb0ff', '#c78bff', '#ff8fb8'].forEach((col, i) => { const x = 3 + i * 5.5, y = 4 + Math.sin((i / 5) * Math.PI) * 5; tri(c, x, y, x + 4, y, x + 2, y + 6, col); }); }],
  carrinhoflor: [26, 22, c => { R(c, 3, 10, 18, 8, '#c24b4b'); R(c, 3, 10, 18, 2, '#e2706e'); disc(c, 6, 20, 3, '#444'); disc(c, 18, 20, 3, '#444'); R(c, 20, 8, 6, 2, '#8a5a3c'); for (const [x, col] of [[6, '#ff8fb8'], [11, '#ffd54a'], [16, '#fff'], [9, '#b9a0ff'], [14, '#ff5a5f']]) { R(c, x, 5, 3, 3, col); R(c, x + 1, 7, 1, 4, '#3f9a45'); } }],
  cactovaso: [16, 26, c => { R(c, 3, 16, 10, 9, '#c46a4a'); R(c, 2, 15, 12, 3, '#d98a6a'); R(c, 6, 4, 5, 12, '#4fb36a'); R(c, 2, 8, 4, 2, '#4fb36a'); R(c, 2, 6, 2, 4, '#4fb36a'); R(c, 11, 10, 4, 2, '#4fb36a'); R(c, 13, 8, 2, 4, '#4fb36a'); R(c, 8, 2, 2, 2, '#ff8fb8'); }],
  piquenique: [36, 24, c => { R(c, 3, 8, 30, 4, '#c88a50'); R(c, 3, 8, 30, 1, '#e8b070'); R(c, 6, 12, 3, 10, '#8a5a3c'); R(c, 27, 12, 3, 10, '#8a5a3c'); R(c, 1, 14, 34, 3, '#d29c60'); R(c, 1, 21, 34, 2, '#d29c60'); R(c, 5, 5, 6, 3, '#e8505b'); R(c, 20, 4, 5, 4, '#ffd34d'); }],
  churrasqueira: [28, 26, c => { R(c, 3, 10, 22, 8, '#6a6f86'); R(c, 4, 11, 20, 3, '#ff8a2a'); R(c, 6, 11, 16, 1, '#ffe27a'); R(c, 5, 18, 2, 7, '#4a4f6a'); R(c, 21, 18, 2, 7, '#4a4f6a'); R(c, 3, 9, 22, 1, '#9aa0b4'); R(c, 9, 4, 2, 5, '#c8ccd8'); R(c, 16, 3, 2, 6, '#c8ccd8'); }],
  rede: [38, 22, c => { R(c, 2, 2, 3, 20, '#8a5a3c'); R(c, 33, 2, 3, 20, '#8a5a3c'); c.fillStyle = '#e8c872'; for (let x = 4; x < 34; x++) c.fillRect(x, 8 + Math.round(Math.sin(((x - 4) / 30) * Math.PI) * 7), 1, 3); R(c, 8, 14, 22, 1, '#c8a050'); }],
  fogueira: [24, 22, c => { for (const [x, y, a] of [[3, 17, 1], [13, 17, -1], [8, 19, 0]]) R(c, x, y, 9, 3, '#6b4528'); tri(c, 12, 1, 5, 17, 19, 17, '#ff8a2a'); tri(c, 12, 7, 8, 17, 16, 17, '#ffe27a'); R(c, 4, 20, 16, 2, '#6a6f86'); }],
  tenda: [34, 26, c => { tri(c, 17, 1, 1, 24, 33, 24, '#ff8a2a'); tri(c, 17, 1, 11, 24, 23, 24, '#ffb454'); tri(c, 17, 11, 13, 24, 21, 24, '#3a2a22'); R(c, 16, 0, 2, 3, '#8a5a3c'); }],
  guardasol: [34, 32, c => { R(c, 15, 6, 2, 24, '#c8ccd8'); tri(c, 17, 0, 1, 12, 33, 12, '#ff5a5f'); tri(c, 17, 0, 9, 12, 25, 12, '#fff'); R(c, 3, 22, 8, 3, '#e8b070'); R(c, 3, 25, 1, 5, '#8a5a3c'); R(c, 10, 25, 1, 5, '#8a5a3c'); R(c, 23, 22, 8, 3, '#e8b070'); R(c, 23, 25, 1, 5, '#8a5a3c'); R(c, 30, 25, 1, 5, '#8a5a3c'); }],
  arcoflores: [36, 38, c => { R(c, 3, 8, 4, 30, '#8a5a3c'); R(c, 29, 8, 4, 30, '#8a5a3c'); for (let x = 3; x <= 29; x += 4) { const y = 4 + Math.abs(x - 16) / 4; R(c, x, y, 5, 5, '#3f9a45'); } for (const [x, y, col] of [[5, 12, '#ff8fb8'], [30, 14, '#ffd54a'], [10, 6, '#fff'], [23, 5, '#b9a0ff'], [16, 3, '#ff5a5f'], [6, 24, '#ffd54a'], [29, 26, '#ff8fb8']]) { R(c, x, y, 3, 3, col); } }],
  laguinho: [34, 22, c => { ell(c, 17, 13, 16, 8, '#8f95a8'); ell(c, 17, 13, 14, 6, '#43b4f0'); ell(c, 14, 12, 3, 2, '#fff'); R(c, 13, 8, 4, 3, '#ffd34d'); R(c, 11, 9, 3, 2, '#ff8a2a'); R(c, 24, 14, 5, 3, '#ffe27a'); R(c, 28, 13, 2, 2, '#ff8a2a'); disc(c, 8, 14, 2, '#4fb35a'); }],
  camaelastica: [34, 24, c => { ell(c, 17, 8, 15, 5, '#2a2f55'); ell(c, 17, 8, 12, 3, '#4aa8e6'); for (const x of [4, 12, 21, 29]) R(c, x, 10, 2, 12, '#c8ccd8'); R(c, 3, 22, 28, 1, '#9aa0b4'); }],
  escorregador: [30, 32, c => { R(c, 2, 4, 3, 28, '#e8505b'); R(c, 2, 4, 10, 3, '#e8505b'); for (let i = 0; i < 6; i++) R(c, 3, 10 + i * 4, 8, 1, '#ffd34d'); c.fillStyle = '#4aa8e6'; for (let i = 0; i < 18; i++) c.fillRect(11 + i, 6 + Math.round(i * i / 14), 3, 3); }],
  estatua: [22, 34, c => { R(c, 3, 26, 16, 7, '#9aa0b4'); R(c, 3, 26, 16, 1, '#c6ccdc'); ell(c, 11, 17, 6, 8, '#c8ccd8'); disc(c, 11, 8, 6, '#dfe3f0'); R(c, 8, 7, 2, 2, '#4a4f6a'); R(c, 13, 7, 2, 2, '#4a4f6a'); R(c, 10, 2, 3, 3, '#ffd34d'); }],
  catavento: [24, 40, c => { R(c, 11, 10, 2, 30, '#8a5a3c'); disc(c, 12, 10, 2, '#ffd34d'); c.fillStyle = '#e8505b'; tri(c, 12, 10, 2, 4, 2, 16, '#e8505b'); tri(c, 12, 10, 22, 4, 22, 16, '#ffffff'); tri(c, 12, 10, 6, 0, 18, 0, '#4aa8e6'); }],
  topiaria: [22, 32, c => { R(c, 8, 22, 6, 8, '#8a5a3c'); disc(c, 11, 18, 7, '#3f9a45'); disc(c, 11, 8, 5, '#4fb35a'); disc(c, 6, 4, 2, '#4fb35a'); disc(c, 16, 4, 2, '#4fb35a'); R(c, 9, 7, 1, 1, '#222'); R(c, 13, 7, 1, 1, '#222'); }],
  gazebo: [50, 50, c => { tri(c, 25, 0, 1, 18, 49, 18, '#e8505b'); tri(c, 25, 0, 13, 18, 37, 18, '#ffb0b8'); for (const x of [4, 23, 44]) R(c, x, 18, 3, 28, '#f4f4ff'); R(c, 2, 44, 46, 5, '#c8a870'); R(c, 2, 44, 46, 1, '#e8c890'); R(c, 4, 30, 42, 2, '#f4f4ff'); }],
  estufa: [44, 34, c => { R(c, 2, 12, 40, 20, 'rgba(180,230,255,.55)'); tri(c, 22, 0, 2, 12, 42, 12, 'rgba(200,240,255,.7)'); R(c, 2, 12, 1, 20, '#9aa0b4'); R(c, 42, 12, 1, 20, '#9aa0b4'); R(c, 22, 0, 1, 32, '#9aa0b4'); R(c, 2, 31, 40, 2, '#9aa0b4'); for (const [x, col] of [[8, '#ff8fb8'], [16, '#ffd54a'], [28, '#b9a0ff'], [35, '#ff5a5f']]) { R(c, x, 24, 2, 7, '#3f9a45'); R(c, x - 1, 22, 4, 3, col); } }],
  telescopio: [30, 36, c => { R(c, 14, 22, 2, 12, '#6b4f3a'); R(c, 8, 33, 14, 2, '#6b4f3a'); R(c, 4, 12, 22, 7, '#4a4f6a'); R(c, 4, 12, 22, 2, '#8a90b0'); R(c, 24, 10, 5, 10, '#9aa0b4'); R(c, 6, 14, 14, 1, '#ffd34d'); }],
};
export const hasDecoArt = id => !!D[id];
export function drawDecoNew(c, id, x, gy) { const d = D[id]; if (!d) return false; const [w, h, fn] = d; c.drawImage(spr('dx-' + id, w, h, fn), Math.round(x), Math.round(gy - h)); return true; }
export const DECO_SIZE = id => (D[id] ? [D[id][0], D[id][1]] : [16, 16]);

/* ═════════ varanda, caminho e luzinhas da casa ═════════ */
export function drawHousePath(c, style, dx, y0, y1) {
  if (!style) return; for (let y = y0, i = 0; y < y1; y += 8, i++) {
    if (style === 1) { for (const [ox, w] of [[-8, 9], [2, 8]]) R(c, dx + 4 + ox + ((i % 2) ? 3 : 0), y, w, 6, '#a8aec0'), R(c, dx + 4 + ox + ((i % 2) ? 3 : 0), y, w, 1, '#c8ccd8'); }
    else if (style === 2) { R(c, dx - 6, y, 20, 8, '#c46a4a'); R(c, dx - 6, y + 7, 20, 1, '#8a3a2a'); R(c, dx + (i % 2 ? 2 : 8), y, 1, 8, '#8a3a2a'); }
    else { R(c, dx - 3, y, 14, 8, '#7ab85a'); for (const ox of [-1, 5, 9]) R(c, dx + ox, y + ((i + ox) % 4), 2, 2, ['#ff8fb8', '#ffd54a', '#fff', '#b9a0ff'][(i + ox + 8) % 4]); }
  }
}
export function drawPorch(c, style, dx, by) {
  if (!style) return; const x = dx - 28, w = 72;
  if (style === 1 || style === 3) { const f = style === 1 ? '#c88a50' : '#9aa0b4', fl = style === 1 ? '#e8b070' : '#c6ccdc'; R(c, x, by + 2, w, 9, f); R(c, x, by + 2, w, 2, fl); R(c, x, by + 11, w, 2, darken(f, .3)); for (let i = 0; i < w; i += 8) R(c, x + i, by + 4, 1, 7, darken(f, .15)); for (const px of [x, x + w - 3]) R(c, px, by - 14, 3, 17, style === 1 ? '#8a5a3c' : '#7e849a'); R(c, x, by - 6, w, 2, style === 1 ? '#8a5a3c' : '#7e849a'); }
  else { R(c, x, by + 2, w, 8, '#d29c60'); R(c, x, by + 2, w, 2, '#e8b878'); for (let i = 0; i < 9; i++) R(c, x + i * 8, by - 22, 8, 12, i % 2 ? '#fff' : '#e8505b'); R(c, x, by - 11, w, 2, '#9d2733'); for (const px of [x + 2, x + w - 4]) R(c, px, by - 10, 2, 13, '#8a5a3c'); }
}
export function drawStringLights(c, x0, x1, y, now) {
  const cols = ['#ff5a5f', '#ffe36e', '#6ff0b8', '#5fb0ff', '#c78bff']; c.strokeStyle = '#3a3e58'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, y); c.quadraticCurveTo((x0 + x1) / 2, y + 14, x1, y); c.stroke();
  for (let i = 0; i <= 10; i++) { const u = i / 10, x = x0 + (x1 - x0) * u, yy = y + 14 * 2 * u * (1 - u) * .5 * 2; const on = (i + (now | 0)) % 3 !== 0; c.fillStyle = on ? cols[i % cols.length] : '#6a6f86'; c.fillRect(Math.round(x) - 1, Math.round(yy) + 1, 3, 3); }
}
