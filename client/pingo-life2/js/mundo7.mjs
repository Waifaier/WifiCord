// Mundo do Pingo · lote 7 no navegador: passagens (cavernas e interiores), portais, bancada portátil,
// mapa das camadas, luz das cavernas (shader WebGL com plano B em 2D), partículas e sons de cada bioma
// e os ataques especiais dos chefões. O servidor confere tudo; aqui só se desenha e se pede.
import { BOSSES_X, PORTAL, NEW_ANI, ROOM, roomOrigin } from '../shared/world-x.mjs?v=20261201-mobile9';
import { drawPortal, glowsOf } from './world-art-x.mjs?v=20261201-mobile9';
import { buildTall } from './world-art.mjs?v=20261201-mobile9';
import { aliasArt } from './animal-art.mjs?v=20261201-mobile9';
import { drawText, drawTextCentered, textWidth } from './pixel.mjs?v=20261118-pixel1';
import { createArms } from './mundo8.mjs?v=20261201-mobile9';
import { audio, isMuted } from './sfx.mjs?v=20261116-life2f';

for (const a of NEW_ANI) aliasArt(a.id, a.base, { col: a.col, acc: a.acc, sc: a.sc });
for (const b of BOSSES_X) aliasArt(b.id, b.base, { col: b.col, acc: b.acc, sc: b.sc });
const BOSS = Object.fromEntries(BOSSES_X.map(b => [b.id, b]));

