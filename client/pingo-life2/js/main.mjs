import { CATALOG, FOODS, FOOD_ORDER, FOOD_CATS, GAMES, NEEDS, SLOT_LABEL, SLOTS, DEFAULTS, GROUPS, ALL_SLOTS, NAME_RE, CUSTOM_DEFAULT } from '../shared/content.mjs?v=20261116-life2f';
import { api } from './api.mjs?v=20261116-life2h';
import { Scene } from './scene.mjs?v=20261119-perf1';
import { Perf, openMenu, GAUGE_SVG } from './perf.mjs?v=20261119-perf1';
import { icon } from './icons.mjs?v=20261116-life2f';
import { sfx, setMuted, isMuted } from './sfx.mjs?v=20261116-life2f';
import { playGame } from './games.mjs?v=20261116-life2j';
import { playGarden, playVolley, playCoop } from './play.mjs?v=20261116-life2j';
import { openHouse } from './house.mjs?v=20261213-veiculo2';
import { drawFood, drawPingo, drawWall, FURNITURE } from './art.mjs?v=20261116-life2j';
import { music, MODE_LABEL } from './music.mjs?v=20261116-life2f';
import { runDuct, brokenClick, feast, titanStage } from './titan.mjs?v=20261116-life2f';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const params = new URLSearchParams(location.search);
const S = { home: null, tab: params.get('tab') || 'casa', busy: false, foodOpen: false, fcat: 'dep', scat: 'lanches', fshow: 8, more: {}, sfilter: 'todos', q: '', cat: 'comida', sel: null, slot: 'skin', sslot: 'skin', group: 'corpo', roomView: 'room' };
const scene = new Scene($('#scene'), { onPet: () => petPingo() });
if (params.get('hora')) scene.hourOverride = Number(params.get('hora'));
scene.hooks.onPet = () => petPingo();

const TABS = [['casa', 'Casa', 'home'], ['loja', 'Loja', 'bag'], ['quarto', 'Quarto', 'sofa'], ['jogos', 'Jogos', 'pad'], ['musica', 'Música', 'music'], ['diario', 'Diário', 'scroll']];
const PAGE = 24;
const CATS = [['comida', 'Comida', null], ...GROUPS, ['pontos', 'Pontos WifiCord', null]];
const CAT_SLOTS = Object.fromEntries(GROUPS.map(([id, , slots]) => [id, slots]));
const groupOf = slot => GROUPS.find(g => g[2].includes(slot))?.[0];

/* ───────── utilidades ───────── */
function toast(text, kind = '') {
  const t = document.createElement('div'); t.className = 'toast ' + kind; t.innerHTML = text; $('#toasts').append(t); setTimeout(() => t.remove(), 2900);
  while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
}
// Rosto, olhos, boca e bochechas mostram o rosto de perto; o resto mostra o Pingo inteiro.
const FACE_SLOTS = ['eyes', 'mouth', 'cheeks', 'face'];
// Miniaturas prontas ficam guardadas: a loja redesenha o painel a cada ação e a cada atualização do servidor,
// e cada miniatura é um Pingo inteiro com brilho. Só refaz quando o visual do Pingo muda.
const thumbCache = new Map();
let thumbSig = '', thumbSigHome = null;
function lookSig() {
  const h = S.home; if (thumbSigHome !== h) { thumbSigHome = h; thumbSig = JSON.stringify([h.skin, h.custom, h.look, h.wear]); }
  return thumbSig;
}
function thumb(id, kind) {
  const key = id + '|' + (kind || '') + '|' + lookSig();
  let c = thumbCache.get(key);
  if (!c) { c = renderThumb(id, kind); if (thumbCache.size > 360) thumbCache.delete(thumbCache.keys().next().value); thumbCache.set(key, c); }
  return c;
}
function renderThumb(id, kind) {
  const c = document.createElement('canvas'); c.width = 240; c.height = 200; const x = c.getContext('2d'); x.scale(2, 2);
  const item = CATALOG[id], h = S.home;
  x.save();
  if (kind === 'food') { x.translate(60, 52); drawFood(x, id, 0, 0, 2.3); }
  else if (item && ALL_SLOTS.includes(item.slot) && (SLOTS.wear.includes(item.slot) || SLOTS.body.includes(item.slot))) {
    const slot = item.slot, face = FACE_SLOTS.includes(slot);
    // A miniatura mostra só o item em teste sobre o corpo atual, sem as outras roupas.
    const wear = {}, look = { ...h.look, aura: 'aura-nenhuma' }, o = { skin: h.skin, custom: h.custom };
    if (slot === 'skin') o.skin = id; else if (SLOTS.body.includes(slot)) look[slot] = id; else wear[slot] = id;
    // O item de aura/antena aparece mesmo se o resto do visual estiver vazio.
    if (id === 'skin-personalizada') o.custom = h.custom;
    drawPingo(x, { ...o, appearance: look, wear, x: 60, y: face ? 96 : 97, s: face ? 1.25 : slot === 'head' ? 0.76 : 0.74, mood: 'calm', glow: 0.5, t: 1.1, cheeks: slot === 'cheeks' ? false : undefined });
  }
  else if (item?.slot === 'wall') { x.translate(60, 52); x.scale(0.92, 0.92); drawWall(x, id, 0, 0, 0); }
  else if (item && FURNITURE[id]) {
    const sc = { bed: 0.5, rug: 0.46, plant: 0.66, lamp: 0.5, screen: 0.58 }[item.slot] || 0.6;
    x.translate(60, item.slot === 'rug' ? 54 : 90); x.scale(sc, sc);
    FURNITURE[id](x, 0, 0, 0, { night: 1, lamp: 0.6 });
  }
  x.restore();
  return c;
}
const owned = id => S.home.owned.includes(id) || CATALOG[id]?.free;
const level = () => S.home.profile.level;
const equippedId = slot => (SLOTS.room.includes(slot) ? S.home.room[slot] : SLOTS.wear.includes(slot) ? S.home.wear[slot] : S.home.look[slot]);
const petName = () => S.home.name || 'Pingo';
function relTime(at) {
  const m = Math.max(0, Math.round((S.home.serverTime - at) / 60000));
  if (m < 1) return 'agora'; if (m < 60) return m + ' min'; if (m < 1440) return Math.round(m / 60) + ' h'; return Math.round(m / 1440) + ' d';
}

