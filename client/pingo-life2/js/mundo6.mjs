// Mundo do Pingo · Novidades do lote 6 ("Brilho do Mundo"): tudo aqui roda só no aparelho do jogador
// (nada novo no servidor). O progresso fica no localStorage; sem armazenamento ele só não é lembrado.
import { audio, isMuted } from './sfx.mjs?v=20261116-life2f';

const KEY = 'pingo-mundo6', clamp = (n, a, b) => Math.max(a, Math.min(b, n)), TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)];
const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const localDay = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const SEASON = m => (m === 11 || m < 2 ? 'Verão' : m < 5 ? 'Outono' : m < 8 ? 'Inverno' : 'Primavera'); // hemisfério sul
const WEATHER = { limpo: 'Céu limpo', nublado: 'Nublado', chuva: 'Chuva', neblina: 'Neblina' };

/* ───── conteúdo ───── */
const TRAILS = {
  flores: ['Flores', 'Ande 5 km'], estrelas: ['Estrelas', 'Ande 25 km'], coracoes: ['Corações', 'Faça 5 pedidos a estrelas cadentes'],
  arcoiris: ['Arco-íris', 'Conheça o mundo todo'], brasas: ['Brasas', 'Acenda 5 fogueiras'], notas: ['Notas', 'Toque 100 notas'],
};
const PETS = {
  bolotinha: ['Bolotinha', 'esquilo', 'Ande 100 m'], pip: ['Pip', 'passarinho', 'Visite 3 dias seguidos'],
  lume: ['Lume', 'vaga-lume', 'Ache 10 brilhos'], nuvem: ['Nuvem', 'gatinho', 'Conheça o mundo todo'],
};
const ACH = [ // id, nome, o que fazer, teste, progresso
  ['passos', 'Primeiros passos', 'Ande 100 m', s => s.m >= 100, s => [s.m, 100]],
  ['andarilho', 'Andarilho', 'Ande 5 km', s => s.m >= 5000, s => [s.m, 5000]],
  ['maratona', 'Maratonista', 'Ande 25 km', s => s.m >= 25000, s => [s.m, 25000]],
  ['explorador', 'Explorador', 'Conheça 5 regiões', s => s.regions.length >= 5, s => [s.regions.length, 5]],
  ['mundo', 'Dono do mapa', 'Conheça as 9 regiões', s => s.regions.length >= 9, s => [s.regions.length, 9]],
  ['navegante', 'Navegante', 'Conheça 20 regiões (mar, ilhas e cavernas contam)', s => s.regions.length >= 20, s => [s.regions.length, 20]],
  ['lenda', 'Lenda do mapa', 'Conheça 35 regiões', s => s.regions.length >= 35, s => [s.regions.length, 35]],
  ['maos', 'Mãos à obra', 'Colete 50 vezes', s => s.gather >= 50, s => [s.gather, 50]],
  ['colecionador', 'Colecionador', 'Colete 500 vezes', s => s.gather >= 500, s => [s.gather, 500]],
  ['pescador', 'Pescador', 'Pesque 10 peixes', s => s.fish >= 10, s => [s.fish, 10]],
  ['mestre', 'Mestre das águas', 'Pesque 50 peixes', s => s.fish >= 50, s => [s.fish, 50]],
  ['perfeito', 'Mão firme', '10 pescas perfeitas', s => s.perfect >= 10, s => [s.perfect, 10]],
  ['chef', 'Chef do Pingo', 'Cozinhe 10 vezes', s => s.craft >= 10, s => [s.craft, 10]],
  ['bauzeiro', 'Caça-baús', 'Abra 10 baús', s => s.chests >= 10, s => [s.chests, 10]],
  ['brilhos', 'Amigo dos vaga-lumes', 'Ache 10 brilhos escondidos', s => s.glints.length >= 10, s => [s.glints.length, 10]],
  ['brilhos2', 'Caçador de brilhos', 'Ache 40 brilhos escondidos', s => s.glints.length >= 40, s => [s.glints.length, 40]],
  ['sonhador', 'Sonhador', 'Faça 5 pedidos a estrelas', s => s.wishes >= 5, s => [s.wishes, 5]],
  ['fotografo', 'Fotógrafo', 'Tire 5 fotos', s => s.photos >= 5, s => [s.photos, 5]],
  ['musico', 'Músico', 'Toque 100 notas', s => s.notes >= 100, s => [s.notes, 100]],
  ['cancao', 'Ouvido de ouro', 'Descubra uma melodia secreta', s => s.songs.length >= 1, s => [s.songs.length, 1]],
  ['acampante', 'Acampante', 'Acenda 5 fogueiras', s => s.fires >= 5, s => [s.fires, 5]],
  ['fiel', 'Visita fiel', 'Entre 3 dias seguidos', s => s.best >= 3, s => [s.best, 3]],
  ['morador', 'Morador do mundo', 'Entre 7 dias seguidos', s => s.best >= 7, s => [s.best, 7]],
  ['festeiro', 'Festeiro', 'Faça a festa secreta acontecer', s => s.konami >= 1, s => [s.konami, 1]],
  ['coruja', 'Coruja', 'Jogue de madrugada', s => s.owl >= 1, s => [s.owl, 1]],
];
const SPECIAL_STAMPS = { pesca: 'Primeira pesca', bau: 'Primeiro baú', brilho: 'Primeiro brilho', foto: 'Primeira foto', fogo: 'Primeira fogueira', desejo: 'Primeiro pedido', musica: 'Primeira canção', festa: 'Festa secreta', chuva: 'Arco-íris' };
const WISHES = ['Peixe grande amanhã!', 'Um baú bem cheio.', 'Dia de sol no pesqueiro.', 'Um amigo novo.', 'Uma casa com torre.', 'Bolotas de sobra.', 'Uma noite sem fome.', 'Ver o mar de perto.'];
const SONGS = [
  { id: 'lua', name: 'Canção da Lua', hint: 'Três notas descem e voltam, três notas iguais no fim.', seq: [2, 1, 0, 1, 2, 2, 2], fx: 'butterflies' },
  { id: 'jacques', name: 'Roda de Fogueira', hint: 'Sobe de três em três e se repete.', seq: [0, 1, 2, 0, 0, 1, 2, 0], fx: 'petals' },
  { id: 'escada', name: 'Escada de Estrelas', hint: 'Todas as notas, da primeira à última.', seq: [0, 1, 2, 3, 4, 5, 6, 7], fx: 'star' },
];
const NOTE_KEYS = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyN', 'Comma', 'Period', 'Slash'], NOTE_NAMES = ['Dó', 'Ré', 'Mi', 'Fá', 'Sol', 'Lá', 'Si', 'Dó'];
const NOTE_HZ = [261.63, 293.66, 329.63, 349.23, 392, 440, 493.88, 523.25], NOTE_COL = ['#ff6b7a', '#ff9a3d', '#ffe36e', '#9fffa0', '#8be9ff', '#8fa0ff', '#d79bff', '#ff8ad8'];
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];
const THOUGHTS = {
  dia: ['Será que tem peixe?', 'Dia bom pra andar.', 'Cheiro de bolota…', 'Um cochilo cairia bem.', 'Quero ver o mar.'],
  noite: ['Que céu bonito…', 'Escuta os grilos.', 'Hora da fogueira?', 'Procura vaga-lume!'],
  chuva: ['Chuva boa pra pescar!', 'Pula poça! Pula!', 'Cadê o guarda-chuva?'],
  neblina: ['Não vejo nada…', 'Neblina de filme.'],
};