/* ═════════ luz das cavernas: shader ═════════ */
const MAXL = 40;
const FRAG = `precision mediump float;
uniform vec2 uRes; uniform vec2 uCam; uniform float uT; uniform vec3 uAmb; uniform float uFog; uniform int uN;
uniform vec4 uL[${MAXL}]; uniform vec3 uC[${MAXL}];
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float bayer(vec2 p){ vec2 q = mod(p, 4.); float a = mod(q.x + q.y * 4., 16.); return fract(a * .618034); }
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y), w = px + uCam;
  float fog = n2(w * .018 + vec2(uT * .05, uT * .02)) * .6 + n2(w * .05 - vec2(uT * .03, 0.)) * .4;
  vec3 col = uAmb * (1. - uFog * .45 + fog * uFog * .7);
  for (int i = 0; i < ${MAXL}; i++) { if (i >= uN) break; vec4 L = uL[i]; float d = length(px - L.xy) / L.z; if (d < 1.) { float f = 1. - d * d; f = f * f; col += uC[i] * L.w * f; } }
  col += (bayer(px) - .5) * .025; // pontilhado de pixel art: a luz cai em degraus
  col = floor(col * 7. + .5) / 7.;
  gl_FragColor = vec4(min(col, vec3(1.25)), 1.);
}`;
function makeGL(w, h) {
  try {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const gl = cv.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'low-power' }); if (!gl) return null;
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link'); gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(pr, n), u = { res: U('uRes'), cam: U('uCam'), t: U('uT'), amb: U('uAmb'), fog: U('uFog'), n: U('uN'), L: U('uL'), C: U('uC') };
    const Lb = new Float32Array(MAXL * 4), Cb = new Float32Array(MAXL * 3);
    return { cv, render(lights, amb, fog, camX, camY, t) {
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      gl.viewport(0, 0, cv.width, cv.height); const n = Math.min(MAXL, lights.length);
      for (let i = 0; i < n; i++) { const l = lights[i]; Lb.set([l.x, l.y, l.r, l.k], i * 4); Cb.set(l.c, i * 3); }
      gl.uniform2f(u.res, cv.width, cv.height); gl.uniform2f(u.cam, camX, camY); gl.uniform1f(u.t, t); gl.uniform3f(u.amb, amb[0], amb[1], amb[2]); gl.uniform1f(u.fog, fog); gl.uniform1i(u.n, n); gl.uniform4fv(u.L, Lb); gl.uniform3fv(u.C, Cb);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return cv;
    }, resize(W2, H2) { w = W2; h = H2; } };
  } catch { return null; }
}
// plano B (sem WebGL): degradês radiais somados numa tela pequena
function make2D() {
  const cv = document.createElement('canvas'), c = cv.getContext('2d');
  return { cv, render(lights, amb, fog, camX, camY, t, w, h) {
    if (cv.width !== (w >> 1) || cv.height !== (h >> 1)) { cv.width = w >> 1; cv.height = h >> 1; }
    c.globalCompositeOperation = 'source-over'; c.fillStyle = `rgb(${amb.map(v => Math.round(v * 255)).join(',')})`; c.fillRect(0, 0, cv.width, cv.height); c.globalCompositeOperation = 'lighter';
    for (const l of lights) { const g = c.createRadialGradient(l.x / 2, l.y / 2, 0, l.x / 2, l.y / 2, l.r / 2), col = l.c.map(v => Math.round(Math.min(1, v * l.k) * 255)).join(','); g.addColorStop(0, `rgba(${col},1)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(l.x / 2 - l.r / 2, l.y / 2 - l.r / 2, l.r, l.r); }
    void fog; void t; void camX; void camY; return cv;
  } };
}
const hex3 = h => { const v = parseInt(h.slice(1), 16); return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; };
// tom do escuro de cada caverna (luz ambiente) e da névoa
const CAVE_AMB = { stone: ['#2a2444', .5], mine: ['#30243a', .4], crystal: ['#1e2c5c', .6], lake: ['#182c4a', .8], crypt: ['#241c36', .7], root: ['#183e36', .6], shroom: ['#261e52', .7], deep: ['#121228', .9], ruin: ['#1c363a', .6], lava: ['#4a1e0e', .5], web: ['#241e2c', .7], forge: ['#3a2416', .4], heart: ['#3a1226', .8] };

/* ═════════ partículas de ambiente por região ═════════ */
const AMB = { 20: 'spores', 21: 'dust', 22: 'leaves', 23: 'mist', 15: 'embers', 16: 'mist', 24: 'stars', 49: 'petals', 50: 'petals', 13: 'leaves', 12: 'spray', 14: 'spray', 17: 'spray', 19: 'spray', 18: 'gulls' };
for (let i = 25; i < 40; i++) AMB[i] = 'cave'; for (let i = 41; i < 49; i++) AMB[i] = 'spray';

export function createX7(env) {
  const { P, TS, world, WM, CITY, toast, float, sfx, esc, modalOpen, modalClose, emit, itemImg, getInv, getProf, seenReg, setPos } = env;
  const portals = new Map(); let curReg = -1, layer = 'surface', theme = '', fade = 0, busy = false;
  let warps = [], wpN = -1; const balcoes = () => world.props.filter(p => p.k === 'movel' && p.m === 'balcao');
  let balc = null; // lista de balcões (cresce quando a região dos interiores é montada)
  const bossHp = new Map(), bossAtk = new Map(), tele = [], bolts = [], introSeen = new Set(); let intro = null, victory = null, flashC = null, flashT = 0;
  env.flash = col => { flashC = col; flashT = performance.now() / 1000; };
  const A = createArms(env);
  // celular/tablet: layout próprio (menu recolhível, barra enxuta, botão de poder, minimapa abre o mapa)
  if (matchMedia('(pointer: coarse), (hover: none)').matches) {
    const root = env.root; root.classList.add('w-mob');
    const side = root.querySelector('.w-side');
    if (side) { const t = document.createElement('button'); t.className = 'w-btn ico w-mtoggle'; t.setAttribute('aria-label', 'Menu'); t.innerHTML = '<svg viewBox="0 0 8 8" class="w-ic" shape-rendering="crispEdges" aria-hidden="true"><path fill="#fff" d="M1 1h6v1H1zM1 3.5h6v1H1zM1 6h6v1H1z"/></svg>'; t.onclick = e => { e.stopPropagation(); side.classList.toggle('open'); }; side.prepend(t); side.addEventListener('click', e => { if (e.target.closest('.w-btn') && !e.target.closest('.w-mtoggle')) side.classList.remove('open'); }); }
    const btns = root.querySelector('.w-btns'); if (btns) { const pw = document.createElement('button'); pw.className = 'pad-b w-pwbtn'; pw.setAttribute('aria-label', 'Poder da arma'); pw.textContent = '✦'; pw.addEventListener('pointerdown', e => { e.preventDefault(); A.power(); }); btns.insertBefore(pw, btns.lastElementChild); }
    const mini = root.querySelector('.w-mini'); if (mini) { mini.style.pointerEvents = 'auto'; mini.addEventListener('click', () => root.querySelector('[data-act="map"]')?.click()); }
  }
  { const side = env.root.querySelector('.w-side'); if (side) { const b = document.createElement('button'); b.className = 'w-btn ico'; b.title = 'Arsenal (armas)'; b.setAttribute('aria-label', 'Arsenal'); b.innerHTML = '<svg viewBox="0 0 8 8" class="w-ic" shape-rendering="crispEdges" aria-hidden="true"><path fill="#ffd34d" d="M6 0h2v2H7v1H6v1H5v1H4v1H3V5h1V4h1V3h1V2h1z"/><path fill="#c8ccd8" d="M1 5h1v1h1v1H2v1H1V7H0V6h1z"/></svg>'; b.onclick = () => A.open(); side.prepend(b); } } // telegrafias: { x, y, r, t0, dur, kind, a, st, def, hit }
  const parts = []; let light = null, light2d = null, lightFail = false, litN = -1, litProps = [], fxQ = 1, lightImg = null, lightFrame = 0, mask = null;

  /* ── socket ── */
  function bind(socket) {
    socket.on('hello', d => {
      portals.clear(); for (const p of d.portals || []) portals.set(p.id, p);
      for (const k of Object.keys(d.state?.prof?.coll || {})) if (k.startsWith('reg:')) seenReg.add(+k.slice(4)); // mapa descoberto fica salvo na conta
      try { localStorage.setItem('pingo-mundo-vis', JSON.stringify([...seenReg])); } catch { /* sem armazenamento */ }
    });
    socket.on('portal:upd', d => { if (d.add) portals.set(d.add.id, d.add); if (d.del) portals.delete(d.del); });
    socket.on('foe:hp', d => { if (BOSS[WM.ANI_SPAWNS[d.id]?.sp]) bossHp.set(d.id, { hp: d.hp, max: d.max, t: performance.now() }); });
    socket.on('foe:dead', d => { const b = BOSS[WM.ANI_SPAWNS[d.id]?.sp]; if (b && bossHp.has(d.id)) victory = { name: b.name, t0: performance.now() / 1000, col: b.acc }; bossHp.delete(d.id); });
  }

  /* ── o que dá para fazer perto ── */
  const myId = () => env.me();
  function consider(add, dist) {
    if (wpN !== world.props.length) { wpN = world.props.length; warps = world.props.filter(q => q.warp); balc = null; }
    for (const p of warps) {
      if (Math.abs(p.x * TS - P.x) > 80 || Math.abs(p.y * TS - P.y) > 80) continue;
      const d = dist((p.x + p.w / 2) * TS, (p.y + p.h / 2 + (p.kind === 'caverna' && p.k === 'caverna' ? 1.6 : .4)) * TS); if (d <= 30) add(d - 2, { kind: 'warp', prop: p, label: p.label || 'Entrar' });
    }
    if (layer === 'room') { balc ||= balcoes(); for (const p of balc) { if (p.shop) continue; const d = dist((p.x + p.w / 2) * TS, (p.y + 1.7) * TS); if (d <= 34) add(d, p.museum ? { kind: 'museum', label: 'Ver a coleção de troféus' } : { kind: 'work', b: { id: p.bld, name: (env.WM.HOOKS.cityData?.BUILDINGS || []).find(b => b.id === p.bld)?.name || 'Balcão' }, label: 'Trabalhar aqui' }); } }
    for (const p of portals.values()) { const d = dist(p.x, p.y); if (d > PORTAL.near) continue; add(d - 1, p.uid === myId() ? { kind: 'portal', portal: p, label: `Portal · ${p.name}` } : { kind: 'portalx', portal: p, label: 'Portal de outra pessoa' }); }
  }
  const handles = k => k === 'warp' || k === 'portal' || k === 'portalx' || k === 'museum';
  async function act(a) {
    if (a.kind === 'portalx') return toast('Esse portal é de outro Pingo. Fabrique a sua Pedra de portal na bancada!');
    if (a.kind === 'portal') return openPortals(a.portal);
    if (a.kind === 'museum') return openMuseum();
    if (a.kind === 'warp') {
      if (busy) return; const p = a.prop; if (p.need?.item && !((getInv()[p.need.item] || 0) > 0)) return toast(p.need.text || 'Falta alguma coisa.', true);
      busy = true; sfx.tap?.(); fade = 1;
      try { const r = await emit('warp', { id: p.warp }); setPos(r.x, r.y); sfx.coin?.(); const L = WM.layerOf(r.reg); if (L === 'room') toast(`Você entrou em: ${(p.label || '').replace('Entrar · ', '')}`); if (L === 'cave' && layer !== 'cave') toast('Você desceu para as cavernas. Leve tochas e uma Lanterna (bancada) para enxergar longe!'); }
      catch (e) { fade = 0; toast(e.message, true); } finally { busy = false; }
    }
  }

  /* ── portais ── */
  const portalList = () => [...portals.values()].filter(p => p.uid === myId());
  function openPortals(from) {
    const mine = portalList(), has = getInv().portal || 0;
    const rows = mine.map(p => `<div class="w-rec"><div><b>${esc(p.name)}</b><span class="muted">${esc(WM.REGIONS[WM.regionIdx(Math.floor(p.x / TS), Math.floor(p.y / TS))]?.name || '')}</span></div>${from ? (p.id === from.id ? '<span class="w-chip">você está aqui</span>' : `<button class="btn primary" data-x7="go:${p.id}">Viajar</button>`) : ''}</div>`).join('');
    modalOpen(`<h3>Portais</h3><p class="muted">Coloque uma Pedra de portal no chão (até ${PORTAL.max}) e viaje entre os seus portais. A Pedra se fabrica na bancada (cristal, essência, estrela e ferro).</p>
      <div class="w-bag">${rows || '<p class="muted">Você ainda não tem portais.</p>'}</div>
      ${from ? '<div class="w-row"><button class="btn" data-x7="go:casa">Viajar para casa</button><button class="btn" data-x7="del:' + from.id + '">Recolher este portal</button></div>' : ''}
      <div class="w-row"><input class="w-in" data-x7name maxlength="${PORTAL.nameMax}" placeholder="Nome do portal" value=""><button class="btn ${has ? 'primary' : ''}" data-x7="put" ${has ? '' : 'disabled'}>Colocar portal aqui (${has})</button></div>
      <div class="w-row"><button class="btn" data-close>Fechar</button></div>`, 'portal');
    env.root.querySelector('[data-modal]').onclick = async e => {
      const b = e.target.closest('[data-x7]'); if (!b) return; const [k, v] = b.dataset.x7.split(':');
      try {
        if (k === 'put') { const name = env.root.querySelector('[data-x7name]')?.value || ''; const r = await emit('portal:place', { name }); env.afterGain(r); sfx.coin?.(); toast('Portal colocado! Fique perto dele e aperte E para viajar.'); modalClose(); }
        if (k === 'go') { const r = await emit('portal:use', { from: from.id, to: v === 'casa' ? 'casa' : +v }); modalClose(); fade = 1; setPos(r.x, r.y); sfx.coin?.(); }
        if (k === 'del') { const r = await emit('portal:remove', { id: +v }); env.afterGain(r); toast('Portal recolhido: a Pedra voltou para a mochila.'); modalClose(); }
      } catch (er) { toast(er.message, true); }
    };
  }
  function openMuseum() {
    const inv = getInv(), have = BOSSES_X.filter(b => (inv[b.trophy] || 0) > 0).length;
    modalOpen(`<h3>Museu das Profundezas</h3><p class="muted">Troféus dos 20 chefões do mundo. Você tem <b>${have}</b> de 20.</p><div class="w-bag">${BOSSES_X.map(b => `<div class="w-rec"><div><b>${(inv[b.trophy] || 0) > 0 ? esc(b.trophyName) : '???'}</b><span class="muted">${esc(b.name)} · ${esc(WM.REGIONS[b.reg].name)}</span></div>${(inv[b.trophy] || 0) > 0 ? itemImg(b.trophy) : '<span class="muted">não encontrado</span>'}</div>`).join('')}</div><div class="w-row"><button class="btn" data-close>Fechar</button></div>`, 'museum');
  }

  /* ── teclas: T bancada portátil (tabuleiro), O portais ── */
  function key(e) {
    if (e.repeat) return false;
    if (e.code === 'KeyT') { if ((getInv().bancadap || 0) > 0) env.openBench(); else toast('Fabrique uma Bancada portátil na bancada (tábua, ferro e corda) para usar em qualquer lugar.'); return true; }
    if (e.code === 'KeyO') { openPortals(null); return true; }
    if (e.code === 'KeyI') { A.power(); return true; }
    return false;
  }

  /* ── mapa: superfície (7×5) ou cavernas (5×3) ── */
  function openMap(seen, cur, regMini, tab) {
    const cave = tab ? tab === 'cave' : layer === 'cave', cols = cave ? 5 : 7, rows = cave ? 3 : 5, y0 = cave ? 6 : 0, RW = WM.RW, RH = WM.RH;
    const nSeen = [...seen].filter(i => WM.REGIONS[i]?.layer !== 'room' && (WM.REGIONS[i]?.layer === 'cave') === cave).length, nAll = WM.REGIONS.filter((r, i) => r.layer !== 'room' && (r.layer === 'cave') === cave && WM.REGIONS.findIndex(q => q.name === r.name) === i).length;
    modalOpen(`<div class="w-bigmap"><div class="w-maphead"><h3>${cave ? 'Cavernas' : 'Mapa do mundo'}</h3><div class="w-maptabs"><button class="btn ${cave ? '' : 'primary'}" data-maptab="surf">Superfície</button><button class="btn ${cave ? 'primary' : ''}" data-maptab="cave">Cavernas</button></div><span class="w-mapcount">${nSeen} de ${nAll} descobertas</span></div>
      <div class="w-mapframe"><div class="w-mapinner"><canvas data-wmap width="${RW * cols}" height="${RH * rows}"></canvas><div class="w-mapnames" data-mapnames></div></div></div>
      <div class="w-maplegend"><span><i style="background:#ff2d6f"></i>Você</span><span><i style="background:#ffe36e"></i>Sua casa</span><span><i style="background:#c78bff"></i>Portais</span><span><i style="background:#ffd34d;border-radius:50%"></i>Baús</span><span><i style="background:#ff4a5a"></i>Chefões</span>${cave ? '' : '<span><i style="background:#1f5fa8"></i>Mar fundo: barco de alto-mar</span>'}</div></div>`, 'map');
    env.root.querySelectorAll('[data-maptab]').forEach(b => b.onclick = () => openMap(seen, cur, regMini, b.dataset.maptab));
    const cv = env.root.querySelector('[data-wmap]'), c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.fillStyle = '#0b0e2e'; c.fillRect(0, 0, cv.width, cv.height);
    const regs = [];
    for (let ry = 0; ry < rows; ry++) for (let rx = 0; rx < cols; rx++) {
      const i = WM.regionIdx(rx * RW, (y0 + ry) * RH), ox = rx * RW, oy = ry * RH; if (i < 0) continue;
      if (seen.has(i) && !world.gen[i]) { world.ensure(i); buildTall(world, i); }
      if (seen.has(i) && world.gen[i]) { c.drawImage(regMini(i), ox, oy); regs.push([i, ox, oy]); }
      else { c.fillStyle = '#141846'; c.fillRect(ox, oy, RW, RH); c.fillStyle = '#1c2158'; for (let y = 0; y < RH; y += 4) for (let x = (y / 4) % 2 * 2; x < RW; x += 4) c.fillRect(ox + x, oy + y, 2, 2); c.font = 'bold 22px PixelPingo, monospace'; c.textAlign = 'center'; c.fillStyle = '#3a4190'; c.fillText('?', ox + RW / 2, oy + RH / 2 + 8); }
      c.strokeStyle = 'rgba(10,12,40,.55)'; c.lineWidth = 1; c.strokeRect(ox + .5, oy + .5, RW - 1, RH - 1);
    }
    const dot = (tx, ty, col, r = 3, round = false) => { const x = tx, y = ty - y0 * RH; if (y < 0 || y >= rows * RH || x >= cols * RW) return; c.fillStyle = '#0b0e2e'; c.fillRect(x - r - 1, y - r - 1, r * 2 + 3, r * 2 + 3); c.fillStyle = col; if (round) { c.beginPath(); c.arc(x + .5, y + .5, r, 0, 7); c.fill(); } else c.fillRect(x - r, y - r, r * 2 + 1, r * 2 + 1); };
    for (const ch of world.chests) { const i = WM.regionIdx(ch.x, ch.y); if (seen.has(i)) dot(ch.x, ch.y, '#ffd34d', 2, true); }
    for (const b of BOSSES_X) { if (!seen.has(b.reg)) continue; const o = WM.regOrigin(b.reg); dot(o.x + b.x, o.y + b.y, '#ff4a5a', 3); }
    for (const p of portalList()) dot(Math.floor(p.x / TS), Math.floor(p.y / TS), '#c78bff', 3);
    const home = env.myHome?.(); if (home) dot(home.x, home.y, '#ffe36e', 4);
    // nomes das regiões descobertas, com contorno escuro
    // nomes em HTML por cima do mapa: texto nítido em qualquer tamanho de tela
    const W0 = cols * RW, H0 = rows * RH, names = [];
    for (const [i, ox, oy] of regs) { const n = WM.REGIONS[i].name; if (regs.some(([k, x2, y2]) => k !== i && WM.REGIONS[k].name === n && (y2 < oy || (y2 === oy && x2 < ox)))) continue; names.push(`<span class="${i === cur ? 'cur' : ''}" style="left:${(ox + RW / 2) / W0 * 100}%;top:${(oy + 6) / H0 * 100}%">${esc(n)}</span>`); }
    env.root.querySelector('[data-mapnames]').innerHTML = names.join('');
    // você
    const px = Math.floor(P.x / TS), py = Math.floor(P.y / TS) - y0 * RH;
    if (py >= 0 && py < rows * RH) { c.fillStyle = '#0b0e2e'; c.fillRect(px - 6, py - 6, 13, 13); c.fillStyle = '#ffffff'; c.fillRect(px - 5, py - 5, 11, 11); c.fillStyle = '#ff2d6f'; c.fillRect(px - 3, py - 3, 7, 7); }
  }

  /* ── região atual ── */
  function region(idx) {
    curReg = idx; layer = WM.layerOf(idx); theme = WM.REGIONS[idx]?.theme || ''; balc = null; parts.length = 0;
    ambSwitch(AMB[idx] || (layer === 'room' ? 'room' : ''));
  }

  /* ── desenho no mundo ── */
  function entities(list, vis, now) {
    for (const p of portals.values()) if (vis(p.x, p.y)) list.push({ y: p.y, fn: c => { drawPortal(c, p.x, p.y, now, p.uid === myId()); if (Math.hypot(P.x - p.x, P.y - p.y) < 70) env.label(c, p.name, p.x, p.y - 44, p.uid === myId() ? '#c78bff' : '#8be9ff'); } });
    // ataques dos chefões: círculos que avisam antes de bater
    A.entities(list, vis, now);
    for (const q of bolts) list.push({ y: q.y + 20, fn: c => { c.fillStyle = '#171433'; c.fillRect(Math.round(q.x) - 4, Math.round(q.y) - 4, 9, 9); c.fillStyle = q.col; c.fillRect(Math.round(q.x) - 3, Math.round(q.y) - 3, 7, 7); c.fillStyle = '#fff'; c.fillRect(Math.round(q.x) - 1, Math.round(q.y) - 2, 2, 2); } });
    for (let i = tele.length - 1; i >= 0; i--) { const q = tele[i], a = (now - q.t0) / q.dur; if (a > 1.25) { tele.splice(i, 1); continue; } list.push({ y: q.y - 400, fn: c => drawTele(c, q, a, now) }); }
    // aura dos chefões
    for (const [id, st] of env.aniNow) { const sp = WM.ANI_SPAWNS[id]?.sp, b = BOSS[sp]; if (!b || !vis(st.x * TS, st.y * TS)) continue; list.push({ y: (st.y + 1) * TS - 1, fn: c => { const x = st.x * TS + 8, y = st.y * TS + 14, k = (Math.sin(now * 4) + 1) / 2, R = 10 + b.sc * 6; c.globalAlpha = .25 + k * .2; c.fillStyle = b.acc; for (let a2 = 0; a2 < 24; a2++) { const an = a2 / 24 * Math.PI * 2 + now; c.fillRect(Math.round(x + Math.cos(an) * R), Math.round(y + Math.sin(an) * R * .45), 2, 2); } c.globalAlpha = 1; } }); }
  }
  function drawTele(c, q, a, now) {
    if (!(a >= 0)) return; // golpe agendado para daqui a pouco (chuva de golpes): ainda não aparece
    const done = a >= 1; c.save(); c.globalAlpha = done ? Math.max(0, 1 - (a - 1) * 4) : .35 + .25 * Math.sin(now * 20);
    if (q.kind === 'ring') { const R = Math.min(1, a) * q.r; c.strokeStyle = '#ff4a5a'; c.lineWidth = 3; c.beginPath(); c.ellipse(q.x, q.y, R, R * .55, 0, 0, Math.PI * 2); c.stroke(); }
    else { c.fillStyle = done ? '#ffe36e' : '#ff3a4a'; c.beginPath(); c.ellipse(q.x, q.y, q.r * (done ? 1 : Math.min(1, a + .2)), q.r * .55 * (done ? 1 : Math.min(1, a + .2)), 0, 0, Math.PI * 2); c.fill(); c.globalAlpha *= .9; c.strokeStyle = '#fff'; c.lineWidth = 1; c.beginPath(); c.ellipse(q.x, q.y, q.r, q.r * .55, 0, 0, Math.PI * 2); c.stroke(); }
    c.restore();
  }
  // chefões: escolhem um golpe a cada poucos segundos enquanto perseguem
  function bossTick(now) {
    for (const [id, st] of env.aniNow) {
      const a = WM.ANI_SPAWNS[id], b = BOSS[a?.sp]; if (!b) continue; const def = WM.ANI[a.sp];
      if (!(st.dp < 220)) { bossAtk.delete(id); continue; }
      if (!introSeen.has(id)) { introSeen.add(id); intro = { name: b.name, sub: WM.REGIONS[b.reg]?.name || '', t0: now, col: b.acc }; }
      const hpk = bossHp.get(id), angry = hpk && hpk.hp / hpk.max < .5;
      let s = bossAtk.get(id); if (!s) { s = { next: now + 2.5 }; bossAtk.set(id, s); }
      if (now < s.next) continue; s.next = now + (3.2 + Math.random() * 1.6) * (angry ? .6 : 1);
      const bx = st.x * TS + 8, by = st.y * TS + 12, pick = Math.random(), big = b.sc >= 3;
      if (angry && pick < .3) { const n = big ? 12 : 8, a0 = Math.atan2(P.y - by, P.x - bx); for (let k = 0; k < n; k++) { const an = a0 + (k - (n - 1) / 2) * .22; bolts.push({ x: bx, y: by - 6, vx: Math.cos(an) * 120, vy: Math.sin(an) * 120, t0: now, a, st, def, col: b.acc }); } continue; }
      if (pick < .4) tele.push({ kind: 'slam', x: P.x, y: P.y - 2, r: big ? 34 : 26, t0: now, dur: .95, a, st, def });
      else if (pick < .7) tele.push({ kind: 'ring', x: bx, y: by, r: 150, t0: now, dur: 1.4, a, st, def, hit: 0 });
      else for (let k = 0; k < (big ? 5 : 3); k++) { const an = Math.random() * Math.PI * 2, d = 10 + Math.random() * 46; tele.push({ kind: 'rain', x: P.x + Math.cos(an) * d, y: P.y + Math.sin(an) * d * .6, r: 16, t0: now + k * .18, dur: 1.1, a, st, def }); }
    }
    for (let i = bolts.length - 1; i >= 0; i--) { const q = bolts[i], dt = Math.min(.05, now - (q.t || now)); q.t = now; q.x += q.vx * dt; q.y += q.vy * dt; if (now - q.t0 > 2.4) { bolts.splice(i, 1); continue; } if (Math.hypot(P.x - q.x, P.y - 10 - q.y) < 9) { bolts.splice(i, 1); env.touchFoe(q.a, q.st, q.def, 1); } }
    // quem está dentro na hora do golpe apanha (o servidor limita e calcula o dano)
    for (const q of tele) {
      const a2 = (now - q.t0) / q.dur; if (q.done || a2 < 0) continue;
      if (q.kind === 'ring') { const R = Math.min(1, a2) * q.r, d = Math.hypot((P.x - q.x), (P.y - q.y) / .55); if (a2 > .15 && Math.abs(d - R) < 9) { q.done = 1; env.touchFoe(q.a, q.st, q.def, 1); } if (a2 >= 1) q.done = 1; continue; }
      if (a2 >= 1) { q.done = 1; if (Math.hypot(P.x - q.x, (P.y - q.y) / .55) <= q.r) env.touchFoe(q.a, q.st, q.def, 1); for (let i = 0; i < 6; i++) parts.push({ x: q.x - env.camX(), y: q.y - env.camY(), vx: (Math.random() - .5) * 60, vy: -Math.random() * 50, life: .5, t: 0, col: '#ffe36e', s: 2, scr: 1 }); }
    }
  }

  /* ── por cima de tudo: luz, partículas, barra do chefão, transição ── */
  function lightsNow(camX, camY, VW, VH, now) {
    const L = [], inv = getInv(), pb = getProf().pb || {}, lant = (inv.lanterna || 0) > 0, push = (x, y, r, k, c) => { if (x > camX - r && x < camX + VW + r && y > camY - r && y < camY + VH + r) L.push({ x: x - camX, y: y - camY, r, k, c }); };
    const flick = 1 + Math.sin(now * 13) * .03 + Math.sin(now * 7.3) * .03;
    push(P.x, P.y - 10, (lant ? 150 : 82) * (1 + (pb.luz || 0)) * flick, 1.05, [1, .86, .62]);
    for (const o of env.others().values()) push(o.x, o.y - 10, 70, .8, [1, .86, .62]);
    for (const p of portals.values()) push(p.x, p.y - 14, 60, .9, [.7, .45, 1]);
    const x0 = Math.floor(camX / TS) - 4, y0 = Math.floor(camY / TS) - 4, x1 = Math.ceil((camX + VW) / TS) + 4, y1 = Math.ceil((camY + VH) / TS) + 4;
    for (const n of world.nodesIn(x0, y0, x1, y1)) { const g = glowsOf(n.type); if (g) push((n.x + .5) * TS, (n.y + .3) * TS, 46, .55, hex3(g)); }
    if (litN !== world.props.length) { litN = world.props.length; litProps = world.props.filter(p => p.k === 'cristalluz' || p.k === 'warp' || p.k === 'altar'); }
    for (const p of litProps) if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1) push((p.x + p.w / 2) * TS, p.y * TS, p.k === 'cristalluz' ? 84 : 52, .8, p.k === 'cristalluz' ? [.55, .9, 1] : [.6, .9, 1]);
    // lava e musgo brilham (amostra esparsa para não pesar)
    for (let y = y0; y <= y1; y += 2) for (let x = x0 + (y & 2 ? 1 : 0); x <= x1; x += 2) { if (x < 0 || y < 0 || x >= WM.MW || y >= WM.MH) continue; const t = world.g[y * WM.MW + x]; if (t === WM.T.V) push((x + .5) * TS, (y + .5) * TS, 44, .7, [1, .45, .15]); else if (t === WM.T.MS && ((x * 7 + y * 3) % 5 === 0)) push((x + .5) * TS, (y + .5) * TS, 26, .35, [.4, 1, .8]); else if (t === WM.T.CR && ((x * 5 + y) % 7 === 0)) push((x + .5) * TS, (y + .5) * TS, 26, .35, [.6, .8, 1]); if (L.length >= MAXL) return L; }
    return L;
  }
  function over(ctx, now, night, camX, camY, VW, VH, fx = 1) {
    env.camX = () => camX; env.camY = () => camY; fxQ = fx; bossTick(now);
    if (layer === 'cave') {
      const [ac, fogK] = CAVE_AMB[theme] || CAVE_AMB.stone, amb = hex3(ac), Ls = lightsNow(camX, camY, VW, VH, now);
      // aparelho fraco: luz em meia resolução, recalculada um quadro sim, um não, e sem o brilho extra
      const weak = fx < .7, again = weak ? (!mask || (++lightFrame & 1) === 0) : true;
      if (again && !weak) { lightImg = null; const lw = weak ? VW >> 1 : VW, lh = weak ? VH >> 1 : VH, Lq = weak ? Ls.map(l => ({ ...l, x: l.x / 2, y: l.y / 2, r: l.r / 2 })) : Ls;
        if (!lightFail) { if (!light) { light = makeGL(lw, lh); if (!light) lightFail = true; } if (light) { light.resize(lw, lh); lightImg = light.render(Lq, amb, fogK, camX, camY, now); } }
        if (!lightImg) { light2d ||= make2D(); lightImg = light2d.render(Ls, amb, fogK, camX, camY, now, VW, VH); } }
      if (weak) { // aparelho fraco: máscara de escuro simples (sem mistura "multiplicar", que é cara sem placa de vídeo)
        if (again) { mask ||= document.createElement('canvas'); const mw = VW >> 2, mh = VH >> 2; if (mask.width !== mw || mask.height !== mh) { mask.width = mw; mask.height = mh; } const m = mask.getContext('2d'); m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, mw, mh); m.fillStyle = `rgba(${amb.map(v => Math.round(v * 60)).join(',')},.9)`; m.fillRect(0, 0, mw, mh); m.globalCompositeOperation = 'destination-out'; for (const l of Ls.slice(0, 12)) { const g = m.createRadialGradient(l.x / 4, l.y / 4, 0, l.x / 4, l.y / 4, l.r / 4); g.addColorStop(0, `rgba(0,0,0,${Math.min(1, l.k)})`); g.addColorStop(1, 'rgba(0,0,0,0)'); m.fillStyle = g; m.fillRect(l.x / 4 - l.r / 4, l.y / 4 - l.r / 4, l.r / 2, l.r / 2); } }
        ctx.drawImage(mask, 0, 0, VW, VH);
      } else {
      ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(lightImg, 0, 0, VW, VH); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .12; ctx.drawImage(lightImg, 0, 0, VW, VH); ctx.restore(); }
    }
    if (layer === 'room') { // só a sala em que você está aparece; o resto (outras salas) fica no escuro
      const tx = Math.floor(P.x / TS), ty = Math.floor(P.y / TS), i = Math.floor((tx - 1) / ROOM.w) + Math.floor((ty - 9 * 96 - 1) / ROOM.h) * 5, o = roomOrigin(Math.max(0, i));
      const x0 = o.x * TS - camX, y0 = o.y * TS - camY - 6, x1 = x0 + (ROOM.w - 2) * TS, y1 = o.y * TS - camY + (ROOM.h - 1) * TS; ctx.fillStyle = '#0c0a18';
      ctx.fillRect(0, 0, VW, Math.max(0, y0)); ctx.fillRect(0, y1, VW, VH); ctx.fillRect(0, 0, Math.max(0, x0), VH); ctx.fillRect(x1, 0, VW, VH);
    }
    ambient(ctx, now, VW, VH, night);
    // barra de vida do chefão mais perto
    let best = null; for (const [id, st] of env.aniNow) { const b = BOSS[WM.ANI_SPAWNS[id]?.sp]; if (b && st.dp < 240 && (!best || st.dp < best.st.dp)) best = { id, st, b }; }
    if (best) { const h = bossHp.get(best.id), f = h ? Math.max(0, h.hp / h.max) : 1, w = Math.min(200, VW - 120), x = (VW - w) >> 1, y = 22; ctx.fillStyle = '#171433'; ctx.fillRect(x - 2, y - 2, w + 4, 14); ctx.fillStyle = '#3a1a2a'; ctx.fillRect(x, y, w, 10); ctx.fillStyle = f > .5 ? '#ff4a5a' : f > .2 ? '#ff9a3d' : '#ffd34d'; ctx.fillRect(x, y, Math.round(w * f), 10); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x, y, Math.round(w * f), 2); drawTextCentered(ctx, best.b.name.toUpperCase(), VW >> 1, y + 2, '#ffffff'); }
    A.hud(ctx, VW, VH);
    if (flashC && now - flashT < .25) { ctx.globalAlpha = .28 * (1 - (now - flashT) / .25); ctx.fillStyle = flashC; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
    if (intro && now - intro.t0 < 2.6) { const k = now - intro.t0, a = Math.min(1, k * 3, (2.6 - k) * 2); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(10,8,30,.75)'; ctx.fillRect(0, (VH >> 1) - 24, VW, 40); ctx.fillStyle = intro.col; ctx.fillRect(0, (VH >> 1) - 24, VW, 2); ctx.fillRect(0, (VH >> 1) + 14, VW, 2); drawTextCentered(ctx, 'CHEFÃO', VW >> 1, (VH >> 1) - 18, intro.col); drawTextCentered(ctx, intro.name.toUpperCase(), VW >> 1, (VH >> 1) - 6, '#ffffff'); drawTextCentered(ctx, intro.sub, VW >> 1, (VH >> 1) + 5, '#c9cdf5'); ctx.globalAlpha = 1; }
    if (victory && now - victory.t0 < 4) { const k = now - victory.t0; for (let i = 0; i < 40; i++) { const x = (i * 53 + k * 30 * (1 + i % 3)) % VW, y = ((i * 37) % VH + k * 60 * (1 + i % 2)) % VH; ctx.fillStyle = ['#ffd34d', '#ff6a9a', '#6ff0b8', '#8be9ff'][i % 4]; ctx.fillRect(x | 0, y | 0, 3, 2); } ctx.globalAlpha = Math.min(1, (4 - k) * 2); drawTextCentered(ctx, 'CHEFÃO DERROTADO!', VW >> 1, 40, victory.col); drawTextCentered(ctx, victory.name.toUpperCase(), VW >> 1, 52, '#ffffff'); ctx.globalAlpha = 1; }
    if (fade > 0) { ctx.fillStyle = `rgba(10,8,24,${Math.min(1, fade)})`; ctx.fillRect(0, 0, VW, VH); fade = Math.max(0, fade - .045); }
  }
  function ambient(ctx, now, VW, VH, night) {
    const kind = AMB[curReg] || ''; if (!kind || kind === 'room' || fxQ <= 0) { drawParts(ctx, now); return; }
    const max = fxQ < .6 ? 0 : Math.round((kind === 'cave' ? 26 : kind === 'gulls' ? 4 : 34) * (fxQ >= .9 ? 1 : .5)); // perfis Baixa e Mínima: sem partículas
    let live = 0; for (const p of parts) if (!p.scr) live++;
    for (; live < max; live++) {
      const p = { x: Math.random() * VW, y: Math.random() * VH, t: 0, life: 4 + Math.random() * 5, s: 1, ph: Math.random() * 6 };
      if (kind === 'spores') Object.assign(p, { vx: (Math.random() - .5) * 6, vy: -4 - Math.random() * 6, col: Math.random() < .5 ? '#7affd8' : '#c8a8ff', glow: 1 });
      else if (kind === 'embers') Object.assign(p, { vx: (Math.random() - .5) * 10, vy: -14 - Math.random() * 18, col: Math.random() < .6 ? '#ff7a2a' : '#ffe36e', glow: 1, y: VH * (.5 + Math.random() * .5) });
      else if (kind === 'leaves') Object.assign(p, { vx: 6 + Math.random() * 6, vy: 8 + Math.random() * 6, col: Math.random() < .5 ? '#3f9a45' : '#58b95a', s: 2, y: -4 });
      else if (kind === 'petals') Object.assign(p, { vx: 10 + Math.random() * 8, vy: 4 + Math.random() * 5, col: Math.random() < .7 ? '#ffd23a' : '#ffffff', s: 2, x: -4 });
      else if (kind === 'dust') Object.assign(p, { vx: 14 + Math.random() * 10, vy: (Math.random() - .5) * 3, col: 'rgba(232,160,110,.55)', x: -4 });
      else if (kind === 'mist') Object.assign(p, { vx: 3 + Math.random() * 4, vy: 0, col: 'rgba(220,228,255,.10)', s: 18 + Math.random() * 20, life: 8 + Math.random() * 6 });
      else if (kind === 'stars') Object.assign(p, { vx: 0, vy: -2, col: '#ffffff', glow: 1 });
      else if (kind === 'spray') Object.assign(p, { vx: (Math.random() - .5) * 4, vy: 0, col: 'rgba(230,246,255,.8)', life: .8 + Math.random() * 1.5 });
      else if (kind === 'cave') Object.assign(p, { vx: (Math.random() - .5) * 2, vy: Math.random() < .2 ? 40 : -1.5, col: Math.random() < .2 ? '#8bc8ff' : 'rgba(200,190,230,.5)', life: 3 + Math.random() * 4 });
      else if (kind === 'gulls') Object.assign(p, { vx: 18 + Math.random() * 10, vy: (Math.random() - .5) * 4, col: '#ffffff', s: 3, gull: 1, x: -10, life: 20 });
      parts.push(p);
    }
    void night; drawParts(ctx, now);
  }
  let lastP = 0;
  function drawParts(ctx, now) {
    const dt = Math.min(.1, now - (lastP || now)); lastP = now;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.t += dt; if (p.t > p.life) { parts.splice(i, 1); continue; }
      p.x += (p.vx + Math.sin(now * 2 + p.ph) * (p.glow ? 3 : 1)) * dt; p.y += p.vy * dt; if (p.scr) p.vy += 120 * dt;
      const a = Math.min(1, p.t * 2, (p.life - p.t) * 1.5); ctx.globalAlpha = a * (p.glow ? .6 + .4 * Math.sin(now * 5 + p.ph) : 1); ctx.fillStyle = p.col;
      if (p.gull) { const w = Math.sin(now * 8 + p.ph) > 0 ? 1 : 0; ctx.fillRect(p.x | 0, p.y | 0, 2, 1); ctx.fillRect((p.x - 2) | 0, (p.y - w) | 0, 2, 1); ctx.fillRect((p.x + 2) | 0, (p.y - w) | 0, 2, 1); }
      else ctx.fillRect(p.x | 0, p.y | 0, p.s, p.s);
    }
    ctx.globalAlpha = 1;
  }

  /* ── som de ambiente (ondas, vento, gotas de caverna, selva, lava), bem baixinho ── */
  let snd = null, sndKind = '';
  function ambSwitch(kind) {
    const map = { spray: 'waves', gulls: 'waves', mist: 'wind', dust: 'wind', cave: 'cave', embers: 'lava', leaves: 'jungle', spores: 'magic', petals: 'wind', stars: 'magic' }, k = fxQ < .6 ? '' : map[kind] || ''; // aparelho fraco: sem som de ambiente
    if (k === sndKind) return; sndKind = k; try { snd?.stop(); } catch { /* já parou */ } snd = null; if (!k || isMuted()) return;
    const A = audio(); if (!A) return; const { ctx: ac, master } = A, out = ac.createGain(); out.gain.value = 0; out.connect(master); out.gain.linearRampToValueAtTime(k === 'cave' ? .05 : .035, ac.currentTime + 2);
    const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0); let last = 0; for (let i = 0; i < len; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; const f = ac.createBiquadFilter(); f.type = k === 'waves' ? 'lowpass' : k === 'lava' ? 'lowpass' : 'bandpass'; f.frequency.value = { waves: 600, wind: 900, cave: 300, lava: 220, jungle: 2400, magic: 1600 }[k];
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = k === 'waves' ? .12 : .07; lg.gain.value = k === 'waves' ? .5 : .25; lfo.connect(lg); lg.connect(out.gain);
    src.connect(f); f.connect(out); src.start(); lfo.start();
    let tid = 0; const blip = () => { if (sndKind !== k) return; if (!isMuted()) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = k === 'cave' ? 900 + Math.random() * 700 : k === 'jungle' ? 1800 + Math.random() * 1600 : 1200 + Math.random() * 1200; g.gain.setValueAtTime(.0001, ac.currentTime); g.gain.exponentialRampToValueAtTime(k === 'cave' ? .05 : .025, ac.currentTime + .01); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + (k === 'cave' ? .35 : .15)); if (k === 'jungle') o.frequency.exponentialRampToValueAtTime(o.frequency.value * 1.4, ac.currentTime + .12); o.connect(g); g.connect(master); o.start(); o.stop(ac.currentTime + .4); } tid = setTimeout(blip, (k === 'cave' ? 1400 : 2600) + Math.random() * 4000); };
    if (k === 'cave' || k === 'jungle' || k === 'magic') tid = setTimeout(blip, 1500);
    snd = { stop() { clearTimeout(tid); out.gain.cancelScheduledValues(ac.currentTime); out.gain.linearRampToValueAtTime(0, ac.currentTime + .8); setTimeout(() => { try { src.stop(); lfo.stop(); out.disconnect(); } catch { /* fim */ } }, 900); } };
  }
  function destroy() { try { snd?.stop(); } catch { /* fim */ } }

  return { bind, consider, handles, act, key, openMap, region, entities, over, destroy, layer: () => layer, attack: () => A.attack(), arsenal: () => A.open() };
}