/* ───────── aplicar o que o servidor devolveu ───────── */
function apply(home, { silent = false } = {}) {
  const prev = S.home;
  S.home = home;
  scene.setHome(home);
  paintTop(prev);
  paintNeeds();
  if (!silent) renderTabs();
  renderPanel();
  const fx = home.fx;
  if (fx && !silent) showFx(fx);
  if (!S.busy || !document.querySelector('#game-host > *')) syncMusic();
}
function showFx(fx) {
  if (fx.xp) toast(`+${fx.xp} XP`, 'good');
  if (fx.levelUp) { sfx.level(); scene.celebrate(); toast(`Nível ${fx.levelUp}!`, 'lvl'); }
  for (const a of fx.ach || []) { sfx.win(); toast(`${icon('star')} ${esc(a.text)} +${a.coins}`, 'good'); scene.coinBurst(5); }
  if (fx.redeemed) { sfx.win(); scene.sparkle(14); for (const g of fx.gained || []) toast(`${icon('gift')} Novo: ${esc(g.name)}`, 'good'); if (fx.unlock) toast(`${icon('eye')} Algo apareceu no canto da tela…`, 'good'); }
  if (fx.exchanged) { sfx.coin(); scene.coinBurst(6); toast(`${icon('coin')} ${nf(fx.exchanged.coins)} moedas → ${nf(fx.exchanged.points)} pontos do WifiCord`, 'good'); scene.say('Pontos do WifiCord a caminho!', 2200); }
  if (fx.secretDone) { for (const g of fx.gained || []) toast(`${icon('gift')} ${esc(g.name)} está no seu inventário`, 'good'); }
  if (fx.coins && !fx.game) { sfx.coin(); scene.coinBurst(Math.min(8, fx.coins)); toast(`${icon('coin')} +${fx.coins} moedas`, 'good'); }
}
function paintTop(prev) {
  const p = S.home.profile;
  $('#lvl-n').textContent = p.level;
  $('#lvl-xp').textContent = p.need ? `Nível ${p.level} · ${p.into}/${p.need} XP` : `Nível ${p.level} (máximo)`;
  $('#lvl-ring').style.strokeDashoffset = p.need ? 100 - (p.into / p.need) * 100 : 0;
  const coins = $('#coins');
  coins.innerHTML = `${icon('coin')}<b>${S.home.balance}</b>`;
  if (prev && S.home.balance > prev.balance) { coins.classList.remove('bump'); void coins.offsetWidth; coins.classList.add('bump'); }
  paintMusicBtn(); paintSecret();
  const snd = $('#b-sound'); snd.innerHTML = icon(isMuted() ? 'mute' : 'sound'); snd.setAttribute('aria-label', isMuted() ? 'Ligar som' : 'Desligar som');
}
function paintSecret() {
  const b = $('#b-secret'); if (!b) return;
  const sec = S.home?.secrets, show = !!(sec?.pingotita && (!sec.done || sec.owner));
  b.hidden = !show; if (!show) return;
  const broken = titanStage() === 'broken';
  b.innerHTML = icon('eye'); b.classList.toggle('broken', broken); b.classList.add('secret');
  b.setAttribute('aria-label', broken ? 'Botão quebrado' : 'Segredo'); b.title = broken ? 'Quebrado' : 'Segredo';
}
function paintNeeds() {
  const s = S.home.state, icons = { hunger: 'fork', energy: 'bolt', hygiene: 'drop', happiness: 'smile', affection: 'heart' };
  $('#needs').innerHTML = NEEDS.map(([k, label, color]) => {
    const v = Math.round(s[k]);
    return `<div class="need ${v < 30 ? 'low' : ''}" role="listitem" style="--c:${color};--v:${v}%" title="${label}: ${v}%" aria-label="${label} ${v}%">${icon(icons[k])}<div class="bar"><i></i></div></div>`;
  }).join('');
}

