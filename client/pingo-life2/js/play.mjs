// Jardim de Vagalumes, Vôlei de Pingos (treino) e Vôlei em dupla (sala privada).
// Mesmo servidor e mesma carteira das versões clássicas; só o visual e os controles são novos.
import { TAU, clamp, drawPingo } from './art.mjs?v=20261116-life2j';
import { DEFAULTS, SLOTS, HEX_RE } from '../shared/content.mjs?v=20261116-life2f';
import { icon } from './icons.mjs?v=20261116-life2f';

const W = 720, H = 400;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* aparência: a do jogador vem da casa; a do parceiro, do mapa de espaços que o servidor envia */
export const lookOf = home => ({ skin: home.skin, custom: home.custom, appearance: home.look, wear: home.wear });
export function lookFromRoom(room) {
  room = room && typeof room === 'object' ? room : {};
  const appearance = {}; for (const s of SLOTS.body) appearance[s] = typeof room[s] === 'string' ? room[s] : DEFAULTS[s];
  const wear = {}; for (const s of SLOTS.wear) wear[s] = typeof room[s] === 'string' ? room[s] : null;
  return { skin: appearance.skin, custom: HEX_RE.test(room.custom || '') ? room.custom : undefined, appearance, wear };
}
const tinted = hex => ({ skin: 'skin-personalizada', custom: hex, appearance: {}, wear: {} });

/* ───────── moldura comum ───────── */
function shell(host, title, help) {
  const root = el(`<div class="game-over wide" role="dialog" aria-label="${esc(title)}">
    <div class="game-top"><button class="btn ghost small" data-x aria-label="Sair">${icon('back')}<span>Sair</span></button><strong>${esc(title)}</strong><span class="game-hud" data-hud></span></div>
    <div class="game-box"><canvas class="game-cv" width="${W * 2}" height="${H * 2}"></canvas><div class="game-msg" data-msg></div></div>
    <div class="play-foot"><p class="game-help" data-help></p><div class="pad" data-pad></div></div></div>`);
  host.append(root);
  const cv = root.querySelector('canvas'), c = cv.getContext('2d'), box = root.querySelector('.game-box');
  const msg = root.querySelector('[data-msg]'), hud = root.querySelector('[data-hud]'), pad = root.querySelector('[data-pad]');
  root.querySelector('[data-help]').textContent = help;
  const fit = () => { const r = box.getBoundingClientRect(), k = Math.min(r.width / W, r.height / H); if (k > 0) { cv.style.width = Math.floor(W * k) + 'px'; cv.style.height = Math.floor(H * k) + 'px'; } };
  fit(); addEventListener('resize', fit); requestAnimationFrame(fit);
  if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(box);
  c.scale(2, 2);
  const api = {
    root, cv, c, hud, pad,
    say(html) { msg.innerHTML = html; msg.classList.add('show'); },
    hideMsg() { msg.classList.remove('show'); msg.innerHTML = ''; },
    onMsg(fn) { msg.addEventListener('click', fn); },
    setHud(t) { if (t !== hud._last) { hud._last = t; hud.textContent = t; } },
    padBtn(label, down, up, aria) {
      const b = el(`<button class="btn pad-btn" type="button" ${aria ? `aria-label="${esc(aria)}"` : ''}>${label}</button>`);
      b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); down(); });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => up?.());
      pad.append(b); return b;
    },
    pointer(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; },
    destroy() { removeEventListener('resize', fit); root.remove(); },
  };
  return api;
}
const resultCard = (title, body, buttons) => `<div class="result"><h3>${esc(title)}</h3>${body}<div class="row">${buttons}</div></div>`;
const btn = (act, label, cls = '') => `<button class="btn ${cls}" data-act="${act}">${label}</button>`;

