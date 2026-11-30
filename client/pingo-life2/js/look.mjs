// Aparência do Pingo: estampas, olhos, bocas, bochechas, antenas, auras e acessórios.
// Tudo desenhado em Canvas 2D, no mesmo espaço de coordenadas do corpo (topo da cabeça em 64,43;
// olhos em 50/78,105; base em y=135). Módulo independente: só depende do Canvas.
import { EXTRA_SPEC } from '../shared/extra.mjs?v=20261116-life2f';
import * as XL from './extra-look.mjs?v=20261116-life2f';
import './secret-look.mjs?v=20261116-life2f';
const TAU = Math.PI * 2;
const INK = '#0d1226';
const xKey = (id, sp) => id.slice(2 + sp.shape.length + 1);

function path(ctx, fn) { ctx.beginPath(); fn(ctx); }
function paint(ctx, fill, lw = 2.4, stroke = INK) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }
}
function rrect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function starPath(ctx, x, y, r) {
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
  ctx.closePath();
}
function heartPath(ctx, x, y, s) {
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.6, y - s * 1.1, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.6, y - s * 1.1, x + s * 1.5, y - s * 0.1, x, y + s * 0.9); ctx.closePath();
}
const circle = (ctx, x, y, r, fill, lw = 0) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); paint(ctx, fill, lw); };

