// Segredo "pingotita" (código secreto). Três atos:
//   1) runDuct():   duto escuro em primeira pessoa → susto de tela rachada → glitch → volta ao jogo com o botão quebrado
//   2) brokenClick(): o botão quebrado reclama; no fim o Pingo perde a paciência
//   3) feast():     o "cursor" do Pingo pega cada botão da tela, leva à boca e ele come tudo; zoom no rosto; o jogo "fecha"
// Segurança: aviso antes de começar e saída a qualquer momento apertando Esc 3 vezes. Respeita o botão de som.
import { sfx, audio, isMuted } from './sfx.mjs?v=20261116-life2f';

const $ = s => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = u => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const STORE = 'pingo2-titan';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const titanStage = () => { try { return localStorage.getItem(STORE) || ''; } catch { return ''; } };
const setStage = v => { try { v ? localStorage.setItem(STORE, v) : localStorage.removeItem(STORE); } catch {} };

/* ───────── controle de cancelamento (Esc 3 vezes) ───────── */
const run = { aborted: false, cleanups: [], active: false };
class Abort extends Error {}
const chk = () => { if (run.aborted) throw new Abort('abort'); };
const sleep = ms => new Promise((res, rej) => setTimeout(() => (run.aborted ? rej(new Abort('abort')) : res()), ms));
const tween = (ms, fn) => new Promise((res, rej) => {
  const t0 = performance.now();
  const f = now => { if (run.aborted) return rej(new Abort('abort')); const u = Math.min(1, (now - t0) / ms); fn(u); u < 1 ? requestAnimationFrame(f) : res(); };
  requestAnimationFrame(f);
});
function begin() {
  run.aborted = false; run.cleanups = []; run.active = true;
  const presses = [];
  // Cada Esc conta; sair do bloqueio do mouse também conta (o navegador engole o primeiro Esc quando o mouse está preso).
  const hit = () => { const now = performance.now(); presses.push(now); while (presses.length && now - presses[0] > 6000) presses.shift(); if (presses.length >= 3) { run.aborted = true; cleanup(); } };
  run.hit = hit;
  const kd = e => { if (e.key === 'Escape' && !e.repeat) hit(); };
  addEventListener('keydown', kd, true);
  run.cleanups.push(() => removeEventListener('keydown', kd, true));
  // Saída de segurança também para tela de toque (sem teclado): um X discreto no canto.
  const x = el('<button class="tt-x" type="button" aria-label="Sair do segredo">×</button>'); document.body.append(x);
  x.addEventListener('click', () => { run.aborted = true; cleanup(); }); run.cleanups.push(() => x.remove());
}
function cleanup() { const fns = run.cleanups.splice(0).reverse(); for (const f of fns) { try { f(); } catch {} } run.active = false; }

/* ───────── áudio ───────── */
function noiseBuf(ctx, sec) { const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
function bus(ctx, level = 1, drive = false) {
  const out = ctx.createGain(); out.gain.value = level;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -9; comp.ratio.value = 20; comp.attack.value = 0.001; comp.release.value = 0.25;
  let head = comp;
  if (drive) { const sh = ctx.createWaveShaper(), cv = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(x * 3.2); } sh.curve = cv; sh.connect(comp); head = sh; }
  comp.connect(out); out.connect(ctx.destination);
  return head;
}
function burst(ctx, dest, t, dur, type, freq, gain, q = 1) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx, dur + 0.05);
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur + 0.05);
}
function tone(ctx, dest, t, f0, f1, dur, gain, type = 'sine') {
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}
const live = () => { if (isMuted()) return null; const a = audio(); return a && a.ctx.state !== 'closed' ? a.ctx : null; };

