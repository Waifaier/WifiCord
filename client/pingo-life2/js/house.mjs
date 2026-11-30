// Casa Pingo — a casa compartilhada. Até 4 Pingos moram juntos, andam, se abraçam, brincam e decoram.
// O servidor decide tudo (quem mora, o que pode ser colocado, distância das interações);
// aqui só se desenha e se anima. Os Pingos usam o mesmo desenho do quarto (drawPingo).
import { CATALOG, SLOT_LABEL } from '../shared/content.mjs?v=20261116-life2f';
import { drawPingo, drawWindow, drawWall, FURNITURE, timeInfo, box, ell, shadow, heart, star, mix, shade, TAU, clamp } from './art.mjs?v=20261116-life2j';
import { lookFromRoom } from './play.mjs?v=20261116-life2j';
import { icon } from './icons.mjs?v=20261116-life2f';
import { sfx } from './sfx.mjs?v=20261116-life2f';
import { drawPingoFast, drawWindowCached, spriteMode } from './pingo-cache.mjs?v=20261117-casa2';
import { Perf } from './perf.mjs?v=20261119-perf1';

const W = 640, H = 480, HORIZON = 300;
const WALK = { x0: 60, x1: 580, y0: 362, y1: 462, speed: 150 };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

const THEMES = {
  aconchego: ['Aconchego', { wallA: '#7183e0', wallB: '#5766cc', floorA: '#8a6ba6', floorB: '#7d5f99', base: '#5a4380' }],
  menta: ['Menta', { wallA: '#6fd3b4', wallB: '#48b996', floorA: '#d8c9a0', floorB: '#c9b88a', base: '#2f8f74' }],
  'por-do-sol': ['Pôr do sol', { wallA: '#ff9a6b', wallB: '#e8707d', floorA: '#a8607e', floorB: '#96506f', base: '#7a3a5c' }],
  neon: ['Neon', { wallA: '#3b2f86', wallB: '#2a2068', floorA: '#2b2757', floorB: '#221e4a', base: '#7a4dff' }],
  madeira: ['Madeira', { wallA: '#d9b98c', wallB: '#c59f6f', floorA: '#8d5b3a', floorB: '#7b4c2f', base: '#5c3a22' }],
  nuvem: ['Nuvem', { wallA: '#cfe3ff', wallB: '#b4cdf5', floorA: '#e9e4ff', floorB: '#dcd6f6', base: '#9aaee0' }],
};
const EMOTES = [['feliz', 'Feliz', '♥'], ['coracao', 'Amo', '♥'], ['risada', 'Rir', 'ha!'], ['sono', 'Sono', 'Zz'], ['bravo', 'Bravo', '#!'], ['pensando', 'Pensar', '…'], ['surpreso', 'Uau', '!'], ['ola', 'Oi', 'oi!'], ['dancar', 'Dançar', '♪'], ['chorar', 'Chorar', 'buá'], ['festa', 'Festa', '★'], ['fome', 'Fome', 'nham']];
const GLYPH = { feliz: ['#ff6fa3', '♥'], coracao: ['#ff6fa3', '♥'], risada: ['#ffc83d', 'ha ha'], sono: ['#98a3d8', 'Zz'], bravo: ['#ff6b7a', '#!'], pensando: ['#98a3d8', '…'], surpreso: ['#ffc83d', '!'], ola: ['#09d5e4', 'oi!'], dancar: ['#6ff0b8', '♪'], chorar: ['#5fb0ff', 'buá'], festa: ['#ffc83d', '★'], fome: ['#ff9f43', 'nham'] };
const ACTS = [['abraco', 'Abraçar', 'heart'], ['highfive', 'Bater na mão', 'star'], ['brincar', 'Brincar', 'ball'], ['cocegas', 'Cócegas', 'smile'], ['dancar', 'Dançar', 'music'], ['carinho', 'Carinho', 'heart']];
const ACT_DUR = { abraco: 1.8, highfive: 1.0, brincar: 3.2, cocegas: 1.8, dancar: 3.2, carinho: 1.2 };
const REACH = { abraco: 170, highfive: 170, brincar: 200, cocegas: 170, dancar: 220, carinho: 170 };
const KEYLABEL = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='];
const KEYCODE = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];
const KEYDIR = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
const BED_COVER = { 'cama-azul': '#4e6bff', 'cama-nuvem': '#f2f4ff', 'cama-foguete': '#e8505b' };
const LAMP_RGB = { 'luz-abajur': '255,196,107', 'luz-lava': '255,111,208', 'luz-estrela': '255,227,110', 'luz-wifi': '9,213,228' };