/* ───────── abas ───────── */
function renderTabs() {
  const h = S.home, dot = { casa: h.profile.dailyReady, diario: h.quests.some(q => q.ready) || h.questBonus.ready };
  $('#tabs').innerHTML = TABS.map(([id, label, ic]) => `<button class="tab" role="tab" data-tab="${id}" aria-selected="${S.tab === id}">${icon(ic)}${label}${dot[id] ? '<i class="dot"></i>' : ''}</button>`).join('');
}
$('#tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  sfx.unlock(); sfx.tap(); go(b.dataset.tab);
});
function go(tab) {
  if (S.busy && tab !== S.tab) return;
  S.tab = tab; S.sel = null; scene.clearPreview(); renderTabs(); renderPanel();
  $('#panel').scrollTop = 0;
}
/* tela cheia: só aparece quando o navegador (e o iframe que hospeda o jogo) permitem */
const FS = document.documentElement, fsOn = () => document.fullscreenElement || document.webkitFullscreenElement;
const fsBtn = $('#b-full');
function paintFs() { const on = !!fsOn(); fsBtn.innerHTML = icon(on ? 'shrink' : 'expand'); const t = on ? 'Sair da tela cheia' : 'Tela cheia'; fsBtn.setAttribute('aria-label', t); fsBtn.title = t; }
if ((FS.requestFullscreen || FS.webkitRequestFullscreen) && (document.fullscreenEnabled || document.webkitFullscreenEnabled)) {
  fsBtn.hidden = false; paintFs();
  fsBtn.addEventListener('click', () => {
    sfx.unlock(); sfx.tap();
    try {
      if (fsOn()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else Promise.resolve((FS.requestFullscreen || FS.webkitRequestFullscreen).call(FS, { navigationUI: 'hide' })).catch(() => {});
    } catch { /* sem suporte: o botão simplesmente não faz nada */ }
  });
  document.addEventListener('fullscreenchange', paintFs); document.addEventListener('webkitfullscreenchange', paintFs);
}
{ const pb = $('#b-perf'); if (pb) { pb.innerHTML = GAUGE_SVG; pb.addEventListener('click', () => { sfx.unlock(); sfx.tap(); openMenu(); }); } }
$('#b-sound').addEventListener('click', () => { setMuted(!isMuted()); sfx.unlock(); sfx.tap(); paintTop(null); });

/* ───────── painel ───────── */
function renderPanel() {
  if (!S.home) return;
  const keep = $('#panel').scrollTop;
  const view = { casa: viewCasa, loja: viewLoja, quarto: viewQuarto, jogos: viewJogos, musica: viewMusica, diario: viewDiario }[S.tab]();
  $('#panel').innerHTML = view;
  if (S.tab === 'loja' || S.tab === 'quarto') mountThumbs();
  if (S.tab === 'jogos') mountGameArt();
  if (S.tab === 'casa' && S.foodOpen) mountFoodArt();
  if (S.tab === 'musica') startEq();
  $('#panel').scrollTop = keep;
}

function questRow(q) {
  return `<div class="quest ${q.claimed ? 'done' : ''}"><span class="t">${esc(q.text)}</span>
    ${q.claimed ? `<span class="pill ok">${icon('check')}</span>` : q.ready ? `<button class="btn coin small" data-claim="${q.id}">${icon('coin')}+${q.coins}</button>` : `<span class="pill coin">${icon('coin')}${q.coins}</span>`}
    <div class="pr prog" style="--v:${Math.round(q.progress / q.target * 100)}%"><i></i></div></div>`;
}

function viewCasa() {
  const h = S.home, st = h.state, sleeping = st.sleeping, busy = S.busy;
  const nm = h.name === 'Pingo' ? 'O Pingo' : h.name;
  const moodLine = { joy: `${nm} está radiante.`, calm: `${nm} está de boa.`, hungry: `${nm} está com fome.`, tired: `${nm} está com sono.`, dirty: `${nm} precisa de um banho.`, sad: `${nm} anda meio tristinho.`, sleep: `Shhh… ${nm} está dormindo.` }[st.mood];
  const act = (id, ic, label, dis) => `<button class="btn act ${S.foodOpen && id === 'eat' ? 'on' : ''}" data-act="${id}" ${dis || busy ? 'disabled' : ''}>${icon(ic)}${label}</button>`;
  const stock = h.food, pantry = Object.values(stock).reduce((a, b) => a + b, 0);
  const tray = S.foodOpen && !sleeping ? foodTray(stock, pantry, busy) : '';
  const gift = h.profile.dailyReady ? `<div class="card gift">${icon('gift')}<div><b>Presente do dia</b><div class="muted" style="font-size:13px">Sequência de ${Math.max(1, h.profile.streak)} ${h.profile.streak > 1 ? 'dias' : 'dia'}</div></div><button class="btn coin small" data-daily>${icon('coin')}+${h.profile.dailyCoins}</button></div>` : '';
  const quests = `<div class="sec"><div class="sec-head"><h3>Missões de hoje</h3><button class="chip" data-tab-go="diario">Ver tudo</button></div><div class="card" style="gap:10px">${h.quests.map(questRow).join('')}</div></div>`;
  const casaCard = `<div class="card row house-card"><div style="width:46px;height:46px;border-radius:14px;display:grid;place-items:center;background:var(--panel3);color:var(--cyan)">${icon('home')}</div><div><h4>Casa Pingo</h4><p class="muted" style="margin:0;font-size:13px">Monte uma casa com até 4 amigos e explore o mundo lá fora: floresta, lago, desafios e as casas de outros Pingos.</p></div><div style="display:grid;gap:6px"><button class="btn primary small" data-house ${busy ? 'disabled' : ''}>${icon('users')}Casa</button><button class="btn small" data-world ${busy ? 'disabled' : ''}>${icon('sun')}Mundo</button></div></div>`;
  return `<div class="sec"><div class="sec-head"><h3>${esc(moodLine)}</h3></div>
    <div class="grid three">${sleeping ? '' : act('eat', 'fork', 'Comer')}${sleeping ? '' : act('wash', 'drop', 'Banho')}${sleeping ? '' : act('play', 'ball', 'Brincar')}
    ${act(sleeping ? 'wake' : 'sleep', sleeping ? 'sun' : 'moon', sleeping ? 'Acordar' : 'Dormir')}${sleeping ? '' : act('pet', 'heart', 'Carinho')}</div></div>${tray}${casaCard}${gift}${quests}`;
}


/* ───────── comidas e bebidas ───────── */
const foodStats = f => [f.hunger ? `+${f.hunger} fome` : '', f.happy ? `+${f.happy} alegria` : '', f.energy ? `+${f.energy} energia` : ''].filter(Boolean).join(' · ');
function foodChips(cur, pantry) {
  const cats = FOOD_CATS.map(([id, label]) => `<button class="chip small" data-fcat="${id}" aria-pressed="${cur === id}">${label}</button>`);
  if (pantry !== null) cats.unshift(`<button class="chip small" data-fcat="dep" aria-pressed="${cur === 'dep'}">Despensa${pantry ? ` (${pantry})` : ''}</button>`);
  return `<div class="chips wrap sub">${cats.join('')}</div>`;
}
function foodPage(ids) {
  const shown = ids.slice(0, S.fshow), rest = ids.length - shown.length;
  return { shown, more: rest > 0 ? `<button class="btn small ghost wide" data-fmore>Mostrar mais ${Math.min(rest, 8)} de ${rest}</button>` : '' };
}
function foodTray(stock, pantry, busy) {
  const cur = S.fcat === 'dep' && !pantry ? 'lanches' : S.fcat;
  const ids = cur === 'dep' ? FOOD_ORDER.filter(id => (stock[id] || 0) > 0) : FOOD_ORDER.filter(id => FOODS[id].cat === cur);
  const pg = foodPage(ids);
  const cards = pg.shown.map(id => {
    const f = FOODS[id], n = stock[id] || 0, locked = level() < f.minLevel;
    return `<div class="card food"><div class="fr"><canvas class="mini" data-food="${id}" width="56" height="56"></canvas><div><b>${esc(f.name)}</b><div class="muted fs">${locked ? `Nível ${f.minLevel}` : `Tem ${n} · ${foodStats(f)}`}</div></div></div>
      ${locked ? `<button class="btn small" disabled>${icon('lock')}Nível ${f.minLevel}</button>` : n > 0 ? `<button class="btn primary small" data-give="${id}" ${busy ? 'disabled' : ''}>${f.drink ? 'Beber' : 'Dar'}</button>` : `<button class="btn coin small" data-buyfood="${id}" ${busy ? 'disabled' : ''}>${icon('coin')}${f.price}</button>`}
      ${!locked && n > 0 ? `<button class="btn ghost small" data-buyfood="${id}" ${busy ? 'disabled' : ''}>Comprar ${icon('coin')}${f.price}</button>` : ''}</div>`;
  }).join('');
  return `<div class="sec"><div class="sec-head"><h3>Comidas e bebidas</h3><small>${pantry} na despensa</small></div>${foodChips(cur, pantry)}
    ${cards ? `<div class="grid two">${cards}</div>${pg.more}` : '<p class="muted">Nada aqui ainda. Compre na loja ou escolha outra aba.</p>'}
    ${S.home.balance < 1 && !pantry ? `<button class="btn small" data-act="aid">Pedir auxílio lanche (grátis, 1 vez por dia)</button>` : ''}</div>`;
}
function foodShop(h) {
  const cur = S.scat, ids = FOOD_ORDER.filter(id => FOODS[id].cat === cur), pg = foodPage(ids);
  return `${foodChips(cur, null)}<div class="grid two">${pg.shown.map(id => {
    const f = FOODS[id], n = h.food[id] || 0, locked = level() < f.minLevel;
    return `<div class="card food"><div class="fr"><canvas class="mini" data-food="${id}" width="56" height="56"></canvas><div><b>${esc(f.name)}</b><div class="muted fs">Despensa: ${n}/20</div></div></div>
      <div class="muted fs">${foodStats(f)}</div>
      ${locked ? `<button class="btn small" disabled>${icon('lock')}Nível ${f.minLevel}</button>` : `<div class="row2"><button class="btn coin small" data-buyfood="${id}" ${h.balance < f.price ? 'disabled' : ''}>${icon('coin')}${f.price}</button><button class="btn small" data-buyfood="${id}" data-qty="3" ${h.balance < f.price * 3 ? 'disabled' : ''}>x3</button></div>`}</div>`;
  }).join('')}</div>${pg.more}`;
}
function pager(list, key) {
  const lim = S.more[key] || PAGE, shown = list.slice(0, lim), rest = list.length - shown.length;
  return { shown, more: rest > 0 ? `<button class="btn small ghost wide" data-more="${key}">Mostrar mais ${Math.min(rest, PAGE)} de ${rest}</button>` : '' };
}

function slotChips(slots, current, attr) {
  return slots.length > 1 ? `<div class="chips sub">${slots.map(sl => `<button class="chip small" data-${attr}="${sl}" aria-pressed="${current === sl}">${SLOT_LABEL[sl]}</button>`).join('')}</div>` : '';
}
const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
function viewLoja() {
  const h = S.home;
  const chips = CATS.map(([id, label]) => `<button class="chip" data-cat="${id}" aria-pressed="${S.cat === id}">${label}</button>`).join('');
  let body = '', sub = '';
  if (S.cat === 'comida') {
    body = foodShop(h);
  } else if (S.cat === 'pontos') {
    body = exchangeView(h);
  } else {
    const slots = CAT_SLOTS[S.cat];
    if (!slots.includes(S.sslot)) S.sslot = slots[0];
    sub = slotChips(slots, S.sslot, 'sslot');
    const all = Object.values(CATALOG).filter(i => i.slot === S.sslot && !i.free && !i.secret).sort((a, b) => a.minLevel - b.minLevel || a.price - b.price);
    const mine = all.filter(i => owned(i.id)).length;
    const nq = norm(S.q);
    const items0 = S.sfilter === 'meus' ? all.filter(i => owned(i.id)) : S.sfilter === 'livres' ? all.filter(i => !owned(i.id) && level() >= i.minLevel) : all;
    const items = nq ? items0.filter(i => norm(i.name).includes(nq)) : items0;
    const pg = pager(items, 'shop:' + S.sslot + ':' + S.sfilter);
    const fchips = `<div class="chips wrap sub">${[['todos', 'Todos'], ['livres', 'Para comprar'], ['meus', 'Meus']].map(([id, l]) => `<button class="chip small" data-sfilter="${id}" aria-pressed="${S.sfilter === id}">${l}</button>`).join('')}</div>`;
    body = `${fchips}<input id="shop-q" class="search" type="search" placeholder="Buscar neste espaço…" autocomplete="off" value="${esc(S.q)}" aria-label="Buscar item"><div class="muted" style="font-size:12px">${all.length ? `${mine} de ${all.length} seus` : 'Tudo deste espaço já é seu de graça.'}${items.length !== all.length ? ` · mostrando ${items.length}` : ''}</div><div class="grid three">${pg.shown.map(i => {
      const has = owned(i.id), locked = level() < i.minLevel;
      return `<button class="item ${locked && !has ? 'locked' : ''} ${equippedId(i.slot) === i.id ? 'eq' : ''}" data-item="${i.id}" aria-pressed="${S.sel === i.id}" aria-label="${esc(i.name)}"><canvas data-thumb="${i.id}" width="240" height="200"></canvas>
        <span class="nm">${esc(i.name)}</span>${has ? `<span class="pill ok">${icon('check')}Seu</span>` : locked ? `<span class="pill lock">${icon('lock')}Nível ${i.minLevel}</span>` : `<span class="pill coin">${icon('coin')}${i.price}</span>`}</button>`;
    }).join('')}</div>${items.length ? pg.more : '<p class="muted">Nada neste filtro.</p>'}`;
  }
  return `<div class="sec"><div class="sec-head"><h3>Loja do ${esc(petName())}</h3><small>${icon('coin')} ${h.balance}</small></div><div class="chips">${chips}</div>${sub}</div>${body}${detailBar()}`;
}
const nf = n => Number(n).toLocaleString('pt-BR');
function exchangeMax(h) { const x = h.exchange; return x ? Math.max(0, Math.min(h.balance, x.left)) : 0; }
function exchangeView(h) {
  const x = h.exchange;
  if (!x?.available) return `<div class="card"><p class="muted">A troca por pontos do WifiCord não está disponível para esta conta.</p></div>`;
  const max = exchangeMax(h), start = Math.min(S.xn || 10, Math.max(1, max));
  const quick = [10, 50, 100].filter(v => v < max).map(v => `<button class="chip small" type="button" data-xset="${v}">${v}</button>`).join('') + (max ? `<button class="chip small" type="button" data-xset="${max}">Máximo (${max})</button>` : '');
  return `<form class="card xchg" data-exchange autocomplete="off">
    <div class="xrow"><span>${icon('coin')} Suas moedas</span><b>${nf(h.balance)}</b></div>
    <div class="xrow"><span>Pontos do WifiCord</span><b>${nf(x.points)}</b></div>
    <p class="muted" style="margin:0">Cada moeda vale <b>${x.rate} pontos</b>. Você pode trocar até ${x.cap} moedas por dia (hoje ainda restam ${x.left}). A troca é só de moedas para pontos e não tem volta.</p>
    <div class="chips wrap">${quick}</div>
    <div class="row"><input id="xchg-n" name="n" type="number" inputmode="numeric" min="1" max="${Math.max(1, max)}" step="1" value="${max ? start : ''}" ${max ? '' : 'disabled'} aria-label="Quantidade de moedas"><button class="btn primary" type="submit" ${max ? '' : 'disabled'}>Trocar</button></div>
    <output id="xchg-out" class="muted">${max ? `${start} moedas = ${nf(start * x.rate)} pontos` : h.balance ? 'Você já usou o limite de hoje.' : 'Ganhe moedas nos jogos para trocar.'}</output>
  </form>`;
}
function detailBar() {
  if (!S.sel || S.cat === 'comida') return '';
  const i = CATALOG[S.sel]; if (!i) return '';
  const has = owned(i.id), locked = level() < i.minLevel, afford = S.home.balance >= i.price;
  return `<div class="detail"><div class="row"><strong>${esc(i.name)}</strong><span class="muted">${SLOT_LABEL[i.slot]}</span></div><div class="row">
    ${has ? `<button class="btn primary" data-equip="${i.id}" style="flex:1">${equippedId(i.slot) === i.id ? 'Em uso' : 'Usar agora'}</button>`
      : locked ? `<button class="btn" disabled style="flex:1">${icon('lock')}Libera no nível ${i.minLevel}</button>`
      : `<button class="btn coin" data-buy="${i.id}" ${afford ? '' : 'disabled'} style="flex:1">${icon('coin')}Comprar por ${i.price}</button>`}
    <button class="btn ghost" data-unpreview>Fechar</button></div>${!has && !locked && !afford ? `<div class="muted" style="font-size:12px">Faltam ${i.price - S.home.balance} moedas. Jogue na Sala de Jogos!</div>` : ''}</div>`;
}

function viewQuarto() {
  const g = GROUPS.find(x => x[0] === S.group) || GROUPS[0];
  if (!g[2].includes(S.slot)) S.slot = g[2][0];
  const gchips = GROUPS.map(([id, label]) => `<button class="chip" data-group="${id}" aria-pressed="${S.group === id}">${label}</button>`).join('');
  const options = Object.values(CATALOG).filter(i => i.slot === S.slot && owned(i.id)).sort((x, y) => (y.id === S.pinned) - (x.id === S.pinned) || (y.secret ? 1 : 0) - (x.secret ? 1 : 0));
  const canEmpty = SLOTS.wear.includes(S.slot) || (SLOTS.room.includes(S.slot) && !DEFAULTS[S.slot]);
  const cur = equippedId(S.slot);
  const cells = [];
  if (canEmpty) cells.push(`<button class="item ${!cur ? 'eq' : ''}" data-equip-slot="${S.slot}" data-none aria-pressed="${!cur}"><canvas data-none width="240" height="200"></canvas><span class="nm">Nenhum</span></button>`);
  const qp = pager(options, 'room:' + S.slot);
  for (const i of qp.shown) cells.push(`<button class="item ${cur === i.id ? 'eq' : ''}" data-equip="${i.id}" aria-pressed="${cur === i.id}" aria-label="${esc(i.name)}"><canvas data-thumb="${i.id}" width="240" height="200"></canvas><span class="nm">${esc(i.name)}</span></button>`);
  const total = Object.values(CATALOG).filter(i => i.slot === S.slot && !i.free && !i.secret).length, ownedPaid = options.filter(i => !i.free && !i.secret).length;
  const nameCard = `<form class="card namecard" data-nameform><label for="pet-name"><b>Nome do Pingo</b></label><div class="row"><input id="pet-name" name="name" maxlength="14" autocomplete="off" value="${esc(petName())}" aria-describedby="pet-name-help"><button class="btn small primary" type="submit">Salvar</button></div><small id="pet-name-help" class="muted">Até 14 letras, números ou espaços. Só você vê.</small></form>`;
  const painter = S.slot === 'skin' && owned('skin-personalizada') ? `<div class="card paint"><label for="paint-hex"><b>Cor livre</b></label><div class="row"><input id="paint-hex" type="color" value="${esc(S.home.custom || CUSTOM_DEFAULT)}"><div class="swatches">${['#3d7bff', '#ff5f6d', '#ffb454', '#ffe36e', '#5cd18c', '#37e3d0', '#a58bff', '#ff8fd0', '#8a5a44', '#e8ecff', '#2b2f55'].map(c => `<button type="button" class="sw" data-swatch="${c}" style="--c:${c}" aria-label="Cor ${c}"></button>`).join('')}</div><button class="btn small primary" data-paint>Usar</button></div></div>` : '';
  return `<div class="sec"><div class="sec-head"><h3>Visual e quarto</h3><small>${S.home.owned.length} ${S.home.owned.length === 1 ? "item" : "itens"}</small></div>${S.group === 'corpo' ? nameCard : ''}<div class="chips">${gchips}</div>${slotChips(g[2], S.slot, 'slot')}</div>
    ${painter}<div class="grid three">${cells.join('')}</div>${qp.more}
    ${ownedPaid < total ? `<button class="btn small" data-shop-slot="${S.slot}">${icon('bag')}Ver ${total - ownedPaid} ${total - ownedPaid === 1 ? 'item' : 'itens'} na loja</button>` : ''}`;
}

function viewJogos() {
  const g = S.home.games, left = Math.max(0, g.coinCap - g.coinsToday);
  const cards = Object.values(GAMES).map(game => `<div class="card game-card"><canvas data-game="${game.id}" width="172" height="172"></canvas><div><h4>${game.name}</h4><p>${game.blurb}</p>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn primary small" data-play="${game.id}" ${S.busy ? 'disabled' : ''}>${icon('play')}Jogar</button><span class="muted" style="font-size:12px">Recorde ${g.best[game.id] || 0} · até ${game.maxCoins} ${icon('coin')}</span></div></div></div>`).join('');
  return `<div class="sec"><div class="sec-head"><h3>Sala de Jogos</h3></div>
    <div class="card cap"><div class="sec-head"><b>Moedas de jogo hoje</b><span class="pill coin">${g.coinsToday}/${g.coinCap}</span></div><div class="prog" style="--v:${Math.round(g.coinsToday / g.coinCap * 100)}%"><i></i></div><small class="muted">${left ? `Ainda dá para ganhar ${left} moedas hoje.` : 'Limite de hoje atingido. Amanhã tem mais!'}</small></div></div>${cards}
    <div class="sec-head"><h3>Brincadeiras</h3></div>
    ${[['garden', 'flower', 'Jardim de Vagalumes', 'Guie as luzes até as três flores antes do amanhecer.', '6 moedas por vitória · até 30 por dia'],
      ['volley', 'ball', 'Vôlei de Pingos', 'Treino de dupla contra bots: a primeira a marcar 7 vence.', 'Só treino, sem moedas'],
      ['coop', 'users', 'Vôlei em dupla', 'Crie uma sala privada e jogue com um amigo contra dois bots.', 'Sala privada · sem moedas']]
      .map(([id, ic, nm, tx, note]) => `<div class="card game-card"><div class="game-art ${id}">${icon(ic)}</div><div><h4>${nm}</h4><p>${tx}</p><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn primary small" data-play2="${id}" ${S.busy ? 'disabled' : ''}>${icon('play')}${id === 'coop' ? 'Abrir sala' : 'Jogar'}</button><span class="muted" style="font-size:12px">${note}</span></div></div></div>`).join('')}
    <p class="muted" style="font-size:12px;margin:0">O servidor repete cada partida para conferir a pontuação antes de pagar.</p>`;
}

function gainedHtml() {
  const g = S.lastGain; if (!g?.length) return '';
  return `<div class="gained" role="status"><b>Você ganhou:</b>${g.map(i => { const it = CATALOG[i.id]; return `<button class="btn small primary" type="button" data-see-item="${esc(i.id)}">${icon('gift')}${esc(i.name)}${it ? ` · ver em ${esc(SLOT_LABEL[it.slot] || 'Quarto')}` : ''}</button>`; }).join('')}</div>`;
}
function viewDiario() {
  const h = S.home;
  const ach = h.achievements.map(a => `<div class="ach ${a.done ? 'done' : ''}">${icon('star')}<b>${esc(a.text)}</b><small>${a.done ? 'Conquistada' : `${esc(a.hint)} (${a.progress}/${a.target})`}</small></div>`).join('');
  const bonus = h.questBonus.claimed ? '' : `<button class="btn ${h.questBonus.ready ? 'coin' : ''}" data-claim="_bonus" ${h.questBonus.ready ? '' : 'disabled'}>${icon('gift')}Bônus das 3 missões · +${h.questBonus.coins}</button>`;
  const log = h.events.map(e => `<li><time>${relTime(e.at)}</time><span>${esc(e.text)}</span></li>`).join('');
  const redeem = `<div class="sec"><form class="card redeem" data-redeem autocomplete="off"><label for="code-in"><b>${icon('gift')} Código secreto</b></label><div class="row"><input id="code-in" name="code" maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Digite um código" aria-describedby="code-help"><button class="btn small primary" type="submit">Resgatar</button></div><small id="code-help" class="muted">${h.secrets?.owner ? 'Conta administradora: os códigos podem ser repetidos.' : 'Cada código funciona uma vez por conta.'} Alguns itens só existem aqui.</small>${gainedHtml()}${h.secrets?.pingotita && (!h.secrets.done || h.secrets.owner) ? `<button class="btn small" type="button" data-secret-open>${icon('eye')}Abrir o segredo</button>` : ''}</form></div>`;
  return `${redeem}<div class="sec"><div class="sec-head"><h3>Missões de hoje</h3><small>${icon('fire')} ${h.profile.streak} ${h.profile.streak === 1 ? 'dia seguido' : 'dias seguidos'}</small></div><div class="card" style="gap:10px">${h.quests.map(questRow).join('')}</div>${bonus}</div>
    <div class="sec"><div class="sec-head"><h3>Conquistas</h3><small>${h.achievements.filter(a => a.done).length}/${h.achievements.length}</small></div><div class="grid">${ach}</div></div>
    <div class="sec"><h3>Diário do Pingo</h3><ul class="log">${log}</ul></div>`;
}

/* ───────── miniaturas ───────── */
let thumbJob = 0;
function mountThumbs() {
  // Miniaturas já prontas entram na hora; as novas (depois de trocar o visual) são desenhadas aos poucos,
  // para a troca não travar o aparelho com dezenas de Pingos desenhados de uma vez.
  cancelAnimationFrame(thumbJob);
  const todo = [];
  for (const cv of $('#panel').querySelectorAll('canvas[data-thumb]')) { const c = thumbCache.get(cv.dataset.thumb + '||' + lookSig()); if (c) cv.getContext('2d').drawImage(c, 0, 0); else todo.push(cv); }
  const step = () => { let n = 0; while (todo.length && n < 3) { const cv = todo.shift(); if (!cv.isConnected) continue; cv.getContext('2d').drawImage(thumb(cv.dataset.thumb), 0, 0); n++; } if (todo.length) thumbJob = requestAnimationFrame(step); };
  step();
  for (const cv of $('#panel').querySelectorAll('canvas[data-none]')) { const x = cv.getContext('2d'); x.strokeStyle = '#4a5496'; x.lineWidth = 6; x.setLineDash([12, 10]); x.strokeRect(70, 40, 100, 120); }
  mountFoodArt();
}
function mountFoodArt() { for (const cv of $('#panel').querySelectorAll('canvas[data-food]')) { const x = cv.getContext('2d'); x.clearRect(0, 0, 56, 56); drawFood(x, cv.dataset.food, 28, 30, 1.45); } }
const gameArtCache = new Map();
function mountGameArt() {
  for (const cv of $('#panel').querySelectorAll('canvas[data-game]')) {
    const gkey = cv.dataset.game + '|' + lookSig(), hit = gameArtCache.get(gkey);
    if (hit) { cv.getContext('2d').drawImage(hit, 0, 0); continue; }
    const target = cv, off = document.createElement('canvas'); off.width = cv.width; off.height = cv.height;
    const x = off.getContext('2d'); x.scale(2, 2); const id = cv.dataset.game;
    const g = x.createLinearGradient(0, 0, 0, 86); g.addColorStop(0, id === 'tower' ? '#4a3fd0' : '#0b1033'); g.addColorStop(1, id === 'tower' ? '#9a8cff' : '#2a2a78'); x.fillStyle = g; x.fillRect(0, 0, 86, 86);
    if (id === 'rain') { drawFood(x, 'biscoito', 20, 22, 0.9); drawFood(x, 'star', 60, 30, 0.8); drawFood(x, 'morango', 42, 8, 0.8); drawPingo(x, { x: 43, y: 80, s: 0.4, skin: S.home.skin, mood: 'joy', eyes: 'happy', mouth: 'open', wear: S.home.wear, glow: 0.4 }); }
    else if (id === 'rhythm') { ['#ff6fa3', '#ffd34d', '#6ff0b8', '#5fb0ff'].forEach((c, i) => { x.fillStyle = c; x.globalAlpha = 0.9; x.fillRect(10 + i * 17, 10 + (i % 2) * 18 + i * 3, 13, 9); }); x.globalAlpha = 1; x.strokeStyle = '#09d5e4'; x.lineWidth = 2; x.strokeRect(8, 64, 70, 8); drawPingo(x, { x: 43, y: 52, s: 0.3, skin: S.home.skin, mood: 'joy', eyes: 'happy', wear: S.home.wear, glow: 0.4 }); }
    else if (id === 'tower') { x.fillStyle = '#fff'; for (const [px, py] of [[14, 68], [48, 52], [24, 34], [56, 22]]) { x.beginPath(); x.roundRect(px, py, 24, 7, 4); x.fill(); } drawPingo(x, { x: 36, y: 66, s: 0.36, skin: S.home.skin, mood: 'calm', wear: S.home.wear, glow: 0.4 }); drawFood(x, 'star', 70, 34, 0.5); }
    else if (id === 'toca') { x.fillStyle = '#58c870'; x.fillRect(0, 30, 86, 56); for (const [hx, hy] of [[20, 44], [43, 44], [66, 44], [20, 68], [43, 68], [66, 68]]) { x.fillStyle = '#2b1a12'; x.beginPath(); x.ellipse(hx, hy, 11, 4, 0, 0, 6.3); x.fill(); } drawPingo(x, { x: 43, y: 52, s: 0.26, skin: S.home.skin, mood: 'joy', eyes: 'happy', wear: S.home.wear, glow: 0.4 }); x.fillStyle = '#7a4b2a'; x.beginPath(); x.ellipse(43, 54, 12, 4, 0, 0, Math.PI); x.fill(); }
    else if (id === 'eco') { ['#ff6fa3', '#ffd34d', '#6ff0b8', '#5fb0ff'].forEach((c, i) => { x.fillStyle = c; x.globalAlpha = i === 1 ? 1 : 0.55; x.beginPath(); x.roundRect(10 + (i % 2) * 34, 28 + Math.floor(i / 2) * 28, 30, 24, 8); x.fill(); }); x.globalAlpha = 1; drawPingo(x, { x: 43, y: 28, s: 0.28, skin: S.home.skin, mood: 'joy', eyes: 'wide', mouth: 'open', wear: S.home.wear, glow: 0.4 }); }
    else if (id === 'corrida') { x.fillStyle = '#ff9bb8'; x.fillRect(0, 40, 86, 20); x.fillStyle = '#2b2266'; x.fillRect(0, 62, 86, 24); x.fillStyle = '#8a86b8'; x.beginPath(); x.moveTo(58, 62); x.lineTo(62, 50); x.lineTo(70, 62); x.fill(); drawFood(x, 'star', 74, 44, 0.45); drawPingo(x, { x: 26, y: 62, s: 0.34, skin: S.home.skin, mood: 'joy', eyes: 'happy', wear: S.home.wear, glow: 0.4 }); }
    gameArtCache.set(gkey, off); target.getContext('2d').drawImage(off, 0, 0);
  }
}

/* ───────── cliques do painel (delegação) ───────── */
$('#panel').addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t || t.disabled) return;
  sfx.unlock();
  const d = t.dataset;
  if (d.tabGo) { sfx.tap(); return go(d.tabGo); }
  if (d.xset) { sfx.tap(); const i = $('#xchg-n'); if (i) { i.value = d.xset; S.xn = Number(d.xset); const o = $('#xchg-out'); if (o) o.textContent = `${d.xset} moedas = ${nf(Number(d.xset) * (S.home.exchange?.rate || 10))} pontos`; } return; }
  if (d.secretOpen !== undefined) { sfx.tap(); return $('#b-secret').click(); }
  if (d.seeItem) { const it = CATALOG[d.seeItem]; if (!it) return; sfx.tap(); S.pinned = d.seeItem; S.group = groupOf(it.slot) || 'corpo'; S.slot = it.slot; S.more = {}; S.lastGain = null; return go('quarto'); }
  if (d.act) { sfx.tap(); return action(d.act); }
  if (d.give) return feed(d.give);
  if (d.buyfood) return buyFood(d.buyfood, d.qty ? Number(d.qty) : 1);
  if (d.daily !== undefined) return run(async () => { const h = await api.daily(); apply(h); });
  if (d.claim) return run(async () => { const h = await api.claim(d.claim); apply(h); });
  if (d.fcat) { sfx.tap(); if (S.tab === 'loja') S.scat = d.fcat; else S.fcat = d.fcat; S.fshow = 8; return renderPanel(); }
  if (d.fmore !== undefined) { sfx.tap(); S.fshow += 8; return renderPanel(); }
  if (d.more) { sfx.tap(); S.more[d.more] = (S.more[d.more] || PAGE) + PAGE; return renderPanel(); }
  if (d.sfilter) { sfx.tap(); S.sfilter = d.sfilter; return renderPanel(); }
  if (d.track) { sfx.tap(); music.play(d.track); return; }
  if (d.mus) { sfx.tap(); sfx.unlock(); if (d.mus === 'toggle') music.toggle(); else if (d.mus === 'next') music.next(); else if (d.mus === 'prev') music.prev(); return; }
  if (d.musMode) { sfx.tap(); music.setMode(d.musMode); return; }
  if (d.cat) { S.cat = d.cat; S.q = ''; S.more = {}; S.fshow = 8; S.sel = null; scene.clearPreview(); return renderPanel(); }
  if (d.sslot) { sfx.tap(); S.sslot = d.sslot; S.q = ''; S.more = {}; S.sel = null; scene.clearPreview(); return renderPanel(); }
  if (d.group) { sfx.tap(); S.group = d.group; S.slot = GROUPS.find(g => g[0] === d.group)[2][0]; return renderPanel(); }
  if (d.shopSlot) { sfx.tap(); S.cat = groupOf(d.shopSlot); S.sslot = d.shopSlot; S.sel = null; return go('loja'); }
  if (d.swatch) { const inp = $('#paint-hex'); if (inp) inp.value = d.swatch; return; }
  if (d.paint !== undefined) { const hex = $('#paint-hex')?.value; return run(async () => { const h = await api.paint(hex); sfx.pop(); scene.sparkle(10); apply(h); }); }
  if (d.item) { sfx.tap(); S.sel = d.item; const it = CATALOG[d.item]; if (!owned(d.item)) scene.preview(it.slot, d.item); else scene.clearPreview(); previewNote(it); return renderPanel(); }
  if (d.unpreview !== undefined) { S.sel = null; scene.clearPreview(); return renderPanel(); }
  if (d.buy) return buyItem(d.buy);
  if (d.slot) { sfx.tap(); S.slot = d.slot; return renderPanel(); }
  if (d.equip) return equip(d.equip);
  if (d.equipSlot !== undefined && d.none !== undefined) return equip(null, d.equipSlot);
  if (d.play) return startGame(d.play);
  if (d.house !== undefined) return startHouse();
  if (d.world !== undefined) return startHouse({ mode: 'world' });
  if (d.play2) return startPlay(d.play2);
});
function previewNote(it) { if (!owned(it.id)) scene.say('Prévia: ' + it.name, 1800); }

