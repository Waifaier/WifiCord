// Sala de Jogos: roda as simulações compartilhadas (shared/sims.mjs) em tempo real,
// grava as entradas e entrega o registro ao servidor, que repete a partida para pagar.
import { rain, rhythm, tower, RAIN, RHYTHM, TOWER } from '../shared/sims.mjs?v=20261116-life2f';
import { GAMES } from '../shared/content.mjs?v=20261116-life2f';
import { INK, TAU, clamp, lerp, mix, rr, box, ell, shadow, star, heart, drawPingo, drawFood, drawBasket } from './art.mjs?v=20261116-life2j';
import { sfx } from './sfx.mjs?v=20261116-life2f';
import { icon } from './icons.mjs?v=20261116-life2f';
import { GAMES2, playGame2 } from './games2.mjs?v=20261116-life2j';

const SIM = { rain, rhythm, tower };
const SIZE = { rain: [RAIN.W, RAIN.H], rhythm: [360, 560], tower: [TOWER.W, TOWER.VH] };
const LANE_COL = ['#ff6fa3', '#ffd34d', '#6ff0b8', '#5fb0ff'];
const LANE_KEYS = [['d', 'arrowleft'], ['f', 'arrowdown'], ['j', 'arrowup'], ['k', 'arrowright']];

function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }

// Notas e linha de acerto brilhavam com shadowBlur a cada quadro (uma borrada por nota, em celular pesa muito).
// Cada brilho agora é pintado uma vez e reaproveitado; o raio em pixels da tela é o mesmo de antes.
const glowCache = new Map();
function glowSprite(key, w, h, r, blur, paint) {
  let g = glowCache.get(key); if (g) return g;
  const pad = Math.ceil(blur * 0.9) + 4, cv = document.createElement('canvas'); cv.width = (w + pad * 2) * 2; cv.height = (h + pad * 2) * 2;
  const c = cv.getContext('2d'); c.scale(2, 2); c.translate(pad, pad); c.shadowBlur = blur; paint(c);
  g = { cv, pad, w: w + pad * 2, h: h + pad * 2 }; glowCache.set(key, g); return g;
}

