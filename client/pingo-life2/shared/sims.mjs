// Simulações determinísticas dos minijogos do Pingo Life 2.
//
// O MESMO arquivo roda no navegador (jogo ao vivo) e no servidor (repetição
// da partida para conferir a pontuação). Por isso:
//  - só aritmética básica (+ - * /), Math.floor/abs/min/max; nada de sin/cos/random;
//  - toda aleatoriedade vem de mulberry32(seed), consumida só dentro das simulações;
//  - o estado só muda por step(); o tempo é contado em ticks, nunca em relógio.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/* ─────────────────────────── Chuva de Lanches ─────────────────────────── */
export const RAIN = Object.freeze({ TPS: 30, W: 360, H: 520, MAX: 1800, BASKET_Y: 476, HALF: 36, SPEED: 10 });

export const rain = {
  config: RAIN,
  create(seed) {
    return { rng: mulberry32(seed), tick: 0, x: RAIN.W / 2, dir: 0, lives: 3, score: 0, combo: 0, maxCombo: 0,
      items: [], next: 18, over: false, caught: 0, missed: 0, hits: 0, ev: [] };
  },
  step(s, dir) {
    if (s.over) return;
    s.ev.length = 0;
    if (dir !== undefined) s.dir = dir;
    s.x = clamp(s.x + s.dir * RAIN.SPEED, 36, RAIN.W - 36);
    const ramp = Math.min(1, s.tick / 1500);
    if (s.tick >= s.next) {
      const r = s.rng(), px = 24 + s.rng() * (RAIN.W - 48), kind = Math.floor(s.rng() * 3), jitter = s.rng();
      let type = r < 0.62 ? 'snack' : r < 0.62 + 0.2 + 0.08 * ramp ? 'spike' : r < 0.94 ? 'star' : 'heart';
      if (type === 'heart' && s.lives >= 5) type = 'snack';
      s.items.push({ type, kind, x: px, y: -20, vy: 5 + ramp * 5 + jitter * 1.2 });
      s.next = s.tick + 11 + Math.floor(s.rng() * (14 - 6 * ramp));
    }
    const keep = [];
    for (const it of s.items) {
      it.y += it.vy;
      const inBasket = it.y >= RAIN.BASKET_Y - 14 && it.y <= RAIN.BASKET_Y + 18 && Math.abs(it.x - s.x) <= RAIN.HALF + 8;
      if (inBasket) {
        const mult = 1 + Math.min(2, Math.floor(s.combo / 6));
        if (it.type === 'snack') { s.combo++; s.caught++; s.score += mult; }
        else if (it.type === 'star') { s.combo++; s.caught++; s.score += 5 * mult; }
        else if (it.type === 'heart') { s.lives = Math.min(5, s.lives + 1); s.score += 2; }
        else { s.lives--; s.combo = 0; s.hits++; }
        if (s.combo > s.maxCombo) s.maxCombo = s.combo;
        s.ev.push({ t: 'catch', type: it.type, x: it.x, y: it.y, mult });
        continue;
      }
      if (it.y > RAIN.H + 10) {
        if (it.type === 'snack' || it.type === 'star') { s.combo = 0; s.missed++; s.ev.push({ t: 'miss', x: it.x }); }
        continue;
      }
      keep.push(it);
    }
    s.items = keep;
    s.tick++;
    if (s.lives <= 0 || s.tick >= RAIN.MAX) s.over = true;
  },
  summary: s => ({ score: s.score, caught: s.caught, missed: s.missed, spikes: s.hits, maxCombo: s.maxCombo, lives: s.lives, ticks: s.tick }),
  reward: summary => Math.min(10, Math.floor(summary.score / 14)),
};

/* ───────────────────────────── Ritmo do Sinal ───────────────────────────── */
export const RHYTHM = Object.freeze({ TPS: 60, LANES: 4, LEAD: 150, BEAT: 30, SLOT: 15, SLOTS: 144, PERFECT: 3, GOOD: 6, OK: 9 });

