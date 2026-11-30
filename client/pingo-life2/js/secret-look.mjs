// Desenhos dos itens secretos (shared/secret.mjs). Mesmas convenções de js/extra-look.mjs.
import { HEAD, FACE, NECK, BACK, HAND, PAT, TIP, AURA, EYES, MOUTH } from './extra-look.mjs?v=20261116-life2f';
const TAU = Math.PI * 2, INK = '#0d1226';
const P = (c, fill, lw = 2.4, st = INK) => { if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = st; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); } };
const RR = (c, x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
const CI = (c, x, y, r, fill, lw = 0) => { c.beginPath(); c.arc(x, y, r, 0, TAU); P(c, fill, lw); };
const LINE = (c, pts, col, w = 2) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.lineWidth = w; c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); };
const hsl = (h, s, l) => { h = ((h % 360) + 360) % 360; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return '#' + [f(0), f(8), f(4)].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join(''); };
const glow = (c, col, b = 10) => { c.shadowColor = col; c.shadowBlur = b; };
const noGlow = c => { c.shadowBlur = 0; c.shadowColor = 'transparent'; };

HEAD.secret = (c, [a, b, d], t, key) => {
  if (key === 'coroabiscoito') {
    c.beginPath(); RR(c, 30, 64, 68, 11, 5); P(c, d, 2.4);
    for (const [x, y] of [[36, 56], [50, 50], [64, 46], [78, 50], [92, 56]]) { CI(c, x, y, 8.4, a, 2.4); for (const [dx, dy] of [[-3, -2], [3, 1], [-1, 4]]) CI(c, x + dx, y + dy, 1.4, b); }
  } else if (key === 'halo') {
    const j = Math.floor(t * 9) % 7 === 0 ? 3 : 0;
    c.save(); glow(c, a, 12);
    for (const [col, dx] of [[b, -2 - j], [a, 2 + j], ['#fff', 0]]) { c.beginPath(); c.ellipse(64 + dx, 32 + Math.sin(t * 2) * 1.5, 24, 7, 0, 0, TAU); c.lineWidth = col === '#fff' ? 3.4 : 2.2; c.globalAlpha = col === '#fff' ? 1 : 0.7; c.strokeStyle = col; c.stroke(); }
    c.restore();
    c.fillStyle = '#fff'; for (const [x, y] of [[40, 28], [88, 36], [64, 22]]) if ((Math.floor(t * 6) + x) % 5 < 2) c.fillRect(x, y, 4, 2);
  }
};
FACE.secret = (c, [a, b, d], t) => {
  c.save(); glow(c, d, 6 + Math.sin(t * 3) * 2); c.beginPath(); RR(c, 42, 108, 44, 18, 4); P(c, b, 2.6); noGlow(c);
  c.fillStyle = a; for (let i = 0; i < 4; i++) { c.beginPath(); RR(c, 46, 111 + i * 4, 36, 2.2, 1); c.fill(); }
  for (const x of [45, 83]) for (const y of [111, 123]) CI(c, x, y, 1.3, '#cfd6ee');
  c.restore();
};
NECK.secret = (c, [a, b, d], t) => {
  c.beginPath(); c.moveTo(22, 112); c.quadraticCurveTo(64, 132, 106, 112); c.lineTo(104, 124); c.quadraticCurveTo(64, 142, 24, 124); c.closePath(); P(c, a, 2.5);
  c.save(); c.clip(); for (let i = 0; i < 8; i++) { c.fillStyle = hsl(t * 80 + i * 45, 0.9, 0.62); c.fillRect(20 + i * 12, 106, 8, 40); } c.restore();
  c.beginPath(); c.moveTo(22, 112); c.quadraticCurveTo(64, 132, 106, 112); c.lineTo(104, 124); c.quadraticCurveTo(64, 142, 24, 124); c.closePath(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke();
  c.beginPath(); RR(c, 88, 120 + Math.sin(t * 3) * 1.5, 12, 26, 3); P(c, hsl(t * 80, 0.9, 0.62), 2.4);
};
BACK.secret = (c, [a, b, d], t) => {
  const j = Math.floor(t * 10) % 9 === 0 ? 2 : 0;
  for (const sg of [-1, 1]) {
    c.save(); c.translate(64, 0); c.scale(sg, 1);
    const rows = [[0, 80, 4], [1, 74, 6], [2, 68, 8], [3, 76, 7], [4, 84, 5], [5, 92, 3]];
    for (const [r, y, n] of rows) for (let i = 0; i < n; i++) {
      const x = 40 + i * 7 - r * 2, w = 6, jit = ((i * 7 + r * 3 + Math.floor(t * 4)) % 5 === 0) ? 2 : 0;
      c.fillStyle = b; c.fillRect(x - 1 - j, y + r * 0 + jit, w, w); c.fillStyle = a; c.fillRect(x + 1 + j, y + jit, w, w); c.fillStyle = d; c.globalAlpha = 0.8; c.fillRect(x, y + jit, w, w); c.globalAlpha = 1;
    }
    c.restore();
  }
};
HAND.secret = (c, [a, b, d], t) => {
  c.save(); c.rotate(0.5);
  const fl = 0.75 + 0.25 * Math.sin(t * 23) * Math.sin(t * 7);
  c.save(); c.globalAlpha = 0.26 * fl; const g = c.createLinearGradient(0, -38, 0, -130); g.addColorStop(0, a); g.addColorStop(1, 'rgba(255,233,160,0)'); c.fillStyle = g;
  c.beginPath(); c.moveTo(-6, -38); c.lineTo(6, -38); c.lineTo(34, -130); c.lineTo(-34, -130); c.closePath(); c.fill(); c.restore();
  c.beginPath(); RR(c, -5, -26, 10, 32, 3); P(c, b, 2.2); c.beginPath(); RR(c, -8, -36, 16, 11, 3); P(c, d, 2.2);
  c.save(); glow(c, a, 10 * fl); c.beginPath(); c.ellipse(0, -37, 6, 2.6, 0, 0, TAU); c.fillStyle = a; c.fill(); c.restore();
  LINE(c, [[-2, -16], [-2, -4]], d, 1.6);
  c.restore();
};
AURA.meialua = (c, i, x, y, ph, t) => {
  if (i > 1) return;
  const ang = t * 0.9 + i * Math.PI, cx = 64 + Math.cos(ang) * 54, cy = 92 + Math.sin(ang) * 24;
  c.save(); c.globalAlpha = 0.9; c.translate(cx, cy); c.rotate(ang + 0.6); glow(c, '#fff3b0', 10); c.beginPath(); c.moveTo(0, -9); c.arc(0, 0, 9, -Math.PI / 2, Math.PI / 2, true); c.quadraticCurveTo(-8, 0, 0, -9); c.fillStyle = '#fff3b0'; c.fill(); c.restore();
};
EYES.vazio = (c, o, col, idx, t) => {
  c.save(); c.beginPath(); c.ellipse(0, 0, 8.6, Math.max(0.7, 10 * o), 0, 0, TAU); c.fillStyle = '#04040e'; c.fill(); glow(c, '#fff', 6); c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,255,255,.9)'; c.stroke(); noGlow(c);
  c.fillStyle = '#fff'; c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2 + idx); c.beginPath(); c.arc(0, 0, 1.3, 0, TAU); c.fill(); c.restore();
};
MOUTH.ziper = (c, big, col) => {
  c.lineWidth = 2.6; c.strokeStyle = col; c.lineCap = 'round'; c.beginPath(); c.moveTo(48, 116); c.lineTo(80, 116); c.stroke();
  c.fillStyle = col; for (let x = 51; x < 79; x += 5) { c.fillRect(x, 113.4, 2, 2.4); c.fillRect(x + 2.5, 116.4, 2, 2.4); }
  c.beginPath(); RR(c, 79, 113, 7, 9, 2); P(c, '#cfd6ee', 1.8);
};
PAT.codigo = (c, s, t) => {
  c.save(); c.font = '700 9px monospace'; c.textAlign = 'center';
  for (let x = 24; x < 110; x += 10) { const sp = 24 + (x * 7) % 18, y0 = ((t * sp + x * 13) % 120) + 30; for (let k = 0; k < 4; k++) { c.globalAlpha = (0.65 - k * 0.15); c.fillStyle = k ? '#2fd87a' : '#c8ffe0'; c.fillText(((x + k * 3 + Math.floor(t * 3 + k)) % 2) ? '1' : '0', x, y0 - k * 10); } }
  c.restore();
};
TIP.cometa = (c, [], t, s) => {
  c.save(); glow(c, '#ffd34d', 10); c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 3.2 : 7; c.lineTo(Math.cos(a) * r, -8 + Math.sin(a) * r); } c.closePath(); c.fillStyle = '#ffd34d'; c.fill(); noGlow(c);
  const g = c.createLinearGradient(0, -8, -26, 10); g.addColorStop(0, 'rgba(255,211,77,.9)'); g.addColorStop(1, 'rgba(255,211,77,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(-3, -9); c.lineTo(-30, 8 + Math.sin(t * 6) * 2); c.lineTo(2, -4); c.closePath(); c.fill(); c.restore();
};