/* ───────── cenário do vôlei ───────── */
function drawCourt(c, t) {
  const sky = c.createLinearGradient(0, 0, 0, 350);
  sky.addColorStop(0, '#2d3a96'); sky.addColorStop(.55, '#9a66c8'); sky.addColorStop(1, '#ffb585');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  // sol baixo e nuvens
  const sun = c.createRadialGradient(560, 262, 4, 560, 262, 120);
  sun.addColorStop(0, 'rgba(255,240,190,.95)'); sun.addColorStop(.3, 'rgba(255,190,130,.5)'); sun.addColorStop(1, 'rgba(255,170,120,0)');
  c.fillStyle = sun; c.fillRect(380, 100, 340, 260);
  c.fillStyle = 'rgba(255,255,255,.16)';
  for (const [x, y, w] of [[90, 70, 120], [300, 40, 150], [560, 90, 110]]) { c.beginPath(); c.ellipse(x + Math.sin(t * .1 + x) * 8, y, w, 14, 0, 0, TAU); c.fill(); }
  // dunas distantes
  c.fillStyle = '#7a4f9a'; c.beginPath(); c.moveTo(0, 322); c.quadraticCurveTo(140, 286, 300, 318); c.quadraticCurveTo(480, 296, 720, 322); c.lineTo(720, 360); c.lineTo(0, 360); c.fill();
  // areia
  const sand = c.createLinearGradient(0, 340, 0, H); sand.addColorStop(0, '#f0c492'); sand.addColorStop(1, '#c98c62');
  c.fillStyle = sand; c.fillRect(0, 346, W, H - 346);
  c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 347); c.lineTo(W, 347); c.stroke();
  // rede
  c.fillStyle = '#e8e4ff'; c.fillRect(355, 214, 10, 134);
  c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(346, 222, 28, 54);
  c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(346, 222 + i * 13.5); c.lineTo(374, 222 + i * 13.5); c.stroke(); }
  for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(346 + i * 7, 222); c.lineTo(346 + i * 7, 276); c.stroke(); }
  c.fillStyle = '#fff'; c.fillRect(344, 219, 32, 5);
}
function drawBall(c, b, t) {
  c.save(); c.translate(b.x, b.y);
  c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(0, 347 - b.y, 14, 4, 0, 0, TAU); c.fill();
  c.rotate(b.x * .03 + t * .5);
  c.fillStyle = '#fff6d6'; c.strokeStyle = '#8a6a55'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 17, 0, TAU); c.fill(); c.stroke();
  c.strokeStyle = '#ff8fa0'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 11, .3, 2.2); c.stroke();
  c.strokeStyle = '#6fb6ff'; c.beginPath(); c.arc(0, 0, 11, 3.4, 5.4); c.stroke();
  c.restore();
}
function volleyPingo(c, t, x, y, name, look, o = {}) {
  c.fillStyle = 'rgba(60,30,60,.25)'; c.beginPath(); c.ellipse(x, 347, 24 - (320 - Math.min(320, y)) * .04, 6, 0, 0, TAU); c.fill();
  drawPingo(c, { x, y: y + 24, s: .62, mood: 'calm', ...look, glow: .6, t, sx: o.sx ?? 1, sy: o.sy ?? 1, eyes: o.eyes });
  c.font = '800 13px Nunito, sans-serif'; c.textAlign = 'center';
  const w = c.measureText(name).width + 14, ty = y - 76;
  c.fillStyle = o.me ? 'rgba(20,28,80,.82)' : 'rgba(40,20,50,.6)'; c.beginPath(); c.roundRect?.(x - w / 2, ty - 12, w, 18, 9); if (!c.roundRect) c.rect(x - w / 2, ty - 12, w, 18); c.fill();
  c.fillStyle = o.me ? '#7ff0ff' : '#ffe0f0'; c.fillText(name, x, ty + 1);
}
const reach = (b, x, y) => Math.hypot(b.x - x, b.y - (y - 35)) < 67;