export function rhythmChart(seed) {
  const rng = mulberry32(seed ^ 0x9e3779b9), notes = [];
  let prev = -1;
  for (let i = 0; i < RHYTHM.SLOTS; i++) {
    const ramp = i / (RHYTHM.SLOTS - 1), t = RHYTHM.LEAD + i * RHYTHM.SLOT;
    const p = 0.32 + 0.34 * ramp + (i % 2 === 0 ? 0.22 : 0);
    if (rng() < p) {
      let lane = Math.floor(rng() * 4);
      if (lane === prev && rng() < 0.65) lane = (lane + 1 + Math.floor(rng() * 3)) % 4;
      notes.push({ t, lane });
      prev = lane;
      if (i % 4 === 0 && ramp > 0.3 && rng() < 0.14 * ramp + 0.04) {
        notes.push({ t, lane: (lane + 1 + Math.floor(rng() * 3)) % 4 });
      }
    }
  }
  return notes;
}

export const rhythm = {
  config: RHYTHM,
  create(seed) {
    const notes = rhythmChart(seed).map(n => ({ ...n, done: 0 }));
    let max = 0;
    for (let k = 0; k < notes.length; k++) max += 3 * (1 + Math.min(3, Math.floor(k / 10)));
    return { tick: 0, notes, score: 0, combo: 0, maxCombo: 0, counts: { perfect: 0, good: 0, ok: 0, miss: 0 },
      stray: 0, over: false, maxScore: max, end: notes[notes.length - 1].t + RHYTHM.OK + 24, ev: [] };
  },
  // presses: lista de pistas (0-3) tocadas neste tick.
  step(s, presses) {
    if (s.over) return;
    s.ev.length = 0;
    if (presses) for (const lane of presses) {
      let found = null;
      for (const n of s.notes) {
        if (n.t - s.tick > RHYTHM.OK) break;
        if (n.lane === lane && n.done === 0 && Math.abs(n.t - s.tick) <= RHYTHM.OK) { found = n; break; }
      }
      if (found) {
        const d = Math.abs(found.t - s.tick);
        const j = d <= RHYTHM.PERFECT ? 3 : d <= RHYTHM.GOOD ? 2 : 1;
        found.done = j;
        s.score += j * (1 + Math.min(3, Math.floor(s.combo / 10)));
        s.combo++;
        if (s.combo > s.maxCombo) s.maxCombo = s.combo;
        s.counts[j === 3 ? 'perfect' : j === 2 ? 'good' : 'ok']++;
        s.ev.push({ t: 'hit', lane, j });
      } else {
        s.combo = 0; s.stray++; s.score = Math.max(0, s.score - 1);
        s.ev.push({ t: 'stray', lane });
      }
    }
    for (const n of s.notes) {
      if (n.done === 0 && n.t < s.tick - RHYTHM.OK) { n.done = -1; s.combo = 0; s.counts.miss++; s.ev.push({ t: 'miss', lane: n.lane }); }
    }
    s.tick++;
    if (s.tick > s.end) s.over = true;
  },
  // Toques fora de nota custam meio ponto cada: apertar tudo o tempo todo não compensa.
  accuracy: s => clamp((3 * s.counts.perfect + 2 * s.counts.good + s.counts.ok - 0.5 * s.stray) / (3 * s.notes.length), 0, 1),
  summary(s) {
    return { score: s.score, accuracy: Math.round(rhythm.accuracy(s) * 1000) / 1000, maxCombo: s.maxCombo,
      perfect: s.counts.perfect, good: s.counts.good, ok: s.counts.ok, miss: s.counts.miss, stray: s.stray, notes: s.notes.length, ticks: s.tick };
  },
  reward: summary => Math.min(12, Math.floor(12 * summary.accuracy * summary.accuracy)),
};

/* ───────────────────────────── Torre de Nuvens ───────────────────────────── */
export const TOWER = Object.freeze({ TPS: 60, W: 360, VH: 600, MAX: 10800, G: 0.34, JUMP: 11.6, SPRING: 19, SPEED: 4.8 });

