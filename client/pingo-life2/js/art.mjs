// Arte do Pingo Life 2, desenhada por código (Canvas 2D): nítida em qualquer tela,
// com a mesma luz e o mesmo contorno em tudo. Móveis têm contorno azul-noite;
// o Pingo é o único elemento que brilha.
import { palette, OUTLINES } from '../shared/content.mjs?v=20261116-life2f';
import { buildExtraRoom } from './extra-room.mjs?v=20261116-life2f';
import { drawExtraFood } from './extra-food.mjs?v=20261116-life2f';
import { drawPattern, drawOpenEyes, drawMouthStyle, drawCheeksStyle, drawTip, drawAura, drawBack, drawHand, drawNewWear } from './look.mjs?v=20261116-life2f';

export const INK = '#0d1226';           // contorno dos objetos
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ───────── cor ───────── */
function hex(c) { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
export function mix(a, b, t) { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], t)).toString(16).padStart(2, '0')).join(''); }
export const shade = (c, amt) => (amt >= 0 ? mix(c, '#ffffff', amt) : mix(c, '#000000', -amt));

/* ───────── hora do dia ───────── */
const NIGHT = { wallA: '#2b3170', wallB: '#1d2253', stripe: '#ffffff0a', floorA: '#43365f', floorB: '#392d54', baseboard: '#241d45', skyA: '#080d2b', skyB: '#25336e', shade: 0.30 };
const DAY = { wallA: '#7183e0', wallB: '#5766cc', stripe: '#ffffff12', floorA: '#8a6ba6', floorB: '#7d5f99', baseboard: '#5a4380', skyA: '#7cc8ff', skyB: '#d8f1ff', shade: 0 };
let _tiKey = null, _tiVal = null;
export function timeInfo(hour) {
  // A luz do dia muda devagar: recalcular só a cada ~2 minutos evita dezenas de contas de cor por quadro.
  const key = Math.floor(hour * 30);
  if (key === _tiKey && _tiVal) return _tiVal;
  _tiKey = key; _tiVal = computeTimeInfo(hour); return _tiVal;
}
function computeTimeInfo(hour) {
  const day = smooth(5.5, 8.5, hour) * (1 - smooth(17, 20.5, hour));
  const dusk = Math.max(smooth(16, 18, hour) * (1 - smooth(19, 21, hour)), smooth(5, 6.5, hour) * (1 - smooth(7.5, 9, hour)) * 0.6);
  const pal = {};
  for (const k of Object.keys(NIGHT)) {
    pal[k] = typeof NIGHT[k] === 'number' ? lerp(NIGHT[k], DAY[k], day)
      : NIGHT[k].length > 7 ? NIGHT[k] : mix(NIGHT[k], DAY[k], day);
  }
  pal.stripe = day > 0.5 ? DAY.stripe : NIGHT.stripe;
  pal.skyDusk = dusk;
  return { day, dusk, pal, hour };
}

/* ───────── formas ───────── */
export function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function fillStroke(ctx, fill, lw = 2.5) { ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
export function box(ctx, x, y, w, h, r, fill, lw) { rr(ctx, x, y, w, h, r); fillStroke(ctx, fill, lw); }
function hilite(ctx, x, y, w, h, r, color = '#ffffff', a = 0.22) { ctx.save(); ctx.globalAlpha = a; rr(ctx, x, y, w, h, r); ctx.fillStyle = color; ctx.fill(); ctx.restore(); }
export function ell(ctx, x, y, rx, ry, fill, lw = 2.5) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); fillStroke(ctx, fill, lw); }
export function shadow(ctx, x, y, rx, ry, a = 0.32) { ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#05061a'; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); ctx.restore(); }
function star(ctx, x, y, r, fill, lw = 2) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
  ctx.closePath(); fillStroke(ctx, fill, lw);
}
export { star };
function heart(ctx, x, y, s, fill, lw = 2) {
  ctx.beginPath(); ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.6, y - s * 1.1, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.6, y - s * 1.1, x + s * 1.5, y - s * 0.1, x, y + s * 0.9); ctx.closePath(); fillStroke(ctx, fill, lw);
}
export { heart };

/* ───────── Pingo ───────── */
const BODY = new Path2D('M64 43 C53 54 20 81 18 103 C16 123 37 135 64 135 C91 135 112 123 110 103 C108 81 75 54 64 43Z');

// p = { x, y, s, sx, sy, rot, mood, look:{x,y}, blink, mouth, antenna, skin, custom, look (aparência), wear, glow, t }
// `skin` é o id da cor; `custom` é o #rrggbb da cor livre; `appearance` traz estampa, olhos, boca etc.
// O retrato na parede mostra o Pingo do jogador (sem aura nem itens grandes).
export const posterLook = { skin: 'skin-azul' };
export function setPosterLook(home) { Object.assign(posterLook, { skin: home.skin, custom: home.custom, appearance: { ...home.look, aura: 'aura-nenhuma' }, wear: { ...home.wear, back: null, hand: null } }); }
const _palCache = new Map();
export function skinPalette(p, t) {
  const oid = p.appearance?.outline, o = OUTLINES[oid];
  const base = palette(p.skin, p.custom, t);
  // Cores fixas viram um objeto reaproveitado (nada altera o resultado depois); só as cores animadas recalculam a cada quadro.
  const animated = !!(base.anim || o?.anim);
  const key = animated ? null : p.skin + '|' + (p.skin === 'skin-personalizada' ? p.custom : '') + '|' + (o ? oid : '');
  if (key) { const hit = _palCache.get(key); if (hit) return hit; }
  const pal = { ...base };
  if (o?.anim) { const h = (t * 60) % 360, c = hslHex(h, 1, 0.68); pal.line = c; pal.glow = hslHex(h + 40, 1, 0.55); }
  else if (o) { pal.line = o.line; pal.glow = o.glow; }
  pal.animated = animated;
  if (key) { if (_palCache.size > 120) _palCache.clear(); _palCache.set(key, pal); }
  return pal;
}
function hslHex(h, s, l) { h = ((h % 360) + 360) % 360; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return '#' + [f(0), f(8), f(4)].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join(''); }

/* O brilho externo do corpo (antes um shadowBlur refeito a cada quadro, a parte mais cara do desenho)
   agora é pintado uma vez numa imagem pequena e reaproveitado. O raio em pixels da tela continua o mesmo. */