/* ───────── Vôlei solo (treino) ───────── */
export function playVolley(host, home) {
  return new Promise(resolve => {
    const ui = shell(host, 'Vôlei de Pingos', 'Setas ou A D para andar · W ou Espaço pula · segure E e solte para bater (quanto mais segura, mais forte).');
    const { c } = ui, look = lookOf(home), name = home.name || 'Pingo';
    const ally = tinted('#7be0a8'), foeA = tinted('#ff8fa3'), foeB = tinted('#ffcf5a');
    const keys = new Set(); let dir = 0;
    const me = { x: 150, y: 320, vy: 0 }; let ball = { x: 230, y: 95, vx: 100, vy: 0 }, serve = 1, charge = 0, release = false, landing = 0;
    const bots = [{ x: 255, team: 0, name: 'Lumi', offset: 55, look: ally }, { x: 475, team: 1, name: 'Nino', offset: -65, look: foeA }, { x: 590, team: 1, name: 'Nina', offset: 65, look: foeB }];
    let left = 0, right = 0, notice = 'Sua dupla: ' + name + ' e Lumi', done = false, raf = 0, last = 0, hold = false;
    const down = k => { if (done) return; if (k === 'jump' && me.y >= 319) me.vy = -320; if (k === 'hit' && !hold) { hold = true; charge = 0; } keys.add(k); };
    const up = k => { if (k === 'hit' && hold) { hold = false; release = true; } keys.delete(k); };
    const map = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'jump', w: 'jump', ' ': 'jump', e: 'hit', Enter: 'hit' };
    const kd = e => { if (e.target instanceof Element && e.target.closest('button,input')) return; const k = map[e.key]; if (k) { e.preventDefault(); if (!e.repeat) down(k); } };
    const ku = e => { const k = map[e.key]; if (k) up(k); };
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    ui.padBtn('◀', () => down('left'), () => up('left'), 'Esquerda'); ui.padBtn('▶', () => down('right'), () => up('right'), 'Direita');
    ui.padBtn('Pular', () => down('jump'), () => up('jump')); ui.padBtn('Toque', () => down('hit'), () => up('hit'), 'Segure e solte para bater');
    const close = () => { done = true; cancelAnimationFrame(raf); removeEventListener('keydown', kd); removeEventListener('keyup', ku); ui.destroy(); resolve(); };
    ui.root.querySelector('[data-x]').addEventListener('click', close);
    ui.onMsg(e => { const a = e.target.closest('[data-act]')?.dataset.act; if (a === 'again') { done = true; cancelAnimationFrame(raf); removeEventListener('keydown', kd); removeEventListener('keyup', ku); ui.destroy(); resolve({ again: true }); } else if (a === 'back') close(); });
    const finish = text => { done = true; cancelAnimationFrame(raf); ui.say(resultCard(text, `<p class="muted">${esc(name)} e Lumi ${left} × ${right} Nino e Nina</p><p class="muted" style="font-size:12px">Treino, sem moedas.</p>`, btn('again', 'Jogar de novo', 'primary') + btn('back', 'Voltar'))); };
    const resetBall = side => { ball = { x: side ? 490 : 230, y: 95, vx: side ? -100 : 100, vy: 0 }; serve = 1.1; };
    function update(dt) {
      const dx = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
      me.x = clamp(me.x + dx * 145 * dt, 36, 330);
      me.vy += 670 * dt; const air = me.y < 319; me.y = Math.min(320, me.y + me.vy * dt); if (air && me.y === 320) landing = .18; landing = Math.max(0, landing - dt); if (me.y === 320) me.vy = 0;
      if (hold) charge = Math.min(1, charge + dt);
      if (serve > 0) serve -= dt;
      else {
        ball.vy += 380 * dt; ball.x += ball.vx * dt; ball.y += ball.vy * dt;
        if (ball.x < 12 || ball.x > 708) { ball.vx *= -1; ball.x = clamp(ball.x, 12, 708); }
        if (ball.y < 12) { ball.y = 12; ball.vy = Math.abs(ball.vy); }
        if (Math.abs(ball.x - 360) < 14 && ball.y > 220) { ball.vx = ball.x < 360 ? -Math.abs(ball.vx) : Math.abs(ball.vx); ball.x = ball.x < 360 ? 345 : 375; }
        if (ball.y > 340) {
          if (ball.x < 360) { right++; notice = 'Ponto dos bots: a bola tocou seu lado.'; } else { left++; notice = 'Ponto da sua dupla!'; }
          if (left >= 7 || right >= 7) return finish(left >= 7 ? 'Sua dupla venceu!' : 'Os bots venceram!');
          resetBall(ball.x < 360 ? 1 : 0);
        }
        for (const b of bots) {
          const lo = b.team ? 390 : 185, hi = b.team ? 675 : 330;
          b.x += clamp(clamp(ball.x + b.offset, lo, hi) - b.x, -95 * dt, 95 * dt);
          if (Math.hypot(ball.x - b.x, ball.y - 285) < 36 && ball.vy > 0) { ball.vy = -245; ball.vx = b.team ? -160 : 140; }
        }
        if (release) { if (reach(ball, me.x, me.y)) { ball.vy = -210 - charge * 130; ball.vx = 130 + charge * 180; notice = charge > .45 ? 'Batida carregada!' : 'Toque leve para sua dupla.'; } else notice = 'A bola estava fora de alcance.'; release = false; charge = 0; }
      }
      release = false;
      ui.setHud(`${left} × ${right}`);
    }
    function draw(t) {
      drawCourt(c, t);
      for (const b of bots) volleyPingo(c, t, b.x, 320, b.name, b.look);
      volleyPingo(c, t, me.x, me.y, name, look, { me: true, sy: landing > 0 ? .87 : me.vy < -80 ? 1.08 : 1 });
      drawBall(c, ball, t);
      if (reach(ball, me.x, me.y)) { c.strokeStyle = '#ffd34d'; c.lineWidth = 3; c.beginPath(); c.arc(ball.x, ball.y, 24, 0, TAU); c.stroke(); }
      if (charge > 0) { c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(me.x - 24, me.y - 100, 48, 6); c.fillStyle = '#ffd34d'; c.fillRect(me.x - 24, me.y - 100, 48 * charge, 6); }
      c.font = '800 14px Nunito, sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,.9)'; c.fillText(notice, W / 2, 24);
    }
    const loop = now => { if (done) return; const dt = last ? Math.min((now - last) / 1000, .04) : 0; last = now; update(dt); if (!done) draw(now / 1000); if (!done) raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop); window.__pingoPlay = { get ball() { return ball; }, me, bots, finish };
  });
}