const tri = u => 4 * Math.abs((((u % 1) + 1) % 1) - 0.5) - 1; // onda triangular em [-1, 1], sem trigonometria

function towerGen(s) {
  while (s.genY < s.camY + TOWER.VH + 300) {
    const gap = 62 + Math.min(70, s.genY / 60) + Math.floor(s.rng() * 26);
    s.genY += gap;
    const x = 40 + s.rng() * (TOWER.W - 80), r = s.rng(), starRoll = s.rng(), phase = s.rng();
    const hard = Math.min(1, s.genY / 4000);
    let type = 0;
    if (s.genY > 260) type = r < 0.16 + 0.12 * hard ? 1 : r < 0.28 + 0.2 * hard ? 2 : r < 0.34 + 0.2 * hard ? 3 : 0;
    s.plats.push({ x, bx: x, y: s.genY, w: 62, type, amp: type === 1 ? 50 + 40 * phase : 0, speed: 0.004 + 0.004 * hard, phase, gone: false });
    if (starRoll < 0.22) s.stars.push({ x, y: s.genY + 36, got: false });
  }
}

export const tower = {
  config: TOWER,
  create(seed) {
    const s = { rng: mulberry32(seed ^ 0x51ed270b), tick: 0, x: TOWER.W / 2, y: 40, vy: TOWER.JUMP, dir: 0, maxY: 40, camY: 0,
      genY: 40, plats: [{ x: TOWER.W / 2, bx: TOWER.W / 2, y: 40, w: 150, type: 0, amp: 0, speed: 0, phase: 0, gone: false }],
      stars: [], got: 0, over: false, ev: [] };
    towerGen(s);
    return s;
  },
  step(s, dir) {
    if (s.over) return;
    s.ev.length = 0;
    if (dir !== undefined) s.dir = dir;
    s.x += s.dir * TOWER.SPEED;
    if (s.x < -12) s.x += TOWER.W + 24; else if (s.x > TOWER.W + 12) s.x -= TOWER.W + 24;
    for (const p of s.plats) if (p.type === 1) p.x = p.bx + p.amp * tri(s.tick * p.speed + p.phase);
    const prev = s.y;
    s.vy -= TOWER.G;
    s.y += s.vy;
    if (s.vy < 0) {
      for (const p of s.plats) {
        if (p.gone || p.y > s.y + 40 || p.y < prev - 40) continue;
        if (prev >= p.y - 1 && s.y <= p.y && Math.abs(s.x - p.x) <= p.w / 2 + 10) {
          s.y = p.y;
          s.vy = p.type === 3 ? TOWER.SPRING : TOWER.JUMP;
          if (p.type === 2) p.gone = true;
          s.ev.push({ t: p.type === 3 ? 'spring' : p.type === 2 ? 'crumble' : 'bounce', x: p.x, y: p.y });
          break;
        }
      }
    }
    for (const st of s.stars) {
      if (!st.got && Math.abs(st.x - s.x) < 26 && Math.abs(st.y - (s.y + 20)) < 32) { st.got = true; s.got++; s.ev.push({ t: 'star', x: st.x, y: st.y }); }
    }
    if (s.y > s.maxY) s.maxY = s.y;
    if (s.y - 260 > s.camY) s.camY = s.y - 260;
    towerGen(s);
    if (s.plats.length > 40) s.plats = s.plats.filter(p => p.y > s.camY - 120);
    if (s.stars.length > 40) s.stars = s.stars.filter(st => st.y > s.camY - 120);
    s.tick++;
    if (s.y < s.camY - 30 || s.tick >= TOWER.MAX) s.over = true;
  },
  score: s => Math.floor(s.maxY / 10) + s.got * 5,
  summary(s) { return { score: tower.score(s), height: Math.floor(s.maxY), stars: s.got, ticks: s.tick }; },
  reward: summary => Math.min(10, Math.floor(summary.score / 35)),
};