/* ───── bichinhos (pixel art 10×8; o = cor principal, d = escura, c = clara, k = olho) ───── */
const SPR = {
  bolotinha: { rows: ['..........', 'oo...dd...', 'ooo.dddd..', 'oooodddddd', 'ooooooookc', '.oooooooo.', '..oo..oo..', '..dd..dd..'], pal: { o: '#c98a4a', d: '#8a5a2a', c: '#ffe9c0', k: '#171433' } },
  pip: { rows: ['..........', '...oooo...', '..oooooo..', '..okoooyy.', '..ooooo...', '.ddoooo...', '..cccc....', '...y.y....'], pal: { o: '#58b8ff', d: '#2f7fd0', c: '#e8f4ff', k: '#171433', y: '#ffc84a' } },
  lume: { rows: ['..........', '.ww....ww.', 'w.w.yy.w.w', '..w.yyy.w.', '....yyy...', '.....yy...', '..........', '..........'], pal: { y: '#ffe36e', w: 'rgba(200,240,255,.8)' } },
  nuvem: { rows: ['..........', '.c.c......', '.cccc..cc.', '.ckcckccc.', '.cccccccc.', '.cccccccc.', '..c.cc.c..', '..d.dd.d..'], pal: { c: '#eef0ff', d: '#a9aee0', k: '#171433' } },
};
const spriteCache = new Map();
function sprite(name, flip) {
  const k = name + flip; let cv = spriteCache.get(k); if (cv) return cv;
  const s = SPR[name]; cv = document.createElement('canvas'); cv.width = 10; cv.height = 8; const c = cv.getContext('2d');
  s.rows.forEach((row, y) => { for (let x = 0; x < 10; x++) { const ch = row[flip ? 9 - x : x]; if (ch !== '.' && s.pal[ch]) { c.fillStyle = s.pal[ch]; c.fillRect(x, y, 1, 1); } } });
  spriteCache.set(k, cv); return cv;
}
const glowCache = new Map();
function glow(r) { // luz branca em degradê, pronta, para "furar" a escuridão
  r = Math.max(4, Math.round(r / 3) * 3); let cv = glowCache.get(r); if (cv) return cv;
  cv = document.createElement('canvas'); cv.width = cv.height = r * 2; const c = cv.getContext('2d'), g = c.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.45, 'rgba(255,255,255,.82)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, r * 2, r * 2); glowCache.set(r, cv); return cv;
}
export const DIARY_ICON = (() => {
  const rows = ['.######.', '#yyyyyy#', '#y####y#', '#yyyyyy#', '#y####y#', '#yyyyyy#', '#yyyyyy#', '.######.'], pal = { '#': '#ffffff', y: '#ffd27a' };
  return `<svg class="w-ic" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true">${rows.map((r, y) => [...r].map((ch, x) => (pal[ch] ? `<rect x="${x}" y="${y}" width="1" height="1" fill="${pal[ch]}"/>` : '')).join('')).join('')}</svg>`;
})();

const CSS = `
.x6-hud{position:absolute;bottom:12px;left:12px;z-index:2;display:flex;gap:8px;align-items:center;background:rgba(14,19,64,.82);padding:5px 10px;font:700 12.5px var(--body,system-ui);color:#dfe3ff;box-shadow:0 -2px 0 #171433,0 2px 0 #171433,-2px 0 0 #171433,2px 0 0 #171433;pointer-events:none;white-space:nowrap}
.x6-hud b{color:#fff}.x6-cmp{display:inline-flex;align-items:center;gap:5px}.x6-cmp i{width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-bottom:12px solid #ffe36e;transition:transform .15s linear}
@media (pointer:coarse),(hover:none){.x6-hud{bottom:150px}}
@media (max-width:620px){.x6-hud{font-size:11.5px;gap:6px;padding:4px 8px}.x6-hud .x6-wx,.x6-hud [data-dst]{display:none}}
.x6-wish{position:absolute;left:50%;top:104px;transform:translateX(-50%);z-index:4;background:#ffe36e;color:#3a2a00;border:0;padding:8px 16px;font:400 15px var(--display,system-ui);cursor:pointer;box-shadow:0 -3px 0 #171433,0 3px 0 #171433,-3px 0 0 #171433,3px 0 0 #171433;animation:x6p .5s infinite alternate}
.x6-wish[hidden]{display:none}@keyframes x6p{to{transform:translateX(-50%) scale(1.06)}}
.x6-flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:4}.x6-flash.on{animation:x6f .5s ease-out}@keyframes x6f{0%{opacity:.85}100%{opacity:0}}
.x6-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:8px}
.x6-cell{background:var(--panel2,#20245a);padding:7px 9px;display:grid;gap:2px;font-size:12.5px;line-height:1.25;color:#cfd3ff;text-align:left}.x6-cell b{color:#fff;font-size:13.5px}.x6-cell.off{opacity:.5}.x6-cell.on{box-shadow:inset 0 0 0 2px #6ff0b8}
.x6-cell button{font:inherit}.x6-bar{height:6px;background:#10143a;margin-top:3px}.x6-bar i{display:block;height:100%;background:#8be9ff}
.x6-stamp{width:100%;aspect-ratio:1;display:grid;place-items:center;border:3px dashed currentColor;font:400 13px var(--display,system-ui);text-align:center;padding:6px;transform:rotate(-4deg)}
.x6-keys{display:grid;grid-template-columns:repeat(8,1fr);gap:4px}.x6-key{min-height:74px;border:0;color:#171433;font:400 14px var(--display,system-ui);cursor:pointer;display:grid;align-content:end;padding-bottom:6px;box-shadow:inset 0 -5px 0 rgba(0,0,0,.28)}.x6-key small{font:700 10px var(--body,system-ui);opacity:.75}
.x6-key:active,.x6-key.hit{transform:translateY(3px);filter:brightness(1.25)}.x6-photo{max-width:100%;display:block;margin:0 auto;border:0;image-rendering:auto}
`;

