// A cena do quarto: o Pingo anda, olha, boceja, come, toma banho e brinca.
// Tudo é desenhado em um canvas 640×480 lógico, escalado pela densidade da tela.
import { EXTRA_BED_COVER } from '../shared/extra.mjs?v=20261116-life2f';
import { DEFAULTS, SLOTS, palette } from '../shared/content.mjs?v=20261116-life2f';
import { drawPingoFast, drawWindowCached, spriteMode } from './pingo-cache.mjs?v=20261117-casa2';
import { Perf, PROFILES } from './perf.mjs?v=20261119-perf1';
import { INK, TAU, clamp, lerp, mix, shade, timeInfo, rr, box, ell, shadow, star, heart, drawPingo, setPosterLook, drawWindow, drawWall, drawFood, drawShelf, FURNITURE } from './art.mjs?v=20261116-life2j';

export const W = 640, H = 480, HORIZON = 300;
const ANCHOR = { window: [170, 122], wall: [452, 112], screen: [96, 352], bed: [500, 352], lamp: [372, 338], plant: [585, 398], rug: [300, 418] };
const BED_COVER = { 'cama-azul': '#4e6bff', 'cama-nuvem': '#f2f4ff', 'cama-foguete': '#e8505b', ...EXTRA_BED_COVER };
const WALK = { x0: 150, x1: 540, y0: 352, y1: 446 };
const rand = (a, b) => a + Math.random() * (b - a);

export class Scene {
  constructor(canvas, hooks = {}) {
    this.cv = canvas; this.hooks = hooks;
    // O quarto cobre o canvas inteiro, então um canvas opaco é composto mais rápido pelo navegador.
    this.ctx = canvas.getContext('2d', { alpha: false, desynchronized: true }) || canvas.getContext('2d');
    this._initQuality();
    this.t = 0; this.hourOverride = null; this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.home = null; this.pv = {}; this.parts = []; this.bubble = null;
    this.pointer = { x: W / 2, y: H / 2, inside: false, down: false };
    this.p = { x: 330, y: 410, s: 1.1, sx: 1, sy: 1, rot: 0, vx: 0, vy: 0, mood: 'calm', eyes: null, mouth: null, look: { x: 0, y: 0 }, blink: 0, antenna: 0, antV: 0, chew: 0, glow: 1,
      state: 'idle', timer: 1.2, target: null, phase: 0, jump: 0, jumpV: 0, nextBlink: 2, blinkT: 0, lastHurt: 0, flip: 1 };
    this.mode = 'idle'; this.ball = null; this.food = null; this.bath = null; this.sleepLerp = 0; this.cheer = 0; this.nextRumble = 9;
    this.resize(); new ResizeObserver(() => this.resize()).observe(canvas);
    this._bind();
    this.last = performance.now(); this.lastDraw = this.last; this.born = this.last; this.running = true;
    this._raf = requestAnimationFrame(t => this.loop(t));
    document.addEventListener('visibilitychange', () => { this.last = performance.now(); this.lastDraw = this.last; });
  }