$('#panel').addEventListener('submit', e => {
  const xf = e.target.closest('[data-exchange]');
  if (xf) {
    e.preventDefault(); sfx.unlock();
    const n = Math.floor(Number(xf.elements.n.value));
    if (!(n >= 1) || n > exchangeMax(S.home)) { sfx.deny(); toast(`Escolha de 1 a ${exchangeMax(S.home)} moedas.`, 'bad'); return; }
    run(async () => { const h = await api.exchange(n); S.xn = 10; apply(h); const t = h.fx?.exchanged?.total; try { if (t != null) parent.postMessage({ type: 'pingo-life-points', points: t }, location.origin); } catch {} });
    return;
  }
  const rf = e.target.closest('[data-redeem]');
  if (rf) {
    e.preventDefault(); sfx.unlock();
    const code = rf.elements.code.value.trim(); if (!code) { sfx.deny(); return; }
    run(async () => { const h = await api.redeem(code); S.lastGain = (h.fx?.gained || []).filter(g => CATALOG[g.id]); apply(h); const i = $('#code-in'); if (i) i.value = ''; });
    return;
  }
  const f = e.target.closest('[data-nameform]'); if (!f) return;
  e.preventDefault();
  const name = f.elements.name.value.trim().replace(/\s+/g, ' ');
  if (!NAME_RE.test(name)) { sfx.deny(); toast('O nome pode ter até 14 letras, números ou espaços.', 'bad'); return; }
  run(async () => { const h = await api.rename(name); sfx.pop(); apply(h); scene.sparkle(8); scene.say(`Meu nome é ${h.name}!`, 2600); toast(`${icon('check')} Nome salvo`, 'good'); });
});
async function run(fn) {
  if (S.busy) return; S.busy = true;
  try { await fn(); } catch (err) { sfx.deny(); toast(esc(err.message), 'bad'); scene.say(err.message, 2200); }
  finally { S.busy = false; if (S.home) renderPanel(); }
}