/* ───────── Jardim de Vagalumes ───────── */
const STARS = Array.from({ length: 50 }, (_, i) => ({ x: (i * 97.3) % W, y: (i * 53.7) % 160, r: .6 + (i % 3) * .45, p: i * 1.7 }));
const TUFTS = Array.from({ length: 70 }, (_, i) => ({ x: (i * 131.9) % W, y: 100 + (i * 71.3) % 290, h: 7 + (i % 4) * 3 }));
function drawGardenScene(c, t) {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#141c58'); g.addColorStop(.5, '#1a3a6c'); g.addColorStop(1, '#17504f');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (const s of STARS) { c.globalAlpha = .35 + .35 * Math.sin(t * 1.4 + s.p); c.fillStyle = '#dfe7ff'; c.beginPath(); c.arc(s.x, s.y, s.r, 0, TAU); c.fill(); }
  c.globalAlpha = 1;
  c.fillStyle = '#f4f1d0'; c.beginPath(); c.arc(640, 56, 20, 0, TAU); c.fill(); c.fillStyle = '#1a2564'; c.beginPath(); c.arc(649, 50, 18, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(120,230,170,.25)'; c.lineWidth = 2; c.lineCap = 'round';
  for (const u of TUFTS) { c.beginPath(); c.moveTo(u.x, u.y); c.lineTo(u.x - 3, u.y - u.h); c.moveTo(u.x, u.y); c.lineTo(u.x + 3, u.y - u.h * .8); c.stroke(); }
  // corredor de vento
  const w = c.createLinearGradient(280, 0, 440, 0); w.addColorStop(0, 'rgba(180,220,255,0)'); w.addColorStop(.5, 'rgba(180,220,255,.12)'); w.addColorStop(1, 'rgba(180,220,255,0)');
  c.fillStyle = w; c.fillRect(280, 0, 160, H);
  c.strokeStyle = 'rgba(210,235,255,.28)'; c.lineWidth = 2;
  for (let i = 0; i < 9; i++) { const y = (i * 47 + 20) % H, x = 290 + ((t * 70 + i * 41) % 120); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 28, y); c.stroke(); }
  c.font = '700 12px Nunito, sans-serif'; c.fillStyle = 'rgba(210,235,255,.6)'; c.textAlign = 'center'; c.fillText('vento →', 360, 392);
}
function drawFlower(c, f, t) {
  c.save(); c.translate(f.x, f.y);
  c.strokeStyle = '#2f9a68'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 10); c.quadraticCurveTo(6, 28, 0, 46); c.stroke();
  c.fillStyle = '#2f9a68'; c.beginPath(); c.ellipse(9, 30, 9, 4, -.5, 0, TAU); c.fill();
  if (f.on) { const g = c.createRadialGradient(0, 0, 4, 0, 0, 64); g.addColorStop(0, 'rgba(255,226,120,.7)'); g.addColorStop(1, 'rgba(255,226,120,0)'); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(-64, -64, 128, 128); c.globalCompositeOperation = 'source-over'; }
  for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + (f.on ? t * .3 : 0); c.fillStyle = f.on ? '#ffe27a' : '#7d79a8'; c.beginPath(); c.ellipse(Math.cos(a) * 12, Math.sin(a) * 12, 11, 6, a, 0, TAU); c.fill(); }
  c.fillStyle = f.on ? '#fff6c0' : '#55507f'; c.beginPath(); c.arc(0, 0, 7, 0, TAU); c.fill();
  c.restore();
}
function drawBug(c, b, t, i) {
  const r = 12 + Math.sin(t * 5 + i) * 3;
  c.save(); c.globalCompositeOperation = 'lighter';
  const g = c.createRadialGradient(b.x, b.y, 1, b.x, b.y, r); g.addColorStop(0, 'rgba(255,250,170,.95)'); g.addColorStop(1, 'rgba(255,230,90,0)');
  c.fillStyle = g; c.beginPath(); c.arc(b.x, b.y, r, 0, TAU); c.fill(); c.restore();
  c.fillStyle = '#fffbd0'; c.beginPath(); c.arc(b.x, b.y, 2.6, 0, TAU); c.fill();
}