  /* ───── qualidade adaptativa ─────
     Começa no máximo. Se o aparelho não acompanha, o desenho perde primeiro os detalhes mais caros
     (brilhos suaves, resolução extra, 60 quadros) e o último nível lembrado vale para a próxima visita. */
  _initQuality() {
    // níveis e governador vivem em perf.mjs (compartilhado com a casa e o Mundo)
    this.tiers = PROFILES; this.tier = Perf.tier; this.shadowScale = this.tiers[this.tier].shadow; this._applyTier();
    // shadowBlur do contexto passa a obedecer o nível de qualidade (itens e auras antigas continuam iguais no nível máximo).
    const desc = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'shadowBlur'), self = this;
    if (desc?.set) Object.defineProperty(this.ctx, 'shadowBlur', { configurable: true, get() { return desc.get.call(this); }, set(v) { desc.set.call(this, v * self.shadowScale); } });
    this._offPerf = Perf.on(() => this.setTier(Perf.tier));
  }
  setTier(n) {
    n = Math.max(0, Math.min(this.tiers.length - 1, n)); if (n === this.tier) return;
    this.tier = n; this.shadowScale = this.tiers[n].shadow; this._applyTier(); this.resize();
  }
  _applyTier() { const s = this.tiers[this.tier].spr; spriteMode.on = s > 0; if (s) spriteMode.fps = s; }
  frameInterval() {
    const sleepy = this.p.state === 'sleep' && !this.parts.length && !this.bubble && !this.titan;
    return 1000 / (sleepy ? Math.min(30, this.tiers[this.tier].fps) : this.tiers[this.tier].fps);
  }
  // O Pingo só é "coberto" de verdade por um jogo em tela cheia: aí não há por que desenhar o quarto por baixo.
  occluded() { const h = document.getElementById('game-host'); return !!(h && h.firstElementChild); }

  /* ───── dados ───── */
  setHome(home) {
    const first = !this.home;
    this.home = home;
    this.skin = home.skin; this.wear = home.wear; this.custom = home.custom; setPosterLook(home);
    const sleeping = home.state.sleeping;
    if (!this.keepMood) this.p.mood = home.state.mood;
    if (sleeping && this.p.state !== 'sleep' && this.p.state !== 'goSleep') { this.p.state = first ? 'sleep' : 'goSleep'; this.p.target = this.bedSpot(); if (first) { Object.assign(this.p, this.bedSpot(), { s: 0.78 }); this.sleepLerp = 1; } }
    if (!sleeping && (this.p.state === 'sleep' || this.p.state === 'goSleep')) { this.p.state = 'wake'; this.p.timer = 0.9; }
  }
  preview(slot, id) { if (id === undefined) delete this.pv[slot]; else this.pv[slot] = id; }
  clearPreview() { this.pv = {}; }
  itemFor(slot) {
    if (slot in this.pv) return this.pv[slot];
    if (!this.home) return DEFAULTS[slot] ?? null;
    return this.home.room[slot];
  }
  wearNow() { return { ...(this.home?.wear || {}), ...Object.fromEntries(SLOTS.wear.filter(s => s in this.pv).map(s => [s, this.pv[s]])) }; }
  skinNow() { return this.pv.skin || this.skin || 'skin-azul'; }
  // Estampa, contorno, olhos, boca, bochechas, antena e aura (com prévia da loja por cima).
  lookNow() { const base = this.home?.look || DEFAULTS; return { ...base, ...Object.fromEntries(SLOTS.body.filter(s => this.pv[s]).map(s => [s, this.pv[s]])) }; }
  bedSpot() { return { x: ANCHOR.bed[0] - 66, y: ANCHOR.bed[1] - 55 }; }
  hour() { if (this.hourOverride != null) return this.hourOverride; const d = new Date(); return d.getHours() + d.getMinutes() / 60; }

  /* ───── tamanho e entrada ───── */
  resize() {
    const r = this.cv.getBoundingClientRect(), T = this.tiers[this.tier];
    const dpr = Math.max(.5, Math.min(T.dpr, window.devicePixelRatio || 1, Math.sqrt(T.px / Math.max(1, r.width * r.height))));
    const w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr));
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    this.k = this.cv.width / W;
  }
  _pt(e) { const r = this.cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
  _bind() {
    const cv = this.cv;
    cv.addEventListener('pointermove', e => {
      const q = this._pt(e), dx = q.x - this.pointer.x, dy = q.y - this.pointer.y;
      this.pointer.x = q.x; this.pointer.y = q.y; this.pointer.inside = true;
      if (this.bath && this.pointer.down && this.overPingo(q)) this.scrub(Math.hypot(dx, dy), q);
    });
    cv.addEventListener('pointerleave', () => { this.pointer.inside = false; this.pointer.down = false; });
    cv.addEventListener('pointerdown', e => {
      const q = this._pt(e); this.pointer.down = true; this.pointer.x = q.x; this.pointer.y = q.y; cv.setPointerCapture?.(e.pointerId);
      if (this.mode === 'play') { this.throwBall(q); return; }
      if (this.mode === 'bath') return;
      if (this.overPingo(q)) this.hooks.onPet?.(q);
    });
    cv.addEventListener('pointerup', () => { this.pointer.down = false; });
    cv.addEventListener('pointercancel', () => { this.pointer.down = false; });
  }
  overPingo(q) { const p = this.p, s = p.s; return Math.abs(q.x - p.x) < 52 * s && q.y > p.y - 100 * s && q.y < p.y + 12; }

  /* ───── comandos ───── */
  say(text, ms = 2600, icon = null) { this.bubble = { text, until: this.t + ms / 1000, icon }; }
  pet(q) {
    const p = this.p;
    if (p.state === 'sleep') return;
    this.jump(0.7); p.eyes = 'happy'; p.mouth = 'smile'; p.cheeks = true; p.reactT = 1.1;
    for (let i = 0; i < 4; i++) this.part('heart', p.x + rand(-34, 34), p.y - 90 * p.s + rand(-8, 8), rand(-18, 18), rand(-70, -40), 1.4, rand(10, 15));
  }
  // Só pula do chão (ou quase): antes, cada clique no ápice dava um impulso novo e o Pingo subia até sair da tela.
  jump(power = 1) { if (this.p.jump < 6) { this.p.jumpV = 250 * power; } }
  celebrate() {
    const p = this.p; this.jump(1.2); p.eyes = 'happy'; p.mouth = 'smile'; p.cheeks = true; p.reactT = 2.2; this.cheer = 2.2;
    const cols = ['#ff6fa3', '#ffe36e', '#6ff0b8', '#5fb0ff', '#a58bff', '#ff9f43'];
    for (let i = 0; i < 46; i++) this.part('confetti', rand(80, 560), rand(-20, 40), rand(-30, 30), rand(60, 140), rand(1.6, 2.6), rand(5, 8), cols[i % cols.length]);
  }
  coinBurst(n = 6, x = this.p.x, y = this.p.y - 100) { for (let i = 0; i < n; i++) this.part('coin', x + rand(-10, 10), y, rand(-60, 60), rand(-140, -80), 1.1, 11); }
  sparkle(n = 10, x = this.p.x, y = this.p.y - 60) { for (let i = 0; i < n; i++) this.part('spark', x + rand(-40, 40), y + rand(-50, 40), rand(-20, 20), rand(-30, 10), rand(0.6, 1.1), rand(4, 8), '#ffe9a6'); }

  async eat(foodId) {
    const p = this.p; this.mode = 'eat';
    await this.walkTo(250, 424);
    p.flip = 1; p.state = 'eat'; p.mouth = 'open'; p.eyes = 'wide';
    this.food = { id: foodId, x: 250, y: 160, s: 1.7, bite: false, a: 1 };
    // o lanche desce até a boca
    await this.tween(0.55, u => { this.food.y = lerp(160, p.y - 58 * p.s, u * u); });
    p.eyes = null;
    for (let i = 0; i < 6; i++) {
      p.chew = 1; p.mouth = 'chew'; this.food.s = 1.7 - i * 0.19; this.food.bite = i > 1;
      await this.tween(0.16, u => { p.chew = Math.sin(u * Math.PI); p.sy = 1 - p.chew * 0.05; p.sx = 1 + p.chew * 0.04; });
      for (let k = 0; k < 2; k++) this.part('crumb', p.x + rand(-18, 18), p.y - 40 * p.s, rand(-40, 40), rand(-30, 20), 0.8, rand(2.5, 4), '#e5a95a');
    }
    this.food = null; p.mouth = 'smile'; p.eyes = 'happy'; p.cheeks = true; p.chew = 0; p.reactT = 1.6; this.jump(0.5);
    for (let i = 0; i < 3; i++) this.part('heart', p.x + rand(-26, 26), p.y - 95 * p.s, rand(-14, 14), rand(-60, -36), 1.3, rand(9, 13));
    this.mode = 'idle'; p.state = 'idle'; p.timer = 1.6;
  }

  startBath(onProgress, onDone) {
    this.mode = 'bath'; const p = this.p;
    this.bath = { progress: 0, dist: 0, onProgress, onDone, foam: [], phase: 'walk' };
    p.state = 'bath'; p.target = { x: 318, y: 392 };
    this.say('Esfregue o Pingo!', 3200);
  }
  scrub(d, q) {
    const b = this.bath; if (!b || b.phase !== 'scrub') return;
    b.dist += d; b.progress = clamp(b.dist / 1100, 0, 1); b.onProgress?.(b.progress);
    if (Math.random() < 0.5) b.foam.push({ x: q.x + rand(-14, 14), y: q.y + rand(-14, 14), r: rand(6, 13), a: 1 });
    if (b.foam.length > 70) b.foam.shift();
    if (Math.random() < 0.3) this.part('bubble', q.x + rand(-20, 20), q.y, rand(-10, 10), rand(-40, -20), 1.4, rand(4, 9));
    this.p.rot = Math.sin(this.t * 24) * 0.05;
    if (b.progress >= 1) this.finishBath();
  }
  async finishBath() {
    const b = this.bath; if (!b || b.phase === 'done') return; b.phase = 'done';
    const p = this.p;
    await this.tween(0.7, u => { p.rot = Math.sin(u * 40) * 0.12 * (1 - u); });
    for (let i = 0; i < 24; i++) this.part('drop', p.x + rand(-60, 60), p.y - rand(20, 100), rand(-90, 90), rand(-60, 30), 0.8, rand(2.5, 4.5), '#8fe9ff');
    this.sparkle(14); p.eyes = 'happy'; p.mouth = 'smile'; p.cheeks = true; p.reactT = 2;
    await this.tween(0.5, () => {});
    const done = b.onDone; this.bath = null; this.mode = 'idle'; p.state = 'idle'; p.timer = 1.2; p.rot = 0;
    done?.();
  }
  cancelBath() { this.bath = null; this.mode = 'idle'; if (this.p.state === 'bath') { this.p.state = 'idle'; this.p.timer = 0.5; } }

  startPlay(onDone) {
    this.mode = 'play'; this.p.state = 'play';
    this.ball = { x: 330, y: 380, vx: rand(-60, 60), vy: -240, kicks: 0, onDone, last: 0 };
    this.say('Toque na tela para jogar a bola!', 3200);
  }
  throwBall(q) {
    const b = this.ball; if (!b) return;
    b.vx = clamp((q.x - b.x) * 2.2, -380, 380); b.vy = -rand(260, 360);
  }
  stopPlay() { this.ball = null; this.mode = 'idle'; if (this.p.state === 'play') { this.p.state = 'idle'; this.p.timer = 0.6; } }

  /* ───── utilidades de animação ───── */
  tween(sec, fn) {
    return new Promise(resolve => {
      const start = this.t; const id = setInterval(() => {
        const u = clamp((this.t - start) / sec, 0, 1); fn(u);
        if (u >= 1 || !this.running) { clearInterval(id); resolve(); }
      }, 16);
    });
  }
  walkTo(x, y) {
    const p = this.p; p.state = 'walk'; p.target = { x, y, snap: true };
    return new Promise(resolve => { const id = setInterval(() => { if (p.state !== 'walk' || !p.target) { clearInterval(id); resolve(); } }, 30); setTimeout(() => { clearInterval(id); p.state = p.state === 'walk' ? 'idle' : p.state; resolve(); }, 6000); });
  }
  part(kind, x, y, vx, vy, life, size, color) { if (this.parts.length < 260) this.parts.push({ kind, x, y, vx, vy, life, max: life, size, color, rot: rand(-0.4, 0.4) }); }

  /* ───── laço ───── */
  loop(now) {
    if (!this.running) return;
    if (document.hidden || this.occluded()) {
      // parado: nada de desenhar; só olha de novo em instantes (o jogo por cima ou a aba oculta não precisam do quarto)
      this._idle = setTimeout(() => { this.last = performance.now(); this.lastDraw = this.last; this._raf = requestAnimationFrame(t => this.loop(t)); }, 250);
      return;
    }
    const iv = this.frameInterval();
    if (now - this.lastDraw < iv - 1.5) { this._raf = requestAnimationFrame(t => this.loop(t)); return; }
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    // quadros longos viram vários passos curtos: a física e as molas se comportam igual a 60 quadros
    const steps = Math.min(3, Math.max(1, Math.round(dt / 0.0167))), h = dt / steps;
    for (let i = 0; i < steps; i++) { this.t += h; this.update(h); }
    this.draw();
    Perf.tick(now, iv);
    this.lastDraw = now;
    this._raf = requestAnimationFrame(t => this.loop(t));
  }
  destroy() { this.running = false; this._offPerf?.(); cancelAnimationFrame(this._raf); clearTimeout(this._idle); }

  update(dt) {
    const p = this.p, st = this.home?.state;
    // piscar
    p.nextBlink -= dt;
    if (p.nextBlink <= 0 && p.blinkT <= 0) { p.blinkT = 0.16; p.nextBlink = rand(2.2, 5.5); }
    if (p.blinkT > 0) { p.blinkT -= dt; p.blink = Math.sin(clamp(1 - p.blinkT / 0.16, 0, 1) * Math.PI); } else p.blink = 0;
    if (this.titan) { this.updateTitan(dt); return; }
    // reação temporária
    if (p.reactT > 0) { p.reactT -= dt; if (p.reactT <= 0) { p.eyes = null; p.mouth = null; p.cheeks = undefined; } }
    // olhar
    const tx = this.pointer.inside ? clamp((this.pointer.x - p.x) / 220, -1, 1) : Math.sin(this.t * 0.4) * 0.5;
    const ty = this.pointer.inside ? clamp((this.pointer.y - (p.y - 60)) / 220, -1, 1) : 0;
    p.look.x = lerp(p.look.x, p.state === 'sleep' ? 0 : tx, 0.12); p.look.y = lerp(p.look.y, p.state === 'sleep' ? 0 : ty, 0.12);
    // pulo
    if (p.jumpV !== 0 || p.jump > 0) { p.jumpV -= 760 * dt; p.jump = Math.min(150, Math.max(0, p.jump + p.jumpV * dt)); if (p.jump === 0 && p.jumpV < 0) { p.jumpV = 0; p.sy = 0.84; p.sx = 1.12; } }
    // estados
    if (p.state === 'idle') {
      p.timer -= dt;
      if (p.timer <= 0) {
        const r = Math.random();
        if (r < 0.62) { p.state = 'walk'; p.target = { x: rand(WALK.x0, WALK.x1), y: rand(WALK.y0 + 8, WALK.y1) }; }
        else if (r < 0.82) { p.timer = rand(1.5, 3); p.look.x = rand(-1, 1); }
        else { this.jump(0.55); p.timer = rand(2.5, 4.5); }
        if (st?.mood === 'tired' && Math.random() < 0.5) { p.mouth = 'yawn'; p.reactT = 1.1; this.part('zzz', p.x + 26, p.y - 100 * p.s, 8, -20, 1.6, 15); }
      }
      p.vx = lerp(p.vx, 0, 0.2); p.vy = lerp(p.vy, 0, 0.2);
    }
    if (p.state === 'walk' || p.state === 'bath' || p.state === 'goSleep' || p.state === 'play') {
      let target = p.target;
      if (p.state === 'play' && this.ball) target = { x: clamp(this.ball.x, WALK.x0, WALK.x1), y: clamp(this.ball.y < 350 ? 395 : this.ball.y - 6, WALK.y0, WALK.y1) };
      if (target) {
        const dx = target.x - p.x, dy = target.y - p.y, d = Math.hypot(dx, dy), sp = p.state === 'play' ? 150 : p.state === 'goSleep' ? 70 : 62;
        if (d < 3) {
          if (p.state === 'walk') { p.state = 'idle'; p.target = null; p.timer = rand(1.4, 4); }
          else if (p.state === 'goSleep') { p.state = 'sleep'; p.target = null; }
          else if (p.state === 'bath' && this.bath?.phase === 'walk') { this.bath.phase = 'scrub'; }
        } else { const m = Math.min(d, sp * dt); p.x += dx / d * m; p.y += dy / d * m; p.vx = dx / d * sp; if (Math.abs(dx) > 4) p.flip = dx > 0 ? 1 : -1; p.phase += dt * 9; }
      }
    }
    if (p.state === 'wake') { p.timer -= dt; this.sleepLerp = Math.max(0, this.sleepLerp - dt * 2); if (p.timer <= 0) { p.state = 'idle'; p.timer = 1; p.x = ANCHOR.bed[0] - 130; p.y = 400; p.mouth = 'yawn'; p.reactT = 1.2; } }
    if (p.state === 'sleep' || p.state === 'goSleep') this.sleepLerp = Math.min(1, this.sleepLerp + (p.state === 'sleep' ? dt * 1.6 : 0));
    // dormindo
    if (p.state === 'sleep') {
      const b = this.bedSpot(); p.x = b.x; p.y = b.y; p.eyes = 'closed'; p.mouth = 'none';
      p.sy = 1 + Math.sin(this.t * 1.6) * 0.03; p.sx = 1; if (Math.random() < dt * 0.5) this.part('zzz', p.x + 6, p.y - 64, 10, -22, 2.2, 16);
    } else if (p.eyes === 'closed') p.eyes = null;
    // escala por profundidade e andar
    const base = p.state === 'sleep' ? 0.78 : lerp(0.92, 1.22, clamp((p.y - 345) / 100, 0, 1));
    p.s = lerp(p.s, base, 0.2);
    if (p.state === 'walk' || p.state === 'play' || p.state === 'goSleep' || p.state === 'bath') {
      const w = Math.sin(p.phase); p.sy = 1 + Math.abs(w) * 0.06 - 0.03; p.sx = 1 - Math.abs(w) * 0.04 + 0.02; p.rot = w * 0.05;
    } else if (!(p.state === 'sleep') && !(this.bath?.phase === 'scrub')) {
      p.sy = lerp(p.sy, 1 + Math.sin(this.t * 2.1) * 0.012, 0.15); p.sx = lerp(p.sx, 1, 0.15); p.rot = lerp(p.rot, 0, 0.2);
    }
    // antena (mola amortecida)
    const force = -p.antenna * 90 - p.antV * 7 - (p.vx / 600) + (p.jumpV / 3000);
    p.antV += force * dt * 7; p.antenna += p.antV * dt;
    p.antenna += Math.sin(this.t * 2) * 0.0015;
    p.antennaDot = (st?.mood === 'joy' || this.cheer > 0) ? '#ffe36e' : null;
    p.mood = this.home?.state.mood || 'calm';
    // fome: barriga ronca
    this.nextRumble -= dt;
    if (this.nextRumble <= 0 && st && st.hunger < 28 && !st.sleeping && this.mode === 'idle') { this.say('Minha barriga está roncando…', 2600); this.nextRumble = 18; p.mouth = 'frown'; p.reactT = 1; }
    else if (this.nextRumble <= 0) this.nextRumble = 12;
    if (this.cheer > 0) this.cheer -= dt;
    // bola
    if (this.ball) {
      const b = this.ball; b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < 40) { b.x = 40; b.vx = Math.abs(b.vx) * 0.8; } if (b.x > 600) { b.x = 600; b.vx = -Math.abs(b.vx) * 0.8; }
      if (b.y > 440) { b.y = 440; b.vy = -Math.abs(b.vy) * 0.62; b.vx *= 0.88; if (Math.abs(b.vy) < 40) b.vy = 0; }
      if (Math.hypot(b.x - p.x, (b.y - (p.y - 30))) < 56 && this.t - b.last > 0.5) {
        b.last = this.t; b.kicks++; b.vy = -rand(330, 430); b.vx = rand(-220, 220) + (b.x - p.x) * 2; this.jump(0.55); p.eyes = 'happy'; p.reactT = 0.6;
        for (let i = 0; i < 3; i++) this.part('spark', b.x, b.y, rand(-40, 40), rand(-60, -10), 0.5, 5, '#ffe9a6');
        if (b.kicks >= 4) { const done = b.onDone; this.ball = null; this.mode = 'idle'; p.state = 'idle'; p.timer = 1; done?.(); }
      }
    }
    // partículas
    for (const q of this.parts) {
      q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt;
      if (q.kind === 'confetti') { q.vy += 40 * dt; q.vx += Math.sin(this.t * 6 + q.x) * 20 * dt; } else if (q.kind === 'crumb' || q.kind === 'drop') q.vy += 380 * dt; else if (q.kind === 'coin') q.vy += 380 * dt; else q.vx *= 0.99;
      q.rot += dt * 2;
    }
    this.parts = this.parts.filter(q => q.life > 0 && q.y < H + 30);
    if (this.bath) for (const f of this.bath.foam) f.a = Math.max(0.35, f.a - dt * 0.05);
  }

  // Segredo "pingotita": o Pingo fica parado de frente, mastiga o que o cursor traz e a boca cresce.
  // this.titan = { hidden:Set, maw:0..1, chew:0..1, look:{x,y}|null, mood, dark:0..1 }
  updateTitan(dt) {
    const p = this.p, T = this.titan, lerpf = (a, b, k) => a + (b - a) * k;
    p.state = 'titan'; p.x = lerpf(p.x, 330, 0.08); p.y = lerpf(p.y, 410, 0.08); p.s = lerpf(p.s, 1.3, 0.08); p.rot = lerpf(p.rot, 0, 0.1); p.jump = 0; p.jumpV = 0; p.vx = 0;
    const ch = T.chew || 0;
    p.sy = 1 + Math.sin(this.t * 2.1) * 0.012 - ch * 0.05; p.sx = 1 + ch * 0.04; p.chew = ch;
    p.mood = T.mood || 'calm'; p.mouth = (T.maw || 0) > 0.01 ? 'none' : (T.mouth || 'smile'); p.eyes = T.eyes || null;
    if (T.look) { p.look.x = lerpf(p.look.x, clamp((T.look.x - p.x) / 220, -1, 1), 0.2); p.look.y = lerpf(p.look.y, clamp((T.look.y - (p.y - 60)) / 220, -1, 1), 0.2); }
    p.antenna = lerpf(p.antenna, 0, 0.1); p.antV = 0;
    for (const q of this.parts) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.kind === 'crumb') q.vy += 380 * dt; q.rot += dt * 2; }
    this.parts = this.parts.filter(q => q.life > 0 && q.y < H + 30);
  }
  drawMaw(c) {
    const p = this.p, T = this.titan, m = T?.maw || 0; if (m < 0.01) return;
    c.save(); c.translate(p.x, p.y); c.scale(p.s * p.sx, p.s * p.sy); c.translate(0, -20);
    const rx = 6 + m * 36, ry = 2 + m * 30;
    c.beginPath(); c.ellipse(0, m * 6, rx, ry, 0, 0, TAU); const g = c.createRadialGradient(0, m * 6, 2, 0, m * 6, ry * 1.1); g.addColorStop(0, '#05010a'); g.addColorStop(1, '#3a0a1c'); c.fillStyle = g; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
    if (m > 0.25) { c.save(); c.beginPath(); c.ellipse(0, m * 6, rx, ry, 0, 0, TAU); c.clip(); c.fillStyle = '#b8325a'; c.beginPath(); c.ellipse(0, m * 6 + ry * 0.72, rx * 0.62, ry * 0.4, 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; const n = 7; for (let i = 0; i < n; i++) { const x = -rx * 0.86 + (i + 0.5) * (rx * 1.72 / n), h = 5 + m * 9; c.beginPath(); c.moveTo(x - 4, m * 6 - ry); c.lineTo(x + 4, m * 6 - ry); c.lineTo(x, m * 6 - ry + h); c.closePath(); c.fill(); } c.restore(); }
    c.restore();
  }

  /* ───── desenho ───── */
  draw() {
    const c = this.ctx, k = this.k, T = timeInfo(this.hour()), t = this.t;
    c.setTransform(k, 0, 0, k, 0, 0);
    this.drawRoomBase(c, T, t);
    // lista de objetos do chão, ordenada por profundidade
    const items = [];
    const hid = this.titan?.hidden;
    const add = (slot, y, fn) => { const id = this.itemFor(slot); if (hid?.has(slot)) return; if (id && FURNITURE[id]) items.push({ y, fn: (cc) => FURNITURE[id](cc, ANCHOR[slot][0], ANCHOR[slot][1], t, { night: 1 - T.day, lamp: 0.4 + 0.6 * (1 - T.day) }) }); };
    if (!this.itemFor('screen') && !hid?.has('screen')) items.push({ y: ANCHOR.screen[1], fn: cc => FURNITURE.__comoda(cc, ANCHOR.screen[0], ANCHOR.screen[1], t) });
    add('screen', ANCHOR.screen[1]); add('bed', ANCHOR.bed[1]); add('lamp', ANCHOR.lamp[1]); add('plant', ANCHOR.plant[1]);
    items.sort((a, b) => a.y - b.y);
    const py = this.p.y, backs = items.filter(i => i.y <= py || this.p.state === 'sleep'), fronts = items.filter(i => !(i.y <= py || this.p.state === 'sleep'));
    for (const i of backs) i.fn(c);
    if (this.bath) this.drawTubBack(c);
    this.drawPingoShadow(c);
    if (this.ball) this.drawBall(c);
    this.drawPingoMain(c);
    if (this.food) drawFood(c, this.food.id, this.food.x, this.food.y, this.food.s, { bite: this.food.bite });
    // peças que ficam à frente do Pingo (cobertor, frente da banheira, móveis mais próximos)
    for (const i of fronts) i.fn(c);
    if (this.p.state === 'sleep' || this.sleepLerp > 0.5) this.drawBlanket(c);
    if (this.bath) this.drawTubFront(c);
    if (this.tiers[this.tier].fx > 0) this.drawLight(c, T);
    this.drawParts(c);
    if (this.titan?.dark > 0.01) { const p = this.p, d = this.titan.dark, g = c.createRadialGradient(p.x, p.y - 60, 40, p.x, p.y - 60, 420); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.45, `rgba(0,0,0,${d * 0.7})`); g.addColorStop(1, `rgba(0,0,0,${d})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    if (this.bath?.phase === 'scrub') this.drawBathHud(c);
    this.drawBubble(c);
  }

  // Parede e piso só mudam com a luz do dia: ficam prontos numa imagem e viram uma única cópia por quadro.
  buildBg(key, P) {
    const cv = this._bg || (this._bg = document.createElement('canvas')); cv.width = this.cv.width; cv.height = this.cv.height;
    const c = cv.getContext('2d'); c.setTransform(this.k, 0, 0, this.k, 0, 0);
    // parede
    const g = c.createLinearGradient(0, 0, 0, HORIZON); g.addColorStop(0, P.wallA); g.addColorStop(1, P.wallB); c.fillStyle = g; c.fillRect(0, 0, W, HORIZON + 6);
    c.fillStyle = P.stripe; for (let x = 0; x < W; x += 48) c.fillRect(x, 0, 24, HORIZON);
    // sanca e rodapé
    c.fillStyle = shade(P.wallA, -0.25); c.fillRect(0, 0, W, 10); c.fillStyle = P.baseboard; c.fillRect(0, HORIZON - 8, W, 16); c.fillStyle = '#ffffff22'; c.fillRect(0, HORIZON - 8, W, 3);
    // piso
    const fg = c.createLinearGradient(0, HORIZON + 8, 0, H); fg.addColorStop(0, P.floorB); fg.addColorStop(1, P.floorA); c.fillStyle = fg; c.fillRect(0, HORIZON + 8, W, H - HORIZON);
    c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1.2;
    for (let i = -6; i <= 14; i++) { const x0 = 320 + (i - 4) * 78 * 0.4 + (i - 4) * 28, x1 = 320 + (i - 4) * 120; c.beginPath(); c.moveTo(x0, HORIZON + 8); c.lineTo(x1, H); c.stroke(); }
    for (const y of [322, 345, 376, 416, 462]) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.globalAlpha = 0.12; c.stroke(); c.globalAlpha = 1; }
    this._bgKey = key;
  }
  drawRoomBase(c, T, t) {
    const P = T.pal, key = P.wallA + P.wallB + P.stripe + P.baseboard + P.floorA + P.floorB + '|' + this.cv.width + 'x' + this.cv.height;
    if (this._bgKey !== key) this.buildBg(key, P);
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this._bg, 0, 0); c.setTransform(this.k, 0, 0, this.k, 0, 0);
    // janela e parede
    const hid = this.titan?.hidden;
    if (!hid?.has('window')) drawWindowCached(c, ANCHOR.window[0], ANCHOR.window[1], T, t, drawWindow);
    if (!hid?.has('shelf')) drawShelf(c, 330, 168, t);
    const wall = this.itemFor('wall'); if (wall && !hid?.has('wall')) drawWall(c, wall, ANCHOR.wall[0], ANCHOR.wall[1], t);
    // tapete
    const rug = this.itemFor('rug'); if (rug && !hid?.has('rug') && FURNITURE[rug]) FURNITURE[rug](c, ANCHOR.rug[0], ANCHOR.rug[1], t, {});
    // tigela de comida decorativa
    if (this.mode === 'eat') { ell(c, 250, 432, 24, 7, '#e8e4ff', 2.4); ell(c, 250, 429, 18, 4, '#ffb454', 1.2); }
  }
  drawPingoShadow(c) { const p = this.p; if (p.state === 'sleep') return; const h = p.jump; shadow(c, p.x, p.y + 3, 30 * p.s * (1 - h / 400), 7 * p.s * (1 - h / 400), 0.4); }
  drawPingoMain(c) {
    const p = this.p, sleeping = p.state === 'sleep';
    const o = { ...p, x: p.x, y: p.y - p.jump, skin: this.skinNow(), custom: this.custom, appearance: this.lookNow(), wear: this.wearNow(), cheeks: p.cheeks };
    if (this.pv.__no) return;
    if (sleeping) { o.rot = Math.PI / 2 * 0.92; o.s = 0.66; o.y = p.y + 6; o.sx = 1; }
    else if (p.state === 'wake') { o.rot = Math.PI / 2 * 0.92 * this.sleepLerp; }
    o.sx = (o.sx ?? 1) * (p.flip < 0 ? 1 : 1);
    if (this.bath) { o.y = p.y + 12; o.s = 1.15; }
    drawPingoFast(c, o, 'main', this.shadowScale);
    if (this.titan) this.drawMaw(c);
    // espuma sobre o corpo
    if (this.bath) { for (const f of this.bath.foam) { c.globalAlpha = f.a; ell(c, f.x, f.y, f.r, f.r * 0.85, '#ffffff', 1.4); } c.globalAlpha = 1; }
  }
  drawBlanket(f) { const [x, y] = ANCHOR.bed, cover = BED_COVER[this.itemFor('bed')] || '#4e6bff'; box(f, x - 22, y - 56, 120, 38, 12, cover, 2.6); f.save(); f.globalAlpha = 0.22; rr(f, x - 18, y - 54, 110, 8, 5); f.fillStyle = '#fff'; f.fill(); f.restore(); }
  drawTubBack(c) { box(c, 238, 366, 160, 56, 14, '#e8f4ff', 2.8); ell(c, 318, 372, 74, 12, '#7fd8ff', 2.4); }
  drawTubFront(f) { const g = f.createLinearGradient(0, 392, 0, 440); g.addColorStop(0, '#f6fbff'); g.addColorStop(1, '#bfe2ff'); box(f, 232, 392, 172, 50, 16, g, 2.8); for (const x of [250, 384]) box(f, x - 8, 438, 16, 10, 3, '#6e4a39', 2.4); f.save(); f.globalAlpha = 0.8; for (let i = 0; i < 9; i++) ell(f, 246 + i * 18, 394 + Math.sin(this.t * 2 + i) * 1.5, 11 + (i % 3) * 2, 8, '#fff', 1.4); f.restore(); }
  drawBall(c) { const b = this.ball; shadow(c, b.x, 446, 12, 4, 0.3); drawFood(c, 'ball', b.x, b.y, 1.1); }
  drawLight(c, T) {
    const night = 1 - T.day; c.save();
    // sombreamento geral só na cena de fundo: aplicado como overlay suave
    if (T.pal.shade) { c.globalCompositeOperation = 'multiply'; c.fillStyle = mix('#ffffff', '#8690cc', night * 0.8); c.fillRect(0, 0, W, H); }
    c.globalCompositeOperation = 'lighter';
    const lamp = this.itemFor('lamp'), [lx, ly] = ANCHOR.lamp;
    const col = { 'luz-abajur': '255,196,107', 'luz-lava': '255,111,208', 'luz-estrela': '255,227,110', 'luz-wifi': '9,213,228' }[lamp] || '255,196,107';
    // O halo do abajur é sempre o mesmo degradê; só a intensidade muda. Fica pronto numa imagem (na resolução da tela) e entra com a opacidade do momento.
    const la = (0.16 + 0.34 * night) * (this.p.state === 'sleep' ? 0.55 : 1);
    c.globalAlpha = la; c.drawImage(this._lampGlow(col), lx - 230, ly - 300, 460, 460); c.globalAlpha = 1;
    const screen = this.itemFor('screen');
    if (screen) { const [sx, sy] = ANCHOR.screen; const sg = c.createRadialGradient(sx, sy - 40, 4, sx, sy - 40, 150); const hue = (this.t * 30 + 180) % 360; sg.addColorStop(0, `hsla(${hue},80%,60%,${0.10 + 0.16 * night})`); sg.addColorStop(1, `hsla(${hue},80%,60%,0)`); c.fillStyle = sg; c.fillRect(sx - 152, sy - 192, 304, 304); }
    // janela: feixe de luz do dia
    if (T.day > 0.1) { const wg = c.createLinearGradient(170, 190, 300, 420); wg.addColorStop(0, `rgba(255,244,200,${0.16 * T.day})`); wg.addColorStop(1, 'rgba(255,244,200,0)'); c.fillStyle = wg; c.beginPath(); c.moveTo(120, 190); c.lineTo(230, 190); c.lineTo(380, 450); c.lineTo(200, 450); c.closePath(); c.fill(); }
    c.restore();
    // brilho neon do Pingo, depois do multiply, para o herói continuar brilhando
    if (this.p.state !== 'sleep') {
      const p = this.p, pal = this._pal(), rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
      const gl = rgbOf(pal.glow), body = rgbOf(pal.body0), cy = p.y - 38 * p.s - (p.jump || 0), R = 80 * p.s;
      c.save(); c.globalCompositeOperation = 'lighter';
      // devolve o brilho do corpo, que a sombra da noite escureceu
      const bg = c.createRadialGradient(p.x, cy, 4, p.x, cy, R); bg.addColorStop(0, `rgba(${body},${0.30 * night})`); bg.addColorStop(0.6, `rgba(${body},${0.16 * night})`); bg.addColorStop(1, `rgba(${body},0)`);
      c.fillStyle = bg; c.fillRect(p.x - R, cy - R, R * 2, R * 2);
      const gg = c.createRadialGradient(p.x, cy, 8, p.x, cy, 90 * p.s * 1.1); gg.addColorStop(0, `rgba(${gl},0.12)`); gg.addColorStop(1, `rgba(${gl},0)`); c.fillStyle = gg; c.fillRect(p.x - 140, p.y - 160, 280, 220);
      c.restore();
    }
  }
  _lampGlow(col) {
    const key = col + '|' + this.k;
    if (this._lampKey === key) return this._lampCv;
    const R = 230, k = this.k, cv = this._lampCv || (this._lampCv = document.createElement('canvas'));
    cv.width = cv.height = Math.ceil(2 * R * k);
    const x = cv.getContext('2d'); x.setTransform(cv.width / (2 * R), 0, 0, cv.width / (2 * R), 0, 0);
    const g = x.createRadialGradient(R, R, 6, R, R, R); g.addColorStop(0, `rgba(${col},1)`); g.addColorStop(1, `rgba(${col},0)`);
    x.fillStyle = g; x.fillRect(0, 0, 2 * R, 2 * R); this._lampKey = key; return cv;
  }
  _pal() {
    const sk = this.skinNow(), key = sk + '|' + this.custom;
    if (this._palKey === key && !this._palAnim) return this._palV;
    const v = palette(sk, this.custom, this.t); this._palKey = key; this._palV = v; this._palAnim = !!v.anim; return v;
  }
  drawParts(c) {
    for (const q of this.parts) {
      const a = clamp(q.life / q.max * 1.6, 0, 1); c.save(); c.globalAlpha = a; c.translate(q.x, q.y);
      if (q.kind === 'heart') { c.scale(1, 1); heart(c, 0, 0, q.size, '#ff6f91', 1.6); }
      else if (q.kind === 'zzz') { c.fillStyle = '#cdd6ff'; c.font = `700 ${q.size}px "Lilita One", sans-serif`; c.fillText('Z', 0, 0); }
      else if (q.kind === 'bubble') { c.beginPath(); c.arc(0, 0, q.size, 0, TAU); c.strokeStyle = '#d8f6ff'; c.lineWidth = 1.6; c.stroke(); c.fillStyle = 'rgba(255,255,255,.25)'; c.fill(); }
      else if (q.kind === 'crumb' || q.kind === 'drop' || q.kind === 'spark') { c.rotate(q.rot); c.fillStyle = q.color; if (q.kind === 'spark') star(c, 0, 0, q.size, q.color, 0.1); else { c.beginPath(); c.arc(0, 0, q.size, 0, TAU); c.fill(); } }
      else if (q.kind === 'confetti') { c.rotate(q.rot * 3); c.fillStyle = q.color; c.fillRect(-q.size / 2, -q.size / 4, q.size, q.size / 2); }
      else if (q.kind === 'coin') { drawFood(c, 'coin', 0, 0, 0.9); }
      c.restore();
    }
  }
  drawBathHud(c) {
    const b = this.bath, p = this.p, x = p.x, y = p.y - 150 * 1.1;
    c.save(); c.translate(x, y); c.lineWidth = 7; c.strokeStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.arc(0, 0, 22, 0, TAU); c.stroke();
    c.strokeStyle = '#8fe9ff'; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 22, -Math.PI / 2, -Math.PI / 2 + TAU * b.progress); c.stroke();
    c.fillStyle = '#eaf0ff'; c.font = '700 13px Nunito, sans-serif'; c.textAlign = 'center'; c.fillText(Math.round(b.progress * 100) + '%', 0, 5); c.restore();
  }
  drawBubble(c) {
    const b = this.bubble; if (!b || this.t > b.until) return;
    const p = this.p; c.save(); c.font = '800 15px Nunito, sans-serif'; const w = Math.min(260, c.measureText(b.text).width + 28), h = 34;
    let x = clamp(p.x - w / 2, 10, W - w - 10), y = Math.max(46, p.y - 150 * (p.s / 1.1) - h);
    const fade = clamp((b.until - this.t) * 3, 0, 1), rise = (1 - fade) * 6;
    c.globalAlpha = fade; c.translate(0, -rise);
    rr(c, x, y, w, h, 14); c.fillStyle = '#f6f3ff'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.moveTo(clamp(p.x - 7, x + 14, x + w - 22), y + h - 1); c.lineTo(clamp(p.x, x + 20, x + w - 14), y + h + 9); c.lineTo(clamp(p.x + 7, x + 22, x + w - 10), y + h - 1); c.fillStyle = '#f6f3ff'; c.fill();
    c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(b.text, x + w / 2, y + h / 2 + 1);
    c.restore();
  }
}