/* ───────── cuidados ───────── */
function action(kind) {
  const st = S.home.state;
  if (kind === 'eat') { S.foodOpen = !S.foodOpen; return renderPanel(); }
  if (kind === 'pet') return petPingo();
  if (kind === 'wash') {
    if (st.hygiene >= 95) { scene.say('Já estou limpinho!', 2000); return; }
    return bath();
  }
  if (kind === 'play') {
    if (st.energy < 15) { scene.say('Tô cansado demais pra brincar…', 2200); return; }
    return play();
  }
  if (kind === 'sleep' || kind === 'wake' || kind === 'aid') return run(async () => { const h = await api.care(kind); if (kind === 'sleep') scene.say('Boa noite…', 1800); apply(h); });
}
let lastPet = 0;
async function petPingo() {
  if (!S.home || S.home.state.sleeping || S.busy && scene.mode !== 'idle') return;
  scene.pet(); sfx.heart();
  const now = performance.now(); if (now - lastPet < 450) return; lastPet = now;
  try { const h = await api.care('pet'); apply(h, { silent: true }); S.home.fx?.xp && showFx({ xp: h.fx.xp, levelUp: h.fx.levelUp, ach: h.fx.ach }); renderTabs(); }
  catch (err) { toast(esc(err.message), 'bad'); }
}
function feed(id) {
  const st = S.home.state;
  if (st.hunger >= 95) { scene.say('Não tô com fome agora.', 2200); return; }
  run(async () => {
    const home = await api.care('feed', id);
    S.foodOpen = false; renderPanel();
    sfx.pop(); const timer = setInterval(() => sfx.munch(), 190); setTimeout(() => clearInterval(timer), 1200);
    await scene.eat(id);
    apply(home);
  });
}
async function buyFood(id, qty) {
  return run(async () => { const h = await api.buy(id, qty); sfx.buy(); apply(h); });
}
function stageBar(html, handlers) {
  const bar = $('#stage-bar'); bar.hidden = !html; bar.innerHTML = html || '';
  for (const [sel, fn] of Object.entries(handlers || {})) bar.querySelector(sel)?.addEventListener('click', fn);
}
function bath() {
  if (S.busy) return; S.busy = true; renderPanel();
  stageBar(`<button class="btn" data-cancel>${icon('x')}Cancelar banho</button>`, { '[data-cancel]': () => { scene.cancelBath(); stageBar(null); S.busy = false; renderPanel(); } });
  const t = setInterval(() => { if (scene.bath?.phase === 'scrub') sfx.splash(); }, 380);
  scene.startBath(null, async () => {
    clearInterval(t); stageBar(null);
    try { const h = await api.care('wash'); sfx.heart(); apply(h); scene.say('Tô cheirosinho!', 2200); }
    catch (err) { toast(esc(err.message), 'bad'); }
    finally { S.busy = false; renderPanel(); }
  });
}
function play() {
  if (S.busy) return; S.busy = true; renderPanel();
  stageBar(`<button class="btn" data-stop>${icon('x')}Parar</button>`, { '[data-stop]': () => { scene.stopPlay(); stageBar(null); S.busy = false; renderPanel(); } });
  scene.startPlay(async () => {
    stageBar(null);
    try { const h = await api.care('play'); sfx.win(); apply(h); scene.say('Foi divertido!', 2200); }
    catch (err) { toast(esc(err.message), 'bad'); }
    finally { S.busy = false; renderPanel(); }
  });
}

