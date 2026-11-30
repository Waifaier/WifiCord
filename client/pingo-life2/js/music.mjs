// Trilha musical do Pingo Life: 18 músicas originais, geradas na hora com WebAudio.
// Nenhum arquivo de áudio e nenhuma melodia de terceiros: cada faixa é uma receita (andamento, escala,
// acordes, baixo, bateria e uma melodia sorteada com semente fixa), então toca igual toda vez.
import { audio } from './sfx.mjs?v=20261116-life2f';

const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
  mixo: [0, 2, 4, 5, 7, 9, 10], pent: [0, 2, 4, 7, 9], minpent: [0, 3, 5, 7, 10],
};
const hz = n => 440 * 2 ** ((n - 69) / 12);
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ctx: onde a faixa combina na trilha automática (day, night, sleep, rain, tower, garden, volley).
export const TRACKS = [
  { id: 'caixinha', name: 'Caixinha de Música', blurb: 'Notinhas de cristal, bem calminho.', lvl: 1, ctx: ['night', 'day'], bpm: 72, root: 72, scale: 'major', prog: [0, 5, 3, 4], seed: 11, lead: { wave: 'sine', vol: 0.15, dens: 0.4, oct: 0, len: 2, echo: true }, bass: { wave: 'sine', vol: 0.14, pat: '1.......5.......' }, pad: null },
  { id: 'manha', name: 'Manhã no Quarto', blurb: 'Café quentinho e luz entrando pela janela.', lvl: 1, ctx: ['day'], bpm: 92, root: 67, scale: 'major', prog: [0, 4, 5, 3], seed: 23, lead: { wave: 'triangle', vol: 0.14, dens: 0.5, oct: 0, len: 2 }, pad: { wave: 'sine', vol: 0.05 }, bass: { wave: 'triangle', vol: 0.18, pat: '1.....5.1.....5.' }, drums: { kick: 'x.......x.......', hat: '..x...x...x...x.' }, hatVol: 0.05 },
  { id: 'lanches', name: 'Chuva de Lanches', blurb: 'Rápida e saltitante, para pegar tudo.', lvl: 1, ctx: ['rain', 'day'], bpm: 138, root: 60, scale: 'major', prog: [0, 3, 4, 0], seed: 5, lead: { wave: 'square', vol: 0.07, dens: 0.72, oct: 0, len: 1 }, bass: { wave: 'square', vol: 0.09, pat: '1.8.1.8.1.8.1.8.' }, drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' } },
  { id: 'vagalume', name: 'Jardim de Vagalumes', blurb: 'Luzinhas piscando entre as flores.', lvl: 2, ctx: ['garden', 'night'], bpm: 78, root: 57, scale: 'minpent', prog: [0, 3, 2, 4], seed: 41, lead: { wave: 'sine', vol: 0.15, dens: 0.38, oct: 1, len: 2, echo: true }, arp: { wave: 'triangle', vol: 0.045, every: 2, oct: 0, pat: [0, 1, 2, 1] }, bass: { wave: 'sine', vol: 0.15, pat: '1.......1.5.....' }, pad: { wave: 'sine', vol: 0.045 } },
  { id: 'sinal', name: 'Sinal Forte', blurb: 'Sintetizador pop para sacudir o roteador.', lvl: 2, ctx: ['day', 'home'], bpm: 118, root: 64, scale: 'minor', prog: [0, 5, 2, 6], seed: 77, lead: { wave: 'sawtooth', vol: 0.05, dens: 0.55, oct: 0, len: 2, lp: 2600 }, pad: { wave: 'sawtooth', vol: 0.03, lp: 1100 }, bass: { wave: 'sawtooth', vol: 0.1, pat: '1.1.1.1.5.5.5.5.', lp: 700 }, drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.' } },
  { id: 'nuvens', name: 'Torre de Nuvens', blurb: 'Arpejos leves, subindo devagarinho.', lvl: 3, ctx: ['tower', 'day'], bpm: 104, root: 62, scale: 'lydian', prog: [0, 1, 3, 4], seed: 19, lead: { wave: 'triangle', vol: 0.12, dens: 0.45, oct: 0, len: 2, echo: true }, arp: { wave: 'sine', vol: 0.06, every: 1, oct: 0, pat: [0, 1, 2, 3, 2, 1] }, bass: { wave: 'triangle', vol: 0.15, pat: '1.......5.......' }, pad: { wave: 'sine', vol: 0.045 } },
  { id: 'praia', name: 'Vôlei de Praia', blurb: 'Balanço de verão, bola no ar.', lvl: 3, ctx: ['volley', 'day'], bpm: 100, root: 65, scale: 'mixo', prog: [0, 3, 0, 4], seed: 31, lead: { wave: 'triangle', vol: 0.13, dens: 0.5, oct: 0, len: 2 }, stab: { steps: [2, 6, 10, 14], wave: 'square', vol: 0.045, len: 1 }, bass: { wave: 'triangle', vol: 0.2, pat: '1...5...1...5.8.' }, drums: { kick: 'x.......x.x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' } },
  { id: 'arcade', name: 'Arcade 1985', blurb: 'Bipes de fliperama e muita pressa.', lvl: 4, ctx: ['tower', 'rain'], bpm: 150, root: 52, scale: 'minor', prog: [0, 0, 5, 4], seed: 53, lead: { wave: 'square', vol: 0.06, dens: 0.82, oct: 1, len: 1 }, bass: { wave: 'square', vol: 0.08, pat: '1.1.1.1.1.1.1.1.' }, drums: { kick: 'x.....x.x.....x.', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx' }, hatVol: 0.04 },
  { id: 'pizza', name: 'Pizza de Meia-Noite', blurb: 'Baixo suingado para quem acorda com fome.', lvl: 5, ctx: ['night', 'day'], bpm: 108, root: 62, scale: 'dorian', prog: [0, 3, 0, 4], seed: 67, swing: 0.18, lead: { wave: 'square', vol: 0.05, dens: 0.4, oct: 0, len: 1, lp: 2200 }, stab: { steps: [2, 7, 10, 14], wave: 'sawtooth', vol: 0.04, len: 1, lp: 1800 }, bass: { wave: 'sawtooth', vol: 0.12, pat: '1..1.1..5..1.8..', lp: 600 }, drums: { kick: 'x..x..x...x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx' } },
  { id: 'lofi', name: 'Lo-fi do Pingo', blurb: 'Para estudar, desenhar ou só existir.', lvl: 5, ctx: ['night', 'day', 'sleep'], bpm: 78, root: 60, scale: 'dorian', prog: [1, 4, 0, 5], seed: 83, swing: 0.2, sevenths: true, lead: { wave: 'sine', vol: 0.11, dens: 0.3, oct: 0, len: 3, echo: true }, pad: { wave: 'triangle', vol: 0.05, lp: 900, sev: true }, bass: { wave: 'sine', vol: 0.2, pat: '1.....5...1.....' }, drums: { kick: 'x.....x...x.....', snare: '....x.......x...', hat: '..x..x....x..x..' }, crackle: true },
  { id: 'cafe', name: 'Cafezinho', blurb: 'Bossa leve com xícara fumegando.', lvl: 6, ctx: ['day'], bpm: 96, root: 64, scale: 'major', prog: [1, 4, 0, 5], seed: 91, swing: 0.1, sevenths: true, lead: { wave: 'triangle', vol: 0.11, dens: 0.42, oct: 0, len: 2 }, pad: { wave: 'sine', vol: 0.05, sev: true }, bass: { wave: 'sine', vol: 0.2, pat: '1..5..1...5..1..' }, drums: { kick: 'x..x..x...x..x..', snare: '..x..x...x..x...', hat: 'x.x.x.x.x.x.x.x.' }, hatVol: 0.04 },
  { id: 'samba', name: 'Samba do Pingo', blurb: 'Pandeiro, surdo e muito balanço.', lvl: 6, ctx: ['volley', 'day'], bpm: 104, root: 67, scale: 'major', prog: [0, 5, 1, 4], seed: 101, swing: 0.1, lead: { wave: 'triangle', vol: 0.12, dens: 0.6, oct: 0, len: 1 }, stab: { steps: [3, 6, 10, 12], wave: 'square', vol: 0.04, len: 1 }, bass: { wave: 'triangle', vol: 0.2, pat: '1..5..1..5..1.5.' }, drums: { kick: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx', rim: 'x..x..x...x..x..' }, hatVol: 0.035 },
  { id: 'festa', name: 'Festa de Aniversário', blurb: 'Valsinha animada, bolo e confete.', lvl: 7, ctx: ['day'], bpm: 132, spb: 12, root: 60, scale: 'major', prog: [0, 4, 0, 4, 3, 0, 4, 0], seed: 113, lead: { wave: 'square', vol: 0.06, dens: 0.55, oct: 0, len: 2 }, stab: { steps: [4, 8], wave: 'triangle', vol: 0.09, len: 2 }, bass: { wave: 'triangle', vol: 0.2, pat: '1...........' } },
  { id: 'mago', name: 'Mestre Mago', blurb: 'Mistério, poções e livros empoeirados.', lvl: 8, ctx: ['night', 'garden'], bpm: 90, root: 57, scale: 'dorian', prog: [0, 2, 1, 0], seed: 127, lead: { wave: 'triangle', vol: 0.13, dens: 0.42, oct: 0, len: 2, echo: true }, pad: { wave: 'sine', vol: 0.06 }, arp: { wave: 'sine', vol: 0.04, every: 2, oct: 1, pat: [0, 2, 1, 2] }, bass: { wave: 'sine', vol: 0.18, pat: '1.......5.......' } },
  { id: 'aventura', name: 'Aventura Estelar', blurb: 'Para atravessar a galáxia sem pressa.', lvl: 9, ctx: ['garden', 'day'], bpm: 120, root: 62, scale: 'minor', prog: [0, 5, 2, 6], seed: 139, lead: { wave: 'sawtooth', vol: 0.05, dens: 0.6, oct: 0, len: 2, lp: 2400 }, pad: { wave: 'sawtooth', vol: 0.03, lp: 1000 }, bass: { wave: 'square', vol: 0.08, pat: '1.1.1.1.1.1.1.1.' }, drums: { kick: 'x.......x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' } },
  { id: 'neon', name: 'Corrida Neon', blurb: 'Estrada de luz e sintetizador a mil.', lvl: 10, ctx: ['tower', 'rain'], bpm: 126, root: 60, scale: 'minor', prog: [0, 5, 2, 4], seed: 151, lead: { wave: 'sawtooth', vol: 0.05, dens: 0.4, oct: 1, len: 2, lp: 3000 }, arp: { wave: 'sawtooth', vol: 0.035, every: 1, oct: 0, pat: [0, 1, 2, 1, 0, 1, 2, 3], lp: 2000 }, bass: { wave: 'sawtooth', vol: 0.1, pat: '1.1.1.1.1.1.1.1.', lp: 550 }, drums: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.' } },
  { id: 'chefao', name: 'Chefão do Fliperama', blurb: 'O último chefe não vai se render.', lvl: 12, ctx: ['rain', 'tower'], bpm: 164, root: 62, scale: 'minor', prog: [0, 0, 5, 4], seed: 163, lead: { wave: 'sawtooth', vol: 0.05, dens: 0.85, oct: 0, len: 1, lp: 3200 }, bass: { wave: 'square', vol: 0.08, pat: '1111111111111111' }, drums: { kick: 'x.x...x.x.x...x.', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx' }, hatVol: 0.04 },
  { id: 'dorminhoco', name: 'Dorminhoco', blurb: 'Uma canção de ninar para o Pingo.', lvl: 1, ctx: ['sleep', 'night'], bpm: 60, root: 65, scale: 'major', prog: [0, 3, 0, 4], seed: 173, lead: { wave: 'sine', vol: 0.12, dens: 0.28, oct: 0, len: 4, echo: true }, pad: { wave: 'sine', vol: 0.06 }, bass: { wave: 'sine', vol: 0.1, pat: '1...............' } },
];
const BY_ID = Object.fromEntries(TRACKS.map(t => [t.id, t]));
const LOOPS = 6;

function buildTrack(tr) {
  const sc = SCALES[tr.scale], L = sc.length, spb = tr.spb || 16;
  const scIdx = i => tr.root + sc[((i % L) + L) % L] + 12 * Math.floor(i / L);
  const chords = tr.prog.map(d => { const idx = [d, d + 2, d + 4]; if (tr.sevenths) idx.push(d + 6); return { deg: d, idx, notes: idx.map(scIdx), set: new Set(idx.map(i => ((i % L) + L) % L)) }; });
  // melodia: dois motivos rítmicos (compassos pares e ímpares) + caminhada pela escala
  const R = rng(tr.seed), mel = [];
  const mkMask = () => { const m = new Array(spb).fill(false); const d = tr.lead?.dens ?? 0.5; for (let s = 0; s < spb; s++) { const strong = s % 4 === 0, off = s % 2 === 1; m[s] = R() < d * (strong ? 1.35 : off ? 0.55 : 0.9); } return m; };
  const masks = [mkMask(), mkMask()];
  let pos = L + Math.floor(L / 2);
  for (let b = 0; b < tr.prog.length; b++) {
    const bar = new Array(spb).fill(null), mask = masks[b % 2], ch = chords[b];
    const hits = []; for (let s = 0; s < spb; s++) if (mask[s] && !(b % 4 === 3 && s >= spb - 3 && R() < 0.6)) hits.push(s);
    hits.forEach((s, k) => {
      const strong = s % 4 === 0;
      const moves = [-2, -1, -1, 0, 1, 1, 2, 3, -3]; pos += moves[Math.floor(R() * moves.length)];
      pos = Math.max(L - 2, Math.min(L * 2 + 2, pos));
      if (strong) { let best = pos, bd = 99; for (let d = -3; d <= 3; d++) if (ch.set.has((((pos + d) % L) + L) % L) && Math.abs(d) < bd) { bd = Math.abs(d); best = pos + d; } pos = best; }
      const next = hits[k + 1] ?? spb, len = Math.min(next - s, (tr.lead?.len ?? 2) * (strong ? 1.5 : 1));
      bar[s] = { n: scIdx(pos) + 12 * (tr.lead?.oct ?? 0), len: Math.max(1, Math.round(len)) };
    });
    mel.push(bar);
  }
  return { tr, spb, chords, mel, sd: 60 / tr.bpm / 4 };
}

/* ───────── motor ───────── */
let A = null, bus = null, analyser = null, noiseBuf = null, built = null, tg = null, crackle = null;
let timer = null, nextT = 0, step = 0, bar = 0, playing = false, mode = 'auto', vol = 0.6, on = true, ctxName = 'day', duck = 1, curId = null, lastAuto = null, hidden = false;
let getLevel = () => 99;
const subs = new Set();
const emit = () => subs.forEach(f => { try { f(); } catch { /* ouvinte com erro não pode derrubar a música */ } });
const SAVE = 'pingo2-music';
function load() { try { const j = JSON.parse(localStorage.getItem(SAVE) || '{}'); if (typeof j.on === 'boolean') on = j.on; if (typeof j.vol === 'number') vol = Math.min(1, Math.max(0, j.vol)); if (['auto', 'loop', 'shuffle', 'one'].includes(j.mode)) mode = j.mode; if (BY_ID[j.track]) curId = j.track; } catch { /* sem armazenamento: usa o padrão */ } }
function save() { try { localStorage.setItem(SAVE, JSON.stringify({ on, vol, mode, track: curId })); } catch { /* ignora */ } }
load();

function ensure() {
  if (A) return A;
  const a = audio(); if (!a) return null;
  A = a; bus = A.ctx.createGain(); bus.gain.value = 0; analyser = A.ctx.createAnalyser(); analyser.fftSize = 64; analyser.smoothingTimeConstant = 0.78;
  bus.connect(analyser); analyser.connect(A.master);
  const n = A.ctx.sampleRate, buf = A.ctx.createBuffer(1, n, A.ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; noiseBuf = buf;
  return A;
}
const applyVol = (ramp = 0.15) => { if (!A) return; bus.gain.cancelScheduledValues(A.ctx.currentTime); bus.gain.setTargetAtTime(playing ? vol * 0.9 * duck : 0, A.ctx.currentTime, ramp); };

function voice(freq, t, dur, wave, v, o = {}) {
  const c = A.ctx, osc = c.createOscillator(), g = c.createGain(); osc.type = wave; osc.frequency.value = freq; if (o.detune) osc.detune.value = o.detune;
  let out = osc; if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; osc.connect(f); out = f; }
  const at = o.a ?? 0.01, rl = o.r ?? Math.min(0.12, dur * 0.5);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + at); g.gain.setValueAtTime(v, t + Math.max(at, dur - rl)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.02);
  out.connect(g); g.connect(tg); osc.start(t); osc.stop(t + dur + 0.06);
}
function noiseHit(t, dur, v, hp, lp, bp) {
  const c = A.ctx, s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const g = c.createGain(); let node = s;
  if (hp) { const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; node.connect(f); node = f; }
  if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; node.connect(f); node = f; }
  if (bp) { const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = bp; node.connect(f); node = f; }
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); node.connect(g); g.connect(tg); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
function kick(t, v = 0.55) { const c = A.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24); o.connect(g); g.connect(tg); o.start(t); o.stop(t + 0.28); }
function surdo(t) { const c = A.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(62, t + 0.18); g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4); o.connect(g); g.connect(tg); o.start(t); o.stop(t + 0.44); }
function snare(t) { noiseHit(t, 0.13, 0.22, 1400, 7000, 0); voice(190, t, 0.08, 'triangle', 0.16, { a: 0.002, r: 0.05 }); }

function playStep(s, t) {
  const b = built, tr = b.tr, ch = b.chords[bar % b.chords.length], sd = b.sd, bd = sd * b.spb;
  const sw = tr.swing ? (s % 2 ? tr.swing * sd : 0) : 0, tt = t + sw;
  // pad (acorde sustentado)
  if (tr.pad && s === 0) { for (const n of ch.notes.slice(0, 4)) { voice(hz(n - 12), tt, bd * 0.98, tr.pad.wave, tr.pad.vol, { a: 0.35, r: 0.5, lp: tr.pad.lp || 1400, detune: -6 }); voice(hz(n - 12), tt, bd * 0.98, tr.pad.wave, tr.pad.vol * 0.7, { a: 0.35, r: 0.5, lp: tr.pad.lp || 1400, detune: 6 }); } }
  // estocadas de acorde
  if (tr.stab && tr.stab.steps.includes(s)) for (const n of ch.notes) voice(hz(n), tt, sd * (tr.stab.len || 1) * 0.9, tr.stab.wave, tr.stab.vol, { a: 0.004, lp: tr.stab.lp || 2400 });
  // baixo
  if (tr.bass) { const c = tr.bass.pat[s % tr.bass.pat.length]; if (c && c !== '.') { let len = 1; for (let k = s + 1; k < tr.bass.pat.length && tr.bass.pat[k] === '-'; k++) len++; const base = ch.notes[0] - 24; const n = c === '5' ? base + 7 : c === '8' ? base + 12 : c === '3' ? ch.notes[1] - 24 : base; voice(hz(n), tt, sd * Math.max(1.6, len * 1.7), tr.bass.wave, tr.bass.vol, { a: 0.005, lp: tr.bass.lp || 900 }); } }
  // arpejo
  if (tr.arp && s % tr.arp.every === 0) { const i = Math.floor(s / tr.arp.every) % tr.arp.pat.length, n = ch.notes[tr.arp.pat[i] % ch.notes.length] + 12 * (tr.arp.oct || 0) + (tr.arp.pat[i] >= ch.notes.length ? 12 : 0); voice(hz(n + 12), tt, sd * tr.arp.every * 0.9, tr.arp.wave, tr.arp.vol, { a: 0.004, lp: tr.arp.lp || 3200 }); }
  // melodia
  const m = tr.lead && b.mel[bar % b.mel.length][s];
  if (m) { const dur = m.len * sd * 0.92; voice(hz(m.n), tt, dur, tr.lead.wave, tr.lead.vol, { a: 0.006, lp: tr.lead.lp || 3800 }); if (tr.lead.echo) voice(hz(m.n), tt + sd * 3, dur, tr.lead.wave, tr.lead.vol * 0.35, { a: 0.006, lp: 2400 }); }
  // bateria
  const d = tr.drums; if (d) {
    const at = p => p && p[s % p.length] !== '.' && p[s % p.length] !== ' ';
    if (at(d.kick)) { if (tr.id === 'samba') surdo(tt); else kick(tt); }
    if (at(d.snare)) snare(tt);
    if (at(d.hat)) noiseHit(tt, 0.04, tr.hatVol ?? 0.07, 7000);
    if (at(d.rim)) voice(850, tt, 0.035, 'square', 0.035, { a: 0.001, r: 0.02 });
  }
}

function startTrack(id, fade = 0.5) {
  if (!ensure()) return;
  const tr = BY_ID[id]; if (!tr) return; curId = id; built = buildTrack(tr);
  const c = A.ctx; if (tg) { const old = tg; old.gain.cancelScheduledValues(c.currentTime); old.gain.setTargetAtTime(0, c.currentTime, 0.12); setTimeout(() => { try { old.disconnect(); } catch { /* já solto */ } }, 900); }
  tg = c.createGain(); tg.gain.value = 0; tg.gain.setTargetAtTime(1, c.currentTime, fade / 3); tg.connect(bus);
  if (crackle) { try { crackle.stop(); } catch { /* já parou */ } crackle = null; }
  if (tr.crackle) { const s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 0.7; const g = c.createGain(); g.gain.value = 0.006; s.connect(f); f.connect(g); g.connect(tg); s.start(); crackle = s; }
  step = 0; bar = 0; nextT = c.currentTime + 0.12; save(); emit();
}
function tick() {
  if (!A || !playing || !built) return;
  const c = A.ctx;
  if (c.state === 'suspended') { c.resume().catch(() => {}); return; }
  if (nextT < c.currentTime - 0.5) nextT = c.currentTime + 0.05;
  while (nextT < c.currentTime + 0.28) {
    playStep(step, nextT); nextT += built.sd; step++;
    if (step >= built.spb) { step = 0; bar++; if (bar >= built.chords.length * LOOPS) { trackEnded(); return; } }
  }
}
function trackEnded() { const nx = pick(1, true); if (nx) startTrack(nx); }
function unlocked(id) { return (BY_ID[id]?.lvl ?? 99) <= getLevel(); }
function listFor(ctx) { return TRACKS.filter(t => unlocked(t.id) && (ctx === 'any' || t.ctx.includes(ctx))); }
function pick(dir = 1, ended = false) {
  const all = TRACKS.filter(t => unlocked(t.id)); if (!all.length) return null;
  const i = all.findIndex(t => t.id === curId);
  if (mode === 'one' && ended) return curId;
  if (mode === 'shuffle') { const pool = all.filter(t => t.id !== curId); return pool[Math.floor(Math.random() * pool.length)]?.id || curId; }
  if (mode === 'auto') { const pool = listFor(ctxName).filter(t => t.id !== curId); const p = pool.length ? pool : all.filter(t => t.id !== curId); if (dir > 0 || ended) { const r = p[Math.floor(Math.random() * p.length)]; lastAuto = r?.id; return r?.id || curId; } }
  return all[(Math.max(0, i) + dir + all.length) % all.length].id;
}
function runTimer() { if (timer) clearInterval(timer); timer = setInterval(tick, 50); }

export const music = {
  TRACKS,
  init({ level }) { if (level) getLevel = level; document.addEventListener('visibilitychange', () => { if (document.hidden) { hidden = true; if (timer) { clearInterval(timer); timer = null; } } else { hidden = false; if (playing && A) { nextT = A.ctx.currentTime + 0.1; runTimer(); } } }); },
  get on() { return on; }, get playing() { return playing; }, get mode() { return mode; }, get vol() { return vol; }, get track() { return curId ? BY_ID[curId] : null; }, get context() { return ctxName; },
  analyser: () => analyser, unlockedTrack: unlocked, step: () => step, bar: () => bar,
  subscribe(f) { subs.add(f); return () => subs.delete(f); },
  // Começa (ou retoma). Precisa de um gesto do usuário antes para o navegador deixar tocar.
  start(id) {
    if (!ensure()) return false; on = true;
    if (A.ctx.state === 'suspended') A.ctx.resume().catch(() => {});
    const want = id || (curId && unlocked(curId) ? curId : (listFor(ctxName)[0] || TRACKS[0]).id);
    const wasOff = !playing; playing = true;
    if (wasOff || want !== curId || !built) startTrack(want); runTimer(); applyVol(wasOff ? 0.4 : 0.1); save(); emit(); return true;
  },
  stop() { playing = false; on = false; if (A) applyVol(0.08); setTimeout(() => { if (!playing && timer) { clearInterval(timer); timer = null; } }, 500); save(); emit(); },
  toggle() { if (playing) this.stop(); else this.start(); },
  play(id) { if (!unlocked(id)) return false; return this.start(id); },
  next() { const id = pick(1); if (id) { if (!playing) this.start(id); else startTrack(id); } },
  prev() { const id = pick(-1); if (id) { if (!playing) this.start(id); else startTrack(id); } },
  setVolume(v) { vol = Math.min(1, Math.max(0, v)); applyVol(0.05); save(); emit(); },
  setMode(m) { if (!['auto', 'loop', 'shuffle', 'one'].includes(m)) return; mode = m; save(); emit(); },
  // Contexto da cena: a trilha automática troca de música quando o clima muda (dia, noite, sono, cada jogo).
  setContext(name, o = {}) {
    const prev = ctxName; ctxName = name; duck = o.duck ?? 1;
    if (A) applyVol(0.2);
    if (!playing) { emit(); return; }
    if (o.pause) { this.suspend(); return; }
    this.resume();
    if (mode === 'auto' && prev !== name) { const cur = curId && BY_ID[curId]; if (!cur || !cur.ctx.includes(name)) { const pool = listFor(name); if (pool.length) startTrack(pool[Math.floor(Math.random() * pool.length)].id); } }
    emit();
  },
  // Pausa sem desligar (usado no jogo de ritmo, que precisa do silêncio para o compasso).
  suspend() { if (A && playing) { bus.gain.cancelScheduledValues(A.ctx.currentTime); bus.gain.setTargetAtTime(0, A.ctx.currentTime, 0.08); } this._susp = true; },
  resume() { if (this._susp && playing && A) { this._susp = false; nextT = A.ctx.currentTime + 0.1; applyVol(0.3); } this._susp = false; },
  autoStart() { if (on && !playing) this.start(); },
};
export const MODE_LABEL = { auto: 'Automática', loop: 'Em sequência', shuffle: 'Aleatória', one: 'Repetir' };

export const _build = buildTrack;