const _glowCache = new Map();
const GLOW_RES = 1.5;
function q24(hexColor) { const n = parseInt(hexColor.slice(1), 16) || 0; const f = v => Math.min(255, Math.round(v / 24) * 24); return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => f(v).toString(16).padStart(2, '0')).join(''); }
function glowSprite(fill, glow, blurUnits) {
  const key = fill + glow + blurUnits;
  let s = _glowCache.get(key); if (s) return s;
  const pad = Math.ceil(blurUnits * 1.7) + 2, w = 96 + pad * 2, h = 92 + pad * 2;
  const cv = document.createElement('canvas'); cv.width = Math.ceil(w * GLOW_RES); cv.height = Math.ceil(h * GLOW_RES);
  const c = cv.getContext('2d'); c.scale(GLOW_RES, GLOW_RES); c.translate(pad - 16, pad - 43);
  c.shadowColor = glow; c.shadowBlur = blurUnits * GLOW_RES; c.fillStyle = fill; c.fill(BODY);
  s = { cv, pad, w, h };
  if (_glowCache.size > 96) _glowCache.clear();
  _glowCache.set(key, s); return s;
}
function drawBodyGlow(ctx, skin, amount) {
  const m = ctx.getTransform(), sc = Math.hypot(m.a, m.b) || 1;
  // shadowBlur não acompanha a escala do desenho; a imagem acompanha, então o raio é convertido para unidades do corpo.
  const bu = Math.max(1, Math.round(22 * amount / sc * 2) / 2);
  let fill = skin.body1, glow = skin.glow;
  if (skin.animated && /^#[0-9a-f]{6}$/i.test(fill) && /^#[0-9a-f]{6}$/i.test(glow)) { fill = q24(fill); glow = q24(glow); }
  const g = glowSprite(fill, glow, bu);
  ctx.drawImage(g.cv, 16 - g.pad, 43 - g.pad, g.w, g.h);
}

export function drawPingo(ctx, p) {
  const t = p.t ?? performance.now() / 1000;
  const ap = p.appearance || {}, wear = p.wear || {};
  const skin = skinPalette(p, t);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot || 0);
  ctx.scale((p.s || 1) * (p.sx ?? 1), (p.s || 1) * (p.sy ?? 1));
  ctx.translate(-64, -135);
  drawAura(ctx, ap.aura, skin, t, 0);
  drawBack(ctx, wear.back, skin, t);
  // brilho externo
  drawBodyGlow(ctx, skin, p.glow ?? 1);
  const g = ctx.createLinearGradient(34, 46, 92, 136);
  g.addColorStop(0, skin.body0); g.addColorStop(1, skin.body1);
  ctx.fillStyle = g; ctx.fill(BODY);
  ctx.save(); ctx.clip(BODY);
  drawPattern(ctx, ap.pattern, skin, t);
  // reflexo
  ctx.globalAlpha = skin.dark ? 0.18 : 0.34; ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.ellipse(46, 78, 13, 24, -0.55, 0, TAU); ctx.fill();
  ctx.globalAlpha = 0.14; ctx.beginPath(); ctx.ellipse(86, 120, 22, 9, 0, 0, TAU); ctx.fill();
  // sombra suave na base (dá volume ao corpo)
  ctx.globalAlpha = 0.22; ctx.fillStyle = '#05061a'; ctx.beginPath(); ctx.ellipse(70, 140, 52, 18, 0, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.lineWidth = 5.4; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = skin.line; ctx.stroke(BODY);
  // antena
  const a = p.antenna || 0;
  ctx.save(); ctx.translate(64, 43); ctx.rotate(a); ctx.translate(-64, -43);
  drawTip(ctx, ap.tip, skin, t);
  if (p.antennaDot && (!ap.tip || ap.tip === 'ponta-mola')) { ctx.fillStyle = p.antennaDot; ctx.beginPath(); ctx.arc(73, 9, 4.2, 0, TAU); ctx.fill(); }
  ctx.restore();
  drawFace(ctx, p, skin, ap);
  drawWearFront(ctx, wear, skin);
  drawNewWear(ctx, wear, skin, t);
  drawHand(ctx, wear.hand, skin, t);
  drawAura(ctx, ap.aura, skin, t, 1);
  ctx.restore();
}

function drawFace(ctx, p, skin, ap) {
  const mood = p.mood || 'calm', lx = (p.look?.x || 0) * 3.2, ly = (p.look?.y || 0) * 2.2;
  const blink = p.blink || 0; // 0 aberto … 1 fechado
  const col = skin.eye;
  const joy = p.cheeks ?? (mood === 'joy' || p.eyes === 'happy' || p.eyes === 'love');
  // bochechas ficam sob os olhos e acompanham o movimento do olhar só um pouco
  ctx.save();
  ctx.translate(lx * 0.4, ly * 0.4);
  drawCheeksStyle(ctx, ap.cheeks, !!joy, skin);
  ctx.restore();
  ctx.save();
  ctx.translate(lx, ly);
  ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const eyeX = [50, 78], eyeY = 105;
  const arc = (x, y, up) => { ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(x - 6, y + (up ? 3 : -3)); ctx.quadraticCurveTo(x, y + (up ? -5 : 5), x + 6, y + (up ? 3 : -3)); ctx.stroke(); };
  if (mood === 'sleep' || p.eyes === 'closed') { for (const x of eyeX) arc(x, eyeY + 1, false); }
  // Olhos felizes (arco) só numa reação, e só com o olho padrão: olhos equipados e o humor radiante ficam de olhos abertos.
  else if (p.eyes === 'happy' && (!ap.eyes || ap.eyes === 'olhos-ovais')) { for (const x of eyeX) arc(x, eyeY, true); }
  else if (p.eyes === 'wide') {
    for (const x of eyeX) { ctx.beginPath(); ctx.ellipse(x, eyeY, 8, 9, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + 2.4, eyeY - 3, 2.6, 0, TAU); ctx.fill(); ctx.fillStyle = col; }
  } else if (p.eyes === 'love') {
    for (const x of eyeX) { ctx.fillStyle = '#ff6f91'; ctx.beginPath(); ctx.moveTo(x, eyeY + 7); ctx.bezierCurveTo(x - 12, eyeY - 1, x - 6, eyeY - 9, x, eyeY - 3); ctx.bezierCurveTo(x + 6, eyeY - 9, x + 12, eyeY - 1, x, eyeY + 7); ctx.fill(); }
  } else if (p.eyes === 'dizzy') {
    for (const x of eyeX) { ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 5, eyeY - 5); ctx.lineTo(x + 5, eyeY + 5); ctx.moveTo(x + 5, eyeY - 5); ctx.lineTo(x - 5, eyeY + 5); ctx.stroke(); }
  } else {
    const tired = mood === 'tired';
    drawOpenEyes(ctx, ap.eyes, eyeX, eyeY, col, blink, tired);
    ctx.fillStyle = col; ctx.strokeStyle = col;
    if (mood === 'sad' || mood === 'hungry') { ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(41, eyeY - 12); ctx.lineTo(57, eyeY - 8); ctx.moveTo(87, eyeY - 12); ctx.lineTo(71, eyeY - 8); ctx.stroke(); }
    if (mood === 'dirty') { ctx.fillStyle = '#9a6f4e'; for (const [x, y] of [[36, 118], [92, 114], [60, 124]]) { ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU); ctx.fill(); } ctx.fillStyle = col; }
  }
  // boca
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 3;
  const m = p.mouth || (mood === 'joy' ? 'smile' : mood === 'sad' || mood === 'hungry' ? 'frown' : mood === 'sleep' ? 'none' : 'tiny');
  const styled = (m === 'smile' || m === 'tiny') && drawMouthStyle(ctx, ap.mouth, m, col);
  if (styled) { /* estilo próprio desenhado */ }
  else if (m === 'smile') { ctx.beginPath(); ctx.moveTo(57, 115); ctx.quadraticCurveTo(64, 123, 71, 115); ctx.stroke(); }
  else if (m === 'tiny') { ctx.beginPath(); ctx.moveTo(60, 116); ctx.quadraticCurveTo(64, 119, 68, 116); ctx.stroke(); }
  else if (m === 'frown') { ctx.beginPath(); ctx.moveTo(58, 120); ctx.quadraticCurveTo(64, 114, 70, 120); ctx.stroke(); }
  else if (m === 'open') { ctx.fillStyle = '#2a0f2e'; ctx.beginPath(); ctx.ellipse(64, 118, 7, 7.5, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ff6f91'; ctx.beginPath(); ctx.ellipse(64, 121, 4, 2.6, 0, 0, TAU); ctx.fill(); }
  else if (m === 'chew') { const o = p.chew || 0; ctx.fillStyle = '#2a0f2e'; ctx.beginPath(); ctx.ellipse(64, 118, 6, 2.2 + o * 5, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
  else if (m === 'yawn') { ctx.fillStyle = '#2a0f2e'; ctx.beginPath(); ctx.ellipse(64, 119, 6, 9, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}

/* Roupas: coordenadas do corpo (64,43 é o topo da cabeça). */
function drawWearBack(ctx, w) {
  if (w.head === 'coroa') { /* atrás da antena */ }
}
function drawWearFront(ctx, w, skin) {
  if (w.neck === 'cachecol') {
    ctx.save(); ctx.fillStyle = '#ff6f6f'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(22, 112); ctx.quadraticCurveTo(64, 132, 106, 112); ctx.lineTo(104, 124); ctx.quadraticCurveTo(64, 142, 24, 124); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd3d3'; for (const x of [40, 64, 88]) { ctx.beginPath(); ctx.moveTo(x - 2, 121); ctx.lineTo(x + 3, 129); ctx.lineTo(x + 6, 120); ctx.closePath(); ctx.globalAlpha = 0.5; ctx.fill(); ctx.globalAlpha = 1; }
    ctx.fillStyle = '#ff6f6f'; ctx.beginPath(); ctx.moveTo(86, 125); ctx.lineTo(100, 125); ctx.lineTo(104, 148); ctx.lineTo(90, 150); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (w.neck === 'gravata') {
    ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.fillStyle = '#ff6fa3';
    ctx.beginPath(); ctx.moveTo(64, 127); ctx.lineTo(44, 117); ctx.lineTo(44, 137); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(64, 127); ctx.lineTo(84, 117); ctx.lineTo(84, 137); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffb0cc'; ctx.beginPath(); ctx.arc(64, 127, 5, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  if (w.face === 'oculos-redondo') {
    ctx.save(); ctx.strokeStyle = '#ffd966'; ctx.lineWidth = 3; ctx.fillStyle = 'rgba(160,230,255,.14)';
    for (const x of [50, 78]) { ctx.beginPath(); ctx.arc(x, 105, 12, 0, TAU); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(62, 104); ctx.lineTo(66, 104); ctx.moveTo(38, 102); ctx.lineTo(30, 98); ctx.moveTo(90, 102); ctx.lineTo(98, 98); ctx.stroke(); ctx.restore();
  }
  if (w.face === 'oculos-angular') {
    ctx.save(); ctx.strokeStyle = '#1b1f3a'; ctx.lineWidth = 3.2; ctx.fillStyle = 'rgba(8,10,30,.72)'; ctx.lineJoin = 'round';
    for (const x of [50, 78]) { ctx.beginPath(); ctx.moveTo(x - 13, 98); ctx.lineTo(x + 13, 98); ctx.lineTo(x + 10, 113); ctx.lineTo(x - 10, 113); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(63, 100); ctx.lineTo(65, 100); ctx.stroke();
    ctx.strokeStyle = skin.line; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(42, 101); ctx.lineTo(48, 101); ctx.moveTo(70, 101); ctx.lineTo(76, 101); ctx.stroke(); ctx.restore();
  }
  if (w.head === 'laco') {
    ctx.save(); ctx.translate(86, 58); ctx.rotate(0.35); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.fillStyle = '#ff7aa8';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-18, -16, -20, 0); ctx.quadraticCurveTo(-18, 14, 0, 0); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(18, -16, 20, 0); ctx.quadraticCurveTo(18, 14, 0, 0); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffc2d8'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  if (w.head === 'presilha-estrela') { ctx.save(); ctx.translate(86, 64); ctx.rotate(0.3); star(ctx, 0, 0, 11, '#ffd34d', 2.2); ctx.restore(); }
  if (w.head === 'gorro') {
    ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(32, 80); ctx.bezierCurveTo(34, 52, 50, 40, 64, 40); ctx.bezierCurveTo(80, 40, 94, 52, 96, 80); ctx.closePath(); ctx.fillStyle = '#6ff0b8'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8fff6'; rr(ctx, 29, 74, 70, 13, 6); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#2aa57a'; ctx.lineWidth = 1.6; for (const x of [42, 54, 66, 78, 88]) { ctx.beginPath(); ctx.moveTo(x, 78); ctx.lineTo(x - 3, 84); ctx.stroke(); }
    ctx.fillStyle = '#e8fff6'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(64, 36, 8, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  if (w.head === 'coroa') {
    ctx.save(); ctx.translate(64, 50); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.fillStyle = '#ffd34d';
    ctx.beginPath(); ctx.moveTo(-24, 6); ctx.lineTo(-28, -18); ctx.lineTo(-13, -6); ctx.lineTo(0, -24); ctx.lineTo(13, -6); ctx.lineTo(28, -18); ctx.lineTo(24, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff6f91'; ctx.beginPath(); ctx.arc(0, -2, 4, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6fd8ff'; for (const x of [-15, 15]) { ctx.beginPath(); ctx.arc(x, 0, 2.6, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
}

/* ───────── móveis ───────── */
// Cada função desenha com a base do móvel em (x, y). `t` = segundos; `L` = { night, lamp }.
export const FURNITURE = {
  // Camas
  'cama-azul': (c, x, y) => bed(c, x, y, '#4e6bff', '#dfe6ff', '#2c3f9e'),
  'cama-nuvem': (c, x, y) => { bed(c, x, y, '#f2f4ff', '#ffe0ec', '#aab4e8'); c.save(); c.globalAlpha = 0.9; for (const [dx, dy, r] of [[-70, -22, 15], [-52, -30, 18], [58, -16, 14]]) ell(c, x + dx, y + dy, r, r * 0.7, '#fff', 2); c.restore(); },
  'cama-foguete': (c, x, y) => {
    bed(c, x, y, '#e8505b', '#fff3d6', '#9d2733');
    star(c, x - 38, y - 24, 8, '#ffd34d', 2); star(c, x + 24, y - 18, 6, '#ffd34d', 2);
    c.beginPath(); c.moveTo(x + 86, y - 6); c.lineTo(x + 108, y - 28); c.lineTo(x + 108, y + 4); c.closePath(); fillStroke(c, '#e8505b', 2.5);
  },
  // Tapetes
  'tapete-liso': (c, x, y) => rug(c, x, y, 110, 30, '#55659f', (c2, x2, y2) => { c2.strokeStyle = '#7d8bd0'; c2.lineWidth = 2; c2.beginPath(); c2.ellipse(x2, y2, 84, 20, 0, 0, TAU); c2.stroke(); }),
  'tapete-listrado': (c, x, y) => rug(c, x, y, 110, 30, '#ffb454', stripes('#ffb454', '#ff7a59')),
  'tapete-bordado': (c, x, y) => rug(c, x, y, 110, 30, '#ff8fb0', (c2, x2, y2) => { c2.strokeStyle = '#fff0f5'; c2.lineWidth = 2; c2.setLineDash([6, 5]); c2.beginPath(); c2.ellipse(x2, y2, 88, 21, 0, 0, TAU); c2.stroke(); c2.setLineDash([]); for (let i = -2; i <= 2; i++) heart(c2, x2 + i * 26, y2, 4.5, '#fff0f5', 1.4); }),
  'tapete-menta': (c, x, y) => rug(c, x, y, 110, 30, '#7be3c0', (c2, x2, y2) => { c2.fillStyle = '#c8fbe9'; for (let i = -3; i <= 3; i++) { c2.beginPath(); c2.arc(x2 + i * 24, y2 + (i % 2 ? 6 : -6), 6, 0, TAU); c2.fill(); } }),
  'tapete-lua': (c, x, y) => rug(c, x, y, 110, 30, '#3d3f9c', (c2, x2, y2) => { c2.fillStyle = '#ffe9a6'; c2.beginPath(); c2.arc(x2, y2, 14, 0, TAU); c2.fill(); c2.fillStyle = '#3d3f9c'; c2.beginPath(); c2.arc(x2 + 6, y2 - 3, 12, 0, TAU); c2.fill(); for (const [dx, dy] of [[-48, -6], [-30, 8], [44, -8], [58, 6]]) star(c2, x2 + dx, y2 + dy, 4, '#ffe9a6', 1); }),
  'tapete-arco': (c, x, y) => rug(c, x, y, 120, 32, '#ffffff', (c2, x2, y2) => { const cols = ['#ff5f6d', '#ffb454', '#ffe36e', '#6ff0b8', '#5fb0ff', '#a58bff']; cols.forEach((col, i) => { c2.strokeStyle = col; c2.lineWidth = 4.5; c2.beginPath(); c2.ellipse(x2, y2 + 6, 86 - i * 11, 22 - i * 3, 0, Math.PI, TAU); c2.stroke(); }); }),
  // Plantas
  'vaso-broto': (c, x, y, t) => plant(c, x, y, t, 'broto'),
  'vaso-flor': (c, x, y, t) => plant(c, x, y, t, 'flor'),
  'vaso-cacto': (c, x, y, t) => plant(c, x, y, t, 'cacto'),
  'vaso-jiboia': (c, x, y, t) => plant(c, x, y, t, 'jiboia'),
  'vaso-samambaia': (c, x, y, t) => plant(c, x, y, t, 'samambaia'),
  'bonsai': (c, x, y, t) => plant(c, x, y, t, 'bonsai'),
  // Luzes
  'luz-abajur': (c, x, y, t, L) => lamp(c, x, y, L, '#ffc46b', 'abajur'),
  'luz-lava': (c, x, y, t, L) => lamp(c, x, y, L, '#ff6fd0', 'lava', t),
  'luz-estrela': (c, x, y, t, L) => lamp(c, x, y, L, '#ffe36e', 'estrela', t),
  'luz-wifi': (c, x, y, t, L) => lamp(c, x, y, L, '#09d5e4', 'wifi', t),
  // Telas
  'tv-tubo': (c, x, y, t) => tv(c, x, y, t, 'tubo'),
  'tv-plana': (c, x, y, t) => tv(c, x, y, t, 'plana'),
  'arcade': (c, x, y, t) => arcade(c, x, y, t),
};

function bed(c, x, y, cover, pillow, dark) {
  shadow(c, x, y + 4, 106, 14);
  // pés e estrutura
  box(c, x - 98, y - 10, 12, 14, 3, '#5a3b2e', 2.4); box(c, x + 86, y - 10, 12, 14, 3, '#5a3b2e', 2.4);
  box(c, x - 100, y - 54, 18, 52, 6, '#6e4a39', 2.6);                       // cabeceira
  box(c, x - 96, y - 38, 196, 32, 10, '#6e4a39', 2.6);                      // base
  box(c, x - 90, y - 52, 186, 30, 12, '#f4f1ff', 2.6);                      // colchão
  box(c, x - 54, y - 54, 150, 36, 12, cover, 2.6);                          // coberta
  hilite(c, x - 50, y - 52, 140, 8, 6);
  c.strokeStyle = dark; c.lineWidth = 2; c.globalAlpha = 0.6; for (const d of [-14, 24, 62]) { c.beginPath(); c.moveTo(x + d, y - 50); c.quadraticCurveTo(x + d + 4, y - 36, x + d, y - 22); c.stroke(); } c.globalAlpha = 1;
  box(c, x - 88, y - 62, 38, 22, 10, pillow, 2.6);                          // travesseiro
  hilite(c, x - 84, y - 60, 28, 6, 3);
}
function stripes(a, b) { return (c, x, y) => { c.save(); c.beginPath(); c.ellipse(x, y, 100, 25, 0, 0, TAU); c.clip(); c.fillStyle = b; for (let i = -5; i <= 5; i++) { c.beginPath(); c.moveTo(x + i * 22 - 6, y - 30); c.lineTo(x + i * 22 + 10, y - 30); c.lineTo(x + i * 22 + 2, y + 30); c.lineTo(x + i * 22 - 14, y + 30); c.fill(); } c.restore(); }; }
function rug(c, x, y, rx, ry, fill, deco) {
  c.save(); c.translate(0, 0);
  c.beginPath(); c.ellipse(x, y, rx * 0.95 + 0, ry * 0.95, 0, 0, TAU); c.fillStyle = shade(fill, -0.35); c.fill();
  c.beginPath(); c.ellipse(x, y - 2, rx * 0.95, ry * 0.92, 0, 0, TAU); fillStroke(c, fill, 2.4);
  deco(c, x, y - 2); c.restore();
}
function plant(c, x, y, t, kind) {
  shadow(c, x, y + 2, 34, 8);
  const potCol = { broto: '#c9b6ff', flor: '#ff8f6b', cacto: '#e5b36a', jiboia: '#8ec5ff', samambaia: '#c7a6ff', bonsai: '#6a5a8a' }[kind];
  const sway = Math.sin(t * 1.4) * 1.6;
  c.save(); c.translate(x, y);
  if (kind === 'broto') {
    for (const sg of [-1, 1]) { c.save(); c.translate(0, -30); c.rotate(sg * (0.9 + sway * 0.01)); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(sg * 6, -22, sg * 2, -30); c.quadraticCurveTo(-8, -16, 0, 0); fillStroke(c, '#5cd18c', 2.4); c.restore(); }
    c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.moveTo(0, -30); c.lineTo(0, -52); c.stroke(); c.strokeStyle = '#5cd18c'; c.lineWidth = 3; c.stroke(); ell(c, 0, -56, 8, 6, '#7ce3a2', 2.2);
  } else if (kind === 'cacto') {
    box(c, -9, -92, 18, 76, 9, '#5cd18c', 2.6); box(c, -30, -64, 14, 36, 7, '#5cd18c', 2.4); box(c, -30, -46, 26, 12, 6, '#5cd18c', 2.4); box(c, 16, -76, 14, 40, 7, '#5cd18c', 2.4); box(c, 4, -50, 24, 12, 6, '#5cd18c', 2.4);
    c.strokeStyle = '#b9f5d1'; c.lineWidth = 1.6; for (const [dx, dy] of [[-3, -78], [3, -62], [-3, -46], [-23, -52], [23, -64]]) { c.beginPath(); c.moveTo(dx, dy); c.lineTo(dx, dy + 6); c.stroke(); }
    ell(c, 0, -98, 5, 5, '#ff6fa3', 1.8);
  } else if (kind === 'bonsai') {
    c.beginPath(); c.moveTo(-3, -22); c.bezierCurveTo(-6, -50, 10, -60, 4, -84); c.lineWidth = 8; c.strokeStyle = INK; c.lineCap = 'round'; c.stroke(); c.lineWidth = 4.4; c.strokeStyle = '#8a5a3c'; c.stroke();
    for (const [dx, dy, r] of [[-22, -96, 22], [18, -104, 24], [-2, -120, 20], [30, -82, 16]]) ell(c, dx + sway, dy, r, r * 0.8, '#3fbf7a', 2.4);
    for (const [dx, dy] of [[-22, -104], [20, -112], [4, -126]]) ell(c, dx + sway, dy, 6, 4, '#7ce3a2', 0.1);
  } else {
    const leaf = kind === 'samambaia' ? '#3fbf7a' : kind === 'jiboia' ? '#4ccf86' : '#5cd18c';
    for (let i = 0; i < (kind === 'samambaia' ? 7 : 5); i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.42 + (kind === 'jiboia' ? Math.sin(t * 1.1 + i) * 0.04 : 0), len = (kind === 'samambaia' ? 70 : 58) - Math.abs(i - 3) * 4;
      c.save(); c.translate(0, -30); c.rotate(a + Math.PI / 2 + sway * 0.01); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(kind === 'jiboia' ? 20 : 16, -len * 0.5, 0, -len); c.quadraticCurveTo(-16, -len * 0.5, 0, 0); fillStroke(c, leaf, 2.4); c.restore();
    }
    if (kind === 'flor') for (const [dx, dy, col] of [[-26, -82, '#ff6fa3'], [4, -96, '#ffe36e'], [28, -78, '#fff']]) { c.save(); c.translate(dx + sway, dy); for (let k = 0; k < 5; k++) { c.rotate(TAU / 5); ell(c, 0, -6, 4.6, 6, col, 1.8); } ell(c, 0, 0, 3.4, 3.4, '#ff9f43', 1.4); c.restore(); }
    if (kind === 'jiboia') { c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(20, -26); c.bezierCurveTo(36, -22, 34, 4, 28, 14); c.stroke(); c.strokeStyle = '#4ccf86'; c.lineWidth = 2.6; c.stroke(); }
  }
  c.beginPath(); c.moveTo(-24, -30); c.lineTo(24, -30); c.lineTo(18, 0); c.lineTo(-18, 0); c.closePath(); fillStroke(c, potCol, 2.6);
  box(c, -27, -36, 54, 10, 4, shade(potCol, 0.18), 2.6);
  c.restore();
}
function lamp(c, x, y, L, glow, kind, t = 0) {
  shadow(c, x, y + 2, 26, 6);
  c.save(); c.translate(x, y);
  if (kind === 'abajur') {
    box(c, -24, -44, 48, 44, 5, '#7a5a46', 2.6); box(c, -20, -40, 40, 4, 2, '#fff', 0.1); hilite(c, -22, -42, 6, 38, 3);
    box(c, -3, -76, 6, 34, 2, '#d8c9a8', 2.4);
    c.beginPath(); c.moveTo(-26, -76); c.lineTo(26, -76); c.lineTo(36, -118); c.lineTo(-36, -118); c.closePath(); fillStroke(c, mix('#ffe0a8', glow, L.lamp * 0.55), 2.6);
  } else if (kind === 'lava') {
    box(c, -18, -12, 36, 12, 4, '#3a2c52', 2.6);
    c.beginPath(); c.moveTo(-14, -12); c.lineTo(14, -12); c.lineTo(9, -110); c.lineTo(-9, -110); c.closePath(); fillStroke(c, '#5a1f6e', 2.6);
    c.save(); c.clip(); for (let i = 0; i < 4; i++) { const p = (t * 0.25 + i * 0.27) % 1; ell(c, Math.sin(i * 2.1 + t * 0.4) * 4, -18 - p * 82, 5 + (i % 2) * 2, 5 + (i % 2) * 2, glow, 0.1); } c.restore();
    c.beginPath(); c.moveTo(-14, -12); c.lineTo(14, -12); c.lineTo(9, -110); c.lineTo(-9, -110); c.closePath(); c.lineWidth = 2.6; c.strokeStyle = INK; c.stroke();
    box(c, -10, -118, 20, 10, 4, '#3a2c52', 2.6);
  } else if (kind === 'estrela') {
    box(c, -3, -70, 6, 70, 2, '#6e4a39', 2.4); ell(c, 0, 0, 20, 5, '#6e4a39', 2.4);
    star(c, 0, -92, 26 + Math.sin(t * 2) * 1.2, mix('#ffe36e', '#fff6c2', L.lamp * 0.6), 2.6);
  } else {
    // neon Wi-Fi: luz fixa na parede-chão (arcos)
    box(c, -3, -30, 6, 30, 2, '#2a2f55', 2.4); ell(c, 0, 0, 16, 4, '#2a2f55', 2.4);
    c.lineCap = 'round'; for (let i = 0; i < 3; i++) { const r = 20 + i * 15, on = 0.6 + 0.4 * Math.sin(t * 2.2 - i * 0.7); c.strokeStyle = INK; c.lineWidth = 8; c.beginPath(); c.arc(0, -40, r, -Math.PI * 0.82, -Math.PI * 0.18); c.stroke(); c.save(); c.shadowColor = glow; c.shadowBlur = 14 * on; c.strokeStyle = shade(glow, 0.25 * on); c.lineWidth = 4.5; c.stroke(); c.restore(); }
    c.save(); c.shadowColor = glow; c.shadowBlur = 12; c.fillStyle = '#c9fbff'; c.beginPath(); c.arc(0, -40, 5, 0, TAU); c.fill(); c.restore();
  }
  c.restore();
}
function tv(c, x, y, t, kind) {
  shadow(c, x, y + 2, 56, 9);
  c.save(); c.translate(x, y);
  const hue = (t * 30) % 360;
  const screen = (w, h, r) => { const g = c.createLinearGradient(0, -h, 0, 0); g.addColorStop(0, `hsl(${(hue + 180) % 360} 70% 62%)`); g.addColorStop(1, `hsl(${(hue + 240) % 360} 70% 38%)`); c.fillStyle = g; rr(c, -w / 2, -h, w, h, r); c.fill(); c.save(); rr(c, -w / 2, -h, w, h, r); c.clip(); ell(c, Math.sin(t * 1.3) * w * 0.25, -h * 0.55, 10, 10, '#ffffffaa', 0.1); c.fillStyle = '#ffffff22'; c.fillRect(-w / 2, -h, w, h * 0.35); c.restore(); rr(c, -w / 2, -h, w, h, r); c.lineWidth = 2.4; c.strokeStyle = INK; c.stroke(); };
  box(c, -36, -16, 72, 16, 5, '#6e4a39', 2.6);
  if (kind === 'tubo') { box(c, -42, -88, 84, 74, 12, '#8d8a9e', 2.6); screen(60, 52, 10); c.fillStyle = '#d4d1e4'; ell(c, 30, -24, 4, 4, '#d4d1e4', 1.6); ell(c, 20, -24, 3, 3, '#d4d1e4', 1.2); c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(-8, -88); c.lineTo(-20, -108); c.moveTo(8, -88); c.lineTo(20, -108); c.stroke(); }
  else { box(c, -52, -86, 104, 62, 5, '#2a2f55', 2.6); screen(96, 54, 3); box(c, -14, -24, 28, 8, 3, '#2a2f55', 2.4); }
  c.restore();
}
function arcade(c, x, y, t) {
  shadow(c, x, y + 2, 46, 8);
  c.save(); c.translate(x, y);
  box(c, -38, -130, 76, 130, 8, '#5b3ad6', 2.8);
  box(c, -30, -122, 60, 20, 5, '#2a1a6e', 2.4); c.fillStyle = '#ffe36e'; c.font = '700 11px "Lilita One", sans-serif'; c.textAlign = 'center'; c.fillText('PINGO', 0, -108);
  const hue = (t * 40) % 360, g = c.createLinearGradient(0, -98, 0, -52); g.addColorStop(0, `hsl(${hue} 80% 60%)`); g.addColorStop(1, `hsl(${(hue + 60) % 360} 80% 40%)`);
  c.fillStyle = g; rr(c, -26, -98, 52, 46, 4); c.fill(); c.lineWidth = 2.4; c.strokeStyle = INK; c.stroke();
  box(c, -34, -48, 68, 20, 4, '#3d28a8', 2.4); ell(c, -14, -38, 5, 5, '#ff5f6d', 2); ell(c, 8, -38, 4, 4, '#ffe36e', 1.8); ell(c, 20, -38, 4, 4, '#6ff0b8', 1.8);
  box(c, -30, -22, 60, 22, 3, '#2a1a6e', 2.4);
  c.restore();
}

/* Peças fixas (não são do catálogo): cômoda com o roteador e estante de parede. */
FURNITURE.__comoda = (c, x, y, t) => {
  shadow(c, x, y + 2, 58, 9);
  c.save(); c.translate(x, y);
  box(c, -52, -52, 104, 52, 6, '#6e4a39', 2.6); box(c, -48, -48, 96, 20, 4, '#7d5a47', 2); box(c, -48, -26, 96, 22, 4, '#7d5a47', 2);
  ell(c, -26, -38, 3, 3, '#e8c9a0', 1.4); ell(c, 26, -38, 3, 3, '#e8c9a0', 1.4); ell(c, -26, -15, 3, 3, '#e8c9a0', 1.4); ell(c, 26, -15, 3, 3, '#e8c9a0', 1.4);
  box(c, -60, -60, 120, 10, 4, '#8a6552', 2.6);
  // roteador com a antena que pisca
  box(c, -40, -78, 44, 18, 5, '#e9e4ff', 2.4); c.strokeStyle = INK; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-34, -78); c.lineTo(-38, -94); c.moveTo(-6, -78); c.lineTo(-2, -94); c.stroke();
  for (let i = 0; i < 3; i++) { const on = (Math.sin(t * 3 + i * 1.7) > -0.2); ell(c, -30 + i * 10, -69, 2.2, 2.2, on ? '#6ff0b8' : '#2a3a5a', 1); }
  // bichinho de pelúcia
  ell(c, 34, -72, 13, 11, '#09d5e4', 2.4); ell(c, 34, -77, 9, 7, '#0a1117', 0.1); c.fillStyle = '#09d5e4'; c.beginPath(); c.arc(30, -75, 1.8, 0, TAU); c.arc(38, -75, 1.8, 0, TAU); c.fill();
  c.restore();
};
export function drawShelf(c, x, y, t) {
  c.save(); c.translate(x, y);
  box(c, -52, 0, 104, 9, 3, '#8a6552', 2.6); box(c, -40, 9, 8, 8, 2, '#6e4a39', 2); box(c, 32, 9, 8, 8, 2, '#6e4a39', 2);
  const cols = ['#ff6fa3', '#ffd34d', '#5fb0ff', '#6ff0b8'];
  cols.forEach((col, i) => box(c, -44 + i * 9, -30 + (i % 2) * 4, 8, 30 - (i % 2) * 4, 2, col, 2));
  c.save(); c.translate(-2, 0); c.rotate(-0.25); box(c, -4, -26, 8, 26, 2, '#c5b4f0', 2); c.restore();
  c.beginPath(); c.moveTo(10, 0); c.lineTo(34, 0); c.lineTo(31, -13); c.lineTo(13, -13); c.closePath(); fillStroke(c, '#e9a46a', 2.2);
  for (const [dx, dy, a] of [[17, -22, -0.5], [23, -26, 0], [29, -22, 0.5]]) { c.save(); c.translate(dx, dy + 8); c.rotate(a); c.beginPath(); c.ellipse(0, -8, 4, 9, 0, 0, TAU); fillStroke(c, '#5cd18c', 2); c.restore(); }
  c.restore();
}

/* Itens de parede e janela */
export function drawWall(c, id, x, y, t) {
  if (id && id.startsWith('x-') && FURNITURE.__wallExtra && FURNITURE.__wallExtra(c, id, x, y, t)) return;
  c.save(); c.translate(x, y);
  if (id === 'poster-pingo') {
    box(c, -42, -48, 84, 96, 4, '#f1ecff', 2.8); box(c, -34, -40, 68, 80, 2, '#0f1730', 2);
    drawPingo(c, { x: 0, y: 24, s: 0.42, mood: 'joy', eyes: 'happy', glow: 0.5, t: 1, ...posterLook });
  } else if (id === 'poster-onda') {
    box(c, -46, -36, 92, 72, 4, '#fff2d6', 2.8); box(c, -38, -28, 76, 56, 2, '#1e4fb3', 2);
    c.save(); c.beginPath(); c.rect(-38, -28, 76, 56); c.clip(); c.fillStyle = '#5fb0ff'; c.beginPath(); c.moveTo(-40, 8); for (let i = 0; i <= 8; i++) c.quadraticCurveTo(-40 + i * 10 + 5, i % 2 ? 18 : -4, -40 + i * 10 + 10, 8); c.lineTo(40, 30); c.lineTo(-40, 30); c.fill(); c.fillStyle = '#ffd34d'; c.beginPath(); c.arc(20, -12, 8, 0, TAU); c.fill(); c.restore();
  } else if (id === 'poster-lua') {
    box(c, -40, -48, 80, 96, 4, '#e7e1ff', 2.8); box(c, -32, -40, 64, 80, 2, '#1a1b4d', 2);
    c.fillStyle = '#ffe9a6'; c.beginPath(); c.arc(0, -6, 18, 0, TAU); c.fill(); c.fillStyle = '#1a1b4d'; c.beginPath(); c.arc(8, -10, 16, 0, TAU); c.fill();
    for (const [dx, dy] of [[-18, -28], [20, -26], [-22, 18], [14, 24], [0, 30]]) star(c, dx, dy, 3.5, '#ffe9a6', 0.1);
  } else if (id === 'bandeirola') {
    c.strokeStyle = INK; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-70, -30); c.quadraticCurveTo(0, 6, 70, -30); c.stroke();
    const cols = ['#ff6fa3', '#ffe36e', '#6ff0b8', '#5fb0ff', '#a58bff', '#ff9f43'];
    for (let i = 0; i < 6; i++) { const u = (i + 0.5) / 6, px = -70 + u * 140, py = -30 + 4 * u * (1 - u) * 36; c.save(); c.translate(px, py); c.rotate(Math.sin(t * 1.5 + i) * 0.06); c.beginPath(); c.moveTo(-9, 0); c.lineTo(9, 0); c.lineTo(0, 20); c.closePath(); fillStroke(c, cols[i], 2); c.restore(); }
  } else if (id === 'relogio') {
    ell(c, 0, 0, 30, 30, '#f1ecff', 3); const d = new Date(); const h = (d.getHours() % 12) + d.getMinutes() / 60, m = d.getMinutes() + d.getSeconds() / 60;
    c.strokeStyle = INK; c.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.lineWidth = i % 3 ? 1.2 : 2.2; c.beginPath(); c.moveTo(Math.sin(a) * 24, -Math.cos(a) * 24); c.lineTo(Math.sin(a) * 27, -Math.cos(a) * 27); c.stroke(); }
    c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.sin(h / 12 * TAU) * 14, -Math.cos(h / 12 * TAU) * 14); c.stroke(); c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.sin(m / 60 * TAU) * 21, -Math.cos(m / 60 * TAU) * 21); c.stroke();
    ell(c, 0, 0, 2.6, 2.6, '#ff6f91', 1.4);
  }
  c.restore();
}

/* Janela com o céu de verdade da hora atual */
export function drawWindow(c, x, y, T, t) {
  const w = 124, h = 138;
  c.save(); c.translate(x, y);
  box(c, -w / 2 - 8, -h / 2 - 8, w + 16, h + 16, 8, '#e9e4ff', 2.8);
  c.save(); rr(c, -w / 2, -h / 2, w, h, 4); c.clip();
  const g = c.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, T.pal.skyA); g.addColorStop(1, T.pal.skyB);
  c.fillStyle = g; c.fillRect(-w / 2, -h / 2, w, h);
  if (T.dusk > 0.05) { c.fillStyle = `rgba(255,140,90,${0.45 * T.dusk})`; c.fillRect(-w / 2, 0, w, h / 2); }
  if (T.day < 0.85) { c.fillStyle = '#fff'; c.globalAlpha = 1 - T.day; for (let i = 0; i < 14; i++) { const sx = ((i * 53) % 112) - 56, sy = ((i * 37) % 70) - 62, tw = 0.5 + 0.5 * Math.sin(t * 1.6 + i * 1.7); c.globalAlpha = (1 - T.day) * (0.35 + 0.65 * tw); c.fillRect(sx, sy, i % 3 ? 1.6 : 2.4, i % 3 ? 1.6 : 2.4); } c.globalAlpha = 1; }
  // astro: sol de dia, lua à noite
  const sunY = lerp(48, -36, T.day), moonA = 1 - T.day;
  if (T.day > 0.15) { c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(-14, sunY, 15, 0, TAU); c.fill(); c.globalAlpha = 0.25; c.beginPath(); c.arc(-14, sunY, 24, 0, TAU); c.fill(); c.globalAlpha = 1; }
  if (moonA > 0.1) { c.globalAlpha = moonA; c.fillStyle = '#ffeebf'; c.beginPath(); c.arc(26, -30, 15, 0, TAU); c.fill(); c.fillStyle = T.pal.skyA; c.beginPath(); c.arc(33, -34, 13, 0, TAU); c.fill(); c.globalAlpha = 1; }
  // nuvens
  c.fillStyle = `rgba(255,255,255,${0.35 + 0.5 * T.day})`;
  for (const [i, cy, s] of [[0, -8, 1], [1, 22, 0.8]]) { const cx = ((t * (5 + i * 3) + i * 70) % (w + 80)) - w / 2 - 40; c.beginPath(); c.ellipse(cx, cy, 20 * s, 7 * s, 0, 0, TAU); c.ellipse(cx + 12 * s, cy - 5 * s, 13 * s, 8 * s, 0, 0, TAU); c.fill(); }
  // silhueta da cidade
  c.fillStyle = mix('#1a2050', '#6678c8', T.day);
  for (let i = 0; i < 9; i++) { const bw = 14, bh = 14 + ((i * 17) % 26); c.fillRect(-w / 2 + i * 14 - 2, h / 2 - bh, bw, bh); if (T.day < 0.6 && i % 2 === 0) { c.fillStyle = `rgba(255,214,120,${0.9 * (1 - T.day)})`; c.fillRect(-w / 2 + i * 14 + 3, h / 2 - bh + 5, 3, 3); c.fillRect(-w / 2 + i * 14 + 8, h / 2 - bh + 11, 3, 3); c.fillStyle = mix('#1a2050', '#6678c8', T.day); } }
  c.restore();
  c.lineWidth = 2.8; c.strokeStyle = INK; c.beginPath(); c.moveTo(0, -h / 2); c.lineTo(0, h / 2); c.moveTo(-w / 2, 0); c.lineTo(w / 2, 0); c.stroke();
  rr(c, -w / 2, -h / 2, w, h, 4); c.stroke();
  box(c, -w / 2 - 14, h / 2 + 4, w + 28, 11, 4, '#e9e4ff', 2.6);
  c.restore();
}

/* ───────── ícones de comida / objetos pequenos ───────── */
export function drawFood(c, id, x, y, s = 1, extra = {}) {
  c.save(); c.translate(x, y); c.scale(s, s);
  if (id === 'biscoito') {
    ell(c, 0, 0, 15, 15, '#e5a95a', 2.6); c.fillStyle = '#6b3d1f'; for (const [dx, dy] of [[-5, -5], [5, -2], [-2, 6], [7, 7], [-8, 3]]) { c.beginPath(); c.arc(dx, dy, 2.2, 0, TAU); c.fill(); }
    if (extra.bite) { c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(12, -8, 8, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; }
  } else if (id === 'morango') {
    c.beginPath(); c.moveTo(0, 15); c.bezierCurveTo(-20, 4, -14, -14, 0, -10); c.bezierCurveTo(14, -14, 20, 4, 0, 15); fillStroke(c, '#ff4d6d', 2.6);
    c.fillStyle = '#ffd1d9'; for (const [dx, dy] of [[-7, -2], [6, -3], [0, 5], [-2, -8], [8, 5]]) { c.beginPath(); c.ellipse(dx, dy, 1.3, 2, 0, 0, TAU); c.fill(); }
    c.beginPath(); c.moveTo(0, -10); c.lineTo(-9, -15); c.lineTo(-3, -11); c.lineTo(0, -19); c.lineTo(3, -11); c.lineTo(9, -15); c.closePath(); fillStroke(c, '#4ccf86', 2);
  } else if (id === 'torrada') {
    c.beginPath(); c.moveTo(-14, 12); c.lineTo(-14, -4); c.bezierCurveTo(-20, -12, -6, -18, 0, -14); c.bezierCurveTo(6, -18, 20, -12, 14, -4); c.lineTo(14, 12); c.closePath(); fillStroke(c, '#d89a52', 2.6);
    c.beginPath(); c.moveTo(-10, 9); c.lineTo(-10, -3); c.bezierCurveTo(-13, -8, -4, -12, 0, -10); c.bezierCurveTo(4, -12, 13, -8, 10, -3); c.lineTo(10, 9); c.closePath(); c.fillStyle = '#ffe3a6'; c.fill();
    c.fillStyle = '#ffd34d'; rr(c, -6, -2, 12, 8, 3); c.fill();
  } else if (id === 'sorvete') {
    c.beginPath(); c.moveTo(-9, -2); c.lineTo(9, -2); c.lineTo(0, 18); c.closePath(); fillStroke(c, '#e5a95a', 2.4);
    ell(c, 0, -8, 11, 9, '#ff9fc8', 2.4); ell(c, 0, -17, 8, 7, '#fff0f5', 2.4); ell(c, 0, -24, 3, 3, '#ff4d6d', 1.8);
  } else if (id === 'star') { star(c, 0, 0, 15, '#ffd34d', 2.6); }
  else if (id === 'heart') { heart(c, 0, -2, 11, '#ff6f91', 2.6); }
  else if (id === 'spike') {
    c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 11 : 19; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); fillStroke(c, '#7d4fd6', 2.6);
    ell(c, -4, -3, 2.2, 3, '#fff', 0.1); ell(c, 5, -3, 2.2, 3, '#fff', 0.1); c.fillStyle = '#1a0f3d'; c.beginPath(); c.arc(-4, -3, 1.1, 0, TAU); c.arc(5, -3, 1.1, 0, TAU); c.fill();
  } else if (id === 'coin') { ell(c, 0, 0, 13, 13, '#ffc83d', 2.4); ell(c, 0, 0, 8, 8, '#ffdf7a', 1.4); c.fillStyle = '#b8870b'; c.font = '700 12px "Lilita One", sans-serif'; c.textAlign = 'center'; c.fillText('P', 0, 4.5); }
  else if (id === 'ball') { ell(c, 0, 0, 13, 13, '#ff6f91', 2.6); c.save(); c.beginPath(); c.arc(0, 0, 11, 0, TAU); c.clip(); c.fillStyle = '#fff'; c.fillRect(-16, -3, 32, 6); c.restore(); ell(c, -4, -5, 3, 2, '#ffffff99', 0.1); }
  else drawExtraFood(c, id);
  c.restore();
}

/* Cesta de lanches (Chuva) */
export function drawBasket(c, x, y, w = 72) {
  c.save(); c.translate(x, y);
  c.beginPath(); c.moveTo(-w / 2, -16); c.lineTo(w / 2, -16); c.lineTo(w / 2 - 8, 14); c.lineTo(-w / 2 + 8, 14); c.closePath(); fillStroke(c, '#d89a52', 2.8);
  c.strokeStyle = '#a56a2e'; c.lineWidth = 2; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 12, -14); c.lineTo(i * 10, 12); c.stroke(); } c.beginPath(); c.moveTo(-w / 2 + 3, -3); c.lineTo(w / 2 - 3, -3); c.stroke();
  box(c, -w / 2 - 4, -22, w + 8, 10, 5, '#e8b46a', 2.8);
  c.restore();
}

// Itens extras do quarto (shared/extra.mjs): camas, tapetes, plantas, luzes, telas e pôsteres.
Object.assign(FURNITURE, buildExtraRoom({ box, ell, shadow, star, heart, shade, mix, INK, TAU, rug, rr }));
