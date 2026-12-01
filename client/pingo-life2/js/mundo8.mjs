// Mundo do Pingo · lote 8: o arsenal no navegador. Golpes de curta distância (arco), estocadas de média distância,
// projéteis de longa distância e oito poderes com animação própria (tecla I). O servidor confere arma, recarga e dano.
import { WEAPONS, POWERS, weaponItem, KIND_NAME, TIER_COL } from '../shared/world-x.mjs?v=20261201-mobile9';

const TAU = Math.PI * 2;
export function createArms(env) {
  const { P, TS, WM, emit, toast, float, sfx, esc, modalOpen, modalClose, itemImg, getInv } = env;
  let eq = ''; try { eq = localStorage.getItem('pingo-arma') || ''; } catch { /* sem armazenamento */ }
  let lastAtk = 0; const pwAt = {}, shots = [], fx = [];
  const own = id => (getInv()[weaponItem(id)] || 0) > 0;
  const cur = () => (eq && WEAPONS[eq] && own(eq) ? WEAPONS[eq] : null);
  const foes = () => { const o = []; for (const [id, st] of env.aniNow) { const a = WM.ANI_SPAWNS[id], def = WM.ANI[a.sp]; if (WM.FOE[def.id] && def.kind === 'hos') o.push({ a, st, def, x: (st.x + .5) * TS, y: (st.y + .5) * TS - 4 }); } return o; };
  function nearest(range) { let best = null; for (const f of foes()) { const d = Math.hypot(f.x - P.x, f.y - (P.y - 8)); const facing = Math.sign(f.x - P.x) === (P.f || 1) ? 0 : 14; if (d <= range && (!best || d + facing < best.d)) best = { ...f, d: d + facing }; } return best; }
  async function hit(f, w) {
    try {
      const r = await emit('foe:hit', { id: f.a.id, tool: '', weapon: w.id }); if (r.slow) return;
      float(`-${r.dmg}${r.crit ? '!' : ''}`, f.x, f.y - 12, r.crit ? '#ffd34d' : w.fx); burst(f.x, f.y, w.fx, r.crit ? 14 : 7); sfx.pop?.();
      if (r.dead) { env.afterGain(r); sfx.coin?.(); burst(f.x, f.y, '#ffe36e', 26); toast(`Você derrotou ${r.name}!${Object.keys(r.got || {}).length ? ' Achou ' + Object.entries(r.got).map(([k, n]) => `${n}× ${WM.ITEMS[k]?.[0] || k}`).join(', ') + '.' : ''}`); }
    } catch (e) { toast(e.message, true); }
  }
  // ataque com a arma equipada (tecla R ou botão ⚔). Devolve false se não há arma do arsenal: aí vale o ataque antigo.
  function attack() {
    const w = cur(); if (!w) return false; const t = performance.now(); if (t - lastAtk < w.cd * .9) return true; lastAtk = t;
    const f = nearest(w.range + (w.kind === 'longa' ? 0 : 10)); if (f) P.f = f.x >= P.x ? 1 : -1;
    const now = t / 1000, ox = P.x + (P.f || 1) * 6, oy = P.y - 12;
    if (w.kind === 'longa') { const tx = f ? f.x : P.x + (P.f || 1) * w.range, ty = f ? f.y : oy, d = Math.hypot(tx - ox, ty - oy) || 1; shots.push({ x: ox, y: oy, vx: (tx - ox) / d * 330, vy: (ty - oy) / d * 330, left: d, f, w, t0: now }); sfx.tap?.(); }
    else { fx.push({ k: w.kind === 'curta' ? 'arc' : 'thrust', x: P.x, y: P.y - 10, f: P.f || 1, t0: now, life: .22, col: w.fx, r: w.range }); sfx.tap?.(); if (f) hit(f, w); }
    return true;
  }
  // poder especial (tecla I)
  async function power() {
    const w = cur(); if (!w) { toast('Equipe uma arma do arsenal (botão da espada, ao lado) para usar poderes.'); return; } if (!w.power) { toast(`${w.name} não tem poder especial.`); return; }
    const pw = POWERS[w.power], t = performance.now(), last = pwAt[w.id] ?? -1e9; if (t - last < pw.cd) { toast(`${pw.name} recarregando: ${Math.ceil((pw.cd - (t - last)) / 1000)} s`); return; }
    const all = foes().filter(f => Math.hypot(f.x - P.x, f.y - P.y) <= pw.r).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y)).slice(0, pw.max);
    pwAt[w.id] = t; const now = t / 1000; powerFx(w, pw, all, now); sfx.coin?.(); env.flash?.(w.fx);
    if (!all.length) return;
    try { const r = await emit('foe:power', { weapon: w.id, ids: all.map(f => f.a.id) }); env.afterGain(r);
      for (const h of r.hits) { const f = all.find(q => q.a.id === h.id); if (!f) continue; float(`-${h.dmg}`, f.x, f.y - 14, w.fx); if (h.dead) burst(f.x, f.y, '#ffe36e', 22); }
      if (r.kills) toast(`${pw.name}! ${r.kills > 1 ? r.kills + ' inimigos derrotados' : 'Inimigo derrotado'}.`);
    } catch (e) { toast(e.message, true); }
  }
  function burst(x, y, col, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 30 + Math.random() * 70; fx.push({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, t0: performance.now() / 1000, life: .35 + Math.random() * .3, col }); } }
  function powerFx(w, pw, tg, now) {
    const c = w.fx, base = { t0: now, col: c, x: P.x, y: P.y - 8, r: pw.r, f: P.f || 1 };
    if (w.power === 'corte') fx.push({ ...base, k: 'spin', life: .55 });
    else if (w.power === 'terremoto') { fx.push({ ...base, k: 'quake', life: .8, col: '#c8a070' }); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; fx.push({ k: 'rock', x: P.x + Math.cos(a) * 30, y: P.y + Math.sin(a) * 16, vx: Math.cos(a) * 80, vy: -60 - Math.random() * 40, t0: now, life: .7, col: '#8a6a4a' }); } }
    else if (w.power === 'chamas') for (let i = 0; i < 46; i++) { const a = (Math.random() - .5) * 1.1 + (base.f > 0 ? 0 : Math.PI), v = 90 + Math.random() * 120; fx.push({ k: 'flame', x: P.x + base.f * 10, y: P.y - 12, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .6, t0: now + Math.random() * .25, life: .6, col: Math.random() < .5 ? '#ffb13b' : c }); }
    else if (w.power === 'fantasmas') for (let i = 0; i < 3; i++) fx.push({ k: 'ghost', x: P.x, y: P.y - 20, t0: now + i * .12, life: 1.4, col: c, tgt: tg[i % Math.max(1, tg.length)] || null, a: i / 3 * TAU });
    else if (w.power === 'meteoro') { const pts = tg.length ? tg : [{ x: P.x + base.f * 50, y: P.y }]; for (let i = 0; i < 12; i++) { const q = pts[i % pts.length]; fx.push({ k: 'meteor', x: q.x + (Math.random() - .5) * 40, y: q.y + (Math.random() - .5) * 24, t0: now + i * .07, life: .7, col: i % 2 ? c : '#ffffff' }); } }
    else if (w.power === 'onda') fx.push({ ...base, k: 'wave', life: .9, col: '#6ae8ff' });
    else if (w.power === 'gelo') { fx.push({ ...base, k: 'nova', life: .7, col: '#bfefff' }); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; fx.push({ k: 'shard', x: P.x, y: P.y - 8, vx: Math.cos(a) * 160, vy: Math.sin(a) * 100, t0: now, life: .55, col: '#e0faff' }); } }
    else if (w.power === 'raio') { let px = P.x, py = P.y - 30; for (const q of tg.length ? tg : [{ x: P.x + base.f * 70, y: P.y - 6 }]) { fx.push({ k: 'bolt', x: px, y: py, x2: q.x, y2: q.y, t0: now, life: .35, col: '#fff7a0' }); px = q.x; py = q.y; } fx.push({ ...base, k: 'nova', life: .3, col: '#fff7a0', r: 40 }); }
  }
  // desenho: projéteis e efeitos entram na fila do mundo (ordem por profundidade)
  function entities(list, vis, now) {
    for (let i = shots.length - 1; i >= 0; i--) { const s = shots[i], dt = Math.min(.05, now - (s.t || now)); s.t = now; const step = Math.hypot(s.vx, s.vy) * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.left -= step;
      if (s.left <= 0 || now - s.t0 > 2) { shots.splice(i, 1); if (s.f) hit(s.f, s.w); else burst(s.x, s.y, s.w.fx, 5); continue; }
      list.push({ y: s.y + 12, fn: c => drawShot(c, s, now) }); }
    for (let i = fx.length - 1; i >= 0; i--) { const e = fx[i], a = (now - e.t0) / e.life; if (a > 1) { fx.splice(i, 1); continue; } if (a < 0) continue; list.push({ y: e.k === 'quake' || e.k === 'wave' || e.k === 'nova' ? e.y - 30 : e.y + 30, fn: c => drawFx(c, e, a, now) }); }
  }
  function drawShot(c, s, now) {
    const k = s.w.proj || 'orbe', a = Math.atan2(s.vy, s.vx); c.save(); c.translate(Math.round(s.x), Math.round(s.y)); c.rotate(a); const col = s.w.fx;
    if (k === 'flecha' || k === 'virote' || k === 'arpao') { c.fillStyle = '#5e3d22'; c.fillRect(-9, -1, 12, 2); c.fillStyle = k === 'arpao' ? '#6ac0e8' : '#d8dce8'; c.fillRect(3, -2, 4, 4); c.fillStyle = col; c.fillRect(-11, -2, 3, 1); c.fillRect(-11, 1, 3, 1); }
    else if (k === 'pedra' || k === 'bala') { c.fillStyle = '#171433'; c.fillRect(-3, -3, 6, 6); c.fillStyle = col; c.fillRect(-2, -2, 4, 4); }
    else if (k === 'raio') { c.fillStyle = '#fff7a0'; for (let i = 0; i < 5; i++) c.fillRect(-10 + i * 4, (i % 2 ? -2 : 1), 4, 2); }
    else { const pul = 1 + Math.sin(now * 20) * .25; c.globalAlpha = .45; c.fillStyle = col; c.fillRect(-6 * pul, -6 * pul, 12 * pul, 12 * pul); c.globalAlpha = 1; c.fillStyle = k === 'gelo' ? '#ffffff' : k === 'estrela' ? '#ffffff' : col; c.fillRect(-3, -3, 6, 6); c.fillStyle = '#ffffff'; c.fillRect(-1, -2, 2, 2); }
    c.restore();
    if (s.w.proj === 'fogo' || s.w.proj === 'estrela' || s.w.proj === 'orbe' || s.w.proj === 'gelo') { c.globalAlpha = .5; c.fillStyle = s.w.fx; c.fillRect(Math.round(s.x - s.vx * .02), Math.round(s.y - s.vy * .02), 3, 3); c.fillRect(Math.round(s.x - s.vx * .04), Math.round(s.y - s.vy * .04), 2, 2); c.globalAlpha = 1; }
  }
  function ring(c, x, y, r, col, w = 2, sq = .55) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.ellipse(x, y, Math.max(.1, r), Math.max(.1, r * sq), 0, 0, TAU); c.stroke(); }
  function drawFx(c, e, a, now) {
    c.save(); c.globalAlpha = Math.max(0, 1 - a * a);
    switch (e.k) {
      case 'arc': { const R = e.r * .9; c.strokeStyle = e.col; c.lineWidth = 4; c.beginPath(); const s0 = e.f > 0 ? -1.3 : Math.PI - 1.3 + 2.6 * 0; c.arc(e.x, e.y, R * (.6 + a * .4), e.f > 0 ? -1.2 + a * .4 : Math.PI + 1.2 - a * .4 - 2.4, e.f > 0 ? 1.0 + a * .4 : Math.PI + 1.0 - a * .4 + .2); c.stroke(); c.strokeStyle = '#ffffff'; c.lineWidth = 1; c.stroke(); void s0; break; }
      case 'thrust': { const L = e.r * (.3 + a * .7); c.fillStyle = e.col; c.fillRect(e.f > 0 ? e.x : e.x - L, e.y - 1, L, 3); c.fillStyle = '#ffffff'; c.fillRect(e.f > 0 ? e.x + L - 6 : e.x - L, e.y - 2, 6, 5); break; }
      case 'spark': { const t = a * e.life; c.fillStyle = e.col; c.fillRect(Math.round(e.x + e.vx * t), Math.round(e.y + e.vy * t + 60 * t * t), 2, 2); break; }
      case 'rock': { const t = a * e.life; c.fillStyle = e.col; c.fillRect(Math.round(e.x + e.vx * t), Math.round(e.y + e.vy * t + 200 * t * t), 4, 3); break; }
      case 'spin': for (let i = 0; i < 6; i++) { const an = now * 18 + i / 6 * TAU, r = e.r * (.4 + a * .6); c.fillStyle = e.col; c.fillRect(Math.round(P.x + Math.cos(an) * r) - 3, Math.round(P.y - 8 + Math.sin(an) * r * .55) - 1, 7, 3); c.fillStyle = '#fff'; c.fillRect(Math.round(P.x + Math.cos(an) * r), Math.round(P.y - 8 + Math.sin(an) * r * .55), 2, 1); } ring(c, P.x, P.y - 2, e.r * a, e.col, 2); break;
      case 'quake': for (let k = 0; k < 3; k++) ring(c, e.x, e.y + 8, e.r * Math.min(1, a * 1.4 - k * .2), k % 2 ? '#8a6a4a' : e.col, 3); break;
      case 'wave': { const R = e.r * a; ring(c, e.x, e.y + 6, R, '#6ae8ff', 5); ring(c, e.x, e.y + 6, R * .8, '#ffffff', 2); for (let i = 0; i < 24; i++) { const an = i / 24 * TAU; c.fillStyle = '#bfefff'; c.fillRect(Math.round(e.x + Math.cos(an) * R), Math.round(e.y + 6 + Math.sin(an) * R * .55) - 3, 2, 3); } break; }
      case 'nova': { ring(c, e.x, e.y + 4, e.r * a, e.col, 3); c.globalAlpha *= .25; c.fillStyle = e.col; c.beginPath(); c.ellipse(e.x, e.y + 4, Math.max(.1, e.r * a), Math.max(.1, e.r * a * .55), 0, 0, TAU); c.fill(); break; }
      case 'shard': { const t = a * e.life; c.fillStyle = e.col; c.fillRect(Math.round(e.x + e.vx * t), Math.round(e.y + e.vy * t), 3, 3); c.fillStyle = '#8bd8ff'; c.fillRect(Math.round(e.x + e.vx * t) + 1, Math.round(e.y + e.vy * t) + 1, 1, 1); break; }
      case 'flame': { const t = a * e.life, s = 2 + Math.round(a * 4); c.fillStyle = a < .4 ? '#fff7a0' : e.col; c.fillRect(Math.round(e.x + e.vx * t), Math.round(e.y + e.vy * t - 20 * t * t), s, s); break; }
      case 'ghost': { const tg = e.tgt, sx = P.x, sy = P.y - 20, tx = tg ? tg.x : sx + Math.cos(e.a) * 60, ty = tg ? tg.y : sy + Math.sin(e.a) * 30, k = Math.min(1, a * 1.3), x = sx + (tx - sx) * k + Math.sin(now * 9 + e.a) * 8 * (1 - k), y = sy + (ty - sy) * k - Math.sin(k * Math.PI) * 30; c.fillStyle = e.col; c.fillRect(Math.round(x) - 4, Math.round(y) - 5, 8, 9); c.fillStyle = '#ffffff'; c.fillRect(Math.round(x) - 2, Math.round(y) - 3, 2, 2); c.fillRect(Math.round(x) + 1, Math.round(y) - 3, 2, 2); c.globalAlpha *= .4; c.fillRect(Math.round(x) - 6, Math.round(y) + 4, 12, 3); break; }
      case 'meteor': { const fall = Math.min(1, a * 1.6), y0 = e.y - 120, y = y0 + (e.y - y0) * fall, x = e.x - 40 * (1 - fall); c.fillStyle = e.col; c.fillRect(Math.round(x) - 2, Math.round(y) - 2, 5, 5); c.globalAlpha *= .5; for (let i = 1; i < 5; i++) c.fillRect(Math.round(x - i * 6), Math.round(y - i * 10), 3, 3); if (fall >= 1) { c.globalAlpha = 1 - a; ring(c, e.x, e.y + 4, 14 + (a - .6) * 40, '#fff7a0', 2); } break; }
      case 'bolt': { c.strokeStyle = e.col; c.lineWidth = 2; c.beginPath(); c.moveTo(e.x, e.y); const n = 7; for (let i = 1; i < n; i++) { const k = i / n; c.lineTo(e.x + (e.x2 - e.x) * k + (Math.random() - .5) * 14, e.y + (e.y2 - e.y) * k + (Math.random() - .5) * 14); } c.lineTo(e.x2, e.y2); c.stroke(); c.strokeStyle = '#ffffff'; c.lineWidth = 1; c.stroke(); break; }
    }
    c.restore();
  }
  // HUD: arma equipada e recarga do poder (cantinho de baixo à esquerda)
  function hud(ctx, VW, VH) {
    const w = cur(); if (!w) return; const x = 6, y = VH - 92, pw = w.power && POWERS[w.power], left = pw ? Math.max(0, pw.cd - (performance.now() - (pwAt[w.id] ?? -1e9))) : 0;
    ctx.fillStyle = '#171433'; ctx.fillRect(x, y, 34, 22); ctx.fillStyle = TIER_COL[w.tier]; ctx.fillRect(x + 1, y + 1, 32, 20); ctx.fillStyle = '#262a63'; ctx.fillRect(x + 2, y + 2, 30, 18);
    ctx.fillStyle = w.fx; ctx.fillRect(x + 6, y + 9, 22, 3); ctx.fillStyle = '#fff'; ctx.fillRect(x + 24, y + 8, 4, 5);
    if (pw) { ctx.fillStyle = '#171433'; ctx.fillRect(x + 36, y + 6, 10, 10); ctx.fillStyle = left ? '#4a4f80' : w.fx; ctx.fillRect(x + 37, y + 7 + Math.round(8 * left / pw.cd), 8, 8 - Math.round(8 * left / pw.cd)); }
  }
  // o arsenal: escolher arma, ver o que dá para fabricar
  // ícone de pixel de cada arma (8×8): espada, lança, arco, cajado ou estilingue, na cor da arma
  const PIX = { curta: ['......##', '.....###', '....###.', '#..###..', '.####...', '..##....', '.#.#....', '#.......'], media: ['.......#', '......##', '.....##.', '....#...', '...#....', '..#.....', '.#......', '#.......'], arco: ['..##....', '.#..#...', '#....#..', '#.....##', '#.....##', '#....#..', '.#..#...', '..##....'], cajado: ['.....##.', '....####', '.....##.', '....#...', '...#....', '..#.....', '.#......', '#.......'] };
  const wIcon = w => { const g = w.kind === 'longa' ? (/fogo|gelo|raio|orbe/.test(w.proj || '') ? PIX.cajado : PIX.arco) : PIX[w.kind]; return `<svg viewBox="0 0 8 8" width="28" height="28" shape-rendering="crispEdges" aria-hidden="true">${g.map((r2, y) => [...r2].map((ch, x) => ch === '#' ? `<rect x="${x}" y="${y}" width="1" height="1" fill="${(x + y) % 5 === 0 ? '#ffffff' : w.fx}"/>` : '').join('')).join('')}</svg>`; };
  function open() {
    const inv = getInv(), list = Object.values(WEAPONS), mine = list.filter(w => own(w.id));
    const card = w => { const has = own(w.id), on = has && eq === w.id; return `<button class="w-wcard t${w.tier}${on ? ' on' : ''}${has ? '' : ' lock'}" data-arma="${w.id}" style="--wc:${w.fx}">${wIcon(w)}<b>${esc(w.name)}</b><small>${esc(KIND_NAME[w.kind])} · dano ${w.dmg} · alcance ${w.range}</small>${w.power ? `<i>✦ ${esc(POWERS[w.power].name)}</i>` : ''}<em>${has ? (on ? 'Equipada' : 'Equipar') : 'Fabrique na bancada'}</em></button>`; };
    const grp = k => list.filter(w => w.kind === k).map(card).join('');
    modalOpen(`<div class="w-arsenal"><h3>Arsenal</h3><p class="muted">Você tem ${mine.length} de ${list.length} armas. <b>R</b> ataca, <b>I</b> usa o poder (✦). Fabrique as armas na bancada (as lendárias pedem troféus de chefão).</p>
      ${['curta', 'media', 'longa'].map(k => `<p class="w-sub">${KIND_NAME[k]}</p><div class="w-wgrid">${grp(k)}</div>`).join('')}
      <div class="w-row">${eq ? '<button class="btn" data-arma="">Guardar a arma (voltar às ferramentas)</button>' : ''}<button class="btn" data-close>Fechar</button></div></div>`, 'arsenal');
    env.root.querySelector('[data-modal]').onclick = e => { const b = e.target.closest('[data-arma]'); if (!b) return; const id = b.dataset.arma; if (id && !own(id)) return toast('Fabrique essa arma na bancada primeiro.'); eq = id; try { localStorage.setItem('pingo-arma', id); } catch { /* sem armazenamento */ } sfx.pop?.(); if (id) toast(`${WEAPONS[id].name} equipada!`); open(); };
    void inv; void modalClose;
  }
  return { attack, power, entities, hud, open, cur };
}