/* ───────────────────────────── Toca do Pingo ───────────────────────────── */
// 9 buracos. Toque nos Pingos que aparecem; Pingos dourados valem mais; bombas tiram uma vida.
export const TOCA = Object.freeze({ TPS: 30, W: 360, H: 520, MAX: 1500, HOLES: 9 });
export const toca = {
  config: TOCA,
  create(seed) {
    return { rng: mulberry32(seed), tick: 0, holes: [null, null, null, null, null, null, null, null, null], lives: 3, score: 0, combo: 0, maxCombo: 0,
      next: 24, whacked: 0, missed: 0, bombs: 0, stray: 0, over: false, ev: [] };
  },
  step(s, taps) {
    if (s.over) return;
    s.ev.length = 0;
    if (taps) {
      for (const h of taps) {
        const o = s.holes[h];
        if (o && o.hit === 0) {
          const mult = 1 + Math.min(2, Math.floor(s.combo / 6));
          if (o.kind === 3) { s.lives--; s.combo = 0; s.bombs++; o.hit = 8; s.ev.push({ t: 'bomb', h }); }
          else {
            const gold = o.kind === 2, pts = (gold ? 5 : 1) * mult;
            s.combo++; s.whacked++; s.score += pts; o.hit = 8;
            if (s.combo > s.maxCombo) s.maxCombo = s.combo;
            s.ev.push({ t: 'whack', h, gold, pts });
          }
        } else if (!o) { s.stray++; s.combo = 0; s.ev.push({ t: 'stray', h }); }
      }
    }
    const ramp = Math.min(1, s.tick / 1200);
    if (s.tick >= s.next) {
      const free = [];
      for (let i = 0; i < 9; i++) if (!s.holes[i]) free.push(i);
      const r = s.rng(), pick = s.rng(), jit = s.rng(), gap = s.rng();
      if (free.length) {
        const h = free[Math.floor(pick * free.length)];
        const kind = r < 0.66 - 0.06 * ramp ? 1 : r < 0.76 - 0.04 * ramp ? 2 : 3;
        const life = Math.max(11, Math.floor(26 - 12 * ramp + jit * 6) - (kind === 2 ? 5 : 0));
        s.holes[h] = { kind, left: life, total: life, age: 0, hit: 0 };
      }
      s.next = s.tick + Math.floor(13 - 6 * ramp) + Math.floor(gap * 8);
    }
    for (let i = 0; i < 9; i++) {
      const o = s.holes[i];
      if (!o) continue;
      o.age++;
      if (o.hit > 0) { o.hit--; if (o.hit === 0) s.holes[i] = null; continue; }
      o.left--;
      if (o.left <= 0) {
        if (o.kind !== 3) { s.missed++; s.combo = 0; s.ev.push({ t: 'miss', h: i }); }
        s.holes[i] = null;
      }
    }
    s.tick++;
    if (s.lives <= 0 || s.tick >= TOCA.MAX) s.over = true;
  },
  summary: s => ({ score: s.score, whacked: s.whacked, missed: s.missed, bombs: s.bombs, stray: s.stray, maxCombo: s.maxCombo, lives: s.lives, ticks: s.tick }),
  reward: summary => Math.min(10, Math.floor(summary.score / 16)),
};

