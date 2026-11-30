// Jogos novos da Sala de Jogos: Toca do Pingo, Eco Musical e Corrida Estelar.
// Mesma regra dos outros: a simulação (shared/sims.mjs) roda aqui ao vivo, as entradas são gravadas
// e o servidor repete a partida para conferir a pontuação antes de pagar.
import { toca, eco, corrida, TOCA, ECO, CORRIDA } from '../shared/sims.mjs?v=20261116-life2f';
import { GAMES } from '../shared/content.mjs?v=20261116-life2f';
import { INK, TAU, clamp, mix, rr, box, ell, star, drawPingo } from './art.mjs?v=20261116-life2j';
import { sfx } from './sfx.mjs?v=20261116-life2f';
import { icon } from './icons.mjs?v=20261116-life2f';

export const GAMES2 = ['toca', 'eco', 'corrida'];
const SIM = { toca, eco, corrida };
const PAD_COL = ['#ff6fa3', '#ffd34d', '#6ff0b8', '#5fb0ff'];
const PAD_KEYS = [['1', 'd'], ['2', 'f'], ['3', 'j'], ['4', 'k']];
const HELP = {
  toca: 'Toque nos Pingos que saem dos buracos. Dourado vale mais. Não toque nas bombas!',
  eco: 'Veja a sequência e repita tocando nos botões (ou teclas 1 2 3 4).',
  corrida: 'Toque em cima para pular, embaixo para abaixar (ou use ↑ ↓ / W S).',
};
const HOLE = i => [70 + (i % 3) * 110, 205 + Math.floor(i / 3) * 112];
const PAD = i => [28 + (i % 2) * 162, 190 + Math.floor(i / 2) * 150, 142, 130];

function blob(c, x, y, rx, ry, col) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fillStyle = col; c.fill(); }
function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }

export function playGame2(host, gameId, run, home, { onExit } = {}) {
  return new Promise(resolve => {
    const sim = SIM[gameId], cfg = sim.config, LW = cfg.W, LH = cfg.H, tickMs = 1000 / cfg.TPS;
    const root = el(`<div class="game-over" role="dialog" aria-label="${GAMES[gameId].name}">
      <div class="game-top"><button class="btn ghost small" data-x aria-label="Sair do jogo">${icon('back')}<span>Sair</span></button><strong>${GAMES[gameId].name}</strong><span class="game-hud" data-hud></span></div>
      <div class="game-box"><canvas class="game-cv" width="${LW * 2}" height="${LH * 2}"></canvas><div class="game-msg" data-msg></div></div>
      <p class="game-help" data-help></p></div>`);
    host.append(root);
    const cv = root.querySelector('canvas'), ctx = cv.getContext('2d'), hud = root.querySelector('[data-hud]'), msg = root.querySelector('[data-msg]'), boxEl = root.querySelector('.game-box');
    root.querySelector('[data-help]').textContent = HELP[gameId];
    const fit = () => { const r = boxEl.getBoundingClientRect(); const k = Math.min(r.width / LW, r.height / LH); if (k > 0) { cv.style.width = Math.floor(LW * k) + 'px'; cv.style.height = Math.floor(LH * k) + 'px'; } };
    fit(); addEventListener('resize', fit); requestAnimationFrame(fit);

    const { skin, wear, custom, look } = home;
    let s = sim.create(run.seed), acc = 0, last = 0, raf = 0, running = false, closed = false, lastHud = '';
    window.__pingoGame = { get s() { return s; }, get acc() { return acc; }, tickMs, gameId };
    const inputs = [], pending = [], parts = [], pops = [], mallets = [], flash = [0, 0, 0, 0];
    let shake = 0, lastDir = 0, held = 0; const keys = new Set();

    const removeAll = () => { removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('resize', fit); };
    const finishQuit = () => { if (closed) return; closed = true; cancelAnimationFrame(raf); removeAll(); resolve({ quit: true, inputs, summary: null, over: false, root }); };
    root.querySelector('[data-x]').addEventListener('click', () => { onExit?.(); finishQuit(); root.remove(); });
    root.__abort = () => { clearInterval(cd); finishQuit(); };

    /* ───────── entrada ───────── */
    const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * LW, (e.clientY - r.top) / r.height * LH]; };
    const queue = v => { const tk = Math.max(s.tick, Math.round(s.tick + acc / tickMs)); pending.push({ tick: tk, v }); };
    const kd = e => {
      const k = e.key.toLowerCase();
      if (gameId === 'eco') { const p = PAD_KEYS.findIndex(a => a.includes(k)); if (p >= 0 && !e.repeat && running) { press(p); e.preventDefault(); } return; }
      if (gameId === 'corrida' && ['arrowup', 'arrowdown', 'w', 's', ' '].includes(k)) { keys.add(k); e.preventDefault(); }
    };
    const ku = e => keys.delete(e.key.toLowerCase());
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    function press(p) { if (s.phase === 'input') { queue(p); flash[p] = 7; sfx.hit(p); } }
    cv.addEventListener('pointerdown', e => {
      sfx.unlock(); if (!running) return;
      const [x, y] = pt(e);
      if (gameId === 'toca') {
        let best = -1, bd = 58 * 58;
        for (let i = 0; i < 9; i++) { const [hx, hy] = HOLE(i), d = (x - hx) ** 2 + ((y - hy + 18) * 1.25) ** 2; if (d < bd) { bd = d; best = i; } }
        if (best >= 0) { queue(best); mallets.push({ h: best, life: 1 }); }
      } else if (gameId === 'eco') {
        for (let i = 0; i < 4; i++) { const [px, py, pw, ph] = PAD(i); if (x >= px && x <= px + pw && y >= py && y <= py + ph) { press(i); break; } }
      } else { cv.setPointerCapture?.(e.pointerId); held = y < LH * 0.55 ? 1 : -1; }
    });
    const release = () => { held = 0; };
    cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', release);
    const readDir = () => (keys.has('arrowup') || keys.has('w') || keys.has(' ') ? 1 : keys.has('arrowdown') || keys.has('s') ? -1 : held);

    /* ───────── laço de ticks ───────── */
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(100, now - (last || now)); last = now;
      if (document.hidden) return;
      if (!running) { draw(0); return; }
      acc += dt;
      while (acc >= tickMs && !s.over) {
        acc -= tickMs;
        if (gameId === 'corrida') { const d = readDir(); if (d !== lastDir) { inputs.push([s.tick, d]); lastDir = d; } sim.step(s, d); }
        else {
          const presses = []; pending.sort((a, b) => a.tick - b.tick);
          while (pending.length && pending[0].tick <= s.tick) { const q = pending.shift(); presses.push(q.v); inputs.push([s.tick, q.v]); }
          sim.step(s, presses.length ? presses : null);
        }
        events();
      }
      draw(acc / tickMs);
      { const ht = hudText(); if (ht !== lastHud) { hud.innerHTML = ht; lastHud = ht; } }
      if (s.over) over();
    }
    const hudText = () => gameId === 'toca' ? `<b>${s.score}</b> pts · ${'♥'.repeat(Math.max(0, s.lives))}${s.combo >= 6 ? ` · x${1 + Math.min(2, Math.floor(s.combo / 6))}` : ''}`
      : gameId === 'eco' ? `Rodada <b>${Math.min(s.round, ECO.MAXROUND)}</b> · ${'♥'.repeat(Math.max(0, s.lives))}` : `<b>${corrida.score(s)}</b> pts · ${'♥'.repeat(Math.max(0, s.lives))}`;

    function pop(x, y, text, color) { pops.push({ x, y, text, color, life: 0.9 }); }
    function burst(x, y, color, n) { for (let i = 0; i < n; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * 180, vy: -Math.random() * 150, life: 0.5 + Math.random() * 0.3, color }); }
    function events() {
      for (const ev of s.ev) {
        if (gameId === 'toca') {
          const [hx, hy] = ev.h !== undefined ? HOLE(ev.h) : [0, 0];
          if (ev.t === 'whack') { ev.gold ? sfx.star() : sfx.munch(); pop(hx, hy - 60, '+' + ev.pts, ev.gold ? '#ffd34d' : '#fff'); burst(hx, hy - 30, ev.gold ? '#ffd34d' : '#9fd0ff', 8); }
          else if (ev.t === 'bomb') { sfx.ouch(); shake = 12; pop(hx, hy - 60, '-1 ♥', '#ff6f91'); burst(hx, hy - 30, '#ff9b3d', 16); }
          else if (ev.t === 'miss') sfx.miss();
          else if (ev.t === 'stray') sfx.miss();
        } else if (gameId === 'eco') {
          if (ev.t === 'note') sfx.hit(ev.pad);
          else if (ev.t === 'bad') { sfx.ouch(); shake = 8; pop(LW / 2, 160, ev.pad < 0 ? 'Muito devagar!' : 'Ops!', '#ff6f91'); }
          else if (ev.t === 'round') { sfx.star(); pop(LW / 2, 160, ev.n >= ECO.MAXROUND ? 'PERFEITO!' : 'Rodada ' + ev.n + '!', '#ffd34d'); }
        } else {
          if (ev.t === 'jump') sfx.bounce(); else if (ev.t === 'hit') { sfx.ouch(); shake = 10; pop(CORRIDA.X, CORRIDA.GROUND - 90, '-1 ♥', '#ff6f91'); }
          else if (ev.t === 'star') { sfx.star(); pop(CORRIDA.X + 30, CORRIDA.GROUND - ev.y - 30, '+5', '#ffd34d'); burst(CORRIDA.X, CORRIDA.GROUND - ev.y, '#ffd34d', 5); }
        }
      }
    }

    /* ───────── desenho ───────── */
    function draw(alpha) {
      ctx.setTransform(cv.width / LW, 0, 0, cv.height / LH, 0, 0);
      ctx.save();
      if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake = Math.max(0, shake - 1); }
      if (gameId === 'toca') drawToca(); else if (gameId === 'eco') drawEco(); else drawCorrida(alpha);
      for (const q of parts) { q.life -= 0.016; q.x += q.vx * 0.016; q.y += q.vy * 0.016; q.vy += 6; ctx.globalAlpha = clamp(q.life * 2, 0, 1); ctx.fillStyle = q.color; ctx.fillRect(q.x - 2, q.y - 2, 4, 4); }
      ctx.globalAlpha = 1; for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
      ctx.textAlign = 'center'; ctx.font = '700 20px "Lilita One", sans-serif';
      for (const p of pops) { p.life -= 0.016; p.y -= 0.7; ctx.globalAlpha = clamp(p.life * 1.8, 0, 1); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); }
      ctx.globalAlpha = 1; for (let i = pops.length - 1; i >= 0; i--) if (pops[i].life <= 0) pops.splice(i, 1);
      ctx.restore();
    }
    function grad(top, bot, y0 = 0, y1 = LH) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, top); g.addColorStop(1, bot); ctx.fillStyle = g; ctx.fillRect(0, y0, LW, y1 - y0); }
    const pingoAt = (x, y, sc, mood, extra = {}) => drawPingo(ctx, { x, y, s: sc, mood, skin, custom, appearance: look, wear, glow: 0.8, ...extra });

    /* Toca do Pingo */
    function drawToca() {
      grad('#7fd6ff', '#cfeeff', 0, 150); grad('#58c870', '#2f9a58', 150, LH);
      ctx.fillStyle = '#4fb865'; ctx.beginPath(); ctx.moveTo(0, 150); for (let x = 0; x <= LW; x += 40) ctx.lineTo(x, 128 + ((x * 7) % 30)); ctx.lineTo(LW, 160); ctx.lineTo(0, 160); ctx.fill();
      ctx.fillStyle = '#ffffff'; for (const [cx, cy] of [[60, 40], [250, 62], [160, 24]]) { ctx.globalAlpha = 0.85; blob(ctx, cx, cy, 34, 12, '#fff'); blob(ctx, cx + 20, cy - 8, 22, 10, '#fff'); } ctx.globalAlpha = 1;
      for (let i = 0; i < 9; i++) {
        const [hx, hy] = HOLE(i), o = s.holes[i];
        ell(ctx, hx, hy, 46, 16, '#2b1a12', 2.4);
        if (o) {
          const rise = o.hit > 0 ? 1 : Math.min(1, o.age / 4, o.left / 4), base = hy + 40 - 36 * rise;
          ctx.save(); ctx.beginPath(); ctx.rect(hx - 70, hy - 110, 140, 114); ctx.clip();
          if (o.kind === 3) drawBomb(hx, base - 4, o.hit > 0);
          else if (o.kind === 2) drawPingo(ctx, { x: hx, y: base, s: 0.6, skin: 'skin-gold', appearance: {}, wear: {}, mood: o.hit ? 'sad' : 'joy', glow: 1.1, sy: o.hit ? 0.6 : 1, sx: o.hit ? 1.2 : 1 });
          else pingoAt(hx, base, 0.6, o.hit ? 'sad' : 'calm', { sy: o.hit ? 0.6 : 1, sx: o.hit ? 1.2 : 1, glow: 0.4 });
          if (o.hit > 0 && o.kind !== 3) { for (let k = 0; k < 3; k++) { const a = (s.tick * 0.4 + k * 2.1); star(ctx, hx + Math.cos(a) * 26, base - 48 + Math.sin(a) * 8, 5, '#ffd34d', 1.4); } }
          ctx.restore();
        }
        ctx.beginPath(); ctx.ellipse(hx, hy + 4, 48, 17, 0, 0, Math.PI); ctx.fillStyle = '#7a4b2a'; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
      }
      for (const m of mallets) {
        m.life -= 0.09; const [hx, hy] = HOLE(m.h), k = clamp(m.life, 0, 1), rot = -1.1 * k + 0.3;
        ctx.save(); ctx.globalAlpha = clamp(k * 2, 0, 1); ctx.translate(hx + 24, hy - 34 - 14 * k); ctx.rotate(rot);
        rr(ctx, -3, -8, 6, 48, 3); ctx.fillStyle = '#c98a4a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
        box(ctx, -16, -26, 32, 22, 6, '#ff6f91', 2.4); ctx.restore();
      }
      for (let i = mallets.length - 1; i >= 0; i--) if (mallets[i].life <= 0) mallets.splice(i, 1);
      ctx.globalAlpha = 1;
    }
    function drawBomb(x, y, boom) {
      if (boom) { ctx.fillStyle = '#ffb347'; star(ctx, x, y - 20, 34, '#ff7a2f', 2.4); return; }
      ell(ctx, x, y - 20, 22, 21, '#262c4d', 2.8); ctx.globalAlpha = 0.5; blob(ctx, x - 7, y - 28, 6, 4, '#fff'); ctx.globalAlpha = 1;
      rr(ctx, x - 6, y - 46, 12, 8, 2); ctx.fillStyle = '#8a8fb0'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y - 46); ctx.quadraticCurveTo(x + 8, y - 56, x + 14, y - 52); ctx.lineWidth = 2.4; ctx.strokeStyle = '#c9a050'; ctx.stroke();
      ctx.fillStyle = s.tick % 4 < 2 ? '#ffd34d' : '#ff7a2f'; ctx.beginPath(); ctx.arc(x + 15, y - 53, 4, 0, TAU); ctx.fill();
    }

    /* Eco Musical */
    function drawEco() {
      grad('#0a0e2c', '#1b1f6e');
      ctx.fillStyle = '#fff'; for (let i = 0; i < 30; i++) { ctx.globalAlpha = 0.25 + 0.3 * ((i * 37 + s.tick) % 40) / 40; ctx.fillRect((i * 97) % LW, (i * 61) % 170, 2, 2); } ctx.globalAlpha = 1;
      const showing = s.phase === 'show' || s.phase === 'intro', inputP = s.phase === 'input';
      const label = s.phase === 'intro' ? 'Prepare-se…' : showing ? 'Escute com atenção' : inputP ? 'Sua vez!' : s.phase === 'retry' ? 'Vamos de novo' : 'Muito bem!';
      ctx.font = '700 22px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = inputP ? '#6ff0b8' : '#fff'; ctx.fillText(label, LW / 2, 44);
      const lit = s.lit;
      pingoAt(LW / 2, 138, 0.66, s.phase === 'retry' ? 'sad' : lit >= 0 || inputP ? 'joy' : 'calm', { eyes: lit >= 0 ? 'wide' : null, mouth: lit >= 0 ? 'open' : null, rot: lit < 0 ? 0 : (lit % 2 ? 0.1 : -0.1) });
      for (let i = 0; i < 4; i++) {
        const [px, py, pw, ph] = PAD(i), on = lit === i || flash[i] > 0; if (flash[i] > 0) flash[i] -= 0.5;
        ctx.save(); if (on) { ctx.shadowColor = PAD_COL[i]; ctx.shadowBlur = 30; }
        rr(ctx, px, py, pw, ph, 26); ctx.fillStyle = on ? PAD_COL[i] : mix('#101540', PAD_COL[i], 0.32); ctx.fill(); ctx.restore();
        rr(ctx, px, py, pw, ph, 26); ctx.lineWidth = 3; ctx.strokeStyle = on ? '#fff' : mix('#101540', PAD_COL[i], 0.7); ctx.stroke();
        ctx.globalAlpha = on ? 0.5 : 0.18; rr(ctx, px + 12, py + 10, pw - 24, 22, 11); ctx.fillStyle = '#fff'; ctx.fill(); ctx.globalAlpha = 1;
        ctx.font = '700 26px "Lilita One", sans-serif'; ctx.fillStyle = on ? INK : 'rgba(255,255,255,.55)'; ctx.fillText(String(i + 1), px + pw / 2, py + ph / 2 + 10);
      }
      const n = s.seq.length, w = Math.min(18, 300 / n), x0 = LW / 2 - (n * w) / 2;
      for (let i = 0; i < n; i++) { ctx.fillStyle = inputP && i < s.idx ? '#6ff0b8' : 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(x0 + i * w + w / 2, 492, Math.min(5, w / 3), 0, TAU); ctx.fill(); }
      if (inputP) { const f = clamp(1 - s.t / ECO.IDLE, 0, 1); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(40, 508, LW - 80, 4); ctx.fillStyle = f < 0.3 ? '#ff6f91' : '#09d5e4'; ctx.fillRect(40, 508, (LW - 80) * f, 4); }
    }

    /* Corrida Estelar */
    function drawCorrida(alpha) {
      const G = CORRIDA.GROUND, sc = s.dist;
      grad('#2a2f8f', '#ff9bb8', 0, G);
      ctx.fillStyle = '#fff'; for (let i = 0; i < 24; i++) { ctx.globalAlpha = 0.5; ctx.fillRect((i * 83) % LW, (i * 47) % 200, 2, 2); } ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(260, 250, 46, 0, TAU); ctx.fill();
      ctx.fillStyle = '#5b3f9c'; for (let i = -1; i < 12; i++) { const bx = i * 34 - ((sc * 0.18) % 34), h = 60 + ((i + 100) * 53 % 70); ctx.fillRect(bx, G - h, 30, h); }
      ctx.fillStyle = '#3a2a78'; for (let i = -1; i < 8; i++) { const bx = i * 52 - ((sc * 0.4) % 52), h = 30 + ((i + 100) * 37 % 40); ctx.beginPath(); ctx.moveTo(bx, G); ctx.lineTo(bx + 26, G - h); ctx.lineTo(bx + 52, G); ctx.fill(); }
      grad('#4a3a9a', '#2b2266', G, LH);
      ctx.fillStyle = '#6b58c8'; ctx.fillRect(0, G, LW, 5);
      ctx.fillStyle = 'rgba(255,255,255,.28)'; for (let i = -1; i < 9; i++) ctx.fillRect(i * 56 - (sc % 56), G + 40, 28, 4);
      for (const o of s.obs) {
        const x = o.x - s.speed * alpha;
        if (o.k === 'rock') { ctx.beginPath(); ctx.moveTo(x - 17, G); ctx.lineTo(x - 12, G - 24); ctx.lineTo(x - 2, G - 34); ctx.lineTo(x + 11, G - 27); ctx.lineTo(x + 17, G); ctx.closePath(); ctx.fillStyle = '#8a86b8'; ctx.fill(); ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.stroke(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#fff'; ctx.fillRect(x - 8, G - 26, 8, 4); ctx.globalAlpha = 1; }
        else if (o.k === 'bird') {
          const cy = G - 46 + (s.tick % 12 < 6 ? 0 : 2), fl = s.tick % 10 < 5 ? -14 : 8;
          ctx.beginPath(); ctx.moveTo(x - 4, cy); ctx.lineTo(x - 22, cy + fl); ctx.lineTo(x + 8, cy + 2); ctx.closePath(); ctx.fillStyle = '#c73e6a'; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
          ell(ctx, x, cy, 18, 12, '#ff5f8a', 2.6); ctx.beginPath(); ctx.moveTo(x - 16, cy - 2); ctx.lineTo(x - 28, cy + 2); ctx.lineTo(x - 16, cy + 5); ctx.fillStyle = '#ffd34d'; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 8, cy - 3, 3.4, 0, TAU); ctx.fill(); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x - 9, cy - 3, 1.6, 0, TAU); ctx.fill();
        } else star(ctx, x, G - o.y + Math.sin(s.tick * 0.2 + x) * 2, 11, '#ffd34d', 2);
      }
      const py = G - s.y + (s.y === 0 && !s.duck ? (s.tick % 8 < 4 ? 0 : -2) : 0);
      ctx.save(); if (s.inv > 0 && s.tick % 6 < 3) ctx.globalAlpha = 0.35;
      blob(ctx, CORRIDA.X, G + 2, 22 - Math.min(10, s.y / 8), 5, 'rgba(0,0,0,.25)');
      pingoAt(CORRIDA.X, py, 0.55, s.inv > 30 ? 'sad' : 'joy', { eyes: s.y > 0 ? 'wide' : null, rot: s.y > 0 ? (s.vy > 0 ? 0.12 : -0.08) : 0.05, sy: s.duck ? 0.56 : 1, sx: s.duck ? 1.25 : 1 });
      ctx.restore();
    }

    function over() {
      if (closed) return; running = false; cancelAnimationFrame(raf); closed = true; removeAll();
      const summary = sim.summary(s); window.__pingoLastClient = summary;
      const title = gameId === 'eco' ? (s.win ? 'Que memória!' : 'Fim de jogo!') : s.lives <= 0 ? 'Fim de jogo!' : 'Tempo!';
      msg.className = 'game-msg show'; msg.innerHTML = `<div class="result"><h3>${title}</h3><p class="big">${summary.score}<small> pontos</small></p><p class="muted">Conferindo com o servidor…</p></div>`;
      resolve({ quit: false, inputs, summary, over: true, root, showResult: html => { msg.innerHTML = html; } });
    }

    /* contagem regressiva */
    sfx.unlock(); draw(0);
    let n = 3; msg.className = 'game-msg show'; msg.innerHTML = `<div class="count">${n}</div>`;
    const cd = setInterval(() => {
      n--; if (n <= 0) { clearInterval(cd); msg.className = 'game-msg'; msg.innerHTML = ''; running = true; last = performance.now(); sfx.win(); }
      else { msg.innerHTML = `<div class="count">${n}</div>`; sfx.tap(); }
    }, 800);
    raf = requestAnimationFrame(frame);
  });
}