// Abre a tela do jogo, joga uma partida e devolve {inputs, summary, quit}.
export function playGame(host, gameId, run, home, { onResult, onExit }) {
  if (GAMES2.includes(gameId)) return playGame2(host, gameId, run, home, { onExit });
  return new Promise(resolve => {
    const sim = SIM[gameId], cfg = sim.config, [LW, LH] = SIZE[gameId];
    const tickMs = 1000 / cfg.TPS;
    const root = el(`<div class="game-over" role="dialog" aria-label="${GAMES[gameId].name}">
      <div class="game-top"><button class="btn ghost small" data-x aria-label="Sair do jogo">${icon('back')}<span>Sair</span></button><strong>${GAMES[gameId].name}</strong><span class="game-hud" data-hud></span></div>
      <div class="game-box"><canvas class="game-cv" width="${LW * 2}" height="${LH * 2}"></canvas><div class="game-msg" data-msg></div></div>
      <p class="game-help" data-help></p></div>`);
    host.append(root);
    const cv = root.querySelector('canvas'), ctx = cv.getContext('2d'), hud = root.querySelector('[data-hud]'), msg = root.querySelector('[data-msg]');
    root.querySelector('[data-help]').textContent = gameId === 'rhythm' ? 'Toque nas pistas, ou use D F J K (ou as setas).' : 'Arraste, toque dos lados ou use ← → (A D).';
    const boxEl = root.querySelector('.game-box');
    const fit = () => { const r = boxEl.getBoundingClientRect(); const k = Math.min(r.width / LW, r.height / LH); if (k > 0) { cv.style.width = Math.floor(LW * k) + 'px'; cv.style.height = Math.floor(LH * k) + 'px'; } };
    fit(); addEventListener('resize', fit); requestAnimationFrame(fit);
    const skin = home.skin, wear = home.wear;
    let s = sim.create(run.seed), acc = 0, last = 0, raf = 0, running = false, closed = false, lastHud = '';
    window.__pingoGame = { get s() { return s; }, get acc() { return acc; }, tickMs, gameId };
    const inputs = []; let dir = 0, lastDir = 0, target = null; const keys = new Set(); const pending = [];
    const parts = []; const pops = []; let shake = 0, flash = 0, beatPulse = 0;

    const finish = quit => {
      if (closed) return; closed = true; cancelAnimationFrame(raf); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('resize', fit);
      resolve({ quit, inputs, summary: quit ? null : sim.summary(s), over: s.over, root });
    };
    root.querySelector('[data-x]').addEventListener('click', () => { onExit?.(); finish(true); root.remove(); });

    /* entrada */
    const canvasX = e => { const r = cv.getBoundingClientRect(); return (e.clientX - r.left) / r.width * LW; };
    const kd = e => {
      const k = e.key.toLowerCase();
      if (gameId === 'rhythm') { const lane = LANE_KEYS.findIndex(a => a.includes(k)); if (lane >= 0 && !e.repeat) { pressLane(lane); e.preventDefault(); } return; }
      if (['arrowleft', 'arrowright', 'a', 'd'].includes(k)) { keys.add(k); e.preventDefault(); }
    };
    const ku = e => keys.delete(e.key.toLowerCase());
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    function pressLane(lane) { const tk = Math.max(s.tick, Math.round(s.tick + acc / tickMs)); pending.push({ tick: tk, lane }); flash = lane; }
    cv.addEventListener('pointerdown', e => {
      sfx.unlock(); cv.setPointerCapture?.(e.pointerId);
      if (gameId === 'rhythm') { pressLane(clamp(Math.floor((canvasX(e) - 40) / 70), 0, 3)); return; }
      target = canvasX(e);
    });
    cv.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') target = canvasX(e); });
    cv.addEventListener('pointerup', () => { target = null; }); cv.addEventListener('pointercancel', () => { target = null; });

    function readDir() {
      let d = 0; if (keys.has('arrowleft') || keys.has('a')) d -= 1; if (keys.has('arrowright') || keys.has('d')) d += 1;
      if (!d && target != null) { const px = s.x; d = Math.abs(target - px) < 7 ? 0 : target > px ? 1 : -1; }
      return d;
    }

    /* laço fixo de ticks */
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(100, now - (last || now)); last = now;
      if (document.hidden) return;
      if (!running) { draw(0); return; }
      acc += dt;
      while (acc >= tickMs && !s.over) {
        acc -= tickMs;
        if (gameId === 'rhythm') {
          const presses = []; for (let i = pending.length - 1; i >= 0; i--) if (pending[i].tick <= s.tick) { presses.push(pending[i].lane); inputs.push([s.tick, pending[i].lane]); pending.splice(i, 1); }
          music(s.tick);
          rhythm.step(s, presses.length ? presses.reverse() : null);
        } else {
          dir = readDir(); if (dir !== lastDir) { inputs.push([s.tick, dir]); lastDir = dir; }
          sim.step(s, dir);
        }
        events();
      }
      draw(acc / tickMs);
      { const ht = hudText(); if (ht !== lastHud) { hud.innerHTML = ht; lastHud = ht; } }
      if (s.over) over();
    }
    function music(tk) {
      if (tk < RHYTHM.LEAD - 90) return;
      if (tk % RHYTHM.BEAT === 0) { sfx.kick(); beatPulse = 1; } else if (tk % RHYTHM.SLOT === 0) sfx.hat();
    }
    const hudText = () => gameId === 'rain' ? `<b>${s.score}</b> pts · ${'♥'.repeat(Math.max(0, s.lives))}${s.combo >= 6 ? ` · x${1 + Math.min(2, Math.floor(s.combo / 6))}` : ''}`
      : gameId === 'rhythm' ? `<b>${s.score}</b> pts · combo ${s.combo}` : `<b>${tower.score(s)}</b> pts`;

    /* eventos → som, partículas */
    function events() {
      for (const ev of s.ev) {
        if (gameId === 'rain') {
          if (ev.t === 'catch') {
            if (ev.type === 'spike') { sfx.ouch(); shake = 10; pop(ev.x, ev.y, '-1 ♥', '#ff6f91'); burst(ev.x, ev.y, '#7d4fd6', 10); }
            else if (ev.type === 'heart') { sfx.heart(); pop(ev.x, ev.y, '+1 ♥', '#ff6f91'); }
            else { ev.type === 'star' ? sfx.star() : sfx.munch(); pop(ev.x, ev.y, '+' + (ev.type === 'star' ? 5 : 1) * ev.mult, ev.type === 'star' ? '#ffd34d' : '#fff'); burst(ev.x, ev.y, '#ffd34d', 6); }
          } else if (ev.t === 'miss') sfx.miss();
        } else if (gameId === 'rhythm') {
          if (ev.t === 'hit') { sfx.hit(ev.lane); pop(RHYTHM_LANE_X(ev.lane), 452, ['', 'OK', 'BOM', 'PERFEITO'][ev.j], ['', '#b9c2ff', '#6ff0b8', '#ffd34d'][ev.j]); burst(RHYTHM_LANE_X(ev.lane), 470, LANE_COL[ev.lane], 8); }
          else if (ev.t === 'miss') { sfx.miss(); pop(RHYTHM_LANE_X(ev.lane), 452, 'ERROU', '#ff6f91'); }
        } else if (ev.t === 'bounce') sfx.bounce(); else if (ev.t === 'spring') { sfx.spring(); shake = 4; } else if (ev.t === 'crumble') sfx.bounce(); else if (ev.t === 'star') { sfx.star(); pop(ev.x, scrY(ev.y), '+5', '#ffd34d'); }
      }
    }
    const RHYTHM_LANE_X = lane => 40 + lane * 70 + 35;
    const scrY = y => TOWER.VH - (y - s.camY);
    function pop(x, y, text, color) { pops.push({ x, y, text, color, life: 0.9 }); }
    function burst(x, y, color, n) { for (let i = 0; i < n; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 140, life: 0.5 + Math.random() * 0.3, color }); }

    /* desenho */
    function draw(alpha) {
      ctx.setTransform(cv.width / LW, 0, 0, cv.height / LH, 0, 0);
      ctx.save();
      if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake = Math.max(0, shake - 1); }
      if (gameId === 'rain') drawRain(alpha); else if (gameId === 'rhythm') drawRhythm(alpha); else drawTower(alpha);
      // partículas e textos
      for (const q of parts) { q.life -= 0.016; q.x += q.vx * 0.016; q.y += q.vy * 0.016; q.vy += 6; ctx.globalAlpha = clamp(q.life * 2, 0, 1); ctx.fillStyle = q.color; ctx.fillRect(q.x - 2, q.y - 2, 4, 4); }
      ctx.globalAlpha = 1; for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
      ctx.textAlign = 'center'; ctx.font = '700 20px "Lilita One", sans-serif';
      for (const p of pops) { p.life -= 0.016; p.y -= 0.7; ctx.globalAlpha = clamp(p.life * 1.8, 0, 1); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.strokeText(p.text, p.x, p.y); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); }
      ctx.globalAlpha = 1; for (let i = pops.length - 1; i >= 0; i--) if (pops[i].life <= 0) pops.splice(i, 1);
      ctx.restore();
    }
    function sky(c, top, bot) { const g = c.createLinearGradient(0, 0, 0, LH); g.addColorStop(0, top); g.addColorStop(1, bot); c.fillStyle = g; c.fillRect(0, 0, LW, LH); }
    const stars = Array.from({ length: 40 }, (_, i) => [(i * 97) % 360, (i * 61) % 520, 0.6 + (i % 3) * 0.5]);
    function pingoAt(x, y, sc, mood, extra = {}) { drawPingo(ctx, { x, y, s: sc, mood, skin, custom: home.custom, appearance: home.look, wear, glow: 0.8, ...extra }); }

    function drawRain(alpha) {
      sky(ctx, '#0b1033', '#2a2a78');
      ctx.fillStyle = '#fff'; for (const [x, y, r] of stars) { ctx.globalAlpha = 0.4 + 0.4 * Math.sin((s.tick + x) * 0.05); ctx.fillRect(x, y * 0.7, r, r); } ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffeebf'; ctx.beginPath(); ctx.arc(290, 70, 26, 0, TAU); ctx.fill(); ctx.fillStyle = '#0b1033'; ctx.beginPath(); ctx.arc(300, 64, 23, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1b2260'; ctx.beginPath(); ctx.moveTo(0, 470); for (let x = 0; x <= LW; x += 30) ctx.lineTo(x, 450 - ((x * 7) % 40)); ctx.lineTo(LW, LH); ctx.lineTo(0, LH); ctx.fill();
      // nuvens-bandeja no topo
      for (let i = 0; i < 4; i++) { const cx = 40 + i * 95 + Math.sin(s.tick * 0.02 + i) * 6; ctx.fillStyle = '#c9d0ff'; ctx.beginPath(); ctx.ellipse(cx, 6, 48, 22, 0, 0, TAU); ctx.fill(); }
      for (const it of s.items) { const y = it.y + it.vy * alpha; if (it.type === 'snack') drawFood(ctx, ['biscoito', 'morango', 'torrada'][it.kind], it.x, y, 1.15); else drawFood(ctx, it.type, it.x, y, 1.1); }
      const bx = clamp(s.x + s.dir * RAIN.SPEED * alpha, 36, RAIN.W - 36);
      const mood = s.lives <= 1 ? 'sad' : s.combo >= 6 ? 'joy' : 'calm';
      pingoAt(bx, RAIN.BASKET_Y + 14, 0.62, mood, { eyes: s.combo >= 6 ? 'happy' : 'wide', mouth: 'open', rot: s.dir * 0.05 });
      drawBasket(ctx, bx, RAIN.BASKET_Y + 8, 76);
      if (s.combo >= 6) { ctx.font = '700 16px "Lilita One", sans-serif'; ctx.fillStyle = '#ffd34d'; ctx.textAlign = 'center'; ctx.fillText('COMBO x' + (1 + Math.min(2, Math.floor(s.combo / 6))), LW / 2, 500); }
    }

    function drawRhythm(alpha) {
      sky(ctx, '#0a0e2c', '#171c52');
      const pulse = beatPulse; beatPulse = Math.max(0, beatPulse - 0.06);
      ctx.strokeStyle = `rgba(9,213,228,${0.10 + 0.14 * pulse})`; ctx.lineWidth = 1;
      for (let i = 0; i <= 8; i++) { const y = 470 - i * 60 + ((s.tick * 2) % 60); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(LW, y); ctx.stroke(); }
      for (let i = 0; i < 4; i++) { const x = 40 + i * 70; const g = ctx.createLinearGradient(0, 0, 0, 470); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, mix('#0a0e2c', LANE_COL[i], 0.22)); ctx.fillStyle = g; ctx.fillRect(x + 2, 0, 66, 470); ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.strokeRect(x + 2, 0, 66, 560); }
      const now = s.tick + alpha, ppt = 4;
      const beat = (now % RHYTHM.BEAT) / RHYTHM.BEAT, hop = Math.abs(Math.sin(beat * Math.PI));
      ctx.save(); ctx.globalAlpha = 0.38; pingoAt(180, 330 - hop * 16, 1.15, s.combo > 8 ? 'joy' : s.counts.miss > 6 ? 'sad' : 'calm', { eyes: s.combo > 8 ? 'happy' : null, sy: 1 - (1 - hop) * 0.06, sx: 1 + (1 - hop) * 0.04, mouth: s.combo > 8 ? 'smile' : null, rot: Math.sin(now * 0.1) * 0.05 }); ctx.restore();
      for (const n of s.notes) {
        if (n.done > 0) continue; const y = 470 - (n.t - now) * ppt; if (y < -20 || y > 520) continue;
        const x = 40 + n.lane * 70 + 8; ctx.globalAlpha = n.done < 0 ? 0.25 : 1;
        { const col = LANE_COL[n.lane], g = glowSprite('note' + col, 54, 22, 9, 10, c => { c.shadowColor = col; rr(c, 0, 0, 54, 22, 9); c.fillStyle = col; c.fill(); }); ctx.drawImage(g.cv, x - g.pad, y - 11 - g.pad, g.w, g.h); }
        rr(ctx, x, y - 11, 54, 22, 9); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke(); ctx.globalAlpha = 0.45; rr(ctx, x + 4, y - 8, 46, 6, 3); ctx.fillStyle = '#fff'; ctx.fill(); ctx.globalAlpha = 1;
      }
      // linha de acerto
      for (let i = 0; i < 4; i++) { const x = 40 + i * 70, on = flash === i; { const col = LANE_COL[i], g = glowSprite('pad' + col + on, 58, 28, 10, on ? 22 : 8, c => { c.shadowColor = col; c.lineWidth = 4; c.strokeStyle = col; rr(c, 0, 0, 58, 28, 10); c.stroke(); if (on) { c.globalAlpha = 0.35; c.fillStyle = col; c.fill(); } }); ctx.drawImage(g.cv, x + 6 - g.pad, 470 - 14 - g.pad, g.w, g.h); } ctx.fillStyle = '#eaf0ff'; ctx.font = '700 13px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(['D', 'F', 'J', 'K'][i], x + 35, 520); }
      flash = -1;
      if (s.tick < RHYTHM.LEAD - 30) { ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.font = '700 22px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Prepare-se…', LW / 2, 150); }
    }

    function drawTower(alpha) {
      const hp = clamp(s.camY / 6000, 0, 1);
      sky(ctx, mix('#2a2f8f', '#04051a', hp), mix('#8f7cff', '#1b1f6e', hp));
      if (hp > 0.15) { ctx.fillStyle = '#fff'; for (const [x, y, r] of stars) { ctx.globalAlpha = hp * (0.5 + 0.5 * Math.sin(s.tick * 0.03 + x)); ctx.fillRect(x, (y * 1.15 + s.camY * 0.05) % LH, r, r); } ctx.globalAlpha = 1; }
      for (let i = 0; i < 4; i++) { const cy = ((i * 180 + s.camY * 0.25) % 720) - 60, cx = (i * 130 + 40) % LW; ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.beginPath(); ctx.ellipse(cx, LH - cy, 56, 16, 0, 0, TAU); ctx.fill(); }
      for (const p of s.plats) {
        if (p.gone) continue; const y = scrY(p.y); if (y < -30 || y > LH + 30) continue;
        const col = p.type === 1 ? '#8fd8ff' : p.type === 2 ? '#e7cfa0' : '#ffffff';
        box(ctx, p.x - p.w / 2, y - 2, p.w, 16, 8, col, 2.4);
        ctx.globalAlpha = 0.5; rr(ctx, p.x - p.w / 2 + 5, y, p.w - 10, 4, 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.globalAlpha = 1;
        if (p.type === 2) { ctx.strokeStyle = '#a07b44'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(p.x - 8, y); ctx.lineTo(p.x - 3, y + 8); ctx.lineTo(p.x + 4, y + 3); ctx.lineTo(p.x + 9, y + 12); ctx.stroke(); }
        if (p.type === 3) { ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.beginPath(); for (let k = 0; k < 5; k++) ctx.lineTo(p.x + (k % 2 ? 6 : -6), y - 2 - k * 3); ctx.stroke(); ell(ctx, p.x, y - 17, 9, 4, '#ff5f6d', 2); }
      }
      for (const st of s.stars) if (!st.got) { const y = scrY(st.y); if (y > -20 && y < LH + 20) star(ctx, st.x, y + Math.sin(s.tick * 0.08 + st.x) * 3, 11, '#ffd34d', 2); }
      const y = scrY(s.y + s.vy * alpha), stretch = clamp(Math.abs(s.vy) / 30, 0, 0.18);
      pingoAt(s.x, y, 0.5, 'calm', { eyes: s.vy > 6 ? 'wide' : null, mouth: s.vy > 6 ? 'open' : null, rot: s.dir * 0.12, sy: 1 + stretch, sx: 1 - stretch * 0.6 });
    }

    function over() {
      if (closed) return; running = false; cancelAnimationFrame(raf); closed = true; removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('resize', fit);
      const summary = sim.summary(s); window.__pingoLastClient = summary;
      msg.className = 'game-msg show'; msg.innerHTML = `<div class="result"><h3>${gameId === 'rhythm' ? 'Fim da música!' : s.lives <= 0 || gameId === 'tower' ? 'Fim de jogo!' : 'Tempo!'}</h3><p class="big">${summary.score}<small> pontos</small></p><p class="muted">Conferindo com o servidor…</p></div>`;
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
    root.__abort = () => { clearInterval(cd); finish(true); };
  });
}