/* ───────── estampas (o corpo já está recortado pelo chamador) ───────── */
const PATTERNS = {
  'estampa-barriga': (c, s) => { c.save(); c.globalAlpha = 0.55; c.fillStyle = s.patA; c.beginPath(); c.ellipse(64, 114, 27, 19, 0, 0, TAU); c.fill(); c.restore(); },
  'estampa-bolinhas': (c, s) => { c.save(); c.globalAlpha = 0.68; c.fillStyle = s.patA; for (const [x, y, r] of [[44, 78, 4], [78, 74, 5], [60, 94, 5], [92, 98, 4], [34, 108, 5], [66, 124, 4], [100, 118, 4], [46, 128, 3.5], [84, 84, 3]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } c.restore(); },
  'estampa-listras': (c, s) => { c.save(); c.globalAlpha = 0.45; c.fillStyle = s.patB; for (let y = 64; y < 140; y += 15) c.fillRect(0, y, 128, 7); c.restore(); },
  'estampa-manchas': (c, s) => { c.save(); c.globalAlpha = 0.42; c.fillStyle = s.patB; for (const [x, y, rx, ry, a] of [[42, 92, 9, 7, 0.4], [86, 86, 8, 11, -0.3], [72, 118, 12, 8, 0.2], [34, 122, 7, 6, 0], [97, 114, 6, 9, 0.5], [60, 68, 5, 4, 0]]) { c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU); c.fill(); } c.restore(); },
  'estampa-ondas': (c, s) => { c.save(); c.globalAlpha = 0.8; c.strokeStyle = s.patA; c.lineWidth = 3; c.lineCap = 'round'; for (let k = 0; k < 5; k++) { const y = 70 + k * 14; c.beginPath(); c.moveTo(10, y); for (let x = 10; x < 120; x += 20) c.quadraticCurveTo(x + 5, y - 6, x + 10, y), c.quadraticCurveTo(x + 15, y + 6, x + 20, y); c.stroke(); } c.restore(); },
  'estampa-coracoes': (c, s) => { c.save(); c.globalAlpha = 0.85; c.fillStyle = s.patA; for (const [x, y, z] of [[44, 82, 4], [80, 76, 3.4], [60, 100, 4.4], [96, 104, 3.6], [34, 112, 3.6], [70, 126, 4], [102, 124, 3]]) { c.beginPath(); heartPath(c, x, y, z); c.fill(); } c.restore(); },
  'estampa-xadrez': (c, s) => { c.save(); c.globalAlpha = 0.36; c.fillStyle = s.patB; for (let j = 0; j < 8; j++) for (let i = 0; i < 10; i++) if ((i + j) % 2 === 0) c.fillRect(10 + i * 11, 44 + j * 11, 11, 11); c.restore(); },
  'estampa-estrelas': (c, s) => { c.save(); c.globalAlpha = 0.8; c.fillStyle = s.patA; for (const [x, y, r] of [[46, 80, 5], [82, 74, 4], [62, 96, 6], [96, 100, 5], [34, 106, 4], [72, 124, 5], [100, 122, 3.5], [48, 128, 3.5]]) { c.beginPath(); starPath(c, x, y, r); c.fill(); } c.restore(); },
  'estampa-raios': (c, s) => { c.save(); c.globalAlpha = 0.8; c.fillStyle = s.patA; for (const [x, y, z] of [[44, 86, 1], [86, 82, 0.9], [64, 112, 1.1], [98, 118, 0.8], [30, 118, 0.8]]) { c.beginPath(); c.moveTo(x + 4 * z, y - 11 * z); c.lineTo(x - 5 * z, y + 1 * z); c.lineTo(x, y + 1 * z); c.lineTo(x - 4 * z, y + 12 * z); c.lineTo(x + 6 * z, y - 2 * z); c.lineTo(x + 1 * z, y - 2 * z); c.closePath(); c.fill(); } c.restore(); },
};
export function drawPattern(ctx, id, skin, t = 0) {
  if (skin.stars) {
    ctx.save();
    const g = ctx.createRadialGradient(46, 100, 4, 46, 100, 56); g.addColorStop(0, 'rgba(255,110,230,.45)'); g.addColorStop(1, 'rgba(255,110,230,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 40, 128, 100);
    for (let i = 0; i < 26; i++) { const x = 20 + ((i * 37) % 90), y = 56 + ((i * 53) % 78), tw = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.7); ctx.globalAlpha = 0.35 + 0.65 * tw; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, i % 5 === 0 ? 1.7 : 1, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  PATTERNS[id]?.(ctx, skin);
  if (id && id.startsWith('x-pat-')) { const sp = EXTRA_SPEC[id]; if (sp) { ctx.save(); XL.PAT[sp.shape]?.(ctx, skin, t); ctx.restore(); } }
}

/* ───────── olhos ───────── */
// Desenha o par de olhos abertos no estilo escolhido. `col` é a cor do olho.
export function drawOpenEyes(ctx, style, X, Y, col, blink, tired) {
  const open = 1 - blink;
  let idx = -1;
  for (const x of X) {
    idx++;
    ctx.save(); ctx.translate(x, Y); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineCap = 'round';
    if (style && style.startsWith('x-eyes-') && XL.EYES[style.slice(7)]) { XL.EYES[style.slice(7)](ctx, open, col, idx, performance.now() / 1000); ctx.restore(); continue; }
    switch (style) {
      case 'olhos-pontinhos': ctx.beginPath(); ctx.ellipse(0, 0, 3.2, Math.max(0.5, 3.2 * open), 0, 0, TAU); ctx.fill(); break;
      case 'olhos-grandes':
        ctx.beginPath(); ctx.ellipse(0, 0, 8.6, Math.max(0.6, 9.8 * open), 0, 0, TAU); ctx.fill();
        if (open > 0.5) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(2.8, -3.6, 3.2, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(-2.6, 3.2, 1.6, 0, TAU); ctx.fill(); }
        break;
      case 'olhos-sonolentos':
        ctx.beginPath(); ctx.rect(-9, 0, 18, 10); ctx.save(); ctx.clip(); ctx.beginPath(); ctx.ellipse(0, 0, 6.6, 7.2 * Math.max(0.2, open), 0, 0, TAU); ctx.fill(); ctx.restore();
        ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(-8, -0.5); ctx.lineTo(8, -0.5); ctx.stroke(); break;
      case 'olhos-gato':
        ctx.save(); ctx.scale(1, Math.max(0.12, open));
        ctx.beginPath(); ctx.ellipse(0, 0, 7.6, 8.4, 0, 0, TAU); ctx.fillStyle = '#ffd34d'; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = col; ctx.stroke();
        ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, 1.9, 7, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(2.4, -3.2, 1.7, 0, TAU); ctx.fill(); ctx.restore(); break;
      case 'olhos-brilhantes': {
        ctx.save(); ctx.scale(1, Math.max(0.12, open));
        const g = ctx.createLinearGradient(0, -10, 0, 10); g.addColorStop(0, col); g.addColorStop(1, '#4f8bff');
        ctx.beginPath(); ctx.ellipse(0, 0, 8, 10, 0, 0, TAU); ctx.fillStyle = g; ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(2.6, -4.2, 3.3, 3.8, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(-3, 4, 1.7, 0, TAU); ctx.fill();
        ctx.restore(); break;
      }
      case 'olhos-estrela': ctx.save(); ctx.scale(1, Math.max(0.15, open)); ctx.beginPath(); starPath(ctx, 0, 0, 10.5); ctx.fillStyle = '#ffd34d'; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = col; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore(); break;
      case 'olhos-coracao': ctx.save(); ctx.scale(1, Math.max(0.15, open)); ctx.beginPath(); heartPath(ctx, 0, 0.5, 7.5); ctx.fillStyle = '#ff4f7b'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = col; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-3, -3.2, 1.5, 0, TAU); ctx.fill(); ctx.restore(); break;
      default: {
        const ry = 6.6 * open + 0.6;
        ctx.beginPath(); ctx.ellipse(0, tired ? 1.5 : 0, 6, Math.max(0.6, tired ? ry * 0.62 : ry), 0, 0, TAU); ctx.fill();
        if (blink < 0.4 && !tired) { ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(1.8, -2.2, 1.7, 0, TAU); ctx.fill(); }
      }
    }
    ctx.restore();
  }
}

/* ───────── boca ───────── */
// `m` é a expressão (tiny | smile). Estilos só mudam essas duas; as outras expressões ficam no padrão.
export function drawMouthStyle(ctx, style, m, col) {
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const big = m === 'smile';
  if (style && style.startsWith('x-mouth-') && XL.MOUTH[style.slice(8)]) { XL.MOUTH[style.slice(8)](ctx, big, col); return true; }
  switch (style) {
    case 'boca-gato': ctx.beginPath(); ctx.moveTo(53, 114 - (big ? 1 : 0)); ctx.quadraticCurveTo(58.5, 122 + (big ? 2 : 0), 64, 115); ctx.quadraticCurveTo(69.5, 122 + (big ? 2 : 0), 75, 114 - (big ? 1 : 0)); ctx.stroke(); return true;
    case 'boca-dentinho': ctx.beginPath(); ctx.moveTo(56, 115); ctx.quadraticCurveTo(64, big ? 124 : 120, 72, 115); ctx.stroke(); ctx.beginPath(); rrect(ctx, 62.2, 117.2, 4.6, 5.2, 1.2); paint(ctx, '#fff', 1.4); return true;
    case 'boca-sorrisao': ctx.beginPath(); ctx.moveTo(51, 113); ctx.quadraticCurveTo(64, big ? 132 : 128, 77, 113); ctx.closePath(); ctx.fillStyle = '#2a0f2e'; ctx.fill(); ctx.stroke(); ctx.save(); ctx.clip(); ctx.fillStyle = '#ff7a9a'; ctx.beginPath(); ctx.ellipse(64, 125, 8, 5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(52, 112, 24, 4); ctx.restore(); return true;
    case 'boca-lingua': ctx.beginPath(); ctx.moveTo(57, 115); ctx.quadraticCurveTo(64, big ? 123 : 120, 71, 115); ctx.stroke(); ctx.beginPath(); rrect(ctx, 61, 117.6, 8.6, 8.4, 4); paint(ctx, '#ff7a9a', 1.8, col); ctx.beginPath(); ctx.moveTo(65.3, 118.5); ctx.lineTo(65.3, 122.5); ctx.lineWidth = 1.2; ctx.strokeStyle = '#d94f74'; ctx.stroke(); return true;
    case 'boca-pequena': ctx.beginPath(); ctx.arc(64, 118, big ? 3.6 : 2.6, 0, TAU); ctx.stroke(); return true;
    default: return false;
  }
}

/* ───────── bochechas ───────── */
export function drawCheeksStyle(ctx, style, joy, skin) {
  const blush = () => { ctx.save(); ctx.globalAlpha = 0.55; ctx.fillStyle = skin.cheek; for (const x of [38, 90]) { ctx.beginPath(); ctx.ellipse(x, 114, 6.5, 4, 0, 0, TAU); ctx.fill(); } ctx.restore(); };
  if (style && style.startsWith('x-cheek-') && XL.CHEEK[style.slice(8)]) { XL.CHEEK[style.slice(8)](ctx, joy, skin, performance.now() / 1000); return; }
  switch (style) {
    case 'bochecha-nenhuma': return;
    case 'bochecha-sempre': return blush();
    case 'bochecha-sardas': ctx.save(); ctx.fillStyle = skin.patB; ctx.globalAlpha = 0.75; for (const [x, y] of [[34, 112], [40, 116], [44, 110], [84, 110], [88, 116], [94, 112]]) { ctx.beginPath(); ctx.arc(x, y, 1.5, 0, TAU); ctx.fill(); } ctx.restore(); if (joy) blush(); return;
    case 'bochecha-bigodes': ctx.save(); ctx.strokeStyle = skin.eye; ctx.globalAlpha = 0.7; ctx.lineWidth = 1.7; ctx.lineCap = 'round'; for (const [dx, d] of [[-1, 0], [1, 0]]) for (const dy of [-5, 0, 5]) { ctx.beginPath(); ctx.moveTo(64 + dx * 28, 116 + dy * 0.4); ctx.lineTo(64 + dx * 46, 112 + dy); ctx.stroke(); void d; } ctx.restore(); if (joy) blush(); return;
    case 'bochecha-estrelas': ctx.save(); ctx.fillStyle = '#ffe36e'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2; for (const x of [38, 90]) { ctx.beginPath(); starPath(ctx, x, 114, 5.6); ctx.fill(); ctx.stroke(); } ctx.restore(); return;
    case 'bochecha-listras': ctx.save(); ctx.strokeStyle = '#ff5f6d'; ctx.lineWidth = 3; ctx.lineCap = 'round'; for (const x of [38, 90]) for (const o of [-4, 4]) { ctx.beginPath(); ctx.moveTo(x + o - 2, 109); ctx.lineTo(x + o + 2, 119); ctx.stroke(); } ctx.restore(); return;
    default: if (joy) blush();
  }
}

/* ───────── antena ───────── */
// Chamado já dentro da transformação da antena (origem natural em 64,43; ponta em 73,11).
export function drawTip(ctx, id, skin, t = 0) {
  if (id === 'ponta-nenhuma') return;
  ctx.save(); ctx.shadowColor = skin.glow; ctx.shadowBlur = 8;
  ctx.strokeStyle = skin.line; ctx.lineWidth = 5.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(64, 43); ctx.bezierCurveTo(73, 32, 51, 25, 73, 11); ctx.stroke(); ctx.restore();
  ctx.save(); ctx.translate(73, 10);
  switch (id) {
    case 'ponta-bolinha': circle(ctx, 0, -1, 5.2, skin.line, 0); ctx.globalAlpha = 0.6; circle(ctx, -1.6, -2.8, 1.6, '#fff'); break;
    case 'ponta-folha': ctx.rotate(-0.35); ctx.beginPath(); ctx.moveTo(0, 2); ctx.bezierCurveTo(-10, -2, -9, -16, 0, -21); ctx.bezierCurveTo(9, -16, 10, -2, 0, 2); paint(ctx, '#5cd18c', 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -16); ctx.lineWidth = 1.4; ctx.strokeStyle = '#2aa57a'; ctx.stroke(); break;
    case 'ponta-estrela': ctx.rotate(Math.sin(t * 1.8) * 0.12); ctx.beginPath(); starPath(ctx, 0, -2, 10); paint(ctx, '#ffd34d', 2.2); break;
    case 'ponta-coracao': ctx.beginPath(); heartPath(ctx, 0, -3, 7.6); paint(ctx, '#ff6f91', 2.2); break;
    case 'ponta-flor': for (let i = 0; i < 6; i++) { const a = i * TAU / 6; circle(ctx, Math.cos(a) * 6.2, -1 + Math.sin(a) * 6.2, 4.2, '#ff8fb0', 1.8); } circle(ctx, 0, -1, 3.8, '#ffe36e', 1.8); break;
    case 'ponta-lampada': { const g = 0.7 + 0.3 * Math.sin(t * 3); ctx.save(); ctx.shadowColor = '#fff3a0'; ctx.shadowBlur = 16 * g; circle(ctx, 0, -4, 7, `rgba(255,247,176,${0.75 + 0.25 * g})`, 2); ctx.restore(); ctx.beginPath(); rrect(ctx, -3.6, 2, 7.2, 5, 1.4); paint(ctx, '#aab0cf', 1.8); break; }
    case 'ponta-wifi': ctx.strokeStyle = skin.line; ctx.lineCap = 'round'; ctx.lineWidth = 2.6; for (let i = 0; i < 3; i++) { ctx.globalAlpha = 0.45 + 0.55 * Math.max(0, Math.sin(t * 3 - i * 0.9)); ctx.beginPath(); ctx.arc(0, 3, 6 + i * 5.2, -Math.PI * 0.8, -Math.PI * 0.2); ctx.stroke(); } ctx.globalAlpha = 1; circle(ctx, 0, 3, 2.2, skin.line); break;
    case 'ponta-raio': ctx.beginPath(); ctx.moveTo(4, -14); ctx.lineTo(-6, -1); ctx.lineTo(-0.5, -1); ctx.lineTo(-4, 9); ctx.lineTo(7, -5); ctx.lineTo(1.5, -5); ctx.closePath(); paint(ctx, '#ffe36e', 2); break;
    default: if (id && id.startsWith('x-tip-')) XL.TIP[id.slice(6)]?.(ctx, [], t, skin); break;
  }
  ctx.restore();
}

/* ───────── aura: partículas animadas em volta do Pingo ───────── */
// pass 0 = atrás do corpo, 1 = na frente. Posições vêm só do tempo (sem sorteio): estável e leve.
export function drawAura(ctx, id, skin, t, pass) {
  if (!id || id === 'aura-nenhuma') return;
  const N = 12;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (id === 'aura-wifi') {
    if (pass === 0) for (let k = 0; k < 3; k++) { const ph = (t * 0.45 + k / 3) % 1; ctx.globalAlpha = (1 - ph) * 0.7; ctx.strokeStyle = skin.line; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.ellipse(64, 96, 34 + ph * 60, 30 + ph * 54, 0, 0, TAU); ctx.stroke(); }
    ctx.restore(); return;
  }
  for (let i = pass; i < N; i += 2) {
    const seed = (i * 0.381966) % 1, ph = (t * (0.16 + (i % 3) * 0.05) + i * 0.618034) % 1;
    const fade = Math.sin(Math.PI * ph);
    const x = -6 + seed * 140 + Math.sin(t * 1.3 + i * 2.1) * 6;
    const rise = 142 - ph * 150, fall = -6 + ph * 150;
    ctx.globalAlpha = Math.max(0, fade);
    switch (id) {
      case 'aura-bolhas': ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.fillStyle = 'rgba(190,235,255,.25)'; ctx.beginPath(); ctx.arc(x, rise, 3 + (i % 3) * 1.8, 0, TAU); ctx.fill(); ctx.stroke(); break;
      case 'aura-coracoes': ctx.fillStyle = '#ff6f91'; ctx.beginPath(); heartPath(ctx, x, rise, 3 + (i % 3)); ctx.fill(); break;
      case 'aura-folhas': ctx.save(); ctx.translate(x, fall); ctx.rotate(t * 1.3 + i); ctx.fillStyle = i % 2 ? '#5cd18c' : '#a6e86a'; ctx.beginPath(); ctx.moveTo(0, 5); ctx.quadraticCurveTo(-5, 0, 0, -6); ctx.quadraticCurveTo(5, 0, 0, 5); ctx.fill(); ctx.restore(); break;
      case 'aura-estrelas': { const px = 4 + ((i * 41) % 120), py = 40 + ((i * 29) % 100), tw = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.9); ctx.globalAlpha = tw; ctx.fillStyle = i % 2 ? '#fff6b0' : '#ffffff'; ctx.save(); ctx.translate(px, py); ctx.scale(0.6 + tw * 0.6, 0.6 + tw * 0.6); ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(0.8, -0.8, 6, 0); ctx.quadraticCurveTo(0.8, 0.8, 0, 6); ctx.quadraticCurveTo(-0.8, 0.8, -6, 0); ctx.quadraticCurveTo(-0.8, -0.8, 0, -6); ctx.fill(); ctx.restore(); break; }
      case 'aura-notas': ctx.fillStyle = i % 2 ? skin.line : '#ffffff'; ctx.font = `700 ${14 + (i % 3) * 3}px "Nunito", sans-serif`; ctx.textAlign = 'center'; ctx.fillText(i % 3 ? '♪' : '♫', x, rise); break;
      case 'aura-neve': ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, fall, 1.6 + (i % 3) * 0.8, 0, TAU); ctx.fill(); break;
      case 'aura-fogo': ctx.fillStyle = i % 3 ? '#7fd8ff' : '#ffffff'; ctx.shadowColor = '#37b9ff'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.arc(30 + seed * 70 + Math.sin(t * 3 + i) * 4, 138 - ph * 110, 3.6 * (1 - ph) + 1, 0, TAU); ctx.fill(); break;
      default: if (id.startsWith('x-aura-')) { ctx.save(); XL.AURA[id.slice(7)]?.(ctx, i, x, rise, ph, t); ctx.restore(); } break;
    }
  }
  ctx.restore();
}

/* ───────── costas (atrás do corpo) ───────── */
export function drawBack(ctx, id, skin, t = 0) {
  if (!id) return;
  const flap = Math.sin(t * 3.2) * 0.07;
  const wing = (sign, build) => { ctx.save(); ctx.translate(64 + sign * 38, 98); ctx.scale(sign * 0.74, 0.74); ctx.rotate(-flap); build(); ctx.restore(); };
  switch (id) {
    case 'mochila': ctx.beginPath(); rrect(ctx, 90, 76, 34, 48, 11); paint(ctx, '#ff9a3d', 2.6); ctx.beginPath(); rrect(ctx, 100, 100, 20, 16, 5); paint(ctx, '#e87a1b', 2); ctx.beginPath(); ctx.arc(107, 76, 7, Math.PI, 0); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); break;
    case 'capa': ctx.beginPath(); ctx.moveTo(32, 84); ctx.quadraticCurveTo(64, 70, 96, 84); ctx.lineTo(136, 146); ctx.quadraticCurveTo(64, 158, -8, 146); ctx.closePath(); paint(ctx, '#e8505b', 2.8); ctx.save(); ctx.globalAlpha = 0.25; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(34, 84); ctx.quadraticCurveTo(20, 112, 14, 142); ctx.lineTo(30, 142); ctx.quadraticCurveTo(34, 112, 44, 86); ctx.fill(); ctx.restore(); break;
    case 'asas-anjo': wing(-1, () => angelWing()); wing(1, () => angelWing()); break;
    case 'asas-morcego': wing(-1, () => batWing()); wing(1, () => batWing()); break;
    case 'asas-borboleta': wing(-1, () => butterflyWing()); wing(1, () => butterflyWing()); break;
    default: { const sp = EXTRA_SPEC[id]; if (sp) XL.BACK[sp.shape]?.(ctx, sp.c, t, xKey(id, sp)); }
  }
  function angelWing() { ctx.beginPath(); ctx.moveTo(0, 6); ctx.bezierCurveTo(14, -30, 44, -48, 62, -40); ctx.bezierCurveTo(56, -28, 62, -20, 54, -8); ctx.bezierCurveTo(54, 0, 46, 6, 40, 12); ctx.bezierCurveTo(34, 20, 18, 26, 0, 20); ctx.closePath(); paint(ctx, '#ffffff', 2.6); ctx.save(); ctx.clip(); ctx.strokeStyle = '#cfe6ff'; ctx.lineWidth = 2; for (const [a, b] of [[24, -22], [30, -6], [28, 8]]) { ctx.beginPath(); ctx.moveTo(4, 10); ctx.quadraticCurveTo(a, b - 12, a + 30, b); ctx.stroke(); } ctx.restore(); }
  function batWing() { ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(18, -44); ctx.quadraticCurveTo(34, -30, 40, -48); ctx.quadraticCurveTo(52, -30, 62, -38); ctx.quadraticCurveTo(54, -12, 56, 6); ctx.quadraticCurveTo(40, -2, 36, 14); ctx.quadraticCurveTo(22, 6, 12, 20); ctx.closePath(); paint(ctx, '#6a3fb0', 2.6); ctx.strokeStyle = '#43257a'; ctx.lineWidth = 2; for (const [x, y] of [[40, -48], [18, -44]]) { ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(x, y); ctx.stroke(); } }
  function butterflyWing() { ctx.beginPath(); ctx.moveTo(0, 4); ctx.bezierCurveTo(10, -44, 52, -58, 66, -34); ctx.bezierCurveTo(70, -14, 40, -4, 6, 10); ctx.closePath(); paint(ctx, '#ff9fd0', 2.6); ctx.beginPath(); ctx.moveTo(2, 10); ctx.bezierCurveTo(30, 6, 56, 14, 52, 38); ctx.bezierCurveTo(44, 52, 14, 44, 2, 16); ctx.closePath(); paint(ctx, '#8fdcff', 2.6); circle(ctx, 46, -30, 6, '#fff6b0', 1.6); circle(ctx, 36, 30, 5, '#fff', 1.6); }
}