/* ───────────────────────────── Eco Musical ───────────────────────────── */
// Memória de sons: o Pingo toca uma sequência em 4 botões; repita na ordem. Cada rodada acrescenta uma nota.
export const ECO = Object.freeze({ TPS: 30, W: 360, H: 520, MAX: 5400, PADS: 4, MAXROUND: 14, GAP: 6, IDLE: 150 });
export const eco = {
  config: ECO,
  create(seed) {
    const rng = mulberry32(seed);
    return { rng, tick: 0, seq: [Math.floor(rng() * 4)], round: 1, phase: 'intro', t: 0, idx: 0, lit: -1, lives: 3, score: 0, done: 0, errors: 0, over: false, win: false, ev: [] };
  },
  step(s, presses) {
    if (s.over) return;
    s.ev.length = 0;
    const note = 16 - Math.min(6, Math.floor(s.round / 3)), per = note + ECO.GAP;
    const retry = () => { s.phase = 'retry'; s.t = 0; s.lit = -1; };
    if (s.phase === 'intro') { if (++s.t >= 30) { s.phase = 'show'; s.t = 0; } }
    else if (s.phase === 'show') {
      const n = Math.floor(s.t / per), within = s.t % per;
      if (n >= s.seq.length) { s.phase = 'input'; s.t = 0; s.idx = 0; s.lit = -1; }
      else { if (within === 0) s.ev.push({ t: 'note', pad: s.seq[n] }); s.lit = within < note ? s.seq[n] : -1; s.t++; }
    } else if (s.phase === 'gap' || s.phase === 'retry') { if (++s.t >= 24) { s.phase = 'show'; s.t = 0; } }
    else if (s.phase === 'input') {
      let acted = false;
      if (presses) {
        for (const pad of presses) {
          if (pad === s.seq[s.idx]) {
            s.idx++; s.t = 0; s.ev.push({ t: 'ok', pad });
            if (s.idx >= s.seq.length) {
              s.score += 2 * s.seq.length; s.done++; s.round++; acted = true;
              s.ev.push({ t: 'round', n: s.done });
              if (s.round > ECO.MAXROUND) { s.over = true; s.win = true; }
              else { s.seq.push(Math.floor(s.rng() * 4)); s.phase = 'gap'; s.t = 0; s.lit = -1; }
              break;
            }
          } else {
            s.lives--; s.errors++; s.ev.push({ t: 'bad', pad }); acted = true;
            if (s.lives <= 0) s.over = true; else retry();
            break;
          }
        }
      }
      if (!acted && s.phase === 'input' && ++s.t > ECO.IDLE) {
        s.lives--; s.errors++; s.ev.push({ t: 'bad', pad: -1 });
        if (s.lives <= 0) s.over = true; else retry();
      }
    }
    s.tick++;
    if (s.tick >= ECO.MAX) s.over = true;
  },
  summary: s => ({ score: s.score, rounds: s.done, errors: s.errors, win: s.win, lives: s.lives, ticks: s.tick }),
  reward: summary => Math.min(10, Math.floor(summary.score / 16)),
};