async function gReq(path, body) {
  const r = await fetch('/api/pingo-life/garden/' + path, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || 'Falha de conexão.'), { status: r.status });
  return data;
}
async function gRetry(path, body) { let err; for (let i = 0; i < 3; i++) { try { return await gReq(path, body); } catch (e) { err = e; if (e.status && e.status < 500) break; await sleep(300); } } throw err; }
const userKey = () => { try { return window.parent?.App?.getState?.()?.currentUser?.id ?? 'local'; } catch { return 'local'; } };

export function playGarden(host, home, { refresh } = {}) {
  return new Promise(resolve => {
    const ui = shell(host, 'Jardim de Vagalumes', 'Setas ou WASD para andar · E ou Espaço acende e apaga a luz. Com a luz acesa os vagalumes te seguem; apague perto das flores.');
    const { c } = ui, look = lookOf(home);
    const pending = 'pingo2-garden-pending-' + userKey();
    let done = false, raf = 0, last = 0, tickT = 0, busy = false, game = null, light = true, target = null, secondsLeft = 60, confirmed = false;
    let flowers = [], bugs = [], player = { x: 150, y: 300 }; const disp = { x: 150, y: 300 }; const keys = new Set();
    const map = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down' };
    const toggleLight = () => { light = !light; };
    const kd = e => { if (e.target instanceof Element && e.target.closest('button,input')) return; if (map[e.key]) { e.preventDefault(); keys.add(map[e.key]); target = null; } else if ([' ', 'e', 'Enter'].includes(e.key)) { e.preventDefault(); if (!e.repeat) toggleLight(); } };
    const ku = e => keys.delete(map[e.key]);
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    ui.cv.addEventListener('pointerdown', e => { ui.cv.setPointerCapture?.(e.pointerId); target = ui.pointer(e); });
    ui.cv.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') target = ui.pointer(e); });
    for (const ev of ['pointerup', 'pointercancel']) ui.cv.addEventListener(ev, () => { target = null; });
    const lightBtn = ui.padBtn('Luz', toggleLight, null, 'Acender ou apagar a luz');
    const cleanup = () => { done = true; cancelAnimationFrame(raf); removeEventListener('keydown', kd); removeEventListener('keyup', ku); };
    const close = () => { cleanup(); ui.destroy(); resolve(); };
    ui.root.querySelector('[data-x]').addEventListener('click', close);
    ui.onMsg(e => { const a = e.target.closest('[data-act]')?.dataset.act; if (a === 'back') close(); else if (a === 'again') { cleanup(); ui.destroy(); resolve({ again: true }); } else if (a === 'retry') redeem(); });
    const input = () => {
      let dx = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0), dy = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
      if (target) { dx = Math.abs(target.x - disp.x) > 12 ? Math.sign(target.x - disp.x) : 0; dy = Math.abs(target.y - disp.y) > 12 ? Math.sign(target.y - disp.y) : 0; }
      return { dx, dy, light };
    };
    async function redeem() {
      ui.say(resultCard('Confirmando…', '<p class="muted">O servidor está conferindo as flores.</p>', ''));
      try {
        const r = await gRetry('finish', { gameId: game.gameId });
        try { sessionStorage.removeItem(pending); } catch { /* sem storage */ }
        await refresh?.();
        ui.say(resultCard('Jardim aceso!', `<p class="big">+${r.reward}<small> moedas</small></p><p class="muted" style="font-size:12px">${r.reward ? 'Recompensa confirmada.' : 'Limite diário de 30 moedas do Jardim atingido.'} O limite zera à meia-noite (UTC).</p>`, btn('again', 'Jogar de novo', 'primary') + btn('back', 'Voltar')));
      } catch (e) { ui.say(resultCard('Resultado pendente', `<p class="muted">${esc(e.message)}</p>`, btn('retry', 'Tentar receber de novo', 'primary') + btn('back', 'Voltar'))); }
    }
    function win() { if (done) return; cleanup(); confirmed = true; try { sessionStorage.setItem(pending, game.gameId); } catch { /* sem storage */ } redeem(); }
    function lose(text) { if (done) return; cleanup(); ui.say(resultCard(text, '<p class="muted">As três flores precisam acender antes do amanhecer.</p>', btn('again', 'Tentar de novo', 'primary') + btn('back', 'Voltar'))); }
    async function tick() {
      if (busy || done || !game) return; busy = true;
      try {
        const r = await gReq('tick', { gameId: game.gameId, input: input() });
        if (done) return;
        player = r.state.player; flowers = r.state.flowers; bugs = r.state.bugs; secondsLeft = r.secondsLeft;
        if (r.mask === 7) win(); else if (secondsLeft <= 0) lose('Amanheceu!');
      } catch (e) {
        if (e.status === 429) return;
        if (e.status === 409) { lose('Amanheceu!'); return; }
        ui.setHud('sem conexão');
      } finally { busy = false; }
    }
    function draw(t, dt) {
      disp.x += (player.x - disp.x) * Math.min(1, dt * 14); disp.y += (player.y - disp.y) * Math.min(1, dt * 14);
      drawGardenScene(c, t);
      for (const f of flowers) drawFlower(c, f, t);
      drawPingo(c, { x: disp.x, y: disp.y + 16, s: .52, mood: 'calm', ...look, glow: .8, t });
      if (light) {
        c.save(); c.globalCompositeOperation = 'lighter';
        const g = c.createRadialGradient(disp.x, disp.y - 36, 4, disp.x, disp.y - 36, 58); g.addColorStop(0, 'rgba(255,230,120,.42)'); g.addColorStop(1, 'rgba(255,230,120,0)');
        c.fillStyle = g; c.fillRect(disp.x - 60, disp.y - 96, 120, 120); c.restore();
      }
      bugs.forEach((b, i) => drawBug(c, b, t, i));
      ui.setHud(`Flores ${flowers.filter(f => f.on).length}/3 · ${Math.max(0, secondsLeft)} s`);
      lightBtn.classList.toggle('on', light); { const lt = light ? 'Luz acesa' : 'Luz apagada'; if (lightBtn._t !== lt) { lightBtn._t = lt; lightBtn.textContent = lt; } }
    }
    const loop = now => { if (done) return; const dt = last ? Math.min((now - last) / 1000, .05) : 0; last = now; tickT += dt; if (tickT >= .2) { tickT = 0; tick(); } draw(now / 1000, dt); if (!done) raf = requestAnimationFrame(loop); };
    ui.say(resultCard('Preparando o jardim…', '', ''));
    gReq('start', {}).then(g => {
      game = g; flowers = g.state.flowers; bugs = g.state.bugs; player = g.state.player; disp.x = player.x; disp.y = player.y; secondsLeft = g.secondsLeft ?? 60;
      ui.hideMsg(); raf = requestAnimationFrame(loop);
    }).catch(e => ui.say(resultCard('Ops!', `<p class="muted">${esc(e.message)}</p>`, btn('back', 'Voltar', 'primary'))));
    window.__pingoPlay = { get flowers() { return flowers; }, get bugs() { return bugs; }, get player() { return player; }, get confirmed() { return confirmed; } };
  });
}

