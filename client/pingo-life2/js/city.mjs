// Mundo do Pingo — Cidade Aurora no navegador: prédios, gente, empregos (minijogos), terrenos, veículos e carrinho de venda.
// O servidor decide tudo; aqui só se desenha e se conversa com ele. Recebe do world.mjs as ferramentas de que precisa (H).
import { JOB_NEED, BUILDINGS, BOSSES, PEDS, pedPos, LOTS, LOT, LOT_CROPS, FARM_NAMES, JOBS, jobOf, buildingOf, VEH, vehItem, payOf, lotSlot } from '../shared/city.mjs?v=20261201-mobile9';
import { buildingSprite, lightWindows, drawLotGround, drawCrop, drawVehicle, drawPool, inPool, drawSwim, spr } from './city-art.mjs?v=20261201-mobile9';
import { drawBoat } from './world-art-x.mjs?v=20261201-mobile9';
import { drawPixelPingo } from './pingo-pixel.mjs?v=20261118-pixel1';
import { drawText, drawTextCentered } from './pixel.mjs?v=20261118-pixel1';

export function createCity(H) {
  const { TS, RW, RH, emit, toast, float, sfx, esc, modalOpen, modalClose, itemImg, afterGain, getInv, getProf, now, P, MONEY, PRICE, ITEMS, WM, label } = H;
  const OX = (11 % 3) * RW, OY = Math.floor(11 / 3) * RH, abs = (x, y) => [(OX + x) * TS, (OY + y) * TS];
  let S = { lots: new Map(), mine: [], farm: { n: 0, lv: 0, name: FARM_NAMES[0], next: 10 }, work: { jobs: {}, total: 0, left: 14 }, veh: { eq: '', have: [] }, price: LOT.price[0] };
  let said = new Map(), ready = false;
  const money = n => `<span class="w-chip" style="--c:#e0a85c">${n} ${MONEY}</span>`;
  const apply = r => { if (!r) return; if (r.lots) { S.lots = new Map(r.lots.map(l => [l.lot, l])); } for (const k of ['mine', 'farm', 'work', 'veh', 'price']) if (r[k] !== undefined) S[k] = r[k]; };
  const inAurora = () => { const tx = Math.floor(P.x / TS), ty = Math.floor(P.y / TS); return tx >= OX && tx < OX + RW && ty >= OY && ty < OY + RH; };

  /* ───── ligação com o socket ───── */
  async function refresh() { try { const r = await emit('city:state', {}); apply(r); if (r.inv || r.prof) afterGain(r); ready = true; } catch { /* sem cidade agora */ } }
  function bindSocket(socket) {
    socket.on('lot:upd', l => { S.lots.set(l.lot, l); S.mine = [...S.lots.values()].filter(x => x.uid === H.me()).map(x => x.lot); });
    socket.on('p:veh', e => { if (e.id === H.me()) { S.veh = { ...S.veh, eq: e.veh }; } else H.setOtherVeh(e.id, e.veh); });
  }

  /* ───── veículos ───── */
  const vehDef = id => (id && VEH[id]) || null;
  // barcos: só andam (e só aceleram) na água; em terra o Pingo desce e anda a pé
  const onWater = (x, y) => { const tx = Math.floor(x / TS), ty = Math.floor(y / TS); if (tx < 0 || ty < 0 || tx >= WM.MW || ty >= WM.MH) return false; return !!WM.BOAT_WATER[H.world.g[ty * WM.MW + tx]]; };
  const speedMul = () => { const v = vehDef(S.veh.eq); if (!v) return 1; return v.kind === 'boat' ? (onWater(P.x, P.y) ? v.mul : 1) : v.mul || 1; };
  const boatSea = () => { const v = vehDef(S.veh.eq); return v?.kind === 'boat' ? v.sea || 1 : 0; };
  // onde o pingo senta em cada veículo: feet = altura dos pés; clip = altura da lataria (o que está abaixo fica escondido, ele vai "dentro")
  const SEAT = { scooter: { feet: 4 }, soap: { feet: 6 }, bike: { feet: 8 }, kart: { feet: 4, clip: 8 }, buggy: { feet: 5, clip: 11 }, moto: { feet: 7, clip: 11 }, car: { feet: 3, clip: 9 }, sport: { feet: 3, clip: 8 } };
  function drawRider(c, p, id, drawPing, now_) {
    const v = vehDef(id); if (!v) { drawPing(0, true); return; }
    const f = p.f || 1, spd = Math.min(1, p.spd || 0), tilt = p.tilt || 0;
    if (v.kind === 'boat') { if (onWater(p.x, p.y)) { const lift = drawBoat(c, v, p.x, p.y + 3, f, spd > .05, now_); drawPing(-lift + 3, true); drawBoat(c, v, p.x, p.y + 3, f, spd > .05, now_, 'front'); } else drawPing(0, true); return; }
    if (v.kind === 'cart') { drawPing(0, true); drawVehicle(c, v, p.x + f * 8, p.y, f, spd > .05, now_, id); return; }
    const bounce = spd > .05 ? Math.sin(now_ * 22) * .7 * spd : 0;
    c.save(); c.translate(Math.round(p.x), Math.round(p.y)); c.rotate(tilt * f); c.translate(-Math.round(p.x), -Math.round(p.y + bounce));
    const lift = drawVehicle(c, v, p.x, p.y, f, spd > .05, now_, id), st = SEAT[v.shape];
    if (st) {
      c.save(); if (st.clip) { c.beginPath(); c.rect(p.x - 60, p.y - 160, 120, 160 - st.clip); c.clip(); }
      drawPing(-st.feet + Math.sin(now_ * 22 + 1.2) * .5 * spd, true); c.restore();
    } else drawPing(-Math.min(lift, 12) + 3, true);
    c.restore();
  }

  /* ───── piscinas: retângulos vindos das casas ───── */
  let poolKey = '', pools = [];
  function poolList(houses) {
    const key = houses.map(h => h.id + ':' + h.level + ':' + (h.facade?.pool || 0)).join('|'); if (key === poolKey) return pools; poolKey = key; pools = [];
    for (const h of houses) { const st = h.facade?.pool; if (!st) continue; const r = WM.poolRect(h.plot, h.level, st); if (r) pools.push(r); } return pools;
  }
  const swimAt = (houses, x, y) => { for (const r of poolList(houses)) if (inPool(r, x, y)) return r; return null; };

  /* ───── desenho ───── */
  const nowMs = () => now();
  function ground(c, t, camX, camY, VW, VH) {
    for (let i = 0; i < LOTS.length; i++) { const l = LOTS[i], [px, py] = abs(l.x, l.y); if (px > camX + VW + 16 || px + 112 < camX || py > camY + VH + 16 || py + 96 < camY) continue; const s = S.lots.get(i); drawLotGround(c, px / TS, py / TS, s?.name || '', s?.uid === H.me(), t); }
    lotHighlight(c, t);
  }
  function entities(list, vis, t, houses) {
    const ms = nowMs();
    for (const b of BUILDINGS) {
      const [px, py] = abs(b.x, b.y), baseY = py + 5 * TS, sp = buildingSprite(b); if (!vis(px + 48, baseY, 70)) continue;
      list.push({ y: baseY, fn: c => { c.drawImage(sp, px, baseY - sp.height); } });
      list.push({ y: baseY + .1, fn: c => lightWindows(c, b, px, baseY - sp.height, H.night(), t) });
    }
    LOTS.forEach((l, i) => {
      const s = S.lots.get(i); if (!s || !s.plots.length) return; const [px, py] = abs(l.x, l.y); if (!vis(px + 48, py + 40, 60)) return;
      for (const p of s.plots) { const sl = lotSlot(i, p.slot), cd = LOT_CROPS[p.crop]; if (!cd) continue; const x = (OX + sl.x) * TS + 2, y = (OY + sl.y) * TS + 2, frac = Math.min(1, (ms - p.planted) / (cd.grow * 1000)); list.push({ y: y + 24, fn: c => drawCrop(c, x, y, cd.col, frac, frac >= 1, t, p.slot) }); }
    });
    for (const b of BOSSES) { const [x, y] = abs(b.x, b.y); if (!vis(x, y, 40)) continue; list.push({ y: y + 14, fn: c => { drawPixelPingo(c, Math.round(x + 8), Math.round(y + 15), b.look, { f: 1, t, mood: 'joy', seed: b.id.length, moving: false, phase: t }); label(c, b.name, x + 8, y - 30, '#ffe36e'); } }); }
    for (const p of PEDS) {
      const q = pedPos(p, ms), [x, y] = abs(q.x, q.y); if (!vis(x, y, 40)) continue; const moving = true;
      list.push({ y: y + 14, fn: c => { drawPixelPingo(c, Math.round(x), Math.round(y + 15 - Math.abs(Math.sin(t * 9 + p.off * 20)) * 2), p.look, { f: q.f, t, mood: 'calm', seed: p.id.length + p.route, moving, phase: t * 9 + p.off * 20 }); } });
    }
    for (const r of poolList(houses)) { const x = r.x * TS, y = r.y * TS; if (!vis(x + r.w * 8, y + r.h * 8, r.w * 10)) continue; list.push({ y: y + 1, fn: c => drawPool(c, r, t) }); }
  }

  /* ───── terreno sob o Pingo ─────
     Antes a escolha usava a distância até o centro de cada terreno a partir dos pés; como o corpo do
     Pingo aparece ~10px acima dos pés, ao subir de um terreno para o de cima o boneco já estava
     dentro do de cima mas os pés ainda contavam o de baixo, e o botão comprava o terreno errado.
     Agora vale o retângulo cercado em que o meio do corpo está (com 10px de folga fora da cerca);
     entre dois candidatos ganha o de menor distância até a borda, e o escolhido fica contornado. */
  let lotGap = 0;
  function lotUnder() {
    if (!inAurora()) return -1;
    const px = P.x, py = P.y - 6; let best = -1, bd = 1e9;
    for (let i = 0; i < LOTS.length; i++) {
      const [x, y] = abs(LOTS[i].x, LOTS[i].y), x1 = x + 96, y1 = y + 80;
      const dx = Math.max(x - px, 0, px - x1), dy = Math.max(y - py, 0, py - y1), d = Math.hypot(dx, dy);
      if (d <= 10 && d < bd) { bd = d; best = i; }
    }
    lotGap = bd; return best;
  }
  function lotHighlight(c, t) {
    const i = lotUnder(); if (i < 0) return; const [x, y] = abs(LOTS[i].x, LOTS[i].y), a = .55 + Math.sin(t * 5) * .25;
    c.save(); c.globalAlpha = a; c.fillStyle = '#ffe36e';
    c.fillRect(x - 4, y - 4, 104, 2); c.fillRect(x - 4, y + 82, 104, 2); c.fillRect(x - 4, y - 4, 2, 88); c.fillRect(x + 98, y - 4, 2, 88);
    c.restore();
  }

  /* ───── interações (E) ───── */
  function consider(add, dist, houses) {
    if (!inAurora()) return;
    if (VEH[S.veh.eq]?.kind === 'cart') add(46, { kind: 'cartsell', label: 'Vender no carrinho' });
    for (const b of BUILDINGS) { const [x, y] = abs(b.x + 3, b.y + 5.6), d = dist(x, y); if (d <= 46) add(d, { kind: 'work', b, label: `Trabalhar · ${b.name}` }); }
    for (const sh of ['aurora1', 'aurora2', 'aurora3', 'aurora4', 'aurora5']) { const q = H.world.props.find(p => p.shop === sh); if (!q) continue; const d = dist((q.x + 3.4) * TS, (q.y + 3.7) * TS); if (d <= 24) add(d - 1, { kind: 'work', b: { id: sh, name: WM.SHOPS[sh].name }, label: `Trabalhar · ${WM.SHOPS[sh].name}` }); }
    for (const b of BOSSES) { const [x, y] = abs(b.x, b.y), d = dist(x + 8, y + 12); if (d <= 36) add(d, { kind: 'boss', boss: b, label: `Falar com ${b.name}` }); }
    const ms = nowMs(); for (const p of PEDS) { const q = pedPos(p, ms), [x, y] = abs(q.x, q.y), d = dist(x, y + 8); if (d <= 26) add(d + 8, { kind: 'ped', ped: p, label: `Conversar com ${p.name}` }); }
    { const i = lotUnder(); if (i >= 0) { const s = S.lots.get(i); add(lotGap + 10, { kind: 'lot', lot: i, label: !s ? `Terreno #${i + 1} à venda (${S.price} ${MONEY})` : s.uid === H.me() ? `Meu terreno #${i + 1}` : `Terreno #${i + 1} de ${s.name}` }); } }
    void houses;
  }
  function act(a) {
    if (a.kind === 'work') return openWork(a.b);
    if (a.kind === 'boss') { const n = (said.get(a.boss.id) || 0) + 1; said.set(a.boss.id, n); sfx.pop?.(); return toast(`${a.boss.name}: ${a.boss.lines[n % a.boss.lines.length]}`); }
    if (a.kind === 'ped') { sfx.pop?.(); return toast(`${a.ped.name}: ${a.ped.talk}`); }
    if (a.kind === 'lot') return openLot(a.lot);
    if (a.kind === 'cartsell') return openCartSell();
  }
  const handles = k => k === 'cartsell' || k === 'work' || k === 'boss' || k === 'ped' || k === 'lot';

  /* ───── empregos ───── */
  const rankOf = id => S.work.jobs[id]?.rank || { name: 'Estagiário', mul: 1, n: 0, lv: 0 };
  function openWork(b) {
    const jobs = JOBS.filter(j => j.at === b.id), inv = getInv();
    const rows = jobs.map(j => {
      const r = rankOf(j.id), need = JOB_NEED[j.id] || {}, pr = getProf(), sk = need.skill && WM.skillLevel(pr.skills?.[need.skill[0]] || 0) < need.skill[1], tl = need.tool && (pr.tools?.[need.tool[0]] || 1) < need.tool[1];
      const haveOf = k => (k === '@peixe' ? WM.FISH_LIST.reduce((a, f) => a + (inv[f] || 0), inv.peixe || 0) : inv[k] || 0), itMiss = need.item && Object.entries(need.item).some(([k, n]) => haveOf(k) < n);
      const pay = payOf(j, .8, r.mul, need.item ? .35 : 0), lock = S.work.total < j.req || sk || tl || itMiss, veh = j.needVeh && !(S.veh.eq && VEH[S.veh.eq]?.kind === j.needVeh);
      const reqHtml = [need.skill ? `<span class="w-chip ${sk ? 'no' : 'ok'}">${esc(WM.SKILLS[need.skill[0]])} nv ${need.skill[1]}</span>` : '', need.tool ? `<span class="w-chip ${tl ? 'no' : 'ok'}">${esc(WM.TOOLS[need.tool[0]].name)} de ${esc(WM.TIER_NAME[need.tool[1]])}</span>` : '', ...Object.entries(need.item || {}).map(([k, n]) => `<span class="w-chip ${haveOf(k) >= n ? 'ok' : 'no'}">${itemImg(k === '@peixe' ? 'lambari' : k)}${haveOf(k)}/${n} ${esc(k === '@peixe' ? 'peixes' : ITEMS[k][0])}</span>`), need.item ? '<span class="muted">gasta no turno · paga +35%</span>' : ''].join('');
      return `<div class="w-rec"><div><b>${esc(j.name)}</b><span class="muted">${esc(j.verb)}. Cargo: <b>${esc(r.name)}</b> (${r.n} ${r.n === 1 ? 'turno' : 'turnos'}, ×${r.mul}).</span><div class="w-costs">${money('~' + pay)}${j.req ? `<span class="muted">exige ${j.req} turnos no total</span>` : ''}${j.needVeh ? '<span class="muted">exige veículo equipado</span>' : ''}${reqHtml}</div></div><button class="btn ${lock || veh ? '' : 'primary'}" data-city="work:${j.id}" ${lock || veh ? 'disabled' : ''}>${S.work.total < j.req ? 'Bloqueado' : lock ? 'Falta algo' : veh ? 'Sem veículo' : 'Trabalhar'}</button></div>`;
    }).join('');
    void inv; modalOpen(`<h3>${esc(b.name)}</h3><p class="muted">Cada turno é um minijogo curto: quanto melhor você for, mais Bolotas ganha. Você tem experiência de <b>${S.work.total}</b> turnos no total e ${S.work.left} turnos pagos por hora restantes.</p><div class="w-bag">${rows || '<p class="muted">Sem vagas aqui agora.</p>'}</div><div class="w-row"><button class="btn" data-close>Fechar</button></div>`, 'work');
  }
  let mg = null;
  async function startWork(id) {
    const j = jobOf(id); if (!j) return; let r; try { r = await emit('work:start', { job: id }); } catch (er) { return toast(er.message, true); }
    mg = { j, secs: r.secs, seed: r.seed, t0: performance.now(), done: false, score: 0, raf: 0 }; paintMg();
  }
  const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const SEQC = [['#e8505b', 'Q'], ['#4e6bff', 'W'], ['#3aa57a', 'A'], ['#ffc83d', 'S']];
  // cena do trabalho: o Pingo no prédio, fazendo a tarefa (reage a cada ação do minijogo)
  const SCENE = { padaria: ['#e8b86a', 'bread'], restaurante: ['#d9a07a', 'dish'], hotel: ['#c8d0f0', 'bed'], banco: ['#cfd4e0', 'coin'], correios: ['#ffd36e', 'mail'], biblioteca: ['#b98a5a', 'book'], hospital: ['#e8f0f8', 'cross'], escola: ['#c8e8c0', 'book'], bombeiros: ['#ff8a6a', 'fire'], delegacia: ['#9ab0e0', 'star'], teatro: ['#c86a8a', 'star'], estudio: ['#2a2d3a', 'cam'], oficina: ['#9aa0b4', 'gear'], rodoviaria: ['#ffd36e', 'bus'], construtora: ['#e0a060', 'brick'], laboratorio: ['#bfe8ff', 'flask'], floricultura: ['#ffb0d8', 'flower'], lojaveiculos: ['#e8505b', 'car'] };
  const ICOL = ['#e8505b', '#ffd34d', '#6ff0b8', '#7a8cff'];
  function drawScene(cv, j, st, el, dur, t) {
    if (!cv) return; const c = cv.getContext('2d'), W = cv.width, H = cv.height, [wall, ic] = SCENE[j.at] || ['#e8d8b0', 'star'];
    c.imageSmoothingEnabled = false; c.fillStyle = wall; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(0,0,0,.08)'; for (let x = 0; x < W; x += 12) c.fillRect(x, 0, 1, 52);
    c.fillStyle = '#8a5a3a'; c.fillRect(0, 52, W, H - 52); c.fillStyle = '#a0703a'; for (let x = 0; x < W; x += 16) c.fillRect(x, 52, 15, 3);
    c.fillStyle = '#5e3d22'; c.fillRect(110, 40, 70, 14); c.fillStyle = '#c08a50'; c.fillRect(110, 38, 70, 4); // balcão
    const prog = Math.min(1, el / dur), bob = Math.round(Math.sin(t * 10) * (st.pop > 0 ? 2 : .6)) - Math.round(st.pop * 4);
    const g = j.game; let px = 56;
    if (g === 'taps') { for (let i = 0; i < Math.min(12, Math.floor(st.taps / Math.max(1, st.need / 12))); i++) { c.fillStyle = ICOL[i % 4]; c.fillRect(124 + (i % 4) * 12, 32 - Math.floor(i / 4) * 6, 10, 5); } }
    else if (g === 'timing') { c.fillStyle = '#3a3a4a'; c.fillRect(8, 30, W - 16, 4); const x = 8 + st.pos * (W - 26); c.fillStyle = ICOL[st.round % 4]; c.fillRect(x, 22, 10, 8); px = 8 + st.pos * (W - 40); }
    else if (g === 'hold') { c.fillStyle = '#ffffff'; c.fillRect(140, 16, 18, 22); c.fillStyle = '#7a4a28'; c.fillRect(141, 37 - Math.round(st.hv * 20), 16, Math.round(st.hv * 20)); c.fillStyle = '#3aa57a'; c.fillRect(160, 37 - Math.round((st.zoneC + st.zoneW / 2) * 20), 3, Math.round(st.zoneW * 20)); }
    else if (g === 'seq') { for (let i = 0; i < 4; i++) { c.fillStyle = ICOL[i]; c.fillRect(112 + i * 17, 24, 14, 12); } }
    else if (g === 'catch') { for (const it of st.items) { c.fillStyle = ICOL[it.k]; c.fillRect(Math.round(it.x * W) - 4, Math.round(it.y * 70), 8, 7); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(Math.round(it.x * W) - 3, Math.round(it.y * 70), 2, 2); } px = st.cx * W; c.fillStyle = '#c08a50'; c.fillRect(px - 14, 60, 28, 6); c.fillStyle = '#8a5a2a'; c.fillRect(px - 14, 66, 28, 2); }
    // ícone do prédio no alto
    c.fillStyle = '#ffffff'; c.fillRect(6, 6, 22, 14); c.fillStyle = '#1c1f3a'; c.fillRect(7, 7, 20, 12); c.fillStyle = ICOL[(ic.length) % 4]; c.fillRect(12, 9, 10, 8);
    drawPixelPingo(c, Math.round(g === 'catch' ? px : px), 74 + bob, { skin: 'skin-cyan', appearance: {}, wear: {} }, { f: g === 'timing' ? (st.dir || 1) : 1, moving: g === 'catch' ? st.mv !== 0 : st.pop > 0, phase: t * 12, mood: 'joy', t, seed: 3 });
    c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(W - 50, 4, 46, 6); c.fillStyle = '#3aa57a'; c.fillRect(W - 49, 5, Math.round(44 * prog), 4);
  }
  function paintMg() {
    const j = mg.j, g = j.game, body = g === 'catch' ? '<div class="w-row"><button class="btn primary w-mgbig" data-mg="left">◀</button><button class="btn primary w-mgbig" data-mg="right">▶</button></div>' : g === 'taps' ? '<button class="btn primary w-mgbig" data-mg="tap">Aperte!</button>' : g === 'timing' ? '<button class="btn primary w-mgbig" data-mg="hit">Agora!</button>' : g === 'hold' ? '<button class="btn primary w-mgbig" data-mg="hold">Segure e solte na faixa verde</button>' : `<div class="w-mgseq">${SEQC.map(([c, k], i) => `<button class="w-mgc" style="--c:${c}" data-mg="s${i}">${k}</button>`).join('')}</div>`;
    const how = { catch: 'Mova a cesta com ← → (ou A e D) e pegue tudo o que cair. Cada coisa que cai no chão conta contra.', taps: 'Aperte o botão (ou a barra de espaço) o máximo que conseguir antes de o tempo acabar.', timing: 'Aperte quando a marca estiver dentro da faixa verde (barra de espaço).', hold: 'Segure o botão (ou a barra de espaço) e solte quando o medidor estiver na faixa verde.', seq: 'Memorize a ordem das cores e repita (clique ou use Q W A S).' }[g];
    modalOpen(`<h3>${esc(j.name)}</h3><p class="muted">${esc(j.verb)}. ${how}</p><canvas class="w-mgscene" data-mgscene width="192" height="84" aria-hidden="true"></canvas><div class="w-mgbar"><i data-mgt></i></div><div class="w-mgarea" data-mgarea><div class="w-mgzone" data-mgz hidden></div><div class="w-mgmark" data-mgm hidden></div><p class="w-mgmsg" data-mgmsg>Prepare-se…</p></div>${body}<div class="w-row"><button class="btn" data-city="wcancel">Desistir</button></div>`, 'mg');
    mgInit();
  }
  function mgInit() {
    const j = mg.j, R = rng(mg.seed), area = document.querySelector('[data-mgarea]'), msg = area.querySelector('[data-mgmsg]'), zone = area.querySelector('[data-mgz]'), mark = area.querySelector('[data-mgm]'), tbar = document.querySelector('[data-mgt]');
    const rank = rankOf(j.id).lv, dur = j.secs * 1000, st = { taps: 0, need: 26 + j.base / 4 | 0, hits: 0, rounds: 4, round: 0, pos: 0, dir: 1, zoneC: .5, zoneW: .22 - rank * .015, holding: false, hv: 0, seq: [], shown: 0, inp: 0, ok: 0, phase: 'show', t0: performance.now(), cx: .5, mv: 0, items: [], caught: 0, missed: 0, drop: 0, pop: 0 };
    mg.st = st; mg.R = R; if (j.game === 'timing' || j.game === 'hold') { zone.hidden = false; mark.hidden = false; }
    const newZone = () => { st.zoneC = .2 + R() * .6; zone.style.left = (st.zoneC - st.zoneW / 2) * 100 + '%'; zone.style.width = st.zoneW * 100 + '%'; };
    if (j.game === 'timing' || j.game === 'hold') newZone();
    if (j.game === 'seq') { const L = 4 + Math.min(4, rank) + (j.base > 50 ? 1 : 0); st.seq = Array.from({ length: L }, () => Math.floor(R() * 4)); st.len = L; st.showAt = performance.now() + 900; }
    const finish = score => { if (mg.done) return; mg.done = true; cancelAnimationFrame(mg.raf); document.removeEventListener('keydown', mg.kd); document.removeEventListener('keyup', mg.ku); finishWork(score); };
    mg.finish = finish;
    mg.act = what => {
      if (mg.done) return; const el = performance.now() - st.t0;
      if (j.game === 'catch' && (what === 'left' || what === 'right')) { st.cx = Math.max(.06, Math.min(.94, st.cx + (what === 'left' ? -.14 : .14))); return; }
      if (j.game === 'taps' && what === 'tap' && el < dur) { st.taps++; st.pop = 1; sfx.tap?.(); }
      else if (j.game === 'timing' && what === 'hit' && el > 400) { const d = Math.abs(st.pos - st.zoneC); if (d <= st.zoneW / 2) { st.hits++; sfx.coin?.(); msg.textContent = 'Boa!'; } else { sfx.tap?.(); msg.textContent = 'Errou!'; } st.round++; if (st.round >= st.rounds) return finish(st.hits / st.rounds); newZone(); }
      else if (j.game === 'hold') { if (what === 'down') { st.holding = true; st.hv = 0; } else if (what === 'up' && st.holding) { st.holding = false; const d = Math.abs(st.hv - st.zoneC); const sc = d <= st.zoneW / 2 ? 1 : Math.max(0, 1 - (d - st.zoneW / 2) * 3); st.hits += sc; msg.textContent = sc >= 1 ? 'Perfeito!' : sc > .5 ? 'Quase!' : 'Longe…'; sfx[sc >= 1 ? 'coin' : 'tap']?.(); st.round++; if (st.round >= 3) return finish(st.hits / 3); newZone(); } }
      else if (j.game === 'seq' && st.phase === 'input' && /^s\d$/.test(what)) { const i = +what[1]; if (i === st.seq[st.inp]) { st.ok++; st.inp++; sfx.pop?.(); flash(i); if (st.inp >= st.len) return finish(1); } else { msg.textContent = 'Errou a ordem!'; return finish(st.ok / st.len); } }
    };
    const flash = i => { const b = document.querySelector(`[data-mg="s${i}"]`); if (!b) return; b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 260); };
    const keyMap = j.game === 'catch' ? { ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R' } : { Space: 'main', KeyQ: 's0', KeyW: 's1', KeyA: 's2', KeyS: 's3' };
    mg.kd = e => { if (!mg || mg.done) return; const k = keyMap[e.code]; if (!k) return; e.preventDefault(); if (k === 'L' || k === 'R') { st.mv = k === 'L' ? -1 : 1; return; } if (e.repeat) return; if (k === 'main') mg.act(j.game === 'taps' ? 'tap' : j.game === 'timing' ? 'hit' : 'down'); else mg.act(k); };
    mg.ku = e => { if (mg && !mg.done && e.code === 'Space' && j.game === 'hold') mg.act('up'); if (mg && j.game === 'catch' && keyMap[e.code]) st.mv = 0; };
    document.addEventListener('keydown', mg.kd); document.addEventListener('keyup', mg.ku);
    const loop = () => {
      if (!mg || mg.done) return; if (document.querySelector('[data-mgarea]') !== area) { document.removeEventListener('keydown', mg.kd); document.removeEventListener('keyup', mg.ku); mg = null; return; }
      const t = performance.now(), el = t - st.t0; tbar.style.width = Math.min(100, el / dur * 100) + '%';
      st.pop = Math.max(0, st.pop - .08); drawScene(document.querySelector('[data-mgscene]'), j, st, el, dur, t / 1000);
      if (j.game === 'catch') {
        st.cx = Math.max(.06, Math.min(.94, st.cx + st.mv * .022)); if (el < dur && t > st.drop) { st.drop = t + 520 - rank * 25 - Math.min(200, el / dur * 260); st.items.push({ x: .08 + R() * .84, y: 0, v: .006 + R() * .004 + el / dur * .006, k: Math.floor(R() * 4) }); }
        for (let i = st.items.length - 1; i >= 0; i--) { const it = st.items[i]; it.y += it.v; if (it.y >= .86 && Math.abs(it.x - st.cx) < .1) { st.caught++; st.pop = 1; sfx.pop?.(); st.items.splice(i, 1); } else if (it.y > 1) { st.missed++; st.items.splice(i, 1); } }
        msg.textContent = `Pegou ${st.caught} · caiu ${st.missed}`; if (el >= dur && !st.items.length) return finish(st.caught / Math.max(1, st.caught + st.missed));
      }
      if (j.game === 'taps') { msg.textContent = `${st.taps} / ${st.need}`; if (el >= dur) return finish(Math.min(1, st.taps / st.need)); }
      else if (j.game === 'timing') { st.pos += st.dir * (.5 + rank * .06 + st.round * .08) * .016; if (st.pos > 1) { st.pos = 1; st.dir = -1; } if (st.pos < 0) { st.pos = 0; st.dir = 1; } mark.style.left = st.pos * 100 + '%'; if (!msg.textContent || msg.textContent === 'Prepare-se…') msg.textContent = `Rodada ${st.round + 1} de ${st.rounds}`; if (el > dur * 1.6) return finish(st.hits / st.rounds); }
      else if (j.game === 'hold') { if (st.holding) st.hv = Math.min(1, st.hv + .0085 + rank * .0006); mark.style.left = st.hv * 100 + '%'; if (st.hv >= 1 && st.holding) mg.act('up'); if (!st.round && msg.textContent === 'Prepare-se…') msg.textContent = 'Segure…'; if (el > dur * 2) return finish(st.hits / 3); }
      else if (j.game === 'seq') {
        if (st.phase === 'show') { const k = Math.floor((t - st.showAt) / 620); if (t < st.showAt) msg.textContent = 'Memorize a ordem…'; else if (k < st.len) { msg.textContent = `Memorize (${k + 1}/${st.len})`; if (k !== st.shown - 1 && k >= 0) { st.shown = k + 1; flash(st.seq[k]); sfx.tap?.(); } } else { st.phase = 'input'; msg.textContent = 'Sua vez!'; st.t0 = performance.now() - 0; } }
        else if (el > dur + 9000) return finish(st.ok / st.len);
      }
      mg.raf = requestAnimationFrame(loop);
    };
    mg.raf = requestAnimationFrame(loop);
  }
  async function finishWork(score) {
    const j = mg?.j; mg = null; if (!j) return;
    try {
      const r = await emit('work:done', { score: Math.round(score * 100) / 100 }); apply({ work: r.work }); afterGain(r); sfx.coin?.(); float(`+${r.pay} ${MONEY}`, P.x, P.y - 44, '#ffe36e');
      const stars = score >= .9 ? 'Perfeito!' : score >= .6 ? 'Muito bom!' : score >= .3 ? 'Bom trabalho.' : 'Dá para melhorar.';
      modalOpen(`<h3>Turno concluído</h3><p><b>${stars}</b> Você ganhou ${money(r.pay)}${r.over ? ' <span class="muted">(pagamento reduzido: você já fez muitos turnos nesta hora)</span>' : ''}.</p>${r.promoted ? `<p class="w-ok">Promoção! Agora você é ${esc(r.promoted)}.</p>` : ''}<p class="muted">Cargo: ${esc(r.rank.name)} · ${r.rank.n} ${r.rank.n === 1 ? 'turno' : 'turnos'} neste emprego · ${r.work.left} ${r.work.left === 1 ? 'turno pago' : 'turnos pagos'} por hora restantes.</p><div class="w-row"><button class="btn primary" data-city="again:${j.id}">Trabalhar de novo</button><button class="btn" data-close>Fechar</button></div>`, 'workend');
    } catch (er) { modalClose(); toast(er.message, true); }
  }

  /* ───── terrenos ───── */
  const cropCard = (id, cd, lv, inv, lot) => `<button class="w-crop" data-city="plant:${lot}:${id}" ${cd.lvl > lv ? 'disabled' : ''} style="--c:${cd.col}">${itemImg(cd.item)}<b>${esc(cd.name)}</b><span>${cd.seed} ${MONEY}/semente · ${Math.round(cd.grow / 60)} min · ${cd.y[0]}-${cd.y[1]}${cd.lvl > lv ? ` · nível ${cd.lvl}` : ''}</span></button>`;
  async function openLot(i, plantMenu = false) {
    const s = S.lots.get(i), mine = s?.uid === H.me(), l = LOTS[i], t = nowMs(), f = S.farm;
    if (!s) {
      modalOpen(`<h3>Terreno #${i + 1}</h3><p class="muted">Um terreno de plantio na Cidade Aurora: 6 canteiros para plantar e vender. Você pode ter até ${LOT.max}. Dá para devolver o terreno depois e receber ${Math.round(LOT.refund * 100)}% de volta.</p><p>Preço: ${money(S.price)} (o próximo terreno custa mais).</p><div class="w-row"><button class="btn primary" data-city="buy:${i}">Comprar terreno</button><button class="btn" data-close>Fechar</button></div>`, 'lot'); return;
    }
    const rows = [...Array(LOT.slots).keys()].map(k => {
      const p = s.plots.find(x => x.slot === k), cd = p && LOT_CROPS[p.crop]; if (!p) return `<div class="w-plot empty">${mine ? `<button class="btn" data-city="plantmenu:${i}:${k}">Plantar</button>` : '<span class="muted">vazio</span>'}</div>`;
      const frac = Math.min(1, (t - p.planted) / (cd.grow * 1000)), left = Math.max(0, Math.ceil((cd.grow * 1000 - (t - p.planted)) / 1000));
      return `<div class="w-plot" style="--c:${cd.col}">${itemImg(cd.item)}<b>${esc(cd.name)}</b>${frac >= 1 ? '<span class="w-ok">Pronto!</span>' : `<span class="w-qbar"><i style="width:${Math.round(frac * 100)}%"></i></span><span class="muted">${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</span>`}${mine ? `<button class="btn" data-city="${frac >= 1 ? 'harvest' : 'clear'}:${i}:${k}">${frac >= 1 ? 'Colher' : 'Arrancar'}</button>` : ''}</div>`;
    }).join('');
    const anyRipe = s.plots.some(p => t >= p.planted + LOT_CROPS[p.crop].grow * 1000), free = LOT.slots - s.plots.length;
    const menu = mine && plantMenu ? `<p class="w-sub">Escolha o que plantar${plantMenu === true ? ' nos canteiros livres' : ''}</p><div class="w-crops">${Object.entries(LOT_CROPS).map(([id, cd]) => cropCard(id, cd, f.lv, getInv(), i)).join('')}</div>` : '';
    modalOpen(`<h3>${mine ? 'Meu terreno' : 'Terreno de ' + esc(s.name)} #${i + 1}</h3>${mine ? `<p class="muted">Fazendeiro: <b>${esc(f.name)}</b> (${f.n} colheitas${f.next ? `, próximo nível com ${f.next}` : ''}). Venda o que colher com o carrinho de venda na cidade ou nas barracas.</p>` : ''}<div class="w-plots">${rows}</div>${menu}<div class="w-row">${mine ? `${free ? `<button class="btn" data-city="plantmenu:${i}:all">Plantar em todos livres</button>` : ''}${anyRipe ? `<button class="btn primary" data-city="harvest:${i}:all">Colher tudo</button>` : ''}<button class="btn" data-city="sell:${i}">Devolver terreno</button>` : ''}<button class="btn" data-close>Fechar</button></div>`, 'lot');
    void l;
  }
  const lotCall = async (ev, d, ok) => { try { const r = await emit(ev, d); afterGain(r); if (r.lot) S.lots.set(r.lot.lot, r.lot); if (r.farm) S.farm = { ...S.farm, ...r.farm }; if (ok) ok(r); } catch (er) { toast(er.message, true); } };

  /* ───── veículos e carrinho ───── */
  const MAINK = 'pingo-veh-main';
  const getMain = () => { try { return localStorage.getItem(MAINK) || ''; } catch { return ''; } };
  const setMain = id => { try { localStorage.setItem(MAINK, id); } catch { /* sem armazenamento */ } };
  const ownedVeh = () => { const inv = getInv(); return Object.keys(VEH).filter(id => (inv[vehItem(id)] || 0) > 0); };
  // botão na tela: liga/desliga o veículo principal com um toque
  let hudBtn = null;
  function paintHud() {
    const root = document.querySelector('.game-over.world'); if (!root) return;
    if (!hudBtn || !hudBtn.isConnected) { hudBtn = document.createElement('button'); hudBtn.className = 'w-btn w-vehbtn'; hudBtn.dataset.city = 'vtoggle'; root.append(hudBtn); }
    const own = ownedVeh(), on = !!S.veh.eq;
    hudBtn.hidden = !own.length; hudBtn.classList.toggle('on', on);
    hudBtn.textContent = on ? 'Desativar veículo' : 'Ativar veículo';
  }
  setInterval(function tick() { if (hudBtn && !hudBtn.isConnected) { hudBtn = null; } paintHud(); }, 1500);
  async function toggleVeh() {
    const own = ownedVeh(), main = own.includes(getMain()) ? getMain() : own[0] || '';
    if (S.veh.eq) return equip('');
    if (main) return equip(main);
    return toast('Você ainda não tem veículo. Fabrique na bancada da praça da Cidade Aurora.', true);
  }
  async function equip(id) { try { const r = await emit('veh:equip', { veh: id }); S.veh = { ...S.veh, eq: r.veh }; sfx.pop?.(); toast(r.veh ? `${VEH[r.veh].name} ativado!` : 'Veículo desativado.'); } catch (er) { toast(er.message, true); } paintHud(); }
  // tela de escolha do veículo principal (só isso)
  async function openVeh() {
    await refresh(); const own = ownedVeh(); let main = getMain(); if (!own.includes(main)) { main = own[0] || ''; if (main) setMain(main); }
    const cards = own.map(id => { const v = VEH[id], on = id === main; return `<button class="w-vpick ${on ? 'on' : ''}" data-city="vmain:${id}">${itemImg(vehItem(id))}<b>${esc(v.name)}</b><span>${v.kind === 'cart' ? 'vende ×' + v.sell : 'velocidade ×' + v.mul}</span>${on ? '<i>Principal</i>' : ''}</button>`; }).join('');
    modalOpen(`<h3>Escolha seu veículo principal</h3>${own.length ? `<div class="w-vpicks">${cards}</div><p class="muted small">Depois use o botão <b>Ativar veículo</b> que fica na tela.</p>` : '<p class="muted">Você ainda não tem nenhum veículo. Fabrique na bancada da praça da Cidade Aurora.</p>'}<div class="w-row"><button class="btn" data-close>Fechar</button></div>`, 'veh');
    paintHud();
  }
  // venda no carrinho (aparece como ação quando se está com um carrinho de venda na cidade)
  function openCartSell() {
    const inv = getInv(), eq = S.veh.eq, vd = eq && VEH[eq]; if (!vd || vd.kind !== 'cart') return;
    const items = Object.keys(inv).filter(k => PRICE[k] && !k.startsWith('veh_') && !k.startsWith('ovo_') && inv[k] > 0);
    modalOpen(`<h3>${esc(vd.name)}</h3><p class="muted">Aqui na cidade o carrinho paga ×${vd.sell}.</p><div class="w-bag">${items.map(k => `<div class="w-rec"><div><b>${itemImg(k)} ${esc(ITEMS[k][0])}</b> <span class="muted">×${inv[k]} · ${Math.floor(PRICE[k] * vd.sell)} ${MONEY} cada</span></div><div class="w-btnrow"><button class="btn" data-city="cart:${k}:1">1</button><button class="btn" data-city="cart:${k}:10">10</button><button class="btn primary" data-city="cart:${k}:${inv[k]}">Tudo</button></div></div>`).join('') || '<p class="muted">Nada para vender.</p>'}</div><div class="w-row"><button class="btn" data-close>Fechar</button></div>`, 'cartsell');
  }

  /* ───── cliques dos botões ───── */
  async function click(v) {
    const [a, b, c] = v.split(':');
    if (a === 'vehmenu') return openVeh();
    if (a === 'vtoggle') return toggleVeh();
    if (a === 'vmain') { setMain(b); sfx.pop?.(); toast(`${VEH[b].name} é o seu veículo principal.`); if (S.veh.eq && S.veh.eq !== b) await equip(b); return openVeh(); }
    if (a === 'work') return startWork(b);
    if (a === 'again') { const j = jobOf(b); return openWork(buildingOf(j.at) || { id: j.at, name: WM.SHOPS[j.at]?.name || j.at }); }
    if (a === 'wcancel') { if (mg) { mg.done = true; cancelAnimationFrame(mg.raf); document.removeEventListener('keydown', mg.kd); document.removeEventListener('keyup', mg.ku); mg = null; emit('work:cancel', {}).catch(() => {}); } return modalClose(); }
    if (a === 'buy') return lotCall('lot:buy', { lot: +b }, r => { apply(r); sfx.coin?.(); toast('Terreno comprado! Agora é só plantar.'); openLot(+b, true); });
    if (a === 'sell') return lotCall('lot:sell', { lot: +b }, r => { apply(r); toast(`Terreno devolvido: +${r.back} ${MONEY}`); modalClose(); });
    if (a === 'plantmenu') { openLot(+b, c === 'all' ? 'all' : true); planting = { lot: +b, slot: c }; return; }
    if (a === 'plant') { const all = planting?.slot === 'all', slot = planting && planting.slot !== 'all' ? +planting.slot : undefined; return lotCall('lot:plant', all || slot === undefined ? { lot: +b, crop: c, all: true } : { lot: +b, crop: c, slot }, r => { sfx.pop?.(); toast(`Plantado! (${r.n} canteiro${r.n > 1 ? 's' : ''}, -${r.cost} ${MONEY})`); planting = null; openLot(+b); }); }
    if (a === 'harvest') return lotCall('lot:harvest', c === 'all' ? { lot: +b, all: true } : { lot: +b, slot: +c }, r => { sfx.coin?.(); const g = Object.entries(r.got).map(([k, n]) => `+${n} ${ITEMS[k][0]}`).join(', '); float(g, P.x, P.y - 44, '#6ff0b8'); toast('Colheu: ' + g); openLot(+b); });
    if (a === 'clear') return lotCall('lot:clear', { lot: +b, slot: +c }, () => openLot(+b));
    if (a === 'veh') { try { const r = await emit('veh:equip', { veh: b || '' }); S.veh = { ...S.veh, eq: r.veh }; sfx.pop?.(); toast(r.veh ? `${VEH[r.veh].name} equipado!` : 'Veículo guardado.'); openVeh(); } catch (er) { toast(er.message, true); } return; }
    if (a === 'cart') { try { const r = await emit('cart:sell', { item: b, n: +c }); afterGain(r); sfx.coin?.(); float(`+${r.earned} ${MONEY}`, P.x, P.y - 44, '#ffe36e'); openCartSell(); } catch (er) { toast(er.message, true); } }
  }
  let planting = null;
  // botões do minijogo (data-mg)
  function mgClick(v) { if (!mg) return; if (v === 'tap') mg.act('tap'); else if (v === 'hit') mg.act('hit'); else mg.act(v); }
  function mgDown(v) { if (mg && v === 'hold') mg.act('down'); }
  function mgUp(v) { if (mg && v === 'hold') mg.act('up'); }

  return { S: () => S, apply, refresh, bindSocket, paintHud, ground, entities, consider, act, handles, click, mgClick, mgDown, mgUp, openVeh, speedMul, boatSea, onWater, drawRider, swimAt, drawSwim, poolList, vehDef, spr, drawText, drawTextCentered, isReady: () => ready };
}
