// Sons sintetizados na hora (WebAudio): nenhum arquivo de áudio, nenhum direito autoral.
let ctx = null, muted = false, master = null;
try { muted = localStorage.getItem('pingo2-mute') === '1'; } catch {}
function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination); return ctx;
}
export function unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); }
export function setMuted(v) { muted = v; try { localStorage.setItem('pingo2-mute', v ? '1' : '0'); } catch {} if (master) master.gain.value = v ? 0 : 0.5; }
export const isMuted = () => muted;
// Para a trilha musical (js/music.mjs): mesmo contexto e mesmo volume geral, então o mudo vale para tudo.
export function audio() { const c = ensure(); return c ? { ctx: c, master } : null; }
function tone(freq, dur = 0.12, type = 'sine', vol = 0.3, when = 0, slide = 0) {
  const c = ensure(); if (!c || muted) return;
  const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.03);
}
function noise(dur = 0.08, vol = 0.2, when = 0, hp = 2000) {
  const c = ensure(); if (!c || muted) return;
  const t = c.currentTime + when, n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = c.createBufferSource(); s.buffer = buf; const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; const g = c.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master); s.start(t);
}
export const sfx = {
  tap: () => tone(520, 0.06, 'triangle', 0.18),
  pop: () => tone(300, 0.1, 'sine', 0.3, 0, 500),
  coin: () => { tone(988, 0.08, 'square', 0.12); tone(1319, 0.16, 'square', 0.12, 0.07); },
  buy: () => { tone(660, 0.08, 'triangle', 0.25); tone(880, 0.08, 'triangle', 0.25, 0.08); tone(1175, 0.2, 'triangle', 0.25, 0.16); },
  deny: () => { tone(200, 0.16, 'sawtooth', 0.14, 0, -60); },
  munch: () => { noise(0.06, 0.25, 0, 900); tone(160, 0.07, 'square', 0.1); },
  splash: () => { noise(0.18, 0.18, 0, 1200); },
  heart: () => { tone(700, 0.09, 'sine', 0.22, 0, 300); tone(990, 0.12, 'sine', 0.2, 0.07); },
  level: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.28, i * 0.09)); },
  win: () => { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.16, 'square', 0.14, i * 0.08)); },
  lose: () => { [400, 330, 262].forEach((f, i) => tone(f, 0.2, 'triangle', 0.22, i * 0.12)); },
  hit: (lane = 0) => tone([440, 523, 659, 784][lane] || 523, 0.13, 'triangle', 0.3),
  miss: () => tone(130, 0.12, 'sawtooth', 0.12),
  kick: () => tone(120, 0.14, 'sine', 0.5, 0, -70),
  hat: () => noise(0.04, 0.12, 0, 6000),
  bounce: () => tone(260, 0.1, 'sine', 0.2, 0, 280),
  spring: () => tone(300, 0.22, 'square', 0.12, 0, 700),
  star: () => { tone(1175, 0.07, 'triangle', 0.2); tone(1568, 0.14, 'triangle', 0.2, 0.06); },
  ouch: () => { tone(220, 0.2, 'sawtooth', 0.2, 0, -120); },
  unlock,
};