function ambient() {
  const ctx = live(); if (!ctx) return () => {};
  const out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination); out.gain.linearRampToValueAtTime(1, ctx.currentTime + 2.5);
  const nodes = [];
  for (const f of [46, 48.4]) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0.05; o.connect(g); g.connect(out); o.start(); nodes.push(o); }
  const w = ctx.createBufferSource(); w.buffer = noiseBuf(ctx, 3); w.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 260; bp.Q.value = 0.7; const wg = ctx.createGain(); wg.gain.value = 0.045;
  w.connect(bp); bp.connect(wg); wg.connect(out); w.start(); nodes.push(w);
  let alive = true;
  const clang = () => { if (!alive) return; const c2 = live(); if (c2) { const t = c2.currentTime; const d = c2.createGain(); d.gain.value = 0.6; d.connect(out); burst(c2, d, t, 1.1, 'bandpass', 900, 0.07, 3); tone(c2, d, t, 190, 150, 1.4, 0.05); } setTimeout(clang, rand(9000, 17000)); };
  setTimeout(clang, rand(6000, 11000));
  return () => { alive = false; try { out.gain.cancelScheduledValues(0); out.gain.value = 0; nodes.forEach(n => { try { n.stop(); } catch {} }); } catch {} };
}
function footstep() {
  const ctx = live(); if (!ctx) return; const t = ctx.currentTime, d = ctx.createGain(); d.gain.value = 0.7; d.connect(ctx.destination);
  burst(ctx, d, t, 0.09, 'lowpass', 520, 0.13); tone(ctx, d, t, 78, 52, 0.12, 0.16);
}
// Soco no vidro: sem aviso, sem crescendo. O limitador segura o pico para não estourar o alto-falante.
function punch() {
  const ctx = live(); if (!ctx) return; const t = ctx.currentTime, dest = bus(ctx, 0.95, true);
  tone(ctx, dest, t, 150, 34, 0.34, 1.0); tone(ctx, dest, t, 90, 40, 0.5, 0.7, 'triangle');
  burst(ctx, dest, t, 0.2, 'lowpass', 700, 0.95); burst(ctx, dest, t, 0.006, 'bandpass', 1800, 1.0, 0.6);
  for (let i = 0; i < 5; i++) burst(ctx, dest, t + i * 0.021, 0.16, 'highpass', 2400, 0.55);
  for (let i = 0; i < 9; i++) tone(ctx, dest, t + 0.05 + Math.random() * 0.5, rand(2600, 7200), rand(2000, 5000), rand(0.12, 0.3), 0.07, 'triangle');
}
function glitchSound(ms) {
  const ctx = live(); if (!ctx) return; const dest = bus(ctx, 0.4);
  for (let i = 0; i < 9; i++) { const t = ctx.currentTime + Math.random() * (ms / 1000); burst(ctx, dest, t, rand(0.03, 0.12), i % 2 ? 'bandpass' : 'highpass', rand(500, 5000), rand(0.2, 0.5), 2); }
}
function chomp() {
  const ctx = live(); if (!ctx) return; const t = ctx.currentTime, dest = bus(ctx, 0.95, true);
  tone(ctx, dest, t, 120, 30, 0.5, 1.0); burst(ctx, dest, t, 0.25, 'lowpass', 900, 0.9); burst(ctx, dest, t + 0.02, 0.05, 'highpass', 3000, 0.7);
  burst(ctx, dest, t + 0.16, 0.12, 'bandpass', 1200, 0.5, 1.4);
}
function rumble(sec) {
  const ctx = live(); if (!ctx) return () => {}; const t = ctx.currentTime, out = ctx.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.5, t + sec); out.connect(ctx.destination);
  const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(38, t); o.frequency.exponentialRampToValueAtTime(26, t + sec); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160; o.connect(lp); lp.connect(out); o.start(t);
  return () => { try { out.gain.cancelScheduledValues(0); out.gain.value = 0; o.stop(); } catch {} };
}