/* ───────── loja e quarto ───────── */
function buyItem(id) {
  run(async () => {
    const it = CATALOG[id];
    const bought = await api.buy(id); sfx.buy();
    const worn = await api.equip(it.slot, id); // o que você viu na prévia já fica em uso
    S.sel = null; scene.clearPreview(); apply({ ...worn, fx: bought.fx });
    scene.sparkle(16); scene.jump(0.8); scene.say(`Gostei! ${it.name}`, 2600);
    toast(`${icon('bag')} ${esc(it.name)} é seu`, 'good');
  });
}
function equip(id, slot) {
  run(async () => {
    const it = id ? CATALOG[id] : null, sl = it ? it.slot : slot;
    const h = await api.equip(sl, id); sfx.pop(); scene.clearPreview(); S.sel = null; apply(h);
    scene.sparkle(8); scene.say(it ? `${it.name}!` : 'Tirado.', 1600);
  });
}

/* ───────── brincadeiras (Jardim e Vôlei) ───────── */
async function startPlay(kind) {
  if (S.busy) return; S.busy = true; renderPanel(); sfx.unlock(); sfx.tap();
  const fn = { garden: playGarden, volley: playVolley, coop: playCoop }[kind];
  music.setContext(kind === 'garden' ? 'garden' : 'volley', { duck: 0.6 });
  try {
    let r;
    do { r = await fn($('#game-host'), S.home, { refresh: async () => apply(await api.home(), { silent: true }) }); } while (r?.again);
  } catch (err) { toast(esc(err.message || 'Algo deu errado.'), 'bad'); }
  Perf.setLabel('quarto'); S.busy = false; syncMusic(); renderPanel(); renderTabs();
}