/* ───────── mãos: item segurado ao lado direito do corpo ───────── */
export function drawHand(ctx, id, skin, t = 0) {
  if (!id) return;
  const hx = 103, hy = 122;
  const sway = Math.sin(t * 2) * 1.6;
  const stick = (x1, y1, x2, y2, color, w = 3.4) => { ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = w + 3; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(); };
  ctx.save();
  switch (id) {
    case 'pirulito': stick(hx, hy, 114, 94, '#ffffff'); ctx.beginPath(); ctx.arc(116, 86, 11, 0, TAU); paint(ctx, '#ff6fa3', 2.4); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(116, 86, 6.5, 0.4, 5.2); ctx.stroke(); ctx.beginPath(); ctx.arc(116, 86, 2.4, 0, 3.6); ctx.stroke(); break;
    case 'balao': ctx.strokeStyle = '#e8ecff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(112 + sway, 96, 118 + sway * 1.5, 62); ctx.stroke(); ctx.save(); ctx.translate(118 + sway * 1.5, 48); ctx.beginPath(); ctx.ellipse(0, 0, 13, 16, 0.08 * sway, 0, TAU); paint(ctx, '#ff5f6d', 2.4); ctx.beginPath(); ctx.moveTo(-2.4, 16); ctx.lineTo(2.4, 16); ctx.lineTo(0, 21); ctx.closePath(); paint(ctx, '#ff5f6d', 2); ctx.globalAlpha = 0.5; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(-4.5, -6, 3, 5, 0.4, 0, TAU); ctx.fill(); ctx.restore(); break;
    case 'flor-mao': stick(hx, hy, 108, 94, '#5cd18c', 3); ctx.save(); ctx.translate(108, 88); for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - Math.PI / 2; circle(ctx, Math.cos(a) * 6.4, Math.sin(a) * 6.4, 4.8, '#ff8fb0', 1.8); } circle(ctx, 0, 0, 4, '#ffe36e', 1.8); ctx.restore(); break;
    case 'controle': ctx.save(); ctx.translate(108, 116); ctx.rotate(-0.25); ctx.beginPath(); rrect(ctx, -18, -9, 36, 18, 8); paint(ctx, '#3a3f78', 2.6); ctx.fillStyle = '#e8ecff'; ctx.fillRect(-12, -2.2, 8, 4.4); ctx.fillRect(-10, -4.2, 4, 8.4); circle(ctx, 8, -1, 2.4, '#ff6fa3', 1); circle(ctx, 13, 2.6, 2.4, '#6ff0b8', 1); ctx.restore(); break;
    case 'microfone': stick(hx, hy, 111, 100, '#555a7a', 4.2); ctx.beginPath(); ctx.arc(113, 93, 8, 0, TAU); paint(ctx, '#c9cde8', 2.4); ctx.strokeStyle = '#8f95b8'; ctx.lineWidth = 1.2; for (const d of [-3.6, 0, 3.6]) { ctx.beginPath(); ctx.moveTo(105.5, 93 + d); ctx.lineTo(120.5, 93 + d); ctx.stroke(); } break;
    case 'varinha': { stick(hx, hy, 118, 92, '#4a3b7a', 3.2); const g = 0.8 + 0.2 * Math.sin(t * 4); ctx.save(); ctx.translate(121, 84); ctx.shadowColor = '#fff6b0'; ctx.shadowBlur = 14 * g; ctx.rotate(Math.sin(t * 2) * 0.15); ctx.beginPath(); starPath(ctx, 0, 0, 10 * g); paint(ctx, '#ffe36e', 2.2); ctx.restore(); break; }
    case 'sorvete-mao': ctx.beginPath(); ctx.moveTo(96, 106); ctx.lineTo(110, 106); ctx.lineTo(103, 130); ctx.closePath(); paint(ctx, '#e8b36a', 2.4); ctx.strokeStyle = '#c48a3d'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(98, 108); ctx.lineTo(106, 118); ctx.moveTo(108, 108); ctx.lineTo(100, 118); ctx.stroke(); circle(ctx, 103, 100, 9, '#ffb0cc', 2.4); circle(ctx, 101, 91, 6.6, '#fff0b0', 2.2); break;
    default: { const sp = EXTRA_SPEC[id]; if (sp && XL.HAND[sp.shape]) { ctx.save(); ctx.translate(hx, hy); XL.HAND[sp.shape](ctx, sp.c, t, xKey(id, sp)); ctx.restore(); } }
  }
  // a mãozinha, na cor do corpo, segurando o item
  ctx.beginPath(); ctx.ellipse(hx, hy, 7.6, 6.6, 0, 0, TAU); paint(ctx, skin.body0, 2.6, INK);
  ctx.restore();
}