/* ───────── ATO 1: o duto ───────── */
const hash = n => { n = Math.imul(n ^ (n >>> 15), 2246822507); n = Math.imul(n ^ (n >>> 13), 3266489909); return (n ^ (n >>> 16)) >>> 0; };
function drawDuct(c, W, H, z, flick, bobY, swayX) {
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  const cx = W / 2 + swayX, cy = H / 2 + bobY, f = Math.min(W, H) * 0.64, hw = 1, hh = 0.8, step = 1.1, N = 34, zoff = z % step, idx0 = Math.floor(z / step);
  const P = (X, Y, d) => [cx + X / d * f, cy + Y / d * f];
  const quad = (pts, col) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = col; c.fill(); };
  const shadeC = (r, g, b, k) => `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`;
  for (let k = N; k >= 1; k--) {
    const dA = k * step - zoff, dB = Math.max(0.1, (k - 1) * step - zoff); if (dA <= 0.1) continue;
    const idx = idx0 + k, fog = Math.max(0, 1 - dA / (N * step * 0.74)), b = Math.pow(fog, 1.7) * flick; if (b < 0.004) continue;
    const A = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([X, Y]) => P(X, Y, dA)), B = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([X, Y]) => P(X, Y, dB));
    const alt = idx % 2 ? 1 : 0.9;
    quad([B[3], B[2], A[2], A[3]], shadeC(78, 84, 96, b * alt)); quad([B[0], B[1], A[1], A[0]], shadeC(44, 48, 58, b * alt));
    quad([B[0], B[3], A[3], A[0]], shadeC(98, 104, 116, b * alt)); quad([B[1], B[2], A[2], A[1]], shadeC(90, 96, 108, b * alt));
    const h = hash(idx);
    if (h % 9 === 0) { const side = h % 2 ? -1 : 1; c.strokeStyle = shadeC(20, 22, 28, b); c.lineWidth = Math.max(1, f / dB * 0.012); for (let s = 0; s < 5; s++) { const Y = -0.35 + s * 0.17, p0 = P(side * hw, Y, dB), p1 = P(side * hw, Y, dA); c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.stroke(); } }
    if (h % 13 === 1) { const p0 = P(-0.5, -hh, dB), p1 = P(-0.5, -hh, dA); c.strokeStyle = shadeC(70, 40, 30, b); c.lineWidth = Math.max(1, f / dB * 0.03); c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.stroke(); }
    c.strokeStyle = shadeC(8, 9, 12, Math.min(1, b * 3)); c.lineWidth = Math.max(1, f / dB * 0.02); c.beginPath(); B.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.stroke();
    c.fillStyle = shadeC(150, 156, 170, b); const rr = Math.max(0.8, f / dB * 0.011); for (const [X, Y] of [[-hw, -0.6], [-hw, 0.6], [hw, -0.6], [hw, 0.6]]) { const [px, py] = P(X * 0.985, Y, dB); c.beginPath(); c.arc(px, py, rr, 0, 6.3); c.fill(); }
  }
  const R = Math.max(W, H), g = c.createRadialGradient(cx, cy, R * 0.03, cx, cy, R * 0.6);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.4, 'rgba(0,0,0,.72)'); g.addColorStop(1, 'rgba(0,0,0,.98)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 70; i++) c.fillRect(Math.random() * W, Math.random() * H, 1.2, 1.2);
}
// Vidro rachado por um soco (sem o soco): rachaduras radiais e em anel, estilhaços deslocados.
function drawCrack(c, W, H, snap) {
  c.drawImage(snap, 0, 0, W, H);
  const ix = W * rand(0.36, 0.6), iy = H * rand(0.36, 0.6), R = Math.hypot(W, H), spokes = 22, base = Math.random() * 6.28, ang = [];
  for (let i = 0; i < spokes; i++) ang.push(base + i / spokes * 6.283 + rand(-0.1, 0.1));
  for (let i = 0; i < spokes; i++) {
    const a0 = ang[i], a1 = ang[(i + 1) % spokes] + (i === spokes - 1 ? 6.283 : 0);
    for (let j = 0; j < 7; j++) {
      const r0 = R * (0.02 + j * j * 0.012) + (j ? rand(0, 12) : 0), r1 = R * (0.02 + (j + 1) * (j + 1) * 0.012) + rand(0, 12);
      c.save(); c.beginPath(); c.moveTo(ix + Math.cos(a0) * r0, iy + Math.sin(a0) * r0); c.lineTo(ix + Math.cos(a0) * r1, iy + Math.sin(a0) * r1); c.lineTo(ix + Math.cos(a1) * r1, iy + Math.sin(a1) * r1); c.lineTo(ix + Math.cos(a1) * r0, iy + Math.sin(a1) * r0); c.closePath(); c.clip();
      const dx = rand(-5, 5) * (1 + (7 - j) * 0.15), dy = rand(-5, 5) * (1 + (7 - j) * 0.15); c.drawImage(snap, dx, dy, W, H); c.fillStyle = `rgba(${200 + rand(0, 55) | 0},255,255,${rand(0.02, 0.09)})`; c.fillRect(0, 0, W, H); c.restore();
    }
  }
  const lines = [];
  const crack = (x, y, a, len, w, depth) => {
    const pts = [[x, y]]; let px = x, py = y, pa = a, left = len;
    while (left > 0) { const sg = rand(16, 60); pa += rand(-0.22, 0.22); px += Math.cos(pa) * sg; py += Math.sin(pa) * sg; left -= sg; pts.push([px, py]); if (depth < 2 && Math.random() < 0.3) crack(px, py, pa + rand(-0.9, 0.9), left * rand(0.4, 0.8), w * 0.6, depth + 1); if (px < -50 || px > W + 50 || py < -50 || py > H + 50) break; }
    lines.push([pts, w]);
  };
  for (const a of ang) crack(ix, iy, a, R * rand(0.35, 1.0), 1.6, 0);
  for (const r of [34, 78, 130, 200, 300, 430]) for (let i = 0; i < spokes; i++) { if (Math.random() < 0.35) continue; const a0 = ang[i] + rand(-0.04, 0.04), a1 = ang[(i + 1) % spokes] + (i === spokes - 1 ? 6.283 : 0) + rand(-0.04, 0.04); lines.push([[[ix + Math.cos(a0) * r, iy + Math.sin(a0) * r], [ix + Math.cos((a0 + a1) / 2) * r * rand(0.9, 1.1), iy + Math.sin((a0 + a1) / 2) * r * rand(0.9, 1.1)], [ix + Math.cos(a1) * r, iy + Math.sin(a1) * r]], 1]); }
  for (const pass of [[3.4, 'rgba(0,0,0,.55)', 1], [1.2, 'rgba(255,255,255,.9)', 0], [0.5, '#fff', 0]]) {
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [pts, w] of lines) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.lineWidth = pass[0] * (w / 1.6 > 0.4 ? w / 1.6 : 0.4); c.strokeStyle = pass[1]; c.stroke(); }
  }
  c.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + rand(-0.2, 0.2), r = rand(8, 22); c.lineTo(ix + Math.cos(a) * r, iy + Math.sin(a) * r); } c.closePath(); c.fillStyle = 'rgba(0,0,0,.85)'; c.fill();
  const g = c.createRadialGradient(ix, iy, 4, ix, iy, R * 0.35); g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
}
function drawGlitch(c, W, H, base, u, noFlash) {
  c.drawImage(base, 0, 0, W, H);
  const n = 5 + Math.floor(rand(0, 8) * (1 - u * 0.5));
  for (let i = 0; i < n; i++) { const y = rand(0, H), h = rand(4, H * 0.12), dx = rand(-1, 1) * W * 0.12 * (1 - u * 0.6); c.drawImage(base, 0, y, W, h, dx, y, W, h); }
  c.globalAlpha = 0.18 * (1 - u); for (const [col, dx] of [['#ff0044', -8], ['#00e5ff', 8]]) { c.fillStyle = col; c.fillRect(dx, rand(0, H), W, rand(2, 30)); } c.globalAlpha = 1;
  c.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 160; i++) c.fillRect(Math.random() * W, Math.random() * H, rand(1, 6), rand(1, 3));
  c.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1.4);
  if (!noFlash && Math.random() < 0.05) { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); }
}