let cssLoaded = false;
function loadCss() {
  if (cssLoaded) return; cssLoaded = true;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../house.css?v=20261213-veiculo2', import.meta.url).href; document.head.append(l);
}
async function hapi(method, path, body) {
  let r;
  try { r = await fetch('/api/pingo-life/house' + path, { method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw new Error('Sem conexão. Tente de novo em instantes.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || 'Não deu certo. Tente de novo.'), { status: r.status });
  return d;
}

export function openHouse(host, home, hooks = {}) {
  loadCss();
  return new Promise(resolve => {
    const root = document.createElement('div');
    root.className = 'game-over house'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Casa Pingo');
    root.innerHTML = `<div class="house-top"><button class="btn ghost small" data-x aria-label="Sair">${icon('back')}<span>Sair</span></button><strong data-title>Casa Pingo</strong><span class="house-who" data-who></span>${hooks.world ? '<button class="btn small" data-door>Porta ➜ Mundo</button>' : ''}</div>
      <div class="house-main" data-main></div>`;
    host.append(root);
    const $ = s => root.querySelector(s);
    const visitId = Number(hooks.visit) || 0, visitors = new Map();
    let V = null, socket = null, closed = false, raf = 0, skew = 0, tab = 'moradores', note = '', busy = false;
    let sel = null, pending = null, friends = null, friendsKey = '', loadingFriends = false, confirmLeave = false, confirmKick = null;
    const pets = new Map(), fx = [], parts = [], emotes = new Map(), pointer = { x: 320, y: 420, in: false };
    const D = { pick: null, sel: null, drag: null };
    let cv = null, ctx = null, bgKey = '', bg = null, last = performance.now(), refetchT = 0;
    // a sala cresce para a direita quando a casa evolui por fora; a tela mostra 640 px de cada vez e acompanha o seu Pingo
    let EX = 0, camX = 0, camR = 0, camHold = 0;
    const WING_NAMES = ['Sala', 'Cozinha', 'Quarto de hóspedes', 'Biblioteca', 'Ateliê', 'Jardim de inverno', 'Salão de festas', 'Observatório'];
    /* qualidade: mede o tempo dos quadros e, se o aparelho não acompanha, liga o modo leve (Pingos em imagem, janela em cache, sem brilhos, tela menos nítida) */
    const Q = { low: false, lastDraw: 0 };
    const spriteBefore = { on: spriteMode.on, fps: spriteMode.fps };
    // nível de desempenho vem de perf.mjs (teste do aparelho + governador); aqui só aplicamos
    const applyPerf = () => { const pf = Perf.profile; Q.low = Perf.tier >= 1; spriteMode.on = pf.spr > 0; if (pf.spr) spriteMode.fps = pf.spr; if (cv) resizeCv(); };
    const offPerf = Perf.on(applyPerf); Perf.setLabel('casa'); applyPerf();
    const serverNow = () => Date.now() + skew;
    const me = () => V?.me;
    const member = id => V?.house?.members.find(m => m.id === id);
    const toast = (text, bad) => { note = text; const n = $('[data-note]'); if (n) { n.textContent = text; n.className = 'house-note' + (bad ? ' bad' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => { if (n) n.textContent = ''; }, 3200); } };

    /* ───────── posição (mesma conta do servidor) ───────── */
    const posAt = (p, t = serverNow()) => {
      const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), run = WALK.speed * Math.max(0, t - p.t0) / 1000;
      if (d <= run || d === 0) return { x: p.tx, y: p.ty, moving: false, dx, dy };
      return { x: p.x + dx / d * run, y: p.y + dy / d * run, moving: true, dx, dy };
    };
    const petFor = id => { let p = pets.get(id); if (!p) { const m = member(id); p = { id, x: m?.x ?? 320, y: m?.y ?? 420, tx: m?.x ?? 320, ty: m?.y ?? 420, t0: serverNow(), phase: Math.random() * 6, face: 1, look: 0 }; pets.set(id, p); } return p; };

    /* ───────── conexão em tempo real ───────── */
    function connect() {
      if (socket || closed || !V?.house) return;
      const io = window.parent?.io || window.io;
      if (typeof io !== 'function') { toast('Tempo real indisponível. Recarregue o WifiCord.', true); return; }
      socket = io('/pingo-casa', { transports: ['websocket', 'polling'], reconnection: true, auth: visitId ? { visit: visitId } : {} });
      socket.on('presence', d => {
        skew = d.now - Date.now(); const ids = new Set(d.list.map(p => p.id));
        for (const m of V?.house?.members || []) m.online = ids.has(m.id);
        visitors.clear(); for (const p of d.list) { if (p.v) visitors.set(p.id, { id: p.id, name: p.v.name, pet: p.v.pet, room: p.v.room, online: true }); Object.assign(petFor(p.id), { x: p.x, y: p.y, tx: p.tx, ty: p.ty, t0: p.t0 }); }
        for (const id of [...pets.keys()]) if (!ids.has(id)) pets.delete(id);
        paintPanel();
      });
      socket.on('p:join', p => { Object.assign(petFor(p.id), { x: p.x, y: p.y, tx: p.x, ty: p.y, t0: serverNow() }); if (p.v) { visitors.set(p.id, { id: p.id, name: p.v.name, pet: p.v.pet, room: p.v.room, online: true }); toast(`${p.v.name} entrou para visitar.`); return; } const m = member(p.id); if (m) m.online = true; scheduleRefetch(); if (m && p.id !== me()) toast(`${m.name} chegou na casa.`); paintPanel(); paintDock(); });
      socket.on('p:leave', p => { pets.delete(p.id); visitors.delete(p.id); const m = member(p.id); if (m) Object.assign(m, { online: false, lastSeen: serverNow(), x: p.x, y: p.y }); scheduleRefetch(); paintDock(); paintPanel(); });
      socket.on('p:move', p => Object.assign(petFor(p.id), { x: p.x, y: p.y, tx: p.tx, ty: p.ty, t0: p.t0 }));
      socket.on('p:emote', p => { emotes.set(p.id, { kind: p.kind, t0: performance.now() / 1000 }); if (p.id !== me()) sfx.pop(); });
      socket.on('p:act', p => {
        fx.push({ kind: p.kind, a: p.from, b: p.to, t0: performance.now() / 1000, dur: ACT_DUR[p.kind] || 1.5, lastP: 0 });
        if (p.kind === 'abraco' || p.kind === 'carinho') sfx.heart(); else sfx.pop();
        if (p.bond) { const k = V?.house?.bonds.find(b => b.a === p.bond.a && b.b === p.bond.b); if (k) Object.assign(k, p.bond); else V?.house?.bonds.push({ ...p.bond }); if (p.bond.up) toast(`${member(p.from)?.name || 'Os dois'} e ${member(p.to)?.name || 'amigo'} agora são ${p.bond.label}!`); paintDock(); paintPanel(); }
      });
      socket.on('house:changed', () => scheduleRefetch());
      socket.on('house:kicked', () => { toast('Você não mora mais nesta casa.', true); closeSocket(); refetch(); });
      socket.on('connect_error', e => toast('Conexão: ' + e.message, true));
      socket.on('connect', () => scheduleRefetch());
    }
    function closeSocket() { const s = socket; socket = null; try { s?.disconnect(); } catch { /* já caiu */ } }
    const emit = (ev, data) => new Promise((res, rej) => {
      if (!socket?.connected) return rej(new Error('Sem conexão com a casa.'));
      socket.timeout(4000).emit(ev, data, (err, v) => (err ? rej(new Error('Sem resposta.')) : v?.error ? rej(new Error(v.error)) : res(v)));
    });
    function scheduleRefetch() { clearTimeout(refetchT); refetchT = setTimeout(refetch, 180); }
    async function refetch() {
      if (closed) return;
      try { setView(await hapi('GET', visitId ? '/visit/' + visitId : '/')); } catch (e) { toast(e.message, true); }
    }
    function setView(v) {
      const had = !!V?.house; V = v; EX = Math.max(0, Math.min(2240, Number(V.extra) || 0)); if (!EX) { camX = 0; camR = 0; } for (const b of document.querySelectorAll('[data-scroll]')) b.hidden = !EX;
      if (V.house) {
        for (const m of V.house.members) { const p = pets.get(m.id); if (!p && m.online) petFor(m.id); }
        for (const [id] of pets) if (!member(id) && !visitors.has(id)) pets.delete(id);
        if (sel && !member(sel)) sel = null;
        if (!socket) connect();
        const fk = V.house.members.length + ':' + V.house.ownerId; if (fk !== friendsKey) { friendsKey = fk; friends = null; }
        if (V.house.ownerId === V.me && friends === null && !loadingFriends) loadFriends();
      } else { closeSocket(); pets.clear(); sel = null; }
      if (had !== !!V.house) paintAll(); else { paintHead(); paintPanel(); paintDock(); }
      if (V.house && D.sel && !V.house.furniture.some(f => f.id === D.sel)) D.sel = null;
    }

    /* ───────── telas ───────── */
    function paintHead() {
      $('[data-title]').textContent = V?.house ? V.house.name : 'Casa Pingo';
      $('[data-who]').textContent = V?.house ? `${V.house.members.length}/${V.limits.members} moradores` : '';
    }
    function paintAll() {
      cancelAnimationFrame(raf); cv = null;
      paintHead();
      if (!V?.house) return paintLobby();
      $('[data-main]').innerHTML = `<section class="house-view"><div class="house-cvwrap"><canvas data-cv aria-label="Casa Pingo. Toque no chão para andar e em um morador para interagir."></canvas><button class="house-scroll l" data-scroll="-1" aria-label="Ver o lado esquerdo da casa" ${EX ? '' : 'hidden'}>◀</button><button class="house-scroll r" data-scroll="1" aria-label="Ver o lado direito da casa" ${EX ? '' : 'hidden'}>▶</button><div class="house-note" data-note role="status"></div>
        <div class="pad" data-pad aria-label="Controle"><div class="pad-dir" role="group" aria-label="Andar">${['u', 'l', 'd', 'r'].map(d => `<button class="pad-b pad-${d}" data-dir="${d}" aria-label="${{ u: 'Para cima', l: 'Para a esquerda', d: 'Para baixo', r: 'Para a direita' }[d]}"></button>`).join('')}</div>
          <div class="pad-act"><button class="pad-b" data-padact="emote" aria-label="Fazer uma carinha">☺</button><button class="pad-b" data-padact="hug" aria-label="Abraçar o mais perto">♥</button></div></div></div>
        <div class="house-dock" data-dock></div></section><aside class="house-side"><nav class="house-tabs" data-tabs role="tablist"></nav><div class="house-panel" data-panel></div></aside>`;
      cv = $('[data-cv]'); ctx = cv.getContext('2d', { alpha: false }) || cv.getContext('2d');
      for (const b of document.querySelectorAll('[data-scroll]')) b.addEventListener('click', () => { camX = clamp(camX + Number(b.dataset.scroll) * 300, 0, EX); camHold = performance.now() + 4000; });
      bindCanvas(); resizeCv(); paintTabs(); paintPanel(); paintDock();
      last = performance.now(); raf = requestAnimationFrame(loop);
    }
    function paintLobby() {
      const inv = V.invites || [];
      $('[data-main]').innerHTML = `<section class="house-lobby"><div class="card house-hero"><h3>Monte a sua Casa Pingo</h3>
        <p class="muted">Uma casa só de vocês, com até 4 moradores: amigos, namorada, quem você quiser. Cada um traz seu Pingo, todo mundo anda junto, se abraça, brinca e decora. Quem está fora fica dormindo na cama.</p>
        <div class="house-form"><input id="h-name" maxlength="24" autocomplete="off" placeholder="Nome da casa (ex.: Toca dos Pingos)" aria-label="Nome da casa"><button class="btn primary" data-act="create">${icon('home')}Criar minha casa</button></div></div>
        <div class="card"><h4>Já tem um convite?</h4><div class="house-form"><input id="h-code" maxlength="8" autocomplete="off" placeholder="Código da casa" aria-label="Código da casa"><button class="btn" data-act="join">Entrar</button></div></div>
        ${inv.length ? `<div class="card"><h4>Convites para você</h4>${inv.map(i => `<div class="house-inv"><span><b>${esc(i.house)}</b><small class="muted">convite de ${esc(i.from)}</small></span><span><button class="btn primary small" data-inv="${i.id}" data-yes="1">Aceitar</button><button class="btn small" data-inv="${i.id}">Recusar</button></span></div>`).join('')}</div>` : ''}
        <p class="house-note ${note ? 'bad' : ''}" data-note role="status">${esc(note)}</p></section>`;
    }
    function paintTabs() {
      $('[data-tabs]').innerHTML = [['moradores', 'Moradores', 'users'], ['decorar', 'Decorar', 'sofa'], ['casa', 'Casa', 'home']].filter(t => !V?.visitor || t[0] === 'moradores')
        .map(([id, label, ic]) => `<button class="tab" role="tab" data-tab="${id}" aria-selected="${tab === id}">${icon(ic)}${label}</button>`).join('');
    }
    function paintDock() {
      const el = $('[data-dock]'); if (!el || !V?.house) return;
      const t = sel && member(sel), onl = t && pets.has(t.id) && t.online;
      const bond = t && bondWith(t.id);
      el.innerHTML = `<div class="dock-row dock-emotes" role="group" aria-label="Emoções">${EMOTES.map(([id, label], i) => `<button class="chip" data-emote="${id}" title="Tecla ${KEYLABEL[i]}">${label}<kbd>${KEYLABEL[i]}</kbd></button>`).join('')}</div>
        ${V.visitor ? '<div class="dock-row"><span class="dock-target">Você está de visita. Passeie pela casa e mande carinhas!</span></div>' : `<div class="dock-row dock-acts" role="group" aria-label="Interações">
          <span class="dock-target">${t ? `${esc(t.name)}${onl ? '' : ' (dormindo)'}${bond ? ` · ${esc(bond.label)}` : ''}` : 'Toque em um morador para interagir'}</span>
          ${ACTS.map(([id, label, ic], i) => `<button class="btn small" data-do="${id}" title="Shift + ${i + 1}" ${onl && !busy ? '' : 'disabled'}>${icon(ic)}${label}</button>`).join('')}</div>`}`;
    }
    const bondWith = id => { const a = Math.min(me(), id), b = Math.max(me(), id); const k = V?.house?.bonds.find(x => x.a === a && x.b === b); return k || { value: 0, level: 0, label: 'Colegas', next: 15 }; };
    const ago = ms => { const m = Math.max(0, Math.round((serverNow() - ms) / 60000)); return m < 1 ? 'agora há pouco' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };

    function paintPanel() {
      const el = $('[data-panel]'); if (!el || !V?.house) return;
      const keep = el.scrollTop, h = V.house, mine = h.ownerId === me();
      let html = '';
      if (tab === 'moradores') {
        html = h.members.map(m => {
          const b = m.id === me() ? null : bondWith(m.id), pct = b ? (b.next ? Math.round((b.value - ([0, 15, 60, 150][b.level])) / (b.next - [0, 15, 60, 150][b.level]) * 100) : 100) : 0;
          return `<div class="card mem ${sel === m.id ? 'sel' : ''}" data-mem="${m.id}"><canvas width="96" height="96" data-who="${m.id}"></canvas>
            <div class="mem-t"><b>${esc(m.name)}${m.id === me() ? ' (você)' : ''}</b>${m.pet ? `<small class="muted">Pingo: ${esc(m.pet)}</small>` : ''}
            <small class="${m.online ? 'on' : 'muted'}">${m.role === 'dono' ? 'dono · ' : ''}${m.online ? 'na casa agora' : `dormindo · visto ${ago(m.lastSeen)}`}</small>
            ${b ? `<div class="bond"><span>${icon('heart')}${esc(b.label)}</span><div class="prog" style="--v:${pct}%"><i></i></div></div>` : ''}</div>
            ${mine && m.id !== me() ? `<button class="btn ghost small" data-kick="${m.id}" aria-label="Tirar ${esc(m.name)} da casa">${confirmKick === m.id ? 'Confirmar?' : icon('x')}</button>` : ''}</div>`;
        }).join('');
        if (mine) {
          html += `<div class="card"><h4>Convidar</h4><p class="muted small">Mande o código para quem você quiser (a pessoa digita em “Entrar”).</p>
            <div class="house-code"><code>${esc(h.code)}</code><button class="btn small" data-act="copy">Copiar</button><button class="btn ghost small" data-act="newcode">Gerar outro</button></div>
            ${h.members.length < V.limits.members ? `<h4>Amigos</h4>${friends === null ? '<p class="muted small">Carregando amigos…</p>' : friends.length ? friends.map(f => `<div class="house-inv"><b>${esc(f.name)}</b><button class="btn small" data-invite="${f.id}">Convidar</button></div>`).join('') : '<p class="muted small">Nenhum amigo sem casa para convidar agora.</p>'}` : '<p class="muted small">A casa está cheia.</p>'}</div>`;
        } else if (V.visitor) html += '<div class="card"><h4>Você está de visita</h4><p class="muted small">Dá para passear e mandar carinhas. Para brincar junto, peça um convite para morar na casa!</p></div>';
        else html += `<div class="card"><h4>Código da casa</h4><div class="house-code"><code>${esc(h.code)}</code><button class="btn small" data-act="copy">Copiar</button></div></div>`;
      } else if (tab === 'decorar') {
        const mineOk = f => mine || f.by === me();
        const sf = D.sel && h.furniture.find(f => f.id === D.sel);
        html = `<div class="card"><h4>Tema da casa</h4><div class="themes">${Object.entries(THEMES).map(([id, [name, p]]) => `<button class="theme ${h.theme === id ? 'on' : ''}" data-theme="${id}" style="--a:${p.wallA};--b:${p.floorA}" aria-label="${name}" title="${name}"><i></i><span>${name}</span></button>`).join('')}</div></div>
          ${sf ? `<div class="card"><h4>${esc(CATALOG[sf.item]?.name || 'Móvel')}</h4><p class="muted small">Arraste na tela para mover.</p>${mineOk(sf) ? `<button class="btn small" data-rm="${sf.id}">${icon('x')}Tirar da casa</button>` : '<p class="muted small">Só o dono ou quem colocou pode tirar.</p>'}</div>` : ''}
          <div class="card"><h4>Seus móveis ${D.pick ? '· toque na casa para colocar' : ''}</h4><p class="muted small">${h.furniture.length}/${V.limits.furniture} na casa. Itens novos vêm da loja do Pingo Life.</p>
          <div class="wardrobe">${(V.wardrobe || []).map(w => `<button class="ward ${D.pick === w.id ? 'on' : ''}" data-pick="${esc(w.id)}" title="${esc(w.name)}"><canvas width="96" height="72" data-th="${esc(w.id)}"></canvas><span>${esc(w.name)}</span></button>`).join('')}</div></div>`;
      } else {
        html = `<div class="card"><h4>${esc(h.name)}</h4>
          ${mine ? `<div class="house-form"><input id="h-rename" maxlength="24" value="${esc(h.name)}" aria-label="Nome da casa"><button class="btn small" data-act="rename">Renomear</button></div>` : ''}
          <button class="btn ${confirmLeave ? 'bad' : ''}" data-act="leave">${confirmLeave ? 'Tem certeza? Toque de novo para sair' : 'Sair da casa'}</button>
          ${mine && h.members.length > 1 ? '<p class="muted small">Se você sair, o morador mais antigo vira o dono.</p>' : ''}</div>
          <div class="card"><h4>Diário da casa</h4>${h.diary.length ? h.diary.map(d => `<p class="diary"><small class="muted">${ago(d.at)}</small> ${esc(d.text)}</p>`).join('') : '<p class="muted small">Ainda não aconteceu nada.</p>'}</div>`;
      }
      el.innerHTML = html; el.scrollTop = keep;
      if (tab === 'moradores') for (const c of el.querySelectorAll('canvas[data-who]')) { const m = member(Number(c.dataset.who)); if (m) drawPingo(c.getContext('2d'), { x: 48, y: 88, s: .62, mood: m.online ? 'joy' : 'sleep', ...lookFromRoom(m.room), glow: .5, t: 1 }); }
      if (tab === 'decorar') for (const c of el.querySelectorAll('canvas[data-th]')) thumb(c, c.dataset.th);
    }
    function thumb(c, id) {
      const x = c.getContext('2d'), it = CATALOG[id]; x.clearRect(0, 0, 96, 72);
      x.save();
      try {
        if (it?.slot === 'wall') { x.translate(48, 36); x.scale(.6, .6); drawWall(x, id, 0, 0, 1); }
        else if (FURNITURE[id]) { const sc = { bed: .36, rug: .5, plant: .62, lamp: .55, screen: .6 }[it?.slot] || .5; x.translate(48, { bed: 56, rug: 42, plant: 64, lamp: 66, screen: 60 }[it?.slot] || 56); x.scale(sc, sc); FURNITURE[id](x, 0, 0, 1, { night: 0, lamp: 0 }); }
      } catch { /* item sem desenho: fica a miniatura vazia */ }
      x.restore();
    }

    /* ───────── desenho ───────── */
    function resizeCv() {
      if (!cv) return; const r = cv.getBoundingClientRect(), dpr = Math.max(.6, Math.min(Perf.profile.dpr, window.devicePixelRatio || 1, Math.sqrt(Perf.profile.px / Math.max(1, r.width * r.height))));
      const w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; bgKey = ''; }
    }
    const nightPal = p => ({ wallA: mix(p.wallA, '#141a4a', .55), wallB: mix(p.wallB, '#0e1340', .55), floorA: mix(p.floorA, '#141a4a', .5), floorB: mix(p.floorB, '#0e1340', .5), base: mix(p.base, '#0e1340', .5) });
    function buildBg(P, key) {
      bg = bg || document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height;
      const c = bg.getContext('2d'), k = cv.width / W; c.setTransform(k, 0, 0, k, -camR * k, 0); const X0 = camR - 2, XW = W + 4;
      const g = c.createLinearGradient(0, 0, 0, HORIZON); g.addColorStop(0, P.wallA); g.addColorStop(1, P.wallB); c.fillStyle = g; c.fillRect(X0, 0, XW, HORIZON + 6);
      c.fillStyle = 'rgba(255,255,255,.06)'; for (let x = Math.floor(X0 / 48) * 48; x < X0 + XW; x += 48) c.fillRect(x, 0, 24, HORIZON);
      c.fillStyle = shade(P.wallA, -.25); c.fillRect(X0, 0, XW, 10); c.fillStyle = P.base; c.fillRect(X0, HORIZON - 8, XW, 16); c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(X0, HORIZON - 8, XW, 3);
      const fg = c.createLinearGradient(0, HORIZON + 8, 0, H); fg.addColorStop(0, P.floorB); fg.addColorStop(1, P.floorA); c.fillStyle = fg; c.fillRect(X0, HORIZON + 8, XW, H - HORIZON);
      c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1.2;
      for (let i = Math.floor((camR - 320) / 120) + 1; i <= Math.ceil((camR + W - 320) / 120) + 9; i++) { const x0 = 320 + (i - 4) * 78 * .4 + (i - 4) * 28, x1 = 320 + (i - 4) * 120; c.beginPath(); c.moveTo(x0, HORIZON + 8); c.lineTo(x1, H); c.stroke(); }
      c.globalAlpha = .12; for (const y of [322, 345, 376, 416, 462]) { c.beginPath(); c.moveTo(X0, y); c.lineTo(X0 + XW, y); c.stroke(); } c.globalAlpha = 1;
      bgKey = key;
    }
    const hour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
    function poseOf(id, now) {
      const o = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, mood: null, eyes: null };
      for (const f of fx) {
        if (f.a !== id && f.b !== id) continue;
        const u = (now - f.t0) / f.dur; if (u < 0 || u > 1) continue;
        const k = u < .15 ? u / .15 : u > .85 ? (1 - u) / .15 : 1, other = f.a === id ? f.b : f.a, op = pets.get(other), mp = pets.get(id);
        const dir = op && mp ? Math.sign(posAt(op).x - posAt(mp).x) || 1 : 1;
        if (f.kind === 'abraco') { o.dx += dir * 12 * k; o.rot += dir * .12 * k; o.sy *= 1 - .05 * Math.sin(u * 22) * k; o.eyes = 'love'; o.mood = 'joy'; }
        else if (f.kind === 'highfive') { o.dy -= 34 * Math.sin(clamp(u / .6, 0, 1) * Math.PI); o.rot += dir * .1 * Math.sin(clamp(u / .6, 0, 1) * Math.PI); o.eyes = 'happy'; o.mood = 'joy'; }
        else if (f.kind === 'brincar') { o.dy -= 20 * Math.abs(Math.sin(u * Math.PI * 6 + (f.a === id ? 0 : Math.PI / 2))); o.eyes = 'happy'; o.mood = 'joy'; }
        else if (f.kind === 'cocegas') { const amp = f.b === id ? .2 : .08; o.rot += Math.sin(u * 70) * amp * k; o.dx += Math.sin(u * 55) * 3 * k; o.eyes = 'happy'; o.mood = 'joy'; }
        else if (f.kind === 'dancar') { o.rot += Math.sin(u * Math.PI * 8) * .16; o.dy -= 14 * Math.abs(Math.sin(u * Math.PI * 8)); o.sx *= Math.sin(u * Math.PI * 8) > 0 ? 1 : -1; o.eyes = 'happy'; o.mood = 'joy'; }
        else if (f.kind === 'carinho') { o.sy *= 1 - .08 * Math.sin(u * Math.PI) * (f.b === id ? 1 : 0); o.eyes = 'love'; o.mood = 'joy'; }
      }
      return o;
    }
    function fxParticles(now) {
      for (const f of fx) {
        const u = (now - f.t0) / f.dur; if (u < 0 || u > 1) continue;
        const A = pets.get(f.a), B = pets.get(f.b); if (!A || !B) continue;
        const pa = posAt(A), pb = posAt(B), mx = (pa.x + pb.x) / 2, my = Math.min(pa.y, pb.y) - 70;
        if (now - f.lastP > (f.kind === 'dancar' ? .28 : .2)) {
          f.lastP = now;
          const kind = f.kind === 'dancar' ? 'note' : f.kind === 'highfive' && u > .25 && u < .4 ? 'star' : f.kind === 'cocegas' ? 'ha' : (f.kind === 'highfive' ? null : 'heart');
          if (kind) parts.push({ x: mx + (Math.random() - .5) * 30, y: my, vx: (Math.random() - .5) * 20, vy: -34 - Math.random() * 20, t0: now, life: 1.1, kind });
        }
      }
      for (let i = parts.length - 1; i >= 0; i--) if (now - parts[i].t0 > parts[i].life) parts.splice(i, 1);
      for (let i = fx.length - 1; i >= 0; i--) if (now - fx[i].t0 > fx[i].dur + .2) fx.splice(i, 1);
    }
    function label(c, x, y, text, me2, on) {
      c.font = '800 12px Nunito, sans-serif'; c.textAlign = 'center';
      const w = c.measureText(text).width + 22;
      c.fillStyle = me2 ? 'rgba(20,28,80,.85)' : 'rgba(30,20,50,.62)'; c.beginPath(); c.roundRect ? c.roundRect(x - w / 2, y - 12, w, 18, 9) : c.rect(x - w / 2, y - 12, w, 18); c.fill();
      c.fillStyle = on ? '#6ff0b8' : '#98a3d8'; c.beginPath(); c.arc(x - w / 2 + 9, y - 3, 3, 0, TAU); c.fill();
      c.fillStyle = me2 ? '#7ff0ff' : '#ffe0f0'; c.fillText(text, x + 4, y + 1);
    }
    function bubble(c, x, y, kind, age) {
      const [col, g] = GLYPH[kind] || ['#fff', '?'], pop = smooth(age / .25), s = pop * (1 + .06 * Math.sin(age * 8));
      c.save(); c.translate(x, y); c.scale(s, s); c.globalAlpha = Math.min(1, (2.4 - age) * 2.5);
      c.font = '400 17px "Lilita One", sans-serif'; const w = Math.max(34, c.measureText(g).width + 20);
      c.fillStyle = '#f6f4ff'; c.strokeStyle = '#0d1226'; c.lineWidth = 2.4; c.beginPath(); c.roundRect ? c.roundRect(-w / 2, -26, w, 30, 14) : c.rect(-w / 2, -26, w, 30); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(-5, 4); c.lineTo(0, 12); c.lineTo(5, 4); c.fillStyle = '#f6f4ff'; c.fill(); c.stroke();
      c.fillStyle = col; c.textAlign = 'center'; c.fillText(g, 0, -4); c.restore();
    }
    function drawPart(c, p, now) {
      const a = (now - p.t0) / p.life, x = p.x + p.vx * (now - p.t0), y = p.y + p.vy * (now - p.t0);
      c.save(); c.globalAlpha = 1 - a * a;
      if (p.kind === 'heart') heart(c, x, y, 7, '#ff6fa3', 1.6);
      else if (p.kind === 'star') star(c, x, y, 9, '#ffe36e', 1.6);
      else { c.font = '400 20px "Lilita One", sans-serif'; c.textAlign = 'center'; c.fillStyle = p.kind === 'note' ? '#6ff0b8' : '#ffc83d'; c.fillText(p.kind === 'note' ? '♪' : 'ha', x, y); }
      c.restore();
    }
    function furnitureBounds(f) {
      const sl = CATALOG[f.item]?.slot;
      const b = { bed: [-100, -76, 210, 90], rug: [-112, -26, 224, 52], plant: [-30, -92, 60, 96], lamp: [-22, -122, 44, 126], screen: [-56, -104, 112, 108], wall: [-46, -50, 92, 100] }[sl] || [-40, -60, 80, 70];
      return { x: f.x + b[0], y: f.y + b[1], w: b[2], h: b[3] };
    }
    // plaquinha com o nome de cada ala na parede (só aparece quando a casa já tem mais de uma)
    function drawWingNames(c) {
      c.save(); c.font = '400 12px "Lilita One", sans-serif'; c.textAlign = 'center';
      for (let j = 0; j <= EX / 320; j++) { const cx = j ? 640 + (j - 1) * 320 + 160 : 320; if (cx + 80 < camR || cx - 80 > camR + W) continue; const nm = WING_NAMES[j] || ''; const w = c.measureText(nm).width + 18; c.fillStyle = 'rgba(20,16,50,.55)'; c.fillRect(cx - w / 2, 16, w, 20); c.fillStyle = '#ffe9a0'; c.fillText(nm, cx, 31); }
      c.restore();
    }
    function drawDoor(c, t, day) {
      c.save(); c.translate(572 + EX, 300); c.fillStyle = '#2b1f3d'; c.fillRect(-36, -118, 72, 118); c.fillStyle = '#8a5a3c'; c.fillRect(-30, -112, 60, 112); c.fillStyle = '#a8703f'; c.fillRect(-30, -112, 60, 8);
      c.fillStyle = '#6e4528'; c.fillRect(-24, -100, 20, 40); c.fillRect(4, -100, 20, 40); c.fillRect(-24, -52, 20, 40); c.fillRect(4, -52, 20, 40);
      c.fillStyle = '#ffd54a'; c.beginPath(); c.arc(19, -50, 3.2, 0, TAU); c.fill(); c.fillStyle = '#1c1f3a'; c.fillRect(-36, -118, 72, 4);
      c.fillStyle = `rgba(255,236,160,${.12 + .1 * Math.sin(t * 1.5)})`; c.fillRect(-30, -4, 60, 4);
      c.font = '400 11px "Lilita One", sans-serif'; c.textAlign = 'center'; c.fillStyle = '#e9e4ff'; c.fillText('MUNDO', 0, -124); c.restore();
    }
    function drawScene(now, t) {
      const k = cv.width / W, T = timeInfo(hour()), h = V.house, th = THEMES[h.theme] || THEMES.aconchego, day = T.day;
      if (EX) { const A = pets.get(me()); if (tab === 'decorar' && pointer.in) { if (pointer.x - camR < 70) camX -= 9; else if (pointer.x - camR > W - 70) camX += 9; } else if (A && performance.now() > camHold) { camX += (clamp(posAt(A).x - W / 2, 0, EX) - camX) * .12; } camX = clamp(camX, 0, EX); } camR = Math.round(camX);
      const key = `${h.theme}|${Math.round(day * 20)}|${cv.width}x${cv.height}|${camR}`;
      if (bgKey !== key) { const d = th[1], n = nightPal(d); const P = {}; for (const kk of Object.keys(d)) P[kk] = mix(n[kk], d[kk], day); buildBg(P, key); }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, 0, 0); ctx.setTransform(k, 0, 0, k, -camR * k, 0);
      drawWindowCached(ctx, 120, 128, T, t, drawWindow);
      if (EX) { for (let j = 1; j <= EX / 320; j++) { const wx = 640 + (j - 1) * 320 + 160; if (wx + 80 > camR && wx - 80 < camR + W) drawWindowCached(ctx, wx, 128, T, t, drawWindow); } drawWingNames(ctx); }
      if (hooks.world) drawDoor(ctx, t, day);
      for (const f of h.furniture) if (CATALOG[f.item]?.slot === 'wall') { try { drawWall(ctx, f.item, f.x, f.y, t); } catch { /* sem desenho */ } }
      const L = { night: 1 - day, lamp: .4 + .6 * (1 - day) };
      const items = [];
      for (const f of h.furniture) { const sl = CATALOG[f.item]?.slot; if (sl === 'wall' || !FURNITURE[f.item]) continue; items.push({ y: sl === 'rug' ? f.y - 200 : f.y, fn: c => FURNITURE[f.item](c, f.x, f.y, t, L), f }); }
      const beds = h.furniture.filter(f => CATALOG[f.item]?.slot === 'bed'), sleepers = [];
      let sleepIdx = 0;
      for (const m of h.members) {
        const p = pets.get(m.id), online = m.online && p;
        if (online) { const pos = posAt(p); items.push({ y: pos.y, pet: { m, p, pos } }); }
        else { const bed = beds[sleepIdx % Math.max(1, beds.length)]; const slot = sleepIdx++; const x = bed ? bed.x - 66 + Math.floor(slot / Math.max(1, beds.length)) * 40 : clamp(m.x, 100, 540), y = bed ? bed.y - 52 : clamp(m.y, 400, 460); items.push({ y: (bed ? bed.y : y) + .5, sleeper: { m, x, y, onBed: !!bed } }); }
      }
      for (const [id, v] of visitors) { const p = pets.get(id); if (p) { const pos = posAt(p); items.push({ y: pos.y, pet: { m: v, p, pos } }); } }
      items.sort((a, b) => a.y - b.y);
      for (const it of items) {
        if (it.fn) { it.fn(ctx); if (D.sel === it.f.id) { const b = furnitureBounds(it.f); ctx.save(); ctx.setLineDash([6, 5]); ctx.lineWidth = 2; ctx.strokeStyle = '#09d5e4'; ctx.strokeRect(b.x, b.y, b.w, b.h); ctx.restore(); } }
        else if (it.pet) drawMember(it.pet, now, t);
        else drawSleeper(it.sleeper, t);
      }
      // luz dos abajures à noite e brilho da tela
      if (!Q.low) { ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const f of h.furniture) {
        const sl = CATALOG[f.item]?.slot; if (sl !== 'lamp' && sl !== 'screen') continue;
        const col = sl === 'lamp' ? (LAMP_RGB[f.item] || '255,196,107') : '120,160,255', a = (sl === 'lamp' ? .12 + .3 * (1 - day) : .05 + .12 * (1 - day));
        const g = ctx.createRadialGradient(f.x, f.y - 60, 6, f.x, f.y - 60, 170); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.fillRect(f.x - 170, f.y - 230, 340, 340);
      }
      if (day > .1) { const wg = ctx.createLinearGradient(120, 200, 260, 440); wg.addColorStop(0, `rgba(255,244,200,${.14 * day})`); wg.addColorStop(1, 'rgba(255,244,200,0)'); ctx.fillStyle = wg; ctx.beginPath(); ctx.moveTo(70, 200); ctx.lineTo(180, 200); ctx.lineTo(330, 460); ctx.lineTo(150, 460); ctx.closePath(); ctx.fill(); }
      ctx.restore(); }
      for (const p of parts) drawPart(ctx, p, now);
      // bola da brincadeira
      for (const f of fx) if (f.kind === 'brincar') { const u = (now - f.t0) / f.dur; if (u < 0 || u > 1) continue; const A = pets.get(f.a), B = pets.get(f.b); if (!A || !B) continue; const pa = posAt(A), pb = posAt(B), ph = (u * 3) % 1, tt = ph < .5 ? ph * 2 : 2 - ph * 2; const bx = lerp(pa.x, pb.x, tt), by = lerp(pa.y, pb.y, tt) - 40 - 50 * Math.sin(tt * Math.PI); ell(ctx, bx, by, 9, 9, '#ffc83d', 2); ctx.strokeStyle = '#0d1226'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(bx, by, 5, .4, 2.6); ctx.stroke(); }
      // pré-visualização de um móvel sendo colocado
      if (D.pick && pointer.in && (FURNITURE[D.pick] || CATALOG[D.pick]?.slot === 'wall')) {
        const sl = CATALOG[D.pick]?.slot; ctx.save(); ctx.globalAlpha = .6;
        try { if (sl === 'wall') drawWall(ctx, D.pick, pointer.x, clamp(pointer.y, 70, 250), t); else FURNITURE[D.pick](ctx, pointer.x, clamp(pointer.y, 336, 468), t, L); } catch { /* sem desenho */ }
        ctx.restore();
      }
    }
    const scaleAt = y => .62 + (clamp(y, WALK.y0, WALK.y1) - WALK.y0) / (WALK.y1 - WALK.y0) * .18;
    function drawMember({ m, p, pos }, now, t) {
      const s = scaleAt(pos.y), pose = poseOf(m.id, now), look = lookFromRoom(m.room), em = emotes.get(m.id);
      if (pos.moving) { p.phase += .16; p.face = Math.sign(pos.dx) || p.face; }
      const bob = pos.moving ? Math.abs(Math.sin(p.phase)) * 7 * s : Math.sin(t * 2 + m.id) * 1.2;
      const tgt = sel && sel !== m.id ? pets.get(sel) : null; p.look = lerp(p.look || 0, tgt ? Math.sign(posAt(tgt).x - pos.x) : 0, .1);
      const emoMood = em && now0() - em.t0 < 2.4 ? ({ chorar: 'sad', bravo: 'sad', feliz: 'joy', coracao: 'joy', risada: 'joy', festa: 'joy', dancar: 'joy' }[em.kind] || null) : null;
      const emoEyes = em && now0() - em.t0 < 2.4 ? ({ coracao: 'love', feliz: 'happy', risada: 'happy', festa: 'happy', surpreso: 'wide' }[em.kind] || null) : null;
      shadow(ctx, pos.x + pose.dx, pos.y + 3, 27 * s, 6.5 * s, .4);
      if (sel === m.id) { ctx.save(); ctx.strokeStyle = '#09d5e4'; ctx.lineWidth = 3; ctx.setLineDash([7, 5]); ctx.beginPath(); ctx.ellipse(pos.x + pose.dx, pos.y + 3, 38 * s, 10 * s, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
      const blink = ((t * .9 + m.id * 1.7) % 4) > 3.86 ? 1 : 0;
      drawPingoFast(ctx, { x: pos.x + pose.dx, y: pos.y + pose.dy - bob, s, sx: (p.face || 1) * pose.sx * (pos.moving ? 1 + .04 * Math.sin(p.phase * 2) : 1), sy: pose.sy * (pos.moving ? 1 - .04 * Math.sin(p.phase * 2) : 1 + .012 * Math.sin(t * 2 + m.id)), rot: pose.rot + (pos.moving ? Math.sin(p.phase) * .05 : 0), mood: pose.mood || emoMood || 'calm', eyes: pose.eyes || emoEyes || undefined, look: { x: p.look, y: 0 }, blink, glow: .7, t, ...look }, 'm' + m.id, Q.low ? .5 : 1);
      label(ctx, pos.x + pose.dx, pos.y - 92 * s - 6, (m.pet || m.name).slice(0, 14), m.id === me(), true);
      if (em && now0() - em.t0 < 2.4) bubble(ctx, pos.x + pose.dx + 26 * s, pos.y - 104 * s - 14, em.kind, now0() - em.t0);
      const act = fx.find(f => (f.a === m.id || f.b === m.id) && f.kind === 'cocegas' && f.b === m.id && now - f.t0 < f.dur);
      if (act) bubble(ctx, pos.x + pose.dx + 26 * s, pos.y - 104 * s - 14, 'risada', (now - act.t0));
    }
    const now0 = () => performance.now() / 1000;
    function drawSleeper({ m, x, y, onBed }, t) {
      const s = .58;
      drawPingoFast(ctx, { x, y: y + 22, s, sx: 1, sy: .96 + .02 * Math.sin(t * 1.4 + m.id), rot: -.06, mood: 'sleep', glow: .4, t, ...lookFromRoom(m.room) }, 'm' + m.id, Q.low ? .5 : 1);
      ctx.save(); ctx.font = '400 15px "Lilita One", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#98a3d8';
      const z = (t * .7 + m.id) % 3; for (let i = 0; i < 3; i++) { const u = (z + i) % 3 / 3; ctx.globalAlpha = 1 - u; ctx.fillText(i ? 'z' : 'Z', x + 24 + u * 14 + i * 4, y - 44 - u * 30 - i * 6); } ctx.restore();
      label(ctx, x, y + 40, (m.pet || m.name).slice(0, 14), m.id === me(), false);
    }
    function loop(ts) {
      if (closed || !cv) return;
      raf = requestAnimationFrame(loop);
      if (document.hidden) return;
      const iv = 1000 / Perf.profile.fps; if (ts - Q.lastDraw < iv - 1.5) return; Perf.tick(ts, iv); Q.lastDraw = ts; resizeCv();
      const now = performance.now() / 1000; fxParticles(now);
      try { drawScene(now, now); } catch (e) { /* um item sem desenho não derruba a casa */ }
      checkPending();
    }

    /* ───────── entrada ───────── */
    const pt = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W + camR, y: (e.clientY - r.top) / r.height * H }; };
    const petAt = q => { let best = null; for (const [id, p] of pets) { const m = member(id); if (!m?.online) continue; const pos = posAt(p), s = scaleAt(pos.y); if (Math.abs(q.x - pos.x) < 36 * s && q.y > pos.y - 100 * s && q.y < pos.y + 14 && (!best || pos.y > best.y)) best = { id, y: pos.y }; } return best?.id ?? null; };
    const sleeperAt = q => { const h = V.house, beds = h.furniture.filter(f => CATALOG[f.item]?.slot === 'bed'); let i = 0; for (const m of h.members) { if (m.online && pets.has(m.id)) continue; const bed = beds[i % Math.max(1, beds.length)], x = bed ? bed.x - 66 + Math.floor(i / Math.max(1, beds.length)) * 40 : clamp(m.x, 100, 540), y = bed ? bed.y - 52 : clamp(m.y, 400, 460); i++; if (Math.abs(q.x - x) < 34 && q.y > y - 60 && q.y < y + 30) return m.id; } return null; };
    const furnAt = q => { let best = null; for (const f of V.house.furniture) { const b = furnitureBounds(f); if (q.x >= b.x && q.x <= b.x + b.w && q.y >= b.y && q.y <= b.y + b.h && (!best || (CATALOG[f.item]?.slot === 'wall' ? -1 : f.y) >= (CATALOG[best.item]?.slot === 'wall' ? -1 : best.y))) best = f; } return best; };
    function bindCanvas() {
      cv.addEventListener('pointermove', e => {
        const q = pt(e); pointer.x = q.x; pointer.y = q.y; pointer.in = true;
        if (D.drag) { const f = V.house.furniture.find(x => x.id === D.drag.id); if (f) { const wall = CATALOG[f.item]?.slot === 'wall'; f.x = clamp(q.x - D.drag.ox, wall ? 60 : 40, (wall ? 580 : 600) + EX); f.y = clamp(q.y - D.drag.oy, wall ? 70 : 336, wall ? 250 : 468); D.drag.moved = true; } }
      });
      cv.addEventListener('pointerleave', () => { pointer.in = false; });
      cv.addEventListener('pointerdown', e => {
        const q = pt(e); pointer.x = q.x; pointer.y = q.y; sfx.unlock?.();
        if (hooks.world && tab !== 'decorar' && q.x > 534 + EX && q.x < 610 + EX && q.y > 176 && q.y < 306) return leaveToWorld();
        if (tab === 'decorar') {
          if (D.pick) return placeItem(q);
          const f = furnAt(q); D.sel = f?.id ?? null; if (f) { D.drag = { id: f.id, ox: q.x - f.x, oy: q.y - f.y, moved: false }; cv.setPointerCapture?.(e.pointerId); } paintPanel(); return;
        }
        const id = petAt(q) ?? sleeperAt(q);
        if (id && id !== me()) { sel = sel === id ? null : id; sfx.tap(); paintDock(); paintPanel(); return; }
        if (id === me()) { sel = null; paintDock(); return; }
        if (q.y >= 355) { sel = null; paintDock(); pending = null; emit('move', { x: q.x, y: clamp(q.y, WALK.y0, WALK.y1) }).catch(() => {}); }
      });
      cv.addEventListener('pointerup', async () => {
        const d = D.drag; D.drag = null; if (!d?.moved) return;
        const f = V.house.furniture.find(x => x.id === d.id); if (!f) return;
        try { setView({ ...(await hapi('POST', '/furniture/move', { id: f.id, x: f.x, y: f.y })), wardrobe: V.wardrobe }); sfx.pop(); } catch (e) { toast(e.message, true); refetch(); }
      });
    }
    async function placeItem(q) {
      const id = D.pick; D.pick = null; const wall = CATALOG[id]?.slot === 'wall';
      try { setView({ ...(await hapi('POST', '/furniture/add', { itemId: id, x: q.x, y: wall ? clamp(q.y, 70, 250) : clamp(q.y, 336, 468) })), wardrobe: V.wardrobe }); sfx.pop(); toast('Móvel colocado!'); } catch (e) { toast(e.message, true); }
      paintPanel();
    }
    /* interação: anda até o morador e só então pede ao servidor */
    function doAct(kind) {
      if (V?.visitor) return toast('Visitas não fazem brincadeiras. Peça para morar na casa!', true);
      const t = sel && member(sel); if (!t) return toast('Toque em um morador primeiro.', true);
      if (!pets.has(t.id) || !t.online) return toast(`${t.name} está dormindo.`, true);
      pending = { kind, to: t.id, until: performance.now() + 9000 }; busy = true; paintDock();
      const A = pets.get(me()), B = pets.get(t.id); if (!A || !B) { pending = null; busy = false; paintDock(); return; }
      const a = posAt(A), b = posAt(B), reach = REACH[kind] * .7;
      if (Math.hypot(a.x - b.x, a.y - b.y) > reach) { const side = a.x < b.x ? -1 : 1, dist = reach * .85; emit('move', { x: clamp(b.x + side * dist, WALK.x0, WALK.x1 + EX), y: clamp(b.y + 6, WALK.y0, WALK.y1) }).catch(() => {}); }
    }
    function checkPending() {
      if (!pending) return;
      const A = pets.get(me()), B = pets.get(pending.to);
      if (!A || !B || performance.now() > pending.until) { pending = null; busy = false; paintDock(); return; }
      const a = posAt(A), b = posAt(B);
      if (!a.moving && Math.hypot(a.x - b.x, a.y - b.y) <= REACH[pending.kind] * .9) {
        const { kind, to } = pending; pending = null;
        emit('act', { kind, to }).then(() => { busy = false; paintDock(); }).catch(e => { busy = false; toast(e.message, true); paintDock(); });
      } else if (!a.moving && Math.hypot(a.x - b.x, a.y - b.y) > REACH[pending.kind] * .9) {
        // o outro se mexeu: chega de novo
        const side = a.x < b.x ? -1 : 1; emit('move', { x: clamp(b.x + side * REACH[pending.kind] * .55, WALK.x0, WALK.x1 + EX), y: clamp(b.y + 6, WALK.y0, WALK.y1) }).catch(() => {});
        pending.until = Math.min(pending.until, performance.now() + 4000);
      }
    }

    function leaveToWorld() { sfx.tap(); close({ toWorld: true }); }
    /* ───────── cliques da interface ───────── */
    const run = async fn => { if (busy) return; busy = true; try { setView(await fn()); note = ''; } catch (e) { note = e.message; toast(e.message, true); if (!V?.house) paintLobby(); } finally { busy = false; paintDock(); } };
    root.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-x')) return close();
      if (b.hasAttribute('data-door')) return leaveToWorld();
      const d = b.dataset;
      if (d.tab) { tab = d.tab; D.pick = null; confirmLeave = false; confirmKick = null; paintTabs(); return paintPanel(); }
      if (d.emote) { sfx.pop(); emit('emote', { kind: d.emote }).catch(er => toast(er.message, true)); return; }
      if (d.do) { sfx.tap(); return doAct(d.do); }
      if (d.theme) return run(() => hapi('POST', '/theme', { theme: d.theme }).then(v => ({ ...v, wardrobe: V.wardrobe })));
      if (d.pick !== undefined) { D.pick = D.pick === d.pick ? null : d.pick; D.sel = null; sfx.tap(); toast(D.pick ? 'Toque na casa para colocar.' : ''); return paintPanel(); }
      if (d.rm) return run(() => hapi('POST', '/furniture/remove', { id: Number(d.rm) }).then(v => ({ ...v, wardrobe: V.wardrobe })));
      if (d.invite) { const r = await hapi('POST', '/invite', { userId: Number(d.invite) }).catch(er => { toast(er.message, true); return null; }); if (r) { friends = friends.filter(f => f.id !== Number(d.invite)); setView({ ...r, wardrobe: V.wardrobe }); toast('Convite enviado!'); } return; }
      if (d.kick) { if (confirmKick !== Number(d.kick)) { confirmKick = Number(d.kick); return paintPanel(); } confirmKick = null; return run(() => hapi('POST', '/kick', { userId: Number(d.kick) }).then(v => ({ ...v, wardrobe: V.wardrobe }))); }
      if (d.inv) return run(() => hapi('POST', '/invite/answer', { inviteId: Number(d.inv), accept: d.yes === '1' }));
      if (d.act === 'create') return run(() => hapi('POST', '/create', { name: root.querySelector('#h-name')?.value }).then(async v => ({ ...v, wardrobe: (await hapi('GET', '/')).wardrobe })));
      if (d.act === 'join') return run(() => hapi('POST', '/join', { code: root.querySelector('#h-code')?.value }).then(async v => ({ ...v, wardrobe: (await hapi('GET', '/')).wardrobe })));
      if (d.act === 'copy') { try { await navigator.clipboard.writeText(V.house.code); toast('Código copiado!'); } catch { toast('Código: ' + V.house.code); } return; }
      if (d.act === 'newcode') return run(() => hapi('POST', '/code').then(v => ({ ...v, wardrobe: V.wardrobe })));
      if (d.act === 'rename') return run(() => hapi('POST', '/rename', { name: root.querySelector('#h-rename')?.value }).then(v => ({ ...v, wardrobe: V.wardrobe })));
      if (d.act === 'leave') { if (!confirmLeave) { confirmLeave = true; return paintPanel(); } confirmLeave = false; closeSocket(); return run(() => hapi('POST', '/leave')); }
    });
    root.addEventListener('click', e => { const m = e.target.closest('[data-mem]'); if (!m || e.target.closest('button')) return; const id = Number(m.dataset.mem); if (id === me()) return; sel = sel === id ? null : id; paintDock(); paintPanel(); });
    async function loadFriends() { loadingFriends = true; try { friends = (await hapi('GET', '/friends')).friends; } catch { friends = []; } loadingFriends = false; paintPanel(); }
    new ResizeObserver(() => resizeCv()).observe(root);
    /* ───────── controles: setas/WASD, números e gamepad na tela ───────── */
    const held = new Set(); let walking = false;
    const steer = () => {
      const A = pets.get(me()); if (!A || !socket?.connected) return;
      const dx = (held.has('r') ? 1 : 0) - (held.has('l') ? 1 : 0), dy = (held.has('d') ? 1 : 0) - (held.has('u') ? 1 : 0), pos = posAt(A);
      if (!dx && !dy) { if (walking) { walking = false; Object.assign(A, { x: pos.x, y: pos.y, tx: pos.x, ty: pos.y, t0: serverNow() }); emit('move', { x: pos.x, y: pos.y }).catch(() => {}); } return; }
      walking = true; if (pending) { pending = null; busy = false; paintDock(); } if (sel) { sel = null; paintDock(); }
      const n = Math.hypot(dx, dy), tx = clamp(pos.x + dx / n * 80, WALK.x0, WALK.x1 + EX), ty = clamp(pos.y + dy / n * 56, WALK.y0, WALK.y1);
      Object.assign(A, { x: pos.x, y: pos.y, tx, ty, t0: serverNow() });
      emit('move', { x: tx, y: ty }).catch(() => {});
    };
    const steerT = setInterval(steer, 110);
    const nearest = () => { const A = pets.get(me()); if (!A) return null; const a = posAt(A); let best = null; for (const [id, p] of pets) { if (id === me() || !member(id)?.online) continue; const q = posAt(p), d = Math.hypot(q.x - a.x, q.y - a.y); if (!best || d < best.d) best = { id, d }; } return best?.id ?? null; };
    const doNear = kind => { if (!sel || !member(sel) || !pets.has(sel)) sel = nearest(); if (!sel) return toast('Ninguém por perto para isso.', true); paintDock(); paintPanel(); doAct(kind); };
    const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || e.target?.isContentEditable;
    const keyUp = e => { const d = KEYDIR[e.code]; if (d) held.delete(d); };
    const keyDn = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e) || !V?.house || !cv) return;
      const d = KEYDIR[e.code]; if (d) { held.add(d); e.preventDefault(); return; }
      if (e.code === 'KeyE' && hooks.world && !e.repeat) { const A = pets.get(me()); if (A && posAt(A).x > 470) return leaveToWorld(); return toast('Chegue perto da porta (lado direito) e aperte E.'); }
      const i = KEYCODE.indexOf(e.code); if (i < 0 || e.repeat) return;
      e.preventDefault();
      if (e.shiftKey && i < ACTS.length) return doNear(ACTS[i][0]);
      sfx.pop(); emit('emote', { kind: EMOTES[i][0] }).catch(er => toast(er.message, true));
    };
    const keyOff = () => held.clear();
    addEventListener('keydown', keyDn); addEventListener('keyup', keyUp); addEventListener('blur', keyOff);
    root.addEventListener('pointerdown', e => { const b = e.target.closest('[data-dir]'); if (!b) return; e.preventDefault(); held.add(b.dataset.dir); try { b.setPointerCapture?.(e.pointerId); } catch { /* sem captura */ } b.classList.add('on'); steer(); });
    const padUp = e => { const b = e.target.closest?.('[data-dir]'); if (!b) return; held.delete(b.dataset.dir); b.classList.remove('on'); };
    root.addEventListener('pointerup', padUp); root.addEventListener('pointercancel', padUp); root.addEventListener('lostpointercapture', padUp);
    root.addEventListener('click', e => { const b = e.target.closest('[data-padact]'); if (!b) return; sfx.tap(); if (b.dataset.padact === 'emote') { const k = EMOTES[Math.floor(Math.random() * 4)][0]; emit('emote', { kind: k }).catch(() => {}); } else doNear('abraco'); });
    const key = e => { if (e.key === 'Escape' && !e.target.closest?.('input')) { if (D.pick) { D.pick = null; paintPanel(); } else close(); } };
    addEventListener('keydown', key);

    function close(result) { if (closed) return; closed = true; offPerf(); cancelAnimationFrame(raf); clearTimeout(refetchT); closeSocket(); removeEventListener('keydown', key); removeEventListener('keydown', keyDn); removeEventListener('keyup', keyUp); removeEventListener('blur', keyOff); clearInterval(steerT); spriteMode.on = spriteBefore.on; spriteMode.fps = spriteBefore.fps; root.remove(); hooks.onClose?.(); resolve(result || null); }
    $('[data-main]').innerHTML = '<p class="muted house-loading">Abrindo a casa…</p>';
    (async () => {
      try { const v = await hapi('GET', visitId ? '/visit/' + visitId : '/'); setView(v); if (!v.house) paintLobby(); }
      catch (e) { $('[data-main]').innerHTML = `<div class="card"><h3>Não deu para abrir a casa</h3><p>${esc(e.message)}</p><button class="btn primary" data-x>Voltar</button></div>`; }
    })();
    window.__casa = { get V() { return V; }, pets, Q, held, steer, get sel() { return sel; }, fx, emotes, doAct, D };
  });
}