/* ───── fábrica ───── */
const RAINBOW_S = 18; // arco-íris depois da chuva: aparece e some em ~18 s (antes ficava 80 s na tela)
export function createExtras(env) {
  const { root, P, TS, MW, T, world, REGIONS, regionIdx, toast, float, sfx, esc } = env;
  if (!document.getElementById('x6-css')) { const st = document.createElement('style'); st.id = 'x6-css'; st.textContent = CSS; document.head.append(st); }
  const blank = () => ({ m: 0, t: 0, gather: 0, fish: 0, perfect: 0, chests: 0, craft: 0, eat: 0, wishes: 0, photos: 0, notes: 0, fires: 0, konami: 0, owl: 0, regions: [], stamps: [], glints: [], songs: [], ach: {}, pet: '', trail: '', lantern: 1, last: 0, streak: 0, best: 0, days: 0, wp: null });
  let S = blank(); try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* sem armazenamento */ }
  let dirty = false, saveAt = 0; const save = () => { dirty = false; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* sem armazenamento */ } };
  const mark = () => { dirty = true; };

  // HUD (relógio, tempo, bússola) e botão de pedir desejo
  const hud = document.createElement('div'); hud.className = 'x6-hud'; hud.innerHTML = '<span><b data-clk>--:--</b></span><span class="x6-wx" data-wx></span><span class="x6-cmp" title="Bússola: aponta para o seu marcador (Q) ou para a praça"><i data-arrow></i><span data-dst></span></span>';
  const wishBtn = document.createElement('button'); wishBtn.className = 'x6-wish'; wishBtn.hidden = true; wishBtn.dataset.x6 = 'wish'; wishBtn.textContent = 'Fazer um pedido (Y)';
  const flashEl = document.createElement('div'); flashEl.className = 'x6-flash';
  root.append(hud, wishBtn, flashEl);
  const hudClk = hud.querySelector('[data-clk]'), hudWx = hud.querySelector('[data-wx]'), hudArr = hud.querySelector('[data-arrow]'), hudDst = hud.querySelector('[data-dst]');

  /* estado volátil */
  const prints = [], fx = [], conf = [], flies = [], crit = [], season = [], glintCache = new Map();
  const rfire = new Map(), rtrail = new Map(); let others = new Map(), lastSt = null;
  let pet = null, fire = null, party = 0, flash = 0, wishUntil = 0, star = null, nextStar = performance.now() / 1000 + rnd(40, 90), nextStorm = rnd(8, 20), nextAmb = rnd(4, 9), nextCrit = 0, rainbow = 0, thought = null, idle = 0, nextThought = rnd(14, 24);
  let lastClima = env.getClima(), lastPX = P.x, lastPY = P.y, strideAcc = 0, trailAcc = 0, hudAt = 0, achAt = 0, qAt = 0, photoReq = false, lastPhoto = null, lc = null, lx = null, rainG = null, closed = false;
  const queue = [], keyHist = [], noteHist = [];
  const tileAt = (x, y) => world.g[Math.floor(y / TS) * MW + Math.floor(x / TS)];
  const say = (text, delay = 0) => { queue.push({ text, at: performance.now() + delay }); };
  const nightNow = () => { const h = env.hour?.(); if (h != null) return 1 - env.timeInfo(h).day; const d = new Date(); return 1 - env.timeInfo(d.getHours() + d.getMinutes() / 60).day; };
  let force = { k: '', until: 0 }; // efeitos do painel de adm
  const forced = (k, now) => force.k === k && now < force.until;
  const burst = (x, y, n, cols, sp = 40, life = .9) => { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(sp * .3, sp); fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 10, life: life * rnd(.6, 1.1), t: 0, col: pick(cols), sz: Math.random() < .3 ? 2 : 1, g: 30 }); } };

  /* ───── conquistas, selos, desbloqueios ───── */
  const stamp = id => { if (!S.stamps.includes(id)) { S.stamps.push(id); mark(); say(`Selo novo no diário: ${/^r\d+$/.test(id) ? REGIONS[+id.slice(1)]?.name : SPECIAL_STAMPS[id]}!`); } };
  const petsOpen = () => ({ bolotinha: S.ach.passos, pip: S.ach.fiel, lume: S.ach.brilhos, nuvem: S.ach.mundo });
  const trailsOpen = () => ({ flores: S.ach.andarilho, estrelas: S.ach.maratona, coracoes: S.ach.sonhador, arcoiris: S.ach.mundo, brasas: S.ach.acampante, notas: S.ach.musico });
  function check() {
    for (const [id, name, , ok] of ACH) if (!S.ach[id] && ok(S)) { S.ach[id] = Date.now(); mark(); say(`Conquista: ${name}!`); sfx.level?.(); }
    if (S.ach.passos && !S.pet && !S.petAsked) { S.petAsked = 1; say('Um bichinho quer te seguir! Veja no Diário (J).', 3400); }
  }
  function note(kind, d = {}) {
    if (kind === 'gather') S.gather++; else if (kind === 'chest') { S.chests++; stamp('bau'); } else if (kind === 'craft') S.craft++; else if (kind === 'eat') S.eat++;
    else if (kind === 'fish') { S.fish++; if (d.perfect) S.perfect++; stamp('pesca'); }
    else if (kind === 'region') { const k = REGIONS.findIndex(r => r.name === REGIONS[d]?.name); if (k < 0) return; if (!S.regions.includes(k)) S.regions.push(k); stamp('r' + k); } // regiões com o mesmo nome (mar sem fim, ilha dos girassóis) contam uma vez só
    mark(); check();
  }

  /* ───── som ───── */
  const A = () => { const a = audio(); return a && a.ctx.state === 'running' && !isMuted() ? a : null; };
  function tone(f, dur, type = 'sine', vol = .2, when = 0, slide = 0) {
    const a = A(); if (!a) return; const t = a.ctx.currentTime + when, o = a.ctx.createOscillator(), g = a.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(a.master); o.start(t); o.stop(t + dur + .05);
  }
  function noiseBuf(a, sec) { const n = Math.floor(a.ctx.sampleRate * sec), b = a.ctx.createBuffer(1, n, a.ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b; }
  function thunder(delay) {
    const a = A(); if (!a) return; const t = a.ctx.currentTime + delay, s = a.ctx.createBufferSource(); s.buffer = noiseBuf(a, 2.4);
    const f = a.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(380, t); f.frequency.exponentialRampToValueAtTime(70, t + 2.2); const g = a.ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.55, t + .08); g.gain.exponentialRampToValueAtTime(.0001, t + 2.3);
    s.connect(f); f.connect(g); g.connect(a.master); s.start(t);
  }
  function rainBed(on) { // chuva de fundo: ruído filtrado em laço, só enquanto chove
    const a = A(); if (!a) { if (rainG) rainG.gain.value = 0; return; }
    if (!rainG && on) { const s = a.ctx.createBufferSource(); s.buffer = noiseBuf(a, 2); s.loop = true; const f = a.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = .5; const g = a.ctx.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(a.master); s.start(); rainG = g; }
    if (rainG) rainG.gain.setTargetAtTime(on ? .075 : 0, a.ctx.currentTime, .6);
  }
  const chirp = () => { const f = rnd(2300, 3400); tone(f, .08, 'sine', .07); tone(f * 1.25, .09, 'sine', .06, .1); if (Math.random() < .6) tone(f * .9, .1, 'sine', .06, .22); };
  const cricket = () => { for (let i = 0; i < 4; i++) tone(4300, .035, 'square', .018, i * .07); };

  /* ───── ocarina ───── */
  function playNote(i, fromKey) {
    if (i < 0 || i > 7) return; env.send?.({ k: 'note', i }); const f = NOTE_HZ[i]; tone(f, .5, 'triangle', .26); tone(f * 2, .3, 'sine', .06, .01);
    S.notes++; stamp('musica'); mark(); float('♪', P.x + rnd(-6, 6), P.y - 40, NOTE_COL[i]); burst(P.x, P.y - 30, 3, [NOTE_COL[i]], 22, .7);
    const el = root.querySelector(`[data-x6="note:${i}"]`); if (el) { el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 140); }
    noteHist.push(i); if (noteHist.length > 12) noteHist.shift();
    for (const sg of SONGS) {
      const n = sg.seq.length; if (noteHist.length >= n && noteHist.slice(-n).every((v, k) => v === sg.seq[k])) {
        noteHist.length = 0; if (!S.songs.includes(sg.id)) { S.songs.push(sg.id); mark(); }
        say(`Melodia secreta: ${sg.name}!`); sfx.win?.(); songFx(sg.fx); check();
      }
    }
    if (fromKey) check();
  }
  function songFx(k) {
    if (k === 'butterflies') for (let i = 0; i < 8; i++) crit.push(newButterfly(P.x + rnd(-30, 30), P.y + rnd(-20, 10), true));
    else if (k === 'petals') for (let i = 0; i < 40; i++) fx.push({ x: P.x + rnd(-60, 60), y: P.y - rnd(40, 90), vx: rnd(-10, 10), vy: rnd(14, 30), life: rnd(2, 3.4), t: 0, col: pick(['#ffb0d0', '#ffd0e8', '#fff0f6', '#ff8ac0']), sz: 2, g: 0 });
    else if (k === 'star') launchStar(true);
  }

  // efeitos disparados pelo painel de adm (rodam só na tela de quem recebeu)
  function fxk(k, dur = 10) {
    const now = performance.now() / 1000;
    if (k === 'confete') { party = Math.max(party, dur); for (let i = 0; i < 80; i++) conf.push(newConfetti(true)); }
    else if (k === 'fogos') { const cols = [['#ffe36e', '#fff'], ['#ff7ab8', '#ffd0e8'], ['#8be9ff', '#fff'], ['#9fffa0', '#e8ffe0']]; const n = Math.max(3, Math.round(dur / 0.9)); for (let i = 0; i < n; i++) setTimeout(() => { if (closed) return; burst(P.x + rnd(-70, 70), P.y - rnd(50, 100), 34, pick(cols), 70, 1.3); sfx.pop?.(); }, i * 900); }
    else if (k === 'estrela') launchStar(true);
    else if (k === 'borboletas') for (let i = 0; i < 14; i++) crit.push(newButterfly(P.x + rnd(-60, 60), P.y + rnd(-40, 20), true));
    else if (k === 'vagalumes' || k === 'neve' || k === 'petalas') force = { k, until: now + dur };
    else if (k === 'raio') { flash = .95; thunder(rnd(.2, .8)); setTimeout(() => { flash = .7; }, 170); }
    else if (k === 'parar') { force = { k: '', until: 0 }; party = 0; }
  }

  /* ───── fogueira, foto, desejo, marcador ───── */
  function lightFire() {
    if (fire && fire.t < 235) return say('Você já tem uma fogueira acesa por perto.');
    fire = { x: P.x + P.f * 13, y: P.y + 4, t: 0 }; S.fires++; stamp('fogo'); mark(); sfx.pop?.(); say('Fogueira acesa! Dura 4 minutos. De noite ela ilumina bastante.'); burst(fire.x, fire.y - 4, 10, ['#ffb03a', '#ff7a2a', '#ffe36e'], 36); env.send?.({ k: 'fire', x: Math.round(fire.x), y: Math.round(fire.y) }); check();
  }
  function takePhoto() { photoReq = true; }
  function finishPhoto(c) {
    photoReq = false; const cv = c.canvas, k = 4, pad = 30, foot = 92, o = document.createElement('canvas'); o.width = cv.width * k + pad * 2; o.height = cv.height * k + pad + foot; const x = o.getContext('2d');
    x.fillStyle = '#fbf6ea'; x.fillRect(0, 0, o.width, o.height); x.imageSmoothingEnabled = false; x.drawImage(cv, pad, pad, cv.width * k, cv.height * k);
    x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 2; x.strokeRect(pad, pad, cv.width * k, cv.height * k);
    const r = regionIdx(Math.floor(P.x / TS), Math.floor(P.y / TS)), d = new Date();
    x.fillStyle = '#2a2f55'; x.font = '34px "Lilita One", system-ui, sans-serif'; x.textBaseline = 'middle'; x.fillText(`Pingo Life · ${REGIONS[r]?.name || 'Mundo do Pingo'}`, pad, o.height - foot / 2 - 8);
    x.fillStyle = '#7a7fb0'; x.font = '700 22px system-ui, sans-serif'; x.fillText(`${d.toLocaleDateString('pt-BR')} · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} · ${SEASON(d.getMonth())}`, pad, o.height - foot / 2 + 26);
    lastPhoto = o.toDataURL('image/png'); env.send?.({ k: 'photo' }); S.photos++; stamp('foto'); mark(); sfx.pop?.(); flashEl.classList.remove('on'); void flashEl.offsetWidth; flashEl.classList.add('on'); check();
    setTimeout(() => { if (!closed) openPhoto(); }, 520);
  }
  function openPhoto() { env.modalOpen(`<h3>Foto tirada!</h3><img class="x6-photo" src="${lastPhoto}" alt="Foto do Pingo no mundo"><div class="w-row"><button class="btn" data-x6="savephoto">Salvar foto</button><button class="btn" data-close>Fechar</button></div>`, 'x6'); }
  function launchStar(free) {
    const w = env.cam().w; star = { x: rnd(w * .35, w * .9), y: rnd(10, 40), t: 0, life: 1.3 }; wishUntil = performance.now() / 1000 + 5.5; wishBtn.hidden = false; if (!free) say('Uma estrela cadente! Faça um pedido!'); tone(1568, .5, 'sine', .08, 0, -1000);
  }
  function wish() {
    const now = performance.now() / 1000; if (now > wishUntil) return; wishUntil = 0; wishBtn.hidden = true; S.wishes++; stamp('desejo'); mark();
    sfx.star?.(); say(`Você pediu: ${pick(WISHES)}`); burst(P.x, P.y - 30, 24, ['#ffe36e', '#fff', '#ffb0e0', '#8be9ff'], 50, 1.2); check();
  }
  function setWp() {
    if (S.wp && Math.hypot(S.wp.x - P.x, S.wp.y - P.y) < 28) { S.wp = null; mark(); return say('Marcador removido.'); }
    S.wp = { x: Math.round(P.x), y: Math.round(P.y), r: regionIdx(Math.floor(P.x / TS), Math.floor(P.y / TS)) }; mark(); sfx.pop?.(); say('Marcador colocado! A bússola no alto aponta para ele. (Q de novo aqui para tirar)');
  }
  function trailFx(trail, x, y, now) {
    if (trail === 'flores') fx.push({ x: x + rnd(-3, 3), y, vx: 0, vy: -4, life: 1.6, t: 0, col: pick(['#ff8ac0', '#ffe36e', '#fff', '#c6a0ff']), sz: 2, g: 0 });
    else if (trail === 'estrelas') fx.push({ x: x + rnd(-4, 4), y: y - rnd(0, 10), vx: rnd(-6, 6), vy: rnd(-12, -4), life: 1, t: 0, col: pick(['#ffe36e', '#fff6b0']), sz: 2, g: 0, star: 1 });
    else if (trail === 'coracoes') fx.push({ x, y: y - 8, vx: rnd(-5, 5), vy: -14, life: 1.2, t: 0, col: '#ff5c8a', sz: 3, g: 0, heart: 1 });
    else if (trail === 'arcoiris') fx.push({ x, y: y - 2, vx: 0, vy: 0, life: .9, t: 0, col: NOTE_COL[Math.floor(now * 12) % 8], sz: 2, g: 0 });
    else if (trail === 'brasas') fx.push({ x: x + rnd(-3, 3), y, vx: rnd(-6, 6), vy: rnd(-22, -10), life: .8, t: 0, col: pick(['#ff7a2a', '#ffb03a', '#ffe36e']), sz: 1, g: 0 });
    else if (trail === 'notas') fx.push({ x, y: y - 10, vx: rnd(-4, 4), vy: -16, life: 1.1, t: 0, col: pick(NOTE_COL), sz: 2, g: 0, note: 1 });
  }
  function remoteNote(i, x, y) { // ouve a ocarina de outro jogador: mais baixinho quanto mais longe
    const d = Math.hypot(P.x - x, P.y - y); if (d > 460 || i < 0 || i > 7) return; const v = .26 * Math.pow(1 - d / 460, 1.6); if (v > .01 && !isMuted()) { tone(NOTE_HZ[i], .5, 'triangle', v); tone(NOTE_HZ[i] * 2, .3, 'sine', v * .25, .01); }
    float('♪', x + rnd(-6, 6), y - 40, NOTE_COL[i]); burst(x, y - 30, 3, [NOTE_COL[i]], 22, .7);
  }
  function remoteFire(id, x, y, left) { rfire.set(id, { x, y, t: 240 - (left ?? 240) }); burst(x, y - 4, 8, ['#ffb03a', '#ff7a2a', '#ffe36e'], 30); }
  function toggleLantern() { S.lantern = S.lantern ? 0 : 1; mark(); say(S.lantern ? 'Lanterna ligada.' : 'Lanterna desligada.'); }
  function startParty() {
    party = 30; S.konami++; stamp('festa'); mark(); sfx.win?.(); say('FESTA SECRETA! Confete por 30 segundos!'); for (let i = 0; i < 80; i++) conf.push(newConfetti(true)); check();
  }
  const newConfetti = initial => { const { w, h } = env.cam(); return { x: rnd(0, w), y: initial ? rnd(-h, 0) : -4, vx: rnd(-12, 12), vy: rnd(40, 90), col: pick(['#ff6b7a', '#ffe36e', '#6ff0b8', '#8be9ff', '#d79bff', '#ff9a3d']), ph: rnd(0, TAU) }; };

  /* ───── criaturas e brilhos ───── */
  const newButterfly = (x, y, bonus) => ({ x, y, tx: x, ty: y, ph: rnd(0, TAU), col: pick(['#ffb0d0', '#ffe36e', '#9fd8ff', '#c6a0ff', '#ffffff']), life: bonus ? 14 : 1e9, t: 0 });
  function glintsOf(r) {
    let l = glintCache.get(r); if (l) return l; if (!world.gen[r]) return [];
    l = []; const ox = (r % 3) * 128, oy = Math.floor(r / 3) * 96;
    for (let i = 0; i < 8; i++) for (let k = 0; k < 8; k++) { const tx = ox + 6 + Math.floor(hash(r * 31 + i, k, 7) * 116), ty = oy + 6 + Math.floor(hash(r * 17 + i, k, 9) * 84); if (env.walkable((tx + .5) * TS, (ty + .5) * TS)) { l.push({ id: r + ':' + i, x: (tx + .5) * TS, y: (ty + .5) * TS }); break; } }
    glintCache.set(r, l); return l;
  }

  /* ───── a cada quadro ───── */
  function tick(dt, now) {
    const night = nightNow(), cam = env.cam(), moving = P.moving, busy = env.busy(), clima = env.getClima(), fxq = env.fx();
    S.t += dt; const dx = P.x - lastPX, dy = P.y - lastPY, dd = Math.hypot(dx, dy); lastPX = P.x; lastPY = P.y;
    if (dd < 40) { S.m += dd / 8; strideAcc += dd; trailAcc += dd; if (dd > 0) mark(); }
    // pegadas: neve, areia, lama (e grama molhada na chuva)
    if (moving && strideAcc > 9) { strideAcc = 0; const tt = tileAt(P.x, P.y + 2), col = tt === T.N ? '96,128,176' : tt === T.S ? '150,120,60' : tt === T.Q ? '120,50,34' : tt === T.Y ? '45,28,14' : tt === T.G && clima === 'chuva' ? '25,70,28' : ''; if (col) { prints.push({ x: P.x + (prints.length % 2 ? 2 : -2), y: P.y + 3, col, t: 0, a: tt === T.G ? .22 : .5 }); if (prints.length > 70) prints.shift(); } }
    for (let i = prints.length - 1; i >= 0; i--) { prints[i].t += dt; if (prints[i].t > 16) prints.splice(i, 1); }
    // rastro de estilo
    const trail = party > 0 ? 'arcoiris' : S.trail;
    if (trail && moving && trailAcc > 5) {
      trailAcc = 0; const x = P.x - P.f * 3, y = P.y + 2;
      if (trail === 'flores') fx.push({ x: x + rnd(-3, 3), y, vx: 0, vy: -4, life: 1.6, t: 0, col: pick(['#ff8ac0', '#ffe36e', '#fff', '#c6a0ff']), sz: 2, g: 0 });
      else if (trail === 'estrelas') fx.push({ x: x + rnd(-4, 4), y: y - rnd(0, 10), vx: rnd(-6, 6), vy: rnd(-12, -4), life: 1, t: 0, col: pick(['#ffe36e', '#fff6b0']), sz: 2, g: 0, star: 1 });
      else if (trail === 'coracoes') fx.push({ x, y: y - 8, vx: rnd(-5, 5), vy: -14, life: 1.2, t: 0, col: '#ff5c8a', sz: 3, g: 0, heart: 1 });
      else if (trail === 'arcoiris') fx.push({ x, y: y - 2, vx: 0, vy: 0, life: .9, t: 0, col: NOTE_COL[Math.floor(now * 12) % 8], sz: 2, g: 0 });
      else if (trail === 'brasas') fx.push({ x: x + rnd(-3, 3), y, vx: rnd(-6, 6), vy: rnd(-22, -10), life: .8, t: 0, col: pick(['#ff7a2a', '#ffb03a', '#ffe36e']), sz: 1, g: 0 });
      else if (trail === 'notas') fx.push({ x, y: y - 10, vx: rnd(-4, 4), vy: -16, life: 1.1, t: 0, col: pick(NOTE_COL), sz: 2, g: 0, note: 1 });
    }
    // partículas
    for (let i = fx.length - 1; i >= 0; i--) { const p = fx[i]; p.t += dt; if (p.t > p.life) { fx.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; }
    if (fx.length > 260) fx.splice(0, fx.length - 260);
    // bichinho
    if (S.pet && !pet) pet = { x: P.x - 14, y: P.y + 2, f: 1 }; if (!S.pet) pet = null;
    if (pet) {
      const tx = P.x - P.f * 15, ty = P.y + 3, d = Math.hypot(tx - pet.x, ty - pet.y);
      if (d > 150) { pet.x = tx; pet.y = ty; } else if (d > 6) { const v = Math.min(d * 4.2, 120) * dt / d; pet.x += (tx - pet.x) * v; pet.y += (ty - pet.y) * v; pet.moving = true; pet.f = tx > pet.x ? 1 : -1; } else pet.moving = false;
      if (S.pet === 'lume' && Math.random() < dt * 3) fx.push({ x: pet.x, y: pet.y - 12, vx: rnd(-6, 6), vy: rnd(-6, 2), life: .7, t: 0, col: '#ffe36e', sz: 1, g: 0 });
    }
    // o que os outros veem de mim (rastro e lanterna) e o que eu vejo dos outros
    { const key = S.trail + '|' + S.lantern; if (key !== lastSt && env.send?.({ k: 'st', trail: S.trail || '', lantern: S.lantern ? 1 : 0 })) lastSt = key; }
    for (const [id, rf] of rfire) { rf.t += dt; if (Math.random() < dt * 16 && Math.hypot(rf.x - P.x, rf.y - P.y) < 520) fx.push({ x: rf.x + rnd(-3, 3), y: rf.y - 8, vx: rnd(-8, 8), vy: rnd(-34, -16), life: rnd(.5, 1), t: 0, col: pick(['#ffb03a', '#ffe36e', '#ff7a2a']), sz: 1, g: 0 }); if (rf.t > 240) rfire.delete(id); }
    for (const [id, o] of others) {
      if (!o.trail) { rtrail.delete(id); continue; } let q = rtrail.get(id); if (!q) { q = { x: o.x, y: o.y, acc: 0 }; rtrail.set(id, q); }
      const dd = Math.hypot(o.x - q.x, o.y - q.y); q.x = o.x; q.y = o.y; if (dd > 0 && dd < 40) q.acc += dd; if (q.acc > 5 && Math.hypot(o.x - P.x, o.y - P.y) < 520) { q.acc = 0; trailFx(o.trail, o.x - (o.f || 1) * 3, o.y + 2, now); }
    }
    // fogueira
    if (fire) { fire.t += dt; if (Math.random() < dt * 16) fx.push({ x: fire.x + rnd(-3, 3), y: fire.y - 8, vx: rnd(-8, 8), vy: rnd(-34, -16), life: rnd(.5, 1), t: 0, col: pick(['#ffb03a', '#ffe36e', '#ff7a2a']), sz: 1, g: 0 }); if (fire.t > 240) { fire = null; say('A fogueira apagou.'); } }
    // vaga-lumes (de noite, em campo aberto) e borboletas (de dia)
    const wantFlies = forced('vagalumes', now) ? 16 : night > .45 && clima !== 'chuva' ? Math.round(12 * Math.min(1, fxq + .25)) : 0;
    for (let tries = 0; flies.length < wantFlies && tries < 6; tries++) { const x = P.x + rnd(-cam.w * .6, cam.w * .6), y = P.y + rnd(-cam.h * .6, cam.h * .6), tt = tileAt(x, y); if (tt === T.G || tt === T.D || tt === undefined) flies.push({ x, y, ph: rnd(0, TAU), sp: rnd(.4, 1) }); }
    if (flies.length > wantFlies) flies.length = wantFlies;
    for (const f of flies) { f.ph += dt * f.sp; f.x += Math.cos(f.ph * 1.3) * 7 * dt; f.y += Math.sin(f.ph) * 5 * dt; if (Math.abs(f.x - P.x) > cam.w || Math.abs(f.y - P.y) > cam.h) { f.x = P.x + rnd(-cam.w * .5, cam.w * .5); f.y = P.y + rnd(-cam.h * .5, cam.h * .5); } }
    const wantBf = night < .25 && clima !== 'chuva' ? Math.round(5 * Math.min(1, fxq + .2)) : 0; let nb = 0; for (const b of crit) if (b.life > 1e8) nb++;
    if (nb < wantBf && now > nextCrit) { nextCrit = now + rnd(2, 6); const x = P.x + rnd(-cam.w * .5, cam.w * .5), y = P.y + rnd(-cam.h * .5, cam.h * .5), tt = tileAt(x, y); if (tt === T.G || tt === T.D) crit.push(newButterfly(x, y)); }
    for (let i = crit.length - 1; i >= 0; i--) {
      const b = crit[i]; b.t += dt; b.ph += dt * 14; if (b.life < 1e8 && b.t > b.life) { crit.splice(i, 1); continue; }
      if (Math.hypot(b.tx - b.x, b.ty - b.y) < 3 || Math.random() < dt * .3) { b.tx = b.x + rnd(-40, 40); b.ty = b.y + rnd(-30, 30); }
      b.x += clamp(b.tx - b.x, -1, 1) * 22 * dt; b.y += clamp(b.ty - b.y, -1, 1) * 22 * dt;
      if ((wantBf === 0 && b.life > 1e8 && Math.random() < dt) || Math.hypot(b.x - P.x, b.y - P.y) > 300) crit.splice(i, 1);
    }
    // partículas da estação
    const fs = forced('neve', now) ? 'Inverno' : forced('petalas', now) ? 'Primavera' : '', sea = env.season?.() || SEASON(new Date().getMonth()), kind = fs || (clima === 'chuva' ? '' : sea), want = fs ? 46 : kind ? Math.round(5 + 17 * Math.min(1, fxq)) : 0;
    while (season.length < want) season.push({ x: rnd(0, cam.w), y: rnd(-10, cam.h), ph: rnd(0, TAU), k: kind, sp: rnd(.7, 1.3), c: Math.random() });
    if (season.length > want) season.length = want;
    for (const s of season) {
      s.k = kind; s.ph += dt * s.sp * 2; const wind = 8 + Math.sin(now * .3) * 6;
      if (s.k === 'Inverno') { s.y += 16 * s.sp * dt; s.x += (Math.sin(s.ph) * 6 + wind * .4) * dt; } else if (s.k === 'Outono') { s.y += 11 * s.sp * dt; s.x += (Math.sin(s.ph) * 14 + wind) * dt; } else if (s.k === 'Primavera') { s.y += 9 * s.sp * dt; s.x += (Math.sin(s.ph) * 12 + wind * .8) * dt; } else { s.y -= 5 * s.sp * dt; s.x += Math.sin(s.ph) * 5 * dt; }
      if (s.y > cam.h + 6) { s.y = -6; s.x = rnd(0, cam.w); } if (s.y < -8) { s.y = cam.h + 4; s.x = rnd(0, cam.w); } if (s.x > cam.w + 6) s.x = -4; if (s.x < -6) s.x = cam.w + 4;
    }
    // clima: arco-íris depois da chuva, trovoada, chuva de fundo
    if (lastClima === 'chuva' && clima !== 'chuva' && night < .35) { rainbow = RAINBOW_S; stamp('chuva'); say('Parou de chover… olhe o céu!'); }
    lastClima = clima; if (rainbow > 0) rainbow -= dt; if (flash > 0) flash -= dt * 2.4;
    const sf = env.storm?.(), storm = clima === 'chuva' && (sf != null ? sf : Math.floor(Date.now() / 2700e3) % 3 === 0);
    if (storm && now > nextStorm) { nextStorm = now + rnd(10, 32); flash = .75; thunder(rnd(.3, 1.8)); if (Math.random() < .35) setTimeout(() => { flash = .6; }, 190); }
    rainBed(clima === 'chuva' && !busy);
    // pedidos: estrela cadente
    if (night > .6 && clima !== 'chuva' && now > nextStar && !star) { nextStar = now + rnd(70, 160); launchStar(false); }
    if (star) { star.t += dt; if (star.t > star.life) star = null; } if (wishUntil && now > wishUntil) { wishUntil = 0; wishBtn.hidden = true; }
    // sons do ambiente
    if (now > nextAmb) { nextAmb = now + rnd(6, 16); if (clima === 'limpo' || clima === 'nublado') { if (night < .3) chirp(); else if (night > .7) cricket(); } }
    // pensamentos quando o Pingo fica parado
    if (!moving && !busy) idle += dt; else { idle = 0; thought = null; nextThought = rnd(14, 24); }
    if (idle > nextThought && !thought) { const cls = clima === 'chuva' ? 'chuva' : clima === 'neblina' ? 'neblina' : night > .6 ? 'noite' : 'dia'; thought = { text: pick(THOUGHTS[cls]), t0: now }; nextThought = idle + rnd(18, 34); }
    if (thought && now - thought.t0 > 3.6) thought = null;
    // brilhos escondidos
    const r = regionIdx(Math.floor(P.x / TS), Math.floor(P.y / TS));
    if (r >= 0) for (const g of glintsOf(r)) if (!S.glints.includes(g.id) && Math.hypot(g.x - P.x, g.y - P.y) < 13) { S.glints.push(g.id); mark(); stamp('brilho'); sfx.star?.(); burst(g.x, g.y - 4, 16, ['#fff', '#ffe36e', '#8be9ff'], 44, 1); float('+1 brilho', g.x, g.y - 14, '#ffe36e'); check(); }
    // coruja (madrugada)
    if (!S.owl && new Date().getHours() < 5 && S.t > 60) { S.owl = 1; check(); }
    // festa
    if (party > 0) { party -= dt; while (conf.length < 90) conf.push(newConfetti(false)); } else if (conf.length) conf.length = Math.max(0, conf.length - 2);
    for (const c of conf) { c.ph += dt * 4; c.y += c.vy * dt; c.x += (c.vx + Math.sin(c.ph) * 14) * dt; if (c.y > cam.h + 4 && party > 0) Object.assign(c, newConfetti(false)); }
    // fila de avisos (um de cada vez, sem atropelar)
    if (queue.length && performance.now() - qAt > 3300 && performance.now() >= queue[0].at) { const q = queue.shift(); qAt = performance.now(); toast(q.text); }
    if (now - achAt > 3) { achAt = now; check(); }
    if (dirty && now - saveAt > 6) { saveAt = now; save(); }
    // HUD (a cada 0,2 s)
    if (now - hudAt > .2) {
      hudAt = now; const d = new Date(), wp = S.wp || { x: 66 * TS, y: 60 * TS }, a = Math.atan2(wp.y - P.y, wp.x - P.x), m = Math.round(Math.hypot(wp.x - P.x, wp.y - P.y) / 8);
      { const oh = env.hour?.(), hh = oh != null ? Math.floor(oh) % 24 : d.getHours(), mm = oh != null ? Math.floor((oh % 1) * 60) : d.getMinutes(); hudClk.textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; } hudWx.textContent = `${WEATHER[clima] || ''} · ${env.season?.() || SEASON(d.getMonth())}`;
      hudArr.style.transform = `rotate(${(a * 180 / Math.PI + 90).toFixed(0)}deg)`; hudDst.textContent = `${S.wp ? 'marcador' : 'praça'} ${m} m`;
    }
  }

  /* ───── desenho ───── */
  function ground(c, now) {
    for (const p of prints) { c.fillStyle = `rgba(${p.col},${(p.a * (1 - p.t / 16)).toFixed(2)})`; c.fillRect(Math.round(p.x) - 1, Math.round(p.y), 2, 1); }
    const r = regionIdx(Math.floor(P.x / TS), Math.floor(P.y / TS)), cam = env.cam();
    if (r >= 0) for (const g of glintsOf(r)) { if (S.glints.includes(g.id) || g.x < cam.x - 8 || g.x > cam.x + cam.w + 8 || g.y < cam.y - 8 || g.y > cam.y + cam.h + 8) continue; const p = .5 + .5 * Math.sin(now * 3 + g.x), L = 1 + Math.round(p * 2); c.fillStyle = `rgba(255,240,170,${(.45 + .5 * p).toFixed(2)})`; c.fillRect(Math.round(g.x) - L, Math.round(g.y), L * 2 + 1, 1); c.fillRect(Math.round(g.x), Math.round(g.y) - L, 1, L * 2 + 1); c.fillStyle = '#fff'; c.fillRect(Math.round(g.x), Math.round(g.y), 1, 1); }
    if (S.wp) { const y = S.wp.y - 6 - Math.round(Math.sin(now * 4) * 1.5); c.fillStyle = '#171433'; c.fillRect(S.wp.x - 1, y, 3, 14); c.fillStyle = '#ffe36e'; c.fillRect(S.wp.x, y + 1, 1, 12); c.fillStyle = '#ff5c8a'; c.fillRect(S.wp.x + 1, y, 7, 4); c.fillStyle = '#171433'; c.fillRect(S.wp.x + 1, y + 4, 7, 1); }
  }
  function entities(list, vis, now) {
    if (pet && vis(pet.x, pet.y)) list.push({ y: pet.y, fn: c => drawPet(c, now) });
    if (fire && vis(fire.x, fire.y)) list.push({ y: fire.y, fn: c => drawFire(c, now) });
    for (const rf of rfire.values()) if (vis(rf.x, rf.y)) list.push({ y: rf.y, fn: c => drawFire(c, now, rf) });
  }
  function drawPet(c, now) {
    const bob = pet.moving ? Math.abs(Math.sin(now * 14)) * 2 : 0, fl = S.pet === 'pip' ? 9 + Math.sin(now * 3) * 2 : S.pet === 'lume' ? 14 + Math.sin(now * 2.4) * 2 : 0, x = Math.round(pet.x) - 5, y = Math.round(pet.y - 8 - bob - fl);
    c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(x + 1, Math.round(pet.y) - 1, 8, 2); c.drawImage(sprite(S.pet, pet.f < 0 ? 1 : 0), x, y);
  }
  function drawFire(c, now, fi = fire) {
    const x = Math.round(fi.x), y = Math.round(fi.y), k = Math.sin(now * 17 + fi.x) * .5 + Math.sin(now * 29) * .5, h = 9 + Math.round(k * 2), fade = fi.t > 220 ? (240 - fi.t) / 20 : 1;
    c.globalAlpha = Math.max(.2, fade); c.fillStyle = '#171433'; c.fillRect(x - 6, y - 1, 13, 4); c.fillStyle = '#7a4a22'; c.fillRect(x - 5, y - 1, 11, 2); c.fillStyle = '#5a3416'; c.fillRect(x - 5, y + 1, 11, 1);
    c.fillStyle = '#ff7a2a'; c.fillRect(x - 3, y - h + 1, 7, h - 1); c.fillRect(x - 1, y - h - 1, 3, 3); c.fillStyle = '#ffb03a'; c.fillRect(x - 2, y - h + 3, 5, h - 4); c.fillStyle = '#ffe36e'; c.fillRect(x - 1, y - h + 5, 3, h - 6); c.globalAlpha = 1;
  }
  function above(c, now) {
    const cam = env.cam();
    for (const f of flies) { const bl = .5 + .5 * Math.sin(f.ph * 3); if (bl < .2) continue; c.fillStyle = `rgba(255,248,150,${bl.toFixed(2)})`; c.fillRect(Math.round(f.x), Math.round(f.y), 1, 1); c.fillStyle = `rgba(255,248,150,${(bl * .3).toFixed(2)})`; c.fillRect(Math.round(f.x) - 1, Math.round(f.y), 3, 1); c.fillRect(Math.round(f.x), Math.round(f.y) - 1, 1, 3); }
    for (const b of crit) { if (b.x < cam.x - 6 || b.x > cam.x + cam.w + 6 || b.y < cam.y - 6 || b.y > cam.y + cam.h + 6) continue; const fl = Math.sin(b.ph) > 0 ? 3 : 1, x = Math.round(b.x), y = Math.round(b.y - 6 - Math.sin(b.ph * .3) * 2); c.fillStyle = b.col; c.fillRect(x - fl, y - 1, fl, 2); c.fillRect(x + 1, y - 1, fl, 2); c.fillStyle = '#171433'; c.fillRect(x, y - 1, 1, 3); }
    for (const p of fx) {
      const a = 1 - p.t / p.life; c.globalAlpha = Math.max(0, Math.min(1, a * 1.4)); c.fillStyle = p.col; const x = Math.round(p.x), y = Math.round(p.y);
      if (p.heart) { c.fillRect(x, y, 1, 1); c.fillRect(x + 2, y, 1, 1); c.fillRect(x - 1, y + 1, 5, 1); c.fillRect(x, y + 2, 3, 1); c.fillRect(x + 1, y + 3, 1, 1); } else if (p.star) { c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); } else if (p.note) { c.fillRect(x, y, 1, 4); c.fillRect(x + 1, y + 3, 2, 2); c.fillRect(x + 1, y, 2, 1); } else c.fillRect(x, y, p.sz, p.sz);
    }
    c.globalAlpha = 1;
    if (thought) { const t = now - thought.t0, tw = env.textWidth(thought.text) + 6, bx = Math.round(P.x - tw / 2), by = Math.round(P.y - 50 - Math.min(1, t * 4) * 4); c.globalAlpha = t > 3.2 ? Math.max(0, 1 - (t - 3.2) / .4) : 1; c.fillStyle = '#171433'; c.fillRect(bx - 1, by - 12, tw + 2, 11); c.fillStyle = '#f6f4ff'; c.fillRect(bx, by - 11, tw, 9); c.fillRect(Math.round(bx + tw / 2) - 5, by - 2, 2, 2); c.fillRect(Math.round(bx + tw / 2) - 7, by + 1, 1, 1); env.drawText(c, thought.text, bx + 3, by - 9, '#2a2f55', { shadow: false }); c.globalAlpha = 1; }
  }
  function night(c, nt, now) {
    const cam = env.cam(), w = cam.w, h = cam.h, fxq = env.fx(), hr = env.hour?.() ?? (new Date().getHours() + new Date().getMinutes() / 60);
    if (nt > .05) {
      const A2 = Math.min(.74, .5 * nt * (S.lantern || fire || rfire.size ? 1.2 : 1)), lights = [];
      if (S.lantern && nt > .15) lights.push([P.x - cam.x, P.y - cam.y - 10, 58, 1]);
      if (fire) lights.push([fire.x - cam.x, fire.y - cam.y - 6, 82 + Math.sin(now * 13) * 4 + Math.sin(now * 7) * 3, 1]);
      for (const rf of rfire.values()) lights.push([rf.x - cam.x, rf.y - cam.y - 6, 82 + Math.sin(now * 13 + rf.x) * 4, 1]);
      if (nt > .15) for (const o of others.values()) if (o.lantern) lights.push([o.x - cam.x, o.y - cam.y - 10, 50, .9]);
      if (pet && S.pet === 'lume') lights.push([pet.x - cam.x, pet.y - cam.y - 20, 26, .9]);
      for (const f of flies) lights.push([f.x - cam.x, f.y - cam.y, 12, .55 + .4 * Math.sin(f.ph * 3)]);
      if (fxq < .4 || !lights.length) { c.fillStyle = `rgba(16,20,70,${(.5 * nt).toFixed(3)})`; c.fillRect(0, 0, w, h); }
      else {
        if (!lc || lc.width !== w || lc.height !== h) { lc = document.createElement('canvas'); lc.width = w; lc.height = h; lx = lc.getContext('2d'); }
        lx.globalCompositeOperation = 'source-over'; lx.clearRect(0, 0, w, h); lx.fillStyle = `rgba(14,18,66,${A2.toFixed(3)})`; lx.fillRect(0, 0, w, h); lx.globalCompositeOperation = 'destination-out';
        for (const [x, y, r, a] of lights) { lx.globalAlpha = clamp(a, 0, 1); lx.drawImage(glow(r), Math.round(x - r), Math.round(y - r)); } lx.globalAlpha = 1; c.drawImage(lc, 0, 0);
        c.globalCompositeOperation = 'lighter'; for (const [x, y, r, a] of lights) if (r > 20) { c.globalAlpha = .13 * nt * a; c.drawImage(glow(r * .9), Math.round(x - r * .9), Math.round(y - r * .9)); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      }
    }
    const tw = nt > .02 && nt < .98 ? clamp(4 * nt * (1 - nt), 0, 1) : 0; // entardecer e amanhecer
    if (tw > .02) { c.fillStyle = hr > 12 ? `rgba(255,112,56,${(.22 * tw).toFixed(3)})` : `rgba(255,150,170,${(.2 * tw).toFixed(3)})`; c.fillRect(0, 0, w, h); const g = c.createLinearGradient(0, 0, 0, h * .7); g.addColorStop(0, hr > 12 ? `rgba(120,50,130,${(.28 * tw).toFixed(3)})` : `rgba(255,190,120,${(.22 * tw).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
  }
  function over(c) {
    const cam = env.cam(), w = cam.w, h = cam.h;
    // estação do ano
    for (const s of season) {
      const x = Math.round(s.x), y = Math.round(s.y);
      if (s.k === 'Inverno') { c.fillStyle = s.c < .3 ? '#fff' : 'rgba(255,255,255,.8)'; c.fillRect(x, y, s.c < .3 ? 2 : 1, s.c < .3 ? 2 : 1); }
      else if (s.k === 'Outono') { c.fillStyle = s.c < .33 ? '#e8782a' : s.c < .66 ? '#c4452a' : '#e8b030'; c.fillRect(x, y, 2, 2); c.fillRect(x + (Math.sin(s.ph) > 0 ? 2 : -1), y + 1, 1, 1); }
      else if (s.k === 'Primavera') { c.fillStyle = s.c < .5 ? '#ffb0d0' : '#fff0f6'; c.fillRect(x, y, 2, 1); c.fillRect(x + 1, y + 1, 1, 1); }
      else { c.fillStyle = `rgba(255,244,170,${(.35 + .3 * Math.sin(s.ph * 2)).toFixed(2)})`; c.fillRect(x, y, 1, 1); }
    }
    // arco-íris
    if (rainbow > 0) {
      const a = Math.min(1, rainbow / 5, (RAINBOW_S - rainbow) / 3) * .38, cx = w * .5 - (cam.x % 600) * .02, cy = h * 1.25;
      ['#ff5a5a', '#ff9a3d', '#ffe36e', '#6ff0b8', '#58b8ff', '#9a7aff'].forEach((col, i) => { c.strokeStyle = col; c.globalAlpha = a; c.lineWidth = 4; c.beginPath(); c.arc(cx, cy, h * 1.0 - i * 4, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }); c.globalAlpha = 1;
    }
    // estrela cadente
    if (star) { const k = star.t / star.life, x = star.x - k * 130, y = star.y + k * 70; for (let i = 0; i < 16; i++) { c.fillStyle = `rgba(255,252,220,${((1 - i / 16) * (1 - k * .5)).toFixed(2)})`; c.fillRect(Math.round(x + i * 3.2), Math.round(y - i * 1.75), i < 3 ? 2 : 1, i < 3 ? 2 : 1); } }
    // marcador fora da tela: quadradinho na borda
    if (S.wp) { const sx = S.wp.x - cam.x, sy = S.wp.y - cam.y; if (sx < 4 || sx > w - 4 || sy < 4 || sy > h - 4) { const ex = clamp(sx, 10, w - 10), ey = clamp(sy, 26, h - 10); c.fillStyle = '#171433'; c.fillRect(ex - 4, ey - 4, 9, 9); c.fillStyle = '#ff5c8a'; c.fillRect(ex - 3, ey - 3, 7, 7); c.fillStyle = '#fff'; c.fillRect(ex - 1, ey - 1, 3, 3); } }
    // confete
    for (const p of conf) { c.fillStyle = p.col; c.fillRect(Math.round(p.x), Math.round(p.y), Math.sin(p.ph) > 0 ? 3 : 1, 2); }
    // relâmpago
    if (flash > 0) { c.fillStyle = `rgba(235,240,255,${Math.min(.6, flash).toFixed(2)})`; c.fillRect(0, 0, w, h); }
    if (photoReq) finishPhoto(c);
  }

  /* ───── diário ───── */
  const fmtT = s => { const m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
  const nGl = () => `${S.glints.length}/${9 * 8}`;
  function titleOf() { return S.ach.festeiro ? 'Festeiro' : S.ach.morador ? 'Morador do mundo' : S.ach.mundo ? 'Dono do mapa' : S.ach.mestre ? 'Mestre das águas' : S.ach.fiel ? 'Visita fiel' : S.ach.explorador ? 'Explorador' : 'Pingo curioso'; }
  const tabs = [['diario', 'Diário'], ['conquistas', 'Conquistas'], ['selos', 'Selos'], ['bichos', 'Bichinhos'], ['estilos', 'Estilos'], ['musica', 'Música']];
  function journal(tab = 'diario') {
    let body = '';
    if (tab === 'diario') {
      const cells = [['Caminhou', `${Math.round(S.m).toLocaleString('pt-BR')} m`], ['No mundo', fmtT(S.t)], ['Coletas', S.gather], ['Peixes', `${S.fish} (${S.perfect} perfeitos)`], ['Baús', S.chests], ['Receitas', S.craft], ['Refeições', S.eat], ['Brilhos', nGl()], ['Regiões', `${S.regions.length}/9`], ['Pedidos', S.wishes], ['Fotos', S.photos], ['Notas', S.notes], ['Fogueiras', S.fires], ['Dias seguidos', `${S.streak} (recorde ${S.best})`]];
      body = `<p class="muted">Título atual: <b>${esc(titleOf())}</b> · ${Object.keys(S.ach).length} de ${ACH.length} conquistas · ${S.days} dias visitados</p><div class="x6-grid">${cells.map(([k, v]) => `<div class="x6-cell"><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>
        <p class="w-sub">Atalhos</p><div class="w-row"><button class="btn" data-x6="photo">Foto (P)</button><button class="btn" data-x6="fire">Fogueira (F)</button><button class="btn" data-x6="wp">Marcador (Q)</button><button class="btn" data-x6="lantern">Lanterna (L)</button></div><p class="small">Dicas: espalhados pelo mundo existem brilhos escondidos. À noite, procure estrelas cadentes. Existe uma festa secreta para quem conhece os códigos antigos.</p>`;
    } else if (tab === 'conquistas') {
      body = `<div class="x6-grid">${ACH.map(([id, nm, how, , pr]) => { const done = S.ach[id], [v, mx] = pr(S); return `<div class="x6-cell ${done ? 'on' : 'off'}"><b>${esc(nm)}</b><span>${esc(how)}</span>${done ? '<span class="w-ok">Concluída</span>' : `<div class="x6-bar"><i style="width:${clamp(v / mx * 100, 0, 100)}%"></i></div>`}</div>`; }).join('')}</div>`;
    } else if (tab === 'selos') {
      const all = [...REGIONS.map((r, i) => ['r' + i, r.name, r.col]).filter(([, n], i) => REGIONS.findIndex(r => r.name === n) === i), ...Object.entries(SPECIAL_STAMPS).map(([k, v]) => [k, v, '#ffe36e'])];
      body = `<p class="muted">${S.stamps.length} de ${all.length} selos. Cada lugar novo e cada primeira vez ganha um carimbo.</p><div class="x6-grid">${all.map(([id, nm, col]) => S.stamps.includes(id) ? `<div class="x6-cell"><div class="x6-stamp" style="color:${col}">${esc(nm)}</div></div>` : '<div class="x6-cell off"><div class="x6-stamp" style="color:#6a70b0">?</div></div>').join('')}</div>`;
    } else if (tab === 'bichos') {
      const op = petsOpen();
      body = `<p class="muted">Um companheiro anda atrás de você pelo mundo. Desbloqueie fazendo conquistas.</p><div class="x6-grid">${Object.entries(PETS).map(([id, [nm, kind, how]]) => `<div class="x6-cell ${op[id] ? (S.pet === id ? 'on' : '') : 'off'}"><canvas width="10" height="8" style="width:50px;height:40px;image-rendering:pixelated" data-pet="${id}"></canvas><b>${nm}</b><span>${op[id] ? kind : how}</span>${op[id] ? `<button class="btn" data-x6="pet:${S.pet === id ? '' : id}">${S.pet === id ? 'Dispensar' : 'Chamar'}</button>` : ''}</div>`).join('')}</div>`;
    } else if (tab === 'estilos') {
      const op = trailsOpen();
      body = `<p class="muted">O rastro que o Pingo deixa ao andar. Só você vê.</p><div class="x6-grid">${Object.entries(TRAILS).map(([id, [nm, how]]) => `<div class="x6-cell ${op[id] ? (S.trail === id ? 'on' : '') : 'off'}"><b>${nm}</b><span>${op[id] ? 'Liberado' : how}</span>${op[id] ? `<button class="btn" data-x6="trail:${S.trail === id ? '' : id}">${S.trail === id ? 'Tirar' : 'Usar'}</button>` : ''}</div>`).join('')}</div>`;
    } else {
      body = `<p class="muted">Toque as teclas ou use o teclado: <b>Z X C V N , . /</b>. Tocar certas sequências faz coisas acontecerem.</p><div class="x6-keys">${NOTE_NAMES.map((n, i) => `<button class="x6-key" data-x6="note:${i}" style="background:${NOTE_COL[i]}">${n}<small>${['Z', 'X', 'C', 'V', 'N', ',', '.', '/'][i]}</small></button>`).join('')}</div><div class="x6-grid">${SONGS.map(s => `<div class="x6-cell ${S.songs.includes(s.id) ? 'on' : ''}"><b>${S.songs.includes(s.id) ? esc(s.name) : 'Melodia secreta'}</b><span>${S.songs.includes(s.id) ? 'Descoberta!' : esc(s.hint)}</span></div>`).join('')}</div>`;
    }
    env.modalOpen(`<h3>Diário do Pingo</h3><div class="w-tabs" role="tablist">${tabs.map(([id, nm]) => `<button class="w-tab ${id === tab ? 'on' : ''}" data-x6="tab:${id}">${nm}</button>`).join('')}</div>${body}<button class="btn" data-close>Fechar</button>`, 'x6');
    if (tab === 'bichos') root.querySelectorAll('[data-pet]').forEach(cv => { const c = cv.getContext('2d'); c.drawImage(sprite(cv.dataset.pet, 0), 0, 0); });
  }
  function click(a) {
    const i = a.indexOf(':'), k = i < 0 ? a : a.slice(0, i), v = i < 0 ? '' : a.slice(i + 1);
    if (k === 'tab') return journal(v);
    if (k === 'photo') { env.modalClose(); return void setTimeout(takePhoto, 120); }
    if (k === 'fire') { env.modalClose(); return lightFire(); }
    if (k === 'wp') { env.modalClose(); return setWp(); }
    if (k === 'lantern') { toggleLantern(); return journal('diario'); }
    if (k === 'wish') return wish();
    if (k === 'note') return playNote(+v, false);
    if (k === 'pet') { S.pet = v; mark(); return journal('bichos'); }
    if (k === 'trail') { S.trail = v; mark(); return journal('estilos'); }
    if (k === 'savephoto') { if (!lastPhoto) return; const l = document.createElement('a'); l.href = lastPhoto; l.download = `pingo-life-${Date.now()}.png`; document.body.append(l); l.click(); l.remove(); }
  }
  function key(e) {
    keyHist.push(e.code); if (keyHist.length > KONAMI.length) keyHist.shift(); if (keyHist.length === KONAMI.length && keyHist.every((c, i) => c === KONAMI[i])) { keyHist.length = 0; startParty(); }
    if (e.code === 'KeyB' && keyHist.length >= 9 && keyHist.slice(-9).every((c, i) => c === KONAMI[i])) return true; // o B do código secreto não abre a mochila
    if (e.repeat) return false;
    const ni = NOTE_KEYS.indexOf(e.code); if (ni >= 0) { playNote(ni, true); return true; }
    if (e.code === 'KeyL') { toggleLantern(); return true; } if (e.code === 'KeyF') { lightFire(); return true; } if (e.code === 'KeyP') { takePhoto(); return true; }
    if (e.code === 'KeyJ') { journal(); return true; } if (e.code === 'KeyQ') { setWp(); return true; } if (e.code === 'KeyY') { wish(); return true; }
    return false;
  }

  /* ───── começo da visita: sequência de dias e saudação ───── */
  {
    const today = localDay(); if (S.last !== today) { S.streak = S.last === today - 1 ? S.streak + 1 : 1; S.best = Math.max(S.best, S.streak); S.days++; S.last = today; mark(); }
    const h = new Date().getHours(), g = h < 5 ? 'Madrugando por aqui, hein?' : h < 12 ? 'Bom dia!' : h < 18 ? 'Boa tarde!' : 'Boa noite!';
    say(`${g} ${S.streak > 1 ? `${S.streak}º dia seguido no mundo.` : 'Bom passeio!'}`, 1400); check();
  }
  const destroy = () => { closed = true; save(); rainBed(false); hud.remove(); wishBtn.remove(); flashEl.remove(); };
  return { remoteFire, remoteNote, resync() { lastSt = null; }, setOthers(m) { others = m; }, dropFire(id) { rfire.delete(id); }, fxk, tick, ground, entities, above, night, over, key, click, note, journal, destroy, glintsOf, get state() { return S; } };
}