export async function runDuct(env) {
  const { api, music, syncMusic, toast } = env;
  begin();
  const root = el(`<div class="tt-duct" role="dialog" aria-modal="true" aria-label="Segredo"><canvas></canvas><div class="tt-card"><h3>Segredo do Pingo</h3><p>Este segredo tem terror: escuridão, susto com som alto, vidro quebrando e efeitos de glitch.</p><p class="tt-small">Para sair a qualquer momento: aperte Esc 3 vezes ou toque no × do canto.</p><div class="tt-row"><button class="btn primary" data-go type="button">Entrar</button><button class="btn" data-no type="button">Agora não</button></div></div></div>`);
  document.body.append(root); run.cleanups.push(() => root.remove());
  music.setContext('titan', { pause: true }); run.cleanups.push(() => syncMusic());
  const choice = await new Promise(res => { root.querySelector('[data-go]').onclick = () => res(true); root.querySelector('[data-no]').onclick = () => res(false); run.cleanups.push(() => res(false)); });
  if (!choice || run.aborted) { cleanup(); return 'cancel'; }
  try { await api.secretStart('pingotita'); } catch (err) { toast?.(err.message, 'bad'); cleanup(); return 'cancel'; }
  root.querySelector('.tt-card').remove(); sfx.unlock();
  const cv = root.querySelector('canvas'), dpr = Math.min(1.5, devicePixelRatio || 1);
  const W = cv.width = Math.min(1100, Math.floor(innerWidth * dpr)), H = cv.height = Math.min(900, Math.floor(innerHeight * dpr)), c = cv.getContext('2d');
  const stopAmb = ambient(); run.cleanups.push(stopAmb);
  const walk = rand(28, 44) * 1000; let z = 0, phase = 0, last = performance.now(), el0 = last, steps = 0, flick = 1, stop = false;
  const snap = document.createElement('canvas'); snap.width = W; snap.height = H;
  await new Promise((res, rej) => {
    const frame = now => {
      if (run.aborted) return rej(new Abort('abort'));
      const dt = Math.min(0.06, (now - last) / 1000); last = now; z += 1.35 * dt; phase += dt * 5.2;
      const st = Math.floor(phase / Math.PI); if (st > steps) { steps = st; footstep(); }
      if (Math.random() < 0.012) flick = rand(0.55, 0.85); flick += (1 - flick) * 0.18;
      drawDuct(c, W, H, z, flick, Math.abs(Math.sin(phase)) * H * 0.013, Math.sin(phase * 0.5) * W * 0.005);
      if (now - el0 > walk) { snap.getContext('2d').drawImage(cv, 0, 0); stop = true; return res(); }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  // O susto: tudo para de uma vez (sem crescendo) e o soco vem no mesmo instante.
  stopAmb(); punch(); drawCrack(c, W, H, snap);
  const crackImg = document.createElement('canvas'); crackImg.width = W; crackImg.height = H; crackImg.getContext('2d').drawImage(cv, 0, 0);
  if (!reduced()) await tween(160, u => { cv.style.transform = `translate(${rand(-1, 1) * 14 * (1 - u)}px,${rand(-1, 1) * 10 * (1 - u)}px)`; }); cv.style.transform = '';
  await sleep(1300);
  glitchSound(2300);
  const gl = reduced() ? 600 : 2400, flashAt = [0.3, 0.62, 0.9].map(v => v + rand(-0.04, 0.04));
  await tween(gl, u => { const base = u < 0.55 ? crackImg : snap; drawGlitch(c, W, H, base, u, reduced() || false); if (flashAt.some(f => Math.abs(f - u) < 0.012)) { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); } });
  c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
  await sleep(350);
  setStage('broken');
  root.style.transition = 'opacity .4s'; root.style.opacity = '0'; await sleep(420);
  cleanup();
  return 'broken';
}

/* ───────── ATO 2: o botão quebrado ───────── */
const NOS = ['Não.', 'Você não quer fazer isso.', 'Esse botão não funciona mais.', 'Para.', 'Eu estou pedindo.', 'Última vez que eu peço…', 'Chega.'];
let clicks = 0;
export function brokenClick(env) {
  const { scene } = env; sfx.deny();
  const i = Math.min(clicks, NOS.length - 1); clicks++;
  scene.say(NOS[i], 2200); scene.p.reactT = 1; scene.p.mouth = i >= 4 ? 'frown' : 'none'; if (i >= 3) scene.p.eyes = 'wide';
  return clicks >= NOS.length;
}

/* ───────── ATO 3: o Pingo come tudo ───────── */
const ARROW = '<svg width="30" height="30" viewBox="0 0 24 24"><path d="M3 2l17 8.5-7.2 2.2L9.5 20z" fill="#fff" stroke="#000" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const lastPtr = { x: innerWidth * 0.5, y: innerHeight * 0.5 };
addEventListener('pointermove', e => { lastPtr.x = e.clientX; lastPtr.y = e.clientY; }, { passive: true });

export function feast(env) {
  // Começa já no clique do jogador (gesto do usuário) para poder prender o mouse.
  const { scene, S, api, syncMusic, music } = env;
  begin();
  const shield = el('<div class="tt-shield"></div>'); document.body.append(shield); run.cleanups.push(() => shield.remove());
  document.body.classList.add('titan-on'); run.cleanups.push(() => document.body.classList.remove('titan-on'));
  const lock = () => { try { const r = shield.requestPointerLock?.(); r?.catch?.(() => {}); } catch {} };
  lock(); shield.addEventListener('click', lock);
  run.cleanups.push(() => { try { if (document.pointerLockElement) document.exitPointerLock(); } catch {} });
  const cur = el(`<div class="tt-cursor">${ARROW}</div>`); document.body.append(cur); run.cleanups.push(() => cur.remove());
  let cx = lastPtr.x, cy = lastPtr.y;
  const place = (extra = '') => { cur.style.transform = `translate(${cx - 3}px,${cy - 2}px) ${extra}`; };
  place();
  S.busy = true; run.cleanups.push(() => { S.busy = false; });
  music.setContext('titan', { pause: true }); run.cleanups.push(() => syncMusic());
  scene.titan = { hidden: new Set(), maw: 0, chew: 0, look: null, mood: 'calm', mouth: 'smile', dark: 0 }; run.cleanups.push(() => { scene.titan = null; });
  const T = scene.titan;
  const hiddenEls = []; run.cleanups.push(() => { for (const [e, v] of hiddenEls) { e.style.visibility = v; e.style.transition = ''; e.style.transform = ''; e.style.opacity = ''; } });
  const frame = $('.stage-frame'); run.cleanups.push(() => { if (frame) { frame.style.transform = ''; frame.style.zIndex = ''; frame.style.transformOrigin = ''; frame.style.position = ''; } });
  const black = el('<div class="tt-black"></div>'); document.body.append(black); run.cleanups.push(() => black.remove());
  const crumbs = []; run.cleanups.push(() => crumbs.forEach(n => n.remove()));

  /* geometria */
  const mouthPos = () => { const r = scene.cv.getBoundingClientRect(), p = scene.p; return { x: r.left + p.x * r.width / 640, y: r.top + (p.y - p.jump - 20 * p.s * p.sy) * r.height / 480, r }; };
  const toScene = (x, y) => { const r = scene.cv.getBoundingClientRect(); return { x: (x - r.left) * 640 / r.width, y: (y - r.top) * 480 / r.height }; };
  const sync = () => { T.look = toScene(cx, cy); };
  const say = (t, ms) => scene.say(t, ms || 2000);
  const move = async (tx, ty, ms, carry) => {
    const sx = cx, sy = cy, dx = tx - sx, dy = ty - sy, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, wob = rand(-1, 1) * Math.min(80, len * 0.12);
    await tween(ms, u => { const e = ease(u), w = Math.sin(u * Math.PI) * wob; cx = sx + dx * e + nx * w; cy = sy + dy * e + ny * w; place(carry ? 'scale(.85)' : ''); sync(); if (carry) carry(cx, cy, u); });
  };
  const chewFx = async n => {
    const m = mouthPos(), sc = toScene(m.x, m.y);
    for (let i = 0; i < 8; i++) scene.part('crumb', sc.x + rand(-14, 14), sc.y + rand(-4, 8), rand(-70, 70), rand(-130, -40), 0.8, rand(2.5, 5), ['#ffd34d', '#ff7a9a', '#9fe8ff', '#fff'][i % 4]);
    await tween(n, u => { T.chew = Math.sin(u * Math.PI * 3) * 0.9; T.maw = 0.12 + 0.1 * Math.abs(Math.sin(u * Math.PI * 3)); }); T.chew = 0; T.maw = 0;
  };

  /* fuga */
  let mv = 0, coolUntil = 0, lastX = null, lastY = null;
  const flee = () => { const now = performance.now(); if (now < coolUntil) return; coolUntil = now + 5200; say('Tentar fugir é inútil.', 2400); sfx.ouch?.(); cur.classList.add('shake'); setTimeout(() => cur.classList.remove('shake'), 500); };
  const onMove = e => { const d = document.pointerLockElement ? Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0) : (lastX == null ? 0 : Math.abs(e.clientX - lastX) + Math.abs(e.clientY - lastY)); lastX = e.clientX; lastY = e.clientY; mv += d; };
  const decay = setInterval(() => { if (mv > 260) flee(); mv *= 0.4; }, 400);
  const onLeave = () => flee(), onLock = () => { if (!document.pointerLockElement) { run.hit?.(); if (!run.aborted) flee(); } };
  document.addEventListener('mousemove', onMove, true); document.documentElement.addEventListener('mouseleave', onLeave); document.addEventListener('pointerlockchange', onLock);
  run.cleanups.push(() => { clearInterval(decay); document.removeEventListener('mousemove', onMove, true); document.documentElement.removeEventListener('mouseleave', onLeave); document.removeEventListener('pointerlockchange', onLock); });

  const t0 = performance.now();
  const go = (async () => {
    await sleep(500);
    try { await api.secretStart('pingotita'); } catch {}
    say('Eu avisei.', 1800); await sleep(1500);
    /* alvos: tudo que o jogador clicaria */
    const vis = e => { if (!e || e.hidden) return false; const r = e.getBoundingClientRect(); return r.width > 8 && r.height > 8 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth && getComputedStyle(e).visibility !== 'hidden'; };
    const sels = ['.top-right .icon-btn', '#coins', '#lvl', '#needs .need', '#tabs [data-tab]', '#panel .btn', '#panel .chip', '#panel .item'];
    const targets = []; for (const s of sels) { let n = 0; for (const e of document.querySelectorAll(s)) if (vis(e) && !targets.includes(e) && n++ < (s.startsWith('#panel') ? 4 : 9)) targets.push(e); }
    const lines = ['Isso agora é meu.', 'Nham.', 'Mais um.', 'Delicioso.', 'Não sobra nada.'];
    let idx = 0;
    for (const e of targets.slice(0, 20)) {
      chk(); const r = e.getBoundingClientRect(), fast = idx > 9 ? 0.32 : idx > 4 ? 0.55 : 1;
      await move(r.left + r.width / 2, r.top + r.height / 2, 760 * fast);
      const clone = e.cloneNode(true); clone.removeAttribute('id'); clone.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
      Object.assign(clone.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: '0', zIndex: 9996, pointerEvents: 'none', transformOrigin: 'center', visibility: 'visible' });
      document.body.append(clone); crumbs.push(clone); hiddenEls.push([e, e.style.visibility]); e.style.visibility = 'hidden'; sfx.tap();
      const m0 = mouthPos(), sx = cx, sy = cy; T.maw = 0.05;
      await move(m0.x, m0.y + 6, 700 * fast, (x, y, u) => { const sc = 1 - u * 0.75; clone.style.transform = `translate(${x - (r.left + r.width / 2)}px,${y - (r.top + r.height / 2)}px) scale(${sc}) rotate(${u * 20}deg)`; T.maw = 0.05 + u * 0.3; });
      clone.remove(); sfx.munch(); await chewFx(360 * (fast + 0.3));
      if (idx % 4 === 1 && idx < 17) say(lines[Math.min(lines.length - 1, Math.floor(idx / 4))], 1500);
      idx++;
    }
    say('Só falta o resto.', 1800); T.maw = 0.4; await sleep(900);
    /* o resto da interface é sugado de uma vez */
    const m1 = mouthPos();
    for (const sel of ['.top', '.side', '#tabs', '#needs', '#stage-bar', '#toasts']) {
      const e = $(sel); if (!e) continue; const r = e.getBoundingClientRect(); hiddenEls.push([e, e.style.visibility]);
      e.style.transformOrigin = `${m1.x - r.left}px ${m1.y - r.top}px`; e.style.transition = 'transform .8s cubic-bezier(.5,0,1,.6), opacity .8s'; e.style.transform = 'scale(.02)'; e.style.opacity = '0';
    }
    sfx.munch(); await tween(900, u => { T.maw = 0.4 + 0.5 * Math.sin(u * Math.PI); T.chew = Math.sin(u * 9) * 0.5; }); T.maw = 0; T.chew = 0;
    for (const sel of ['.top', '.side', '#tabs', '#needs', '#stage-bar', '#toasts']) { const e = $(sel); if (e) e.style.visibility = 'hidden'; }
    /* o cenário */
    for (const slot of ['plant', 'lamp', 'bed', 'screen', 'rug', 'wall', 'shelf', 'window']) { T.hidden.add(slot); sfx.munch(); await chewFx(300); await sleep(120); }
    /* o cursor também */
    const m2 = mouthPos(); await move(m2.x, m2.y, 600, (x, y, u) => { cur.style.opacity = String(1 - u); }); cur.style.display = 'none'; sfx.munch(); await chewFx(500);
    /* só sobra o espaço atrás dele */
    T.mood = 'calm'; T.look = null; await tween(1700, u => { T.dark = u * 0.85; }); await sleep(900);
    /* zoom no rosto */
    black.style.opacity = '1'; frame.style.position = 'relative'; frame.style.zIndex = '9970';
    const fr = frame.getBoundingClientRect(), p = scene.p, face = { x: (p.x * fr.width / 640), y: (p.y - 48 * p.s) * fr.height / 480 };
    frame.style.transformOrigin = `${face.x}px ${face.y}px`; const stopRumble = rumble(4.2); run.cleanups.push(stopRumble);
    const zoomTo = Math.max(5, Math.min(14, 1.6 * Math.max(innerWidth / (fr.width * 0.28), innerHeight / (fr.height * 0.3))));
    await tween(3600, u => { const e = ease(u); frame.style.transform = `scale(${1 + (zoomTo - 1) * Math.pow(e, 1.6)})`; T.maw = u < 0.35 ? 0 : Math.pow((u - 0.35) / 0.65, 1.4); });
    /* a mordida */
    stopRumble(); chomp(); frame.style.visibility = 'hidden'; T.maw = 0; black.style.transition = 'none'; black.style.opacity = '1'; black.style.zIndex = '99999';
    try { parent?.postMessage({ type: 'pingo-life-blackout', ms: 5500 }, location.origin); } catch {}
    await sleep(600);
    const wait = Math.max(0, 28000 - (performance.now() - t0)); await sleep(wait);
    let ok = false; try { await api.secretComplete('pingotita'); ok = true; } catch {}
    if (ok) { setStage(''); try { localStorage.setItem('pingo2-titan-gift', '1'); } catch {} }
    await sleep(3200);
    cleanup(); location.reload();
  })();
  return go.catch(err => { if (!(err instanceof Abort)) console.error(err); clicks = 4; cleanup(); S.busy = false; syncMusic(); });
}