/* ───────── Casa Pingo ───────── */
async function startHouse(start) {
  if (S.busy) return; S.busy = true; renderPanel(); sfx.unlock(); sfx.tap();
  // Casa e Mundo se alternam: a porta da casa leva ao mundo, e a porta de uma casa no mundo leva para dentro dela
  try {
    let go = start || { mode: 'house' };
    for (let n = 0; n < 40 && go; n++) {
      if (go.mode === 'house') { const r = await openHouse($('#game-host'), S.home, { world: true, visit: go.visit || 0 }); go = r?.toWorld ? { mode: 'world' } : null; }
      else { const { openWorld } = await import('./world.mjs?v=20261213-veiculo2'); const r = await openWorld($('#game-host'), S.home, {}); go = r?.goto ? { mode: 'house', visit: r.goto.visit ? r.goto.house : 0 } : null; }
    }
  } catch (err) { toast(esc(err.message || 'Algo deu errado.'), 'bad'); }
  S.busy = false; syncMusic(); renderPanel(); renderTabs();
}

/* ───────── música ───────── */
let eqRaf = 0, musSig = '';
const musSigNow = () => `${music.track?.id}|${music.playing}|${music.mode}|${level()}`;
function viewMusica() {
  const tr = music.track, pl = music.playing, lv = level();
  const modes = Object.entries(MODE_LABEL).map(([id, l]) => `<button class="chip small" data-mus-mode="${id}" aria-pressed="${music.mode === id}">${l}</button>`).join('');
  const rows = music.TRACKS.map(t => {
    const open = music.unlockedTrack(t.id), cur = tr?.id === t.id;
    return `<button class="trk ${cur ? 'cur' : ''}" data-track="${t.id}" ${open ? '' : 'disabled'} aria-pressed="${cur}"><span class="ti">${cur && pl ? icon('sound') : icon(open ? 'play' : 'lock')}</span><span class="tn"><b>${esc(t.name)}</b><small>${open ? esc(t.blurb) : `Libera no nível ${t.lvl}`}</small></span></button>`;
  }).join('');
  return `<div class="sec"><div class="sec-head"><h3>Música</h3><small>${music.TRACKS.filter(t => music.unlockedTrack(t.id)).length} de ${music.TRACKS.length} faixas</small></div>
    <div class="card now"><canvas id="eq" width="320" height="64" aria-hidden="true"></canvas>
      <div class="np"><b>${tr ? esc(tr.name) : 'Nenhuma faixa'}</b><small class="muted">${tr ? esc(tr.blurb) : 'Escolha uma música abaixo.'}</small></div>
      <div class="ctrl"><button class="icon-btn" data-mus="prev" aria-label="Faixa anterior">${icon('prev')}</button><button class="btn primary round" data-mus="toggle" aria-label="${pl ? 'Pausar' : 'Tocar'}">${icon(pl ? 'pause' : 'play')}</button><button class="icon-btn" data-mus="next" aria-label="Próxima faixa">${icon('next')}</button></div>
      <label class="vol" for="mus-vol">${icon('sound')}<input id="mus-vol" type="range" min="0" max="100" value="${Math.round(music.vol * 100)}" aria-label="Volume da música"></label>
      <div class="chips wrap sub">${modes}</div>
      <small class="muted">${music.mode === 'auto' ? 'Automática: a música muda com o dia, a noite, o sono e cada jogo.' : 'Você escolhe a ordem das faixas.'}</small></div></div>
    <div class="sec"><div class="tracks">${rows}</div><small class="muted">Todas as músicas são criadas na hora, sem arquivos de áudio. O botão de som no topo silencia tudo.</small></div>`;
}
function startEq() {
  cancelAnimationFrame(eqRaf);
  const cs = getComputedStyle(document.documentElement), c1 = cs.getPropertyValue('--cyan').trim() || '#37e3d0', c2 = cs.getPropertyValue('--rose').trim() || '#ff6fa3';
  let lastT = 0, grad = null, gradH = 0, data = null;
  const loop = now => {
    const cv = $('#eq'); if (!cv || S.tab !== 'musica') return;
    eqRaf = requestAnimationFrame(loop);
    if (document.hidden || now - lastT < 32) return;   // 30 quadros bastam para as barras
    lastT = now;
    const x = cv.getContext('2d'), w = cv.width, h = cv.height; x.clearRect(0, 0, w, h);
    const an = music.analyser(), n = 24;
    if (an) { if (!data || data.length !== an.frequencyBinCount) data = new Uint8Array(an.frequencyBinCount); an.getByteFrequencyData(data); }
    if (!grad || gradH !== h) { grad = x.createLinearGradient(0, h, 0, 0); grad.addColorStop(0, c1); grad.addColorStop(1, c2); gradH = h; }
    x.fillStyle = grad;
    for (let i = 0; i < n; i++) { const v = an && data && music.playing ? data[Math.min(data.length - 1, 1 + Math.floor(i * 0.9))] / 255 : 0.04; const bh = Math.max(3, v * (h - 4)); x.beginPath(); x.roundRect(i * (w / n) + 2, h - bh, w / n - 5, bh, 3); x.fill(); }
  };
  eqRaf = requestAnimationFrame(loop);
}
$('#panel').addEventListener('input', e => {
  if (e.target.id === 'xchg-n') { const v = Math.max(0, Math.floor(Number(e.target.value) || 0)); S.xn = v; const o = $('#xchg-out'); if (o) o.textContent = `${v} moedas = ${nf(v * (S.home.exchange?.rate || 10))} pontos`; return; }
  if (e.target.id === 'mus-vol') music.setVolume(Number(e.target.value) / 100);
  if (e.target.id === 'shop-q') { S.q = e.target.value; S.more = {}; const pos = e.target.selectionStart; renderPanel(); const n = $('#shop-q'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch {} } }
});
function paintMusicBtn() { const b = $('#b-music'); if (!b) return; b.innerHTML = icon('music'); b.setAttribute('aria-pressed', String(music.playing)); b.classList.toggle('on', music.playing); const t = music.playing ? 'Pausar música' : 'Tocar música'; b.setAttribute('aria-label', t); b.title = t; }
function musicCtx() {
  const hr = scene.hourOverride ?? new Date().getHours(), sleeping = !!S.home?.state?.sleeping;
  return sleeping ? 'sleep' : (hr >= 19 || hr < 6) ? 'night' : 'day';
}
function syncMusic() { music.setContext(musicCtx()); }
music.init({ level: () => S.home?.profile?.level || 1 });
music.subscribe(() => { paintMusicBtn(); if (S.tab === 'musica' && S.home) { const sig = musSigNow(); if (sig !== musSig) { musSig = sig; renderPanel(); } } });
$('#b-music').addEventListener('click', () => { sfx.unlock(); sfx.tap(); music.toggle(); });
// A primeira interação libera o áudio no navegador; se a música estava ligada, ela começa aí.
let musicArmed = false;
const armMusic = () => { if (musicArmed) return; musicArmed = true; sfx.unlock(); if (S.home) syncMusic(); music.autoStart(); };
for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, armMusic, { once: true, capture: true });