/* ───────── Vôlei em dupla (sala privada, Socket.IO) ───────── */
export function playCoop(host, home) {
  return new Promise(resolve => {
    const ui = shell(host, 'Vôlei em dupla', 'Setas ou A D para andar · W ou Espaço pula · segure E e solte para bater. Dois jogadores contra dois bots; sem moedas.');
    const { c } = ui, io = window.parent?.io, myLook = lookOf(home);
    let myId = null; try { myId = window.parent?.App?.getState?.()?.currentUser?.id ?? null; } catch { /* sem pai */ }
    let socket = null, state = null, phase = '', dir = 0, timer = 0, raf = 0, closed = false, note = '';
    const botLook = [tinted('#ff8fa3'), tinted('#ffcf5a')];
    const lookFor = p => (p.id === myId ? myLook : lookFromRoom(p.room));
    const cleanup = () => { if (closed) return; closed = true; clearInterval(timer); cancelAnimationFrame(raf); removeEventListener('keydown', kd); removeEventListener('keyup', ku); const sk = socket; try { if (sk?.connected) { sk.emit('room:leave', () => sk.disconnect()); setTimeout(() => sk.disconnect(), 500); } else sk?.disconnect(); } catch { /* já caiu */ } };
    const close = () => { cleanup(); ui.destroy(); resolve(); };
    ui.root.querySelector('[data-x]').addEventListener('click', close);
    if (typeof io !== 'function') { ui.say(resultCard('Sala indisponível', '<p class="muted">Não consegui abrir a conexão da sala. Recarregue o WifiCord e tente de novo.</p>', btn('back', 'Voltar', 'primary'))); ui.onMsg(close); return; }
    socket = io('/pingo-volei', { transports: ['websocket', 'polling'], reconnection: true });
    const ack = (event, data) => new Promise((res, rej) => {
      const done = v => (v?.error ? rej(new Error(v.error)) : res(v));
      const cb = (err, v) => (err ? rej(new Error('Sem resposta da sala.')) : done(v));
      if (['room:create', 'room:ready', 'room:leave'].includes(event)) socket.timeout(5000).emit(event, cb); else socket.timeout(5000).emit(event, data, cb);
    });
    const send = (extra = {}) => { if (socket.connected) socket.emit('game:input', { dir, ...extra }); };
    const tellErr = e => { note = e.message; paintLobby(); };
    function paintLobby() {
      if (!state) {
        ui.say(`<div class="result coop"><h3>Vôlei em dupla</h3><p class="muted">Crie uma sala e mande o código para o parceiro. Os dois marcam pronto e a partida começa.</p>
          ${note ? `<p class="warn">${esc(note)}</p>` : ''}<div class="row">${btn('create', 'Criar sala', 'primary')}</div>
          <div class="row"><input id="coop-code" maxlength="10" autocomplete="off" placeholder="Código da sala" aria-label="Código da sala">${btn('join', 'Entrar')}</div><div class="row">${btn('back', 'Voltar')}</div></div>`);
        return;
      }
      const rows = state.players.map(p => `<div class="coop-player"><canvas width="96" height="96" data-who="${esc(p.id)}"></canvas><span><b>${esc(p.name)}</b><small>${p.online ? (p.ready ? 'pronto' : 'aguardando') : 'desconectado'}</small></span></div>`).join('');
      const over = ['finished', 'abandoned'].includes(state.status);
      ui.say(`<div class="result coop"><h3>${over ? esc(state.reason) : 'Sala ' + esc(state.code)}</h3>
        ${over ? `<p class="big">${state.score[0]}<small> × ${state.score[1]}</small></p>` : '<p class="muted">Código da sala: passe para o parceiro entrar.</p>'}
        <div class="coop-players">${rows}<div class="coop-player foes"><span><b>Adversários</b><small>Nino e Nina (bots)</small></span></div></div>
        ${note ? `<p class="warn">${esc(note)}</p>` : ''}<div class="row">${btn('ready', over ? 'Pedir revanche' : 'Estou pronto', 'primary')}${btn('leave', 'Sair da sala')}</div></div>`);
      for (const cv of ui.root.querySelectorAll('canvas[data-who]')) {
        const p = state.players.find(q => String(q.id) === cv.dataset.who); if (!p) continue;
        const x = cv.getContext('2d'); drawPingo(x, { x: 48, y: 88, s: .6, mood: 'calm', ...lookFor(p), glow: .6 });
      }
    }
    ui.onMsg(async e => {
      const a = e.target.closest('[data-act]')?.dataset.act; if (!a) return; note = '';
      try {
        if (a === 'back') return close();
        if (a === 'create') await ack('room:create');
        else if (a === 'join') await ack('room:join', { code: ui.root.querySelector('#coop-code')?.value || '' });
        else if (a === 'ready') await ack('room:ready');
        else if (a === 'leave') { try { await ack('room:leave'); } catch { /* sair sempre funciona */ } state = null; phase = ''; paintLobby(); }
      } catch (err) { tellErr(err); }
    });
    socket.on('room:state', v => {
      state = v; const playing = ['playing', 'paused'].includes(v.status);
      if (playing) { if (phase !== 'game') { phase = 'game'; ui.hideMsg(); } } else if (phase !== v.status || !ui.root.querySelector('[data-who]')) { phase = v.status; paintLobby(); } else paintLobby();
      ui.setHud(playing ? `${v.score[0]} × ${v.score[1]}` : ''); ui.pad.style.display = playing ? '' : 'none';
    });
    socket.on('connect_error', e => { note = 'Conexão: ' + e.message; if (!state) paintLobby(); });
    socket.on('disconnect', () => { ui.setHud('reconectando…'); });
    socket.on('connect', () => { ui.setHud(''); if (state?.code) ack('room:join', { code: state.code }).catch(tellErr); });
    const map = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 };
    const kd = e => {
      if (phase !== 'game' || (e.target instanceof Element && e.target.closest('button,input'))) return;
      if (map[e.key]) { e.preventDefault(); dir = map[e.key]; send(); }
      else if (['ArrowUp', 'w', ' '].includes(e.key)) { e.preventDefault(); if (!e.repeat) send({ jump: true }); }
      else if (e.key === 'e') { e.preventDefault(); if (!e.repeat) send({ hit: 'down' }); }
    };
    const ku = e => { if (map[e.key]) { dir = 0; send(); } else if (e.key === 'e') send({ hit: 'up' }); };
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    ui.padBtn('◀', () => { dir = -1; send(); }, () => { dir = 0; send(); }, 'Esquerda'); ui.padBtn('▶', () => { dir = 1; send(); }, () => { dir = 0; send(); }, 'Direita');
    ui.padBtn('Pular', () => send({ jump: true }), null); ui.padBtn('Toque', () => send({ hit: 'down' }), () => send({ hit: 'up' }), 'Segure e solte para bater');
    timer = setInterval(() => { if (phase === 'game') send(); }, 100);
    const loop = now => {
      if (closed) return; const t = now / 1000;
      if (phase === 'game' && state) {
        drawCourt(c, t);
        state.bots.forEach((b, i) => volleyPingo(c, t, b.x, 320, b.name.replace(' (bot)', ''), botLook[i % 2]));
        for (const p of state.players) volleyPingo(c, t, p.x, p.y, p.name, lookFor(p), { me: p.id === myId });
        if (state.ball) drawBall(c, state.ball, t);
        c.font = '800 14px Nunito, sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,.9)'; c.fillText(state.status === 'paused' ? 'Pausado: esperando o parceiro voltar…' : state.reason, W / 2, 24);
      } else { c.fillStyle = '#141a4a'; c.fillRect(0, 0, W, H); }
      raf = requestAnimationFrame(loop);
    };
    ui.pad.style.display = 'none'; raf = requestAnimationFrame(loop); paintLobby();
    window.__pingoPlay = { get state() { return state; } };
  });
}