/* ───────── acessórios novos (na frente) ───────── */
const HEAD = {
  bone: c => { c.beginPath(); c.moveTo(32, 72); c.bezierCurveTo(32, 50, 46, 41, 64, 41); c.bezierCurveTo(82, 41, 96, 52, 96, 72); c.closePath(); paint(c, '#e8505b', 2.6); c.beginPath(); c.moveTo(60, 70); c.quadraticCurveTo(98, 60, 116, 73); c.quadraticCurveTo(98, 80, 60, 77); c.closePath(); paint(c, '#bf3a46', 2.6); circle(c, 64, 41, 3.6, '#ffffff', 2); },
  'orelha-gato': (c, s) => { for (const sg of [-1, 1]) { c.save(); c.translate(64, 0); c.scale(sg, 1); c.beginPath(); c.moveTo(-30, 72); c.lineTo(-30, 40); c.lineTo(-10, 56); c.closePath(); paint(c, s.body0, 2.6); c.beginPath(); c.moveTo(-26, 64); c.lineTo(-26, 47); c.lineTo(-16, 57); c.closePath(); c.fillStyle = '#ffb0c8'; c.fill(); c.restore(); } },
  'flor-cabeca': c => { c.save(); c.translate(86, 58); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; circle(c, Math.cos(a) * 8, Math.sin(a) * 8, 6, '#ff8fb0', 2); } circle(c, 0, 0, 5, '#ffe36e', 2); c.restore(); },
  'chapeu-festa': c => { c.beginPath(); c.moveTo(42, 70); c.lineTo(86, 70); c.lineTo(64, 16); c.closePath(); paint(c, '#a58bff', 2.6); c.save(); c.clip(); c.fillStyle = '#ffe36e'; for (const [x, y] of [[58, 56], [72, 48], [64, 32], [50, 66], [80, 64]]) { c.beginPath(); c.arc(x, y, 2.6, 0, TAU); c.fill(); } c.restore(); circle(c, 64, 15, 6, '#ff6f91', 2.2); },
  fone: c => { c.lineCap = 'round'; c.beginPath(); c.moveTo(30, 90); c.bezierCurveTo(28, 46, 100, 46, 98, 90); c.lineWidth = 9; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5; c.strokeStyle = '#3a3f78'; c.stroke(); for (const x of [20, 94]) { c.beginPath(); rrect(c, x, 80, 15, 26, 7); paint(c, '#ff6fa3', 2.6); } },
  chef: c => { for (const [x, y, r] of [[46, 54, 13], [64, 44, 15], [82, 54, 13]]) circle(c, x, y, r, '#ffffff', 2.4); c.beginPath(); rrect(c, 40, 62, 48, 16, 5); paint(c, '#ffffff', 2.6); c.strokeStyle = '#dfe6ff'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(52, 65); c.lineTo(52, 75); c.moveTo(64, 65); c.lineTo(64, 75); c.moveTo(76, 65); c.lineTo(76, 75); c.stroke(); },
  cartola: c => { c.beginPath(); rrect(c, 44, 24, 40, 46, 4); paint(c, '#262b52', 2.6); c.beginPath(); c.rect(44, 54, 40, 9); c.fillStyle = '#ff6fa3'; c.fill(); c.beginPath(); c.ellipse(64, 24, 20, 5.4, 0, 0, TAU); paint(c, '#33396c', 2.4); c.beginPath(); c.ellipse(64, 70, 36, 7.4, 0, 0, TAU); paint(c, '#1b1f3a', 2.6); },
  cowboy: c => { c.beginPath(); c.moveTo(42, 68); c.bezierCurveTo(42, 40, 54, 36, 64, 40); c.bezierCurveTo(74, 36, 86, 40, 86, 68); c.closePath(); paint(c, '#c8924f', 2.6); c.beginPath(); c.rect(42, 58, 44, 8); c.fillStyle = '#7a4a22'; c.fill(); c.beginPath(); c.moveTo(16, 62); c.quadraticCurveTo(64, 82, 112, 62); c.quadraticCurveTo(116, 74, 98, 76); c.quadraticCurveTo(64, 82, 30, 76); c.quadraticCurveTo(12, 74, 16, 62); c.closePath(); paint(c, '#b9803f', 2.6); },
  bruxa: c => { c.beginPath(); c.ellipse(64, 70, 38, 7.6, 0, 0, TAU); paint(c, '#3a2a6a', 2.6); c.beginPath(); c.moveTo(42, 68); c.quadraticCurveTo(60, 46, 72, 14); c.quadraticCurveTo(80, 46, 86, 68); c.closePath(); paint(c, '#4b3a8a', 2.6); c.beginPath(); c.moveTo(45, 62); c.quadraticCurveTo(64, 70, 84, 62); c.lineTo(86, 68); c.quadraticCurveTo(64, 76, 42, 68); c.closePath(); c.fillStyle = '#ffd34d'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = INK; c.stroke(); },
  diabinho: c => { for (const sg of [-1, 1]) { c.save(); c.translate(64, 0); c.scale(sg, 1); c.beginPath(); c.moveTo(-22, 62); c.quadraticCurveTo(-36, 50, -28, 34); c.quadraticCurveTo(-22, 46, -12, 54); c.closePath(); paint(c, '#ff4f4f', 2.4); c.restore(); } },
  aureola: (c, s, t) => { c.save(); c.translate(0, Math.sin(t * 2) * 2); c.shadowColor = '#ffd34d'; c.shadowBlur = 12; c.beginPath(); c.ellipse(64, 26, 21, 6.4, 0, 0, TAU); c.lineWidth = 6.4; c.strokeStyle = INK; c.stroke(); c.shadowBlur = 10; c.lineWidth = 4; c.strokeStyle = '#ffe36e'; c.stroke(); c.restore(); },
};
const FACE = {
  'oculos-sol': c => { for (const x of [50, 78]) { c.beginPath(); c.moveTo(x - 14, 96); c.lineTo(x + 14, 96); c.lineTo(x + 11, 113); c.quadraticCurveTo(x, 117, x - 11, 113); c.closePath(); paint(c, '#0b0e24', 2.8); c.save(); c.globalAlpha = 0.35; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 9, 100); c.lineTo(x - 3, 100); c.moveTo(x - 9, 104); c.lineTo(x - 6, 104); c.stroke(); c.restore(); } c.strokeStyle = INK; c.lineWidth = 2.8; c.beginPath(); c.moveTo(63, 99); c.lineTo(65, 99); c.moveTo(36, 98); c.lineTo(28, 94); c.moveTo(92, 98); c.lineTo(100, 94); c.stroke(); },
  'oculos-estrela': c => { for (const x of [50, 78]) { c.beginPath(); starPath(c, x, 105, 15); c.fillStyle = 'rgba(255,200,230,.4)'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#ff6fa3'; c.lineJoin = 'round'; c.stroke(); } c.strokeStyle = '#ff6fa3'; c.lineWidth = 3; c.beginPath(); c.moveTo(63, 103); c.lineTo(65, 103); c.stroke(); },
  bigode: c => { c.beginPath(); c.moveTo(64, 111); c.bezierCurveTo(60, 106, 50, 106, 46, 111); c.bezierCurveTo(44, 117, 52, 118, 56, 114); c.bezierCurveTo(60, 117, 64, 115, 64, 111); c.bezierCurveTo(64, 115, 68, 117, 72, 114); c.bezierCurveTo(76, 118, 84, 117, 82, 111); c.bezierCurveTo(78, 106, 68, 106, 64, 111); c.closePath(); paint(c, '#4a2a1c', 2.2); },
  mascara: c => { c.beginPath(); rrect(c, 30, 93, 68, 24, 12); c.moveTo(62, 105); c.ellipse(50, 105, 9, 9.6, 0, 0, TAU); c.moveTo(87, 105); c.ellipse(78, 105, 9, 9.6, 0, 0, TAU); c.fillStyle = '#e8505b'; c.fill('evenodd'); c.lineWidth = 2.4; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); },
  curativo: c => { c.save(); c.translate(90, 109); c.rotate(-0.5); c.beginPath(); rrect(c, -13, -4.4, 26, 8.8, 4); paint(c, '#ffd0a8', 2); c.beginPath(); c.rect(-4, -4.4, 8, 8.8); c.fillStyle = '#f0b283'; c.fill(); c.fillStyle = '#c98a5e'; for (const [x, y] of [[-1.4, -1.6], [1.4, 1.6], [-1.4, 1.6], [1.4, -1.6]]) { c.beginPath(); c.arc(x, y, 0.6, 0, TAU); c.fill(); } c.restore(); },
};
const NECK = {
  sino: c => { c.lineCap = 'round'; c.beginPath(); c.moveTo(24, 113); c.quadraticCurveTo(64, 134, 104, 113); c.lineWidth = 8; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4.6; c.strokeStyle = '#e8505b'; c.stroke(); c.beginPath(); c.arc(64, 131, 7, 0, TAU); paint(c, '#ffd34d', 2.4); c.beginPath(); c.moveTo(57.4, 133); c.lineTo(70.6, 133); c.lineWidth = 1.6; c.strokeStyle = INK; c.stroke(); circle(c, 64, 136, 1.8, INK); },
  lenco: c => { c.beginPath(); c.moveTo(24, 111); c.quadraticCurveTo(64, 126, 104, 111); c.lineTo(64, 148); c.closePath(); paint(c, '#ff5f6d', 2.6); c.save(); c.clip(); c.fillStyle = '#fff'; for (const [x, y] of [[44, 120], [64, 124], [84, 120], [54, 134], [74, 134], [64, 142]]) { c.beginPath(); c.arc(x, y, 2.2, 0, TAU); c.fill(); } c.restore(); },
  perolas: c => { for (let i = 0; i < 11; i++) { const u = i / 10, x = 26 + u * 76, y = 112 + 21 * Math.sin(Math.PI * u) * 0.95; circle(c, x, y, 3.9, '#fff7fb', 1.6); c.save(); c.globalAlpha = 0.7; circle(c, x - 1.1, y - 1.2, 1, '#fff'); c.restore(); } },
  medalha: c => { c.lineCap = 'round'; for (const [x1, x2] of [[48, 64], [80, 64]]) { c.beginPath(); c.moveTo(x1, 113); c.lineTo(x2, 134); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4; c.strokeStyle = '#e8505b'; c.stroke(); } c.beginPath(); c.arc(64, 140, 9.4, 0, TAU); paint(c, '#ffd34d', 2.6); c.beginPath(); starPath(c, 64, 140, 5.6); c.fillStyle = '#fff3b0'; c.fill(); },
};
// Retorna true se o item foi desenhado aqui.
export function drawNewWear(ctx, w, skin, t = 0) {
  if (w.neck && NECK[w.neck]) { ctx.save(); NECK[w.neck](ctx, skin, t); ctx.restore(); }
  else if (w.neck && EXTRA_SPEC[w.neck]) { const sp = EXTRA_SPEC[w.neck]; ctx.save(); XL.NECK[sp.shape]?.(ctx, sp.c, t, xKey(w.neck, sp)); ctx.restore(); }
  if (w.back === 'capa') { ctx.save(); for (const x of [42, 86]) circle(ctx, x, 112, 3.8, '#ffd34d', 2); ctx.restore(); }
  if (w.back === 'mochila') { ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(90, 84); ctx.quadraticCurveTo(84, 104, 90, 124); ctx.stroke(); ctx.strokeStyle = '#e87a1b'; ctx.lineWidth = 3.2; ctx.stroke(); ctx.restore(); }
  if (w.face && FACE[w.face]) { ctx.save(); FACE[w.face](ctx, skin, t); ctx.restore(); }
  else if (w.face && EXTRA_SPEC[w.face]) { const sp = EXTRA_SPEC[w.face]; ctx.save(); XL.FACE[sp.shape]?.(ctx, sp.c, t, xKey(w.face, sp)); ctx.restore(); }
  if (w.head && HEAD[w.head]) { ctx.save(); HEAD[w.head](ctx, skin, t); ctx.restore(); }
  else if (w.head && EXTRA_SPEC[w.head]) { const sp = EXTRA_SPEC[w.head]; ctx.save(); XL.HEAD[sp.shape]?.(ctx, sp.c, t, xKey(w.head, sp)); ctx.restore(); }
}
export const NEW_HEAD = Object.keys(HEAD), NEW_FACE = Object.keys(FACE), NEW_NECK = Object.keys(NECK);