/* ───────── jogos ───────── */
async function startGame(id) {
  if (S.busy) return; S.busy = true; renderPanel();
  let runInfo;
  try { runInfo = await api.runStart(id); } catch (err) { S.busy = false; toast(esc(err.message), 'bad'); renderPanel(); return; }
  music.setContext(id, { duck: 0.55, pause: id === 'rhythm' || id === 'eco' });
  const host = $('#game-host');
  const res = await playGame(host, id, runInfo, S.home, { onExit() {} });
  if (res.quit) { res.root.remove(); S.busy = false; syncMusic(); renderPanel(); return; }
  const close = () => { res.root.remove(); S.busy = false; syncMusic(); renderPanel(); };
  try {
    const out = await api.runFinish(runInfo.runId, res.inputs);
    apply(out.home, { silent: true });
    if (out.coins) { sfx.coin(); }
    if (out.fx?.levelUp) sfx.level(); else sfx.win();
    res.showResult(resultHtml(id, out));
  } catch (err) {
    res.showResult(`<div class="result"><h3>Ops!</h3><p>${esc(err.message)}</p><div class="row"><button class="btn primary" data-back>Voltar</button></div></div>`);
  }
  res.root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.back !== undefined) { close(); renderTabs(); showFx({ ...(S.home.fx || {}), coins: 0 }); }
    if (b.dataset.again !== undefined) { res.root.remove(); S.busy = false; syncMusic(); startGame(id); }
  });
}
function resultHtml(id, out) {
  const s = out.summary, fx = out.fx || {};
  const stats = id === 'rain' ? [['Lanches', s.caught], ['Espinhos', s.spikes], ['Combo máx.', s.maxCombo], ['Perdidos', s.missed]]
    : id === 'rhythm' ? [['Precisão', Math.round(s.accuracy * 100) + '%'], ['Perfeitos', s.perfect], ['Combo máx.', s.maxCombo], ['Erros', s.miss + s.stray]]
      : id === 'toca' ? [['Acertos', s.whacked], ['Bombas', s.bombs], ['Combo máx.', s.maxCombo], ['Escapou', s.missed]]
        : id === 'eco' ? [['Rodadas', s.rounds], ['Erros', s.errors], ['Pontos', s.score], ['Tempo', Math.round(s.ticks / 30) + ' s']]
          : id === 'corrida' ? [['Metros', s.meters], ['Estrelas', s.stars], ['Batidas', s.hits], ['Tempo', Math.round(s.ticks / 30) + ' s']]
            : [['Altura', s.height], ['Estrelas', s.stars], ['Pontos', s.score], ['Tempo', Math.round(s.ticks / 60) + ' s']];
  const best = S.home.games.best[id];
  return `<div class="result"><h3>${s.score >= best && s.score > 0 ? 'Novo recorde!' : 'Muito bem!'}</h3><p class="big">${s.score}<small> pontos</small></p>
    <div class="stats">${stats.map(([k, v]) => `<span>${k}: <b>${v}</b></span>`).join('')}</div>
    <div class="reward">${out.coins ? `<span class="pill coin">${icon('coin')}+${out.coins}</span>` : ''}${fx.xp ? `<span class="pill ok">+${fx.xp} XP</span>` : ''}${fx.levelUp ? `<span class="pill ok">Nível ${fx.levelUp}!</span>` : ''}${(fx.ach || []).map(a => `<span class="pill ok">${icon('star')}${esc(a.text)}</span>`).join('')}</div>
    ${out.capped ? `<p class="muted" style="margin:0;font-size:12px">Limite diário de moedas de jogo: ${out.coins}/${out.wanted} pagas.</p>` : ''}
    <div class="row"><button class="btn primary" data-again>Jogar de novo</button><button class="btn" data-back>Voltar</button></div></div>`;
}

/* ───────── início ───────── */
async function boot() {
  try {
    const home = await api.home();
    S.home = home; apply(home, { silent: true }); renderTabs(); renderPanel();
    scene.say(home.state.sleeping ? 'Zzz…' : home.state.hunger < 30 ? 'Que bom que você voltou! Tô com fome…' : 'Oi! Que saudade!', 3200);
    let gift = false; try { gift = localStorage.getItem('pingo2-titan-gift') === '1'; if (gift) localStorage.removeItem('pingo2-titan-gift'); } catch {}
    if (gift) { scene.say('Voltei… mais forte.', 4200); setTimeout(() => toast(`${icon('gift')} Pingo Titã está no seu inventário (Quarto › Corpo)`, 'good'), 1200); }
    if (home.profile.dailyReady) setTimeout(() => toast(`${icon('gift')} O presente do dia está esperando`, 'good'), 900);
  } catch (err) {
    $('#panel').innerHTML = `<div class="card"><h3>Não deu para abrir a casa</h3><p>${esc(err.message)}</p><button class="btn primary" onclick="location.reload()">Tentar de novo</button></div>`;
  }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.home && !S.busy) api.home().then(h => apply(h, { silent: true })).catch(() => {}); });
setInterval(() => { if (!document.hidden && S.home && !S.busy) api.home().then(h => apply(h, { silent: true })).catch(() => {}); }, 60000);
$('#b-secret').addEventListener('click', () => {
  if (S.busy || !S.home?.secrets?.pingotita) return;
  sfx.unlock();
  const env = { api, music, syncMusic, toast, scene, S };
  if (titanStage() === 'broken') { if (brokenClick(env)) feast(env); return; }
  S.busy = true;
  runDuct(env).then(r => { S.busy = false; syncMusic(); paintSecret(); if (r === 'broken') scene.say('…', 1800); }).catch(() => { S.busy = false; syncMusic(); });
});
window.__pingo = { S, scene, apply, go };
boot();