/* ───────────────────────────── Corrida Estelar ───────────────────────────── */
// Corrida sem fim: pule (dir 1) as pedras, abaixe (dir -1) sob os pássaros, pegue estrelas.
export const CORRIDA = Object.freeze({ TPS: 30, W: 360, H: 520, MAX: 2700, X: 70, GROUND: 410 });
export const corrida = {
  config: CORRIDA,
  create(seed) {
    return { rng: mulberry32(seed), tick: 0, dir: 0, y: 0, vy: 0, duck: false, dist: 0, speed: 6, lives: 3, inv: 0, stars: 0, hits: 0, obs: [], nextAt: 260, over: false, ev: [] };
  },
  step(s, dir) {
    if (s.over) return;
    s.ev.length = 0;
    if (dir !== undefined) s.dir = dir;
    const ramp = Math.min(1, s.tick / 1800);
    s.speed = 6 + 4 * ramp;
    const ground = s.y <= 0 && s.vy <= 0;
    if (ground && s.dir === 1) { s.vy = 15; s.ev.push({ t: 'jump' }); }
    s.duck = ground && s.dir === -1;
    if (s.y > 0 || s.vy > 0) {
      s.y += s.vy; s.vy -= 1.2;
      if (s.dir === -1 && s.vy > -14) s.vy -= 1.4;
      if (s.y <= 0) { s.y = 0; s.vy = 0; s.ev.push({ t: 'land' }); }
    }
    s.dist += s.speed;
    if (s.dist >= s.nextAt) {
      const r = s.rng(), g = s.rng(), q = s.rng();
      const x = CORRIDA.W + 30;
      if (r < 0.5) s.obs.push({ k: 'rock', x, h: 34, w: 15 });
      else if (r < 0.75) s.obs.push({ k: 'bird', x, b: 36, h: 56, w: 20 });
      else { const hh = g < 0.5 ? 18 : 72; for (let i = 0; i < 3; i++) s.obs.push({ k: 'star', x: x + i * 34, y: hh + (i === 1 ? 10 : 0), w: 12 }); }
      s.nextAt = s.dist + 150 + Math.floor(q * 130) + Math.floor(s.speed * 18);
    }
    if (s.inv > 0) s.inv--;
    const top = s.duck ? 26 : 52, keep = [];
    for (const o of s.obs) {
      o.x -= s.speed;
      const dx = Math.abs(o.x - CORRIDA.X);
      if (o.k === 'star') {
        if (dx < 22 && o.y >= s.y - 10 && o.y <= s.y + top + 8) { s.stars++; s.ev.push({ t: 'star', x: o.x, y: o.y }); continue; }
      } else if (dx < o.w + 12 && s.inv === 0) {
        const hit = o.k === 'rock' ? s.y < o.h : (s.y + top > o.b && s.y < o.h);
        if (hit) { s.lives--; s.hits++; s.inv = 45; s.ev.push({ t: 'hit' }); continue; }
      }
      if (o.x > -40) keep.push(o);
    }
    s.obs = keep;
    s.tick++;
    if (s.lives <= 0 || s.tick >= CORRIDA.MAX) s.over = true;
  },
  score: s => Math.floor(s.dist / 100) + s.stars * 5,
  summary(s) { return { score: corrida.score(s), meters: Math.floor(s.dist / 20), stars: s.stars, hits: s.hits, lives: s.lives, ticks: s.tick }; },
  reward: summary => Math.min(10, Math.floor(summary.score / 32)),
};

export const SIMS = { rain, rhythm, tower, toca, eco, corrida };
// Jogos de toque: entradas [tick, valor] com valor 0..n-1; os demais usam [tick, dir].
export const TAP_GAMES = Object.freeze({ rhythm: 4, toca: 9, eco: 4 });

// Repete uma partida a partir do seed e do registro de entradas.
//   rain / tower: inputs = [[tick, dir], ...]   (dir -1, 0 ou 1; vale até a próxima mudança)
//   rhythm:       inputs = [[tick, lane], ...]  (um toque por item)
export function replay(game, seed, inputs, maxTicks) {
  const sim = SIMS[game];
  if (!sim) throw new Error('jogo desconhecido');
  const s = sim.create(seed >>> 0);
  const limit = Math.min(maxTicks ?? Infinity, sim.config.MAX ?? 4000);
  let i = 0;
  while (!s.over && s.tick < limit) {
    if (TAP_GAMES[game]) {
      let presses = null;
      while (i < inputs.length && inputs[i][0] === s.tick) { (presses ||= []).push(inputs[i][1]); i++; }
      sim.step(s, presses);
    } else {
      let dir;
      while (i < inputs.length && inputs[i][0] <= s.tick) { dir = inputs[i][1]; i++; }
      sim.step(s, dir);
    }
  }
  return { over: s.over, state: s, summary: sim.summary(s) };
}

// Valida o formato das entradas sem confiar no cliente.
export function validInputs(game, inputs) {
  if (!Array.isArray(inputs) || inputs.length > 6000) return false;
  let last = -1;
  const maxTick = SIMS[game]?.config.MAX ?? 4000;
  for (const e of inputs) {
    if (!Array.isArray(e) || e.length !== 2) return false;
    const [t, v] = e;
    if (!Number.isInteger(t) || t < last || t < 0 || t > maxTick) return false;
    if (TAP_GAMES[game] ? !(Number.isInteger(v) && v >= 0 && v < TAP_GAMES[game]) : !(v === -1 || v === 0 || v === 1)) return false;
    last = t;
  }
  return true;
}
