// Mundo do Pingo (lado de fora da Casa Pingo): mapa online em pixel art, leve para aparelho fraco.
// O desenho é feito numa tela pequena (uns 20×13 quadradinhos) e esticada sem suavizar; o chão são
// imagens prontas em cache. O servidor confere cada passo, cada coleta e cada recompensa.
import { skillOfNode, buildWorld, makeCollider, TS, MW, MH, SPEED, NODE, ITEMS, NPCS, PLOTS, houseBody, doorStand, REACH, LEVELS, LEVEL_NAME, PAL, ROOF_STYLES, FENCES, DECOS, DEFAULT_FACADE, cleanFacade, orderFor, dayIndex, CHESTS, T, REGIONS, RW, RH, NREG, NRY, LV_MAX, regionIdx, PRICE, FOODS, TOOLS, TIER_NAME, SKILLS, skillLevel, NEED_RATE, BUFFS, RECIPES, SHOPS, shopPrice, MONEY, STARTER_TOOLS, FISH, FISH_LIST, fishInit, fishStep, BOTTLE, QUEST_POOL, LAKE, lakeCell, lakeNow, lakeName, weatherAt, WEATHER, SEASON, seasonOf, SEASON_FISH, WEATHER_NOTE } from '../shared/world.mjs?v=20261201-mobile9';
import { BEDS, CROPS, FARM, farmInfo, EGG, PETS, COSM, ATTRS, PET_SLOTS, PET_VAR, PET_FUSE, PET_BONUS, PET_INFO, petBonuses, petKey, parsePetKey, TRADE, npcAt, npcHour, ANI, ANI_SPAWNS, ANI_ACT, aniPos, aniAwake, SHOPS as SHOP_DEFS, careerOf, COMBAT, FOE, WEAPON, healOf, HITS, toolForNode } from '../shared/world.mjs?v=20261201-mobile9';
import { drawAnimal, drawReact, drawPetBody } from './animal-art.mjs?v=20261201-mobile9';
import { chunk, drawNode, drawChest, drawFlag, drawNpc, houseSprite, houseFx, buildTall, tallInView, waterFx, setChunkLimit } from './world-art.mjs?v=20261201-mobile9';
import { drawPixelPingo } from './pingo-pixel.mjs?v=20261118-pixel1';
import { drawText, drawTextCentered, textWidth, lighten } from './pixel.mjs?v=20261118-pixel1';
import { lookFromRoom } from './play.mjs?v=20261116-life2j';
import { timeInfo } from './art.mjs?v=20261116-life2j';
import { sfx } from './sfx.mjs?v=20261116-life2f';
import { createExtras, DIARY_ICON } from './mundo6.mjs?v=20261201-mobile9';
import { createAdmFx } from './admfx.mjs?v=20261125-adm';
import { itemIcon, toolIcon, eggIcon, cosIcon, attrIcon, petIcon, prizeIcon, miscIcon, img as iconImg, itemImg } from './world-icons.mjs?v=20261201-mobile9';
import { Perf, openMenu } from './perf.mjs?v=20261119-perf1';
import * as WM from '../shared/world.mjs?v=20261201-mobile9';
import { installCity, EGG_FX } from '../shared/city.mjs?v=20261201-mobile9';
import { startEggFx } from './egg-fx.mjs?v=20261201-mobile9';
import { createCity } from './city.mjs?v=20261201-mobile9';
import * as CMOD from '../shared/city.mjs?v=20261201-mobile9';
import { installExpansion, FOE_SPD as FOE_SPD_X } from '../shared/world-x.mjs?v=20261201-mobile9';
import { MINI_X } from './world-art-x.mjs?v=20261201-mobile9';
import { createX7 } from './mundo7.mjs?v=20261201-mobile9';

installCity(WM); // Cidade Aurora: novos itens, ovos, decorações e receitas entram nas tabelas do mundo
installExpansion(WM, CMOD); // lote 7: mar, ilhas, cavernas, interiores, barcos, portais, chefões

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const EMOTES = [['feliz', 'Feliz', '♥'], ['coracao', 'Amo', '♥'], ['risada', 'Rir', 'ha!'], ['sono', 'Sono', 'Zz'], ['bravo', 'Bravo', '#!'], ['pensando', 'Pensar', '…'], ['surpreso', 'Uau', '!'], ['ola', 'Oi', 'oi!'], ['dancar', 'Dançar', '♪'], ['chorar', 'Chorar', 'buá'], ['festa', 'Festa', '★'], ['fome', 'Fome', 'nham']];
const GLYPH = Object.fromEntries(EMOTES.map(e => [e[0], e[2]]));
const KEYCODE = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];
const KEYDIR = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
const itemChips = obj => Object.entries(obj || {}).filter(([, n]) => n > 0).map(([k, n]) => `<span class="w-chip" style="--c:${ITEMS[k]?.[1] || '#fff'}">${itemImg(k)}${n} ${esc(ITEMS[k]?.[0] || k)}</span>`).join('');
const fishCount = have => FISH_LIST.reduce((a, k) => a + (have[k] || 0), 0) + (have.peixe || 0);
const haveOf = (have, k) => (k === '@peixe' ? fishCount(have) : have[k] || 0);
const costLine = (cost, have) => Object.entries(cost).map(([k, n]) => `<span class="w-chip ${haveOf(have, k) >= n ? 'ok' : 'no'}" style="--c:${k === '@peixe' ? '#9fc8e8' : ITEMS[k][1]}">${itemImg(k === '@peixe' ? 'lambari' : k)}${haveOf(have, k)}/${n} ${esc(k === '@peixe' ? 'Peixe (qualquer)' : ITEMS[k][0])}</span>`).join('') || '<span class="muted">grátis</span>';

// ícones de pixel (8×8) para os botões grandes
const PXI = {
  casa: ['...##...', '..####..', '.######.', '########', '.#.##.#.', '.#.##.#.', '.#.##.#.', '.######.'],
  mochila: ['..####..', '.#....#.', '.######.', '#.#..#.#', '#.####.#', '#.#..#.#', '#.####.#', '.######.'],
  mapa: ['........', '.######.', '#.#..#.#', '#.#..#.#', '#.####.#', '#.#..#.#', '#.#..#.#', '.######.'],
  guia: ['..####..', '.##..##.', '....##..', '...##...', '...##...', '........', '...##...', '...##...'],
  perf: ['........', '..####..', '.#....#.', '#..##..#', '#.#.#..#', '#......#', '.#....#.', '..####..'],
  vida: ['........', '.##..##.', '########', '########', '########', '.######.', '..####..', '...##...'],
  espada: ['......##', '.....###', '....###.', '#..###..', '.####...', '..##....', '.#.#....', '#.......'],
  fome: ['....#...', '...##...', '.##.###.', '########', '########', '########', '.######.', '..####..'],
  sede: ['...##...', '...##...', '..####..', '..####..', '.######.', '.######.', '.######.', '..####..'],
  bolota: ['..####..', '.######.', '########', '..####..', '..####..', '..####..', '...##...', '....#...'],
  mais: ['........', '........', '.##..##.', '.##..##.', '........', '.##..##.', '.##..##.', '........'],
  voltar: ['....#...', '...##...', '..###...', '.#######', '..###...', '...##...', '....#...', '........'],
};
const pxIcon = (name, col = '#ffffff') => `<svg class="w-ic" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true">${PXI[name].map((r, y) => [...r].map((ch, x) => ch === '#' ? `<rect x="${x}" y="${y}" width="1" height="1" fill="${col}"/>` : '').join('')).join('')}</svg>`;
let cssLoaded = false;
function loadCss() { if (cssLoaded) return; cssLoaded = true; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../world.css?v=20261201-mobile9', import.meta.url).href; document.head.append(l); }
async function wapi(method, path, body) {
  let r;
  try { r = await fetch('/api/pingo-life/world' + path, { method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw new Error('Sem conexão. Tente de novo em instantes.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || 'Não deu certo. Tente de novo.'), { status: r.status });
  return d;
}

// ───── caminho (toque no chão): A* em quadradinhos ─────
function findPath(free, sx, sy, tx, ty) {
  const key = (x, y) => y * MW + x; if (!free(tx, ty)) return null;
  const open = [[Math.abs(tx - sx) + Math.abs(ty - sy), 0, sx, sy]], came = new Map([[key(sx, sy), -1]]), cost = new Map([[key(sx, sy), 0]]);
  const push = n => { open.push(n); let i = open.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (open[p][0] <= open[i][0]) break; [open[p], open[i]] = [open[i], open[p]]; i = p; } };
  const pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === i) break; [open[m], open[i]] = [open[i], open[m]]; i = m; } } return top; };
  let n = 0;
  while (open.length && n++ < 24000) {
    const [, g, x, y] = pop(); if (x === tx && y === ty) { const out = []; let k = key(x, y); while (k !== -1) { out.push([k % MW, Math.floor(k / MW)]); k = came.get(k); } return out.reverse().slice(1); }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + dx, ny = y + dy; if (!free(nx, ny)) continue; if (dx && dy && (!free(x + dx, y) || !free(x, y + dy))) continue;
      const ng = g + (dx && dy ? 1.41 : 1), k = key(nx, ny); if (cost.has(k) && cost.get(k) <= ng) continue;
      cost.set(k, ng); came.set(k, key(x, y)); push([ng + Math.hypot(tx - nx, ty - ny), ng, nx, ny]);
    }
  }
  return null;
}

export function openWorld(host, home = {}, hooks = {}) {
  loadCss();
  return new Promise(resolve => {
    const world = buildWorld(), root = document.createElement('div');
    root.className = 'game-over world'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Mundo do Pingo');
    root.innerHTML = `<canvas class="w-cv" data-cv aria-label="Mapa do mundo. Use as setas ou W A S D para andar."></canvas>
      <div class="w-top"><button class="w-btn ico" data-x aria-label="Voltar" title="Voltar">${pxIcon('voltar')}</button><div class="w-stats" data-inv></div><button class="w-btn ico w-fs" data-fs aria-label="Tela cheia" title="Tela cheia (F)"><svg viewBox="0 0 16 16" width="20" height="20" shape-rendering="crispEdges" aria-hidden="true"><path fill="#fff" d="M1 1h5v2H3v3H1zM10 1h5v5h-2V3h-3zM1 10h2v3h3v2H1zM13 10h2v5h-5v-2h3z"/></svg></button></div>
      <div class="w-hot" data-hot role="toolbar" aria-label="Barra de itens (teclas 1 a 9)"></div>
      <div class="w-side"><button class="w-btn ico" data-act="bag" aria-label="Mochila (B)" title="Mochila (B)">${pxIcon('mochila', '#ffb0e0')}</button><button class="w-btn ico" data-act="map" aria-label="Mapa (M)" title="Mapa (M)">${pxIcon('mapa', '#9fffd0')}</button><button class="w-btn ico home" data-act="home" aria-label="Minha casa (H)" title="Minha casa (H)" hidden>${pxIcon('casa', '#ffe36e')}</button><button class="w-btn ico" data-act="pets" aria-label="Pets e Ovos (K)" title="Pets e Ovos (K)"><svg viewBox="0 0 16 16" width="24" height="24" shape-rendering="crispEdges" aria-hidden="true"><path fill="#ffb0e0" d="M2 5h2v3H2zM5 2h2v3H5zM9 2h2v3H9zM12 5h2v3h-2zM5 8h6v1h1v3h-1v1H5v-1H4V9h1z"/></svg></button><button class="w-btn ico" data-act="x6" aria-label="Diário do Pingo (J)" title="Diário do Pingo (J)">${DIARY_ICON}</button><button class="w-btn ico" data-act="more" aria-label="Mais: guia e desempenho" title="Mais">${pxIcon('mais', '#8be9ff')}</button></div>
      <canvas class="w-mini" data-mini width="128" height="96" aria-hidden="true"></canvas><div class="w-banner" data-banner aria-live="polite"></div>
      <div class="w-race" data-race hidden></div><div class="w-fish" data-fish hidden></div>
      <div class="w-fm" data-fm hidden><div class="w-fmtitle" data-fmtitle></div><canvas class="w-fmc" data-fmc width="46" height="110" aria-label="Minijogo de pesca: segure E ou o botão para subir a barra verde e mantenha o peixe dentro dela"></canvas><button class="w-fmhold" data-fmhold>SEGURE</button></div>
      <div class="w-toast" data-toast role="status"></div>
      <button class="w-prompt" data-prompt hidden></button>
      <div class="w-hurtfx" data-hurtfx></div>
      <div class="w-emotes" data-emotes hidden>${EMOTES.map(([id, l], i) => `<button class="chip" data-emote="${id}">${l}<kbd>⇧${['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '='][i]}</kbd></button>`).join('')}</div>
      <div class="w-touch"><div class="w-stick" data-stick><i></i></div><div class="w-btns"><button class="pad-b" data-act="emotes" aria-label="Carinhas">☺</button><button class="pad-b" data-act="attack" aria-label="Atacar">⚔</button><button class="pad-b big" data-act="do" aria-label="Fazer a ação">E</button></div></div>
      <div class="w-modal" data-modal hidden></div>`;
    host.append(root);
    const $ = s => root.querySelector(s), cv = $('[data-cv]'), ctx = cv.getContext('2d', { alpha: false });
    ctx.imageSmoothingEnabled = false;
    // estado
    let socket = null, closed = false, raf = 0, me = null, houses = [], inv = {}, daily = { chests: [], orders: [], }, best = null, mySt = null, col = null, lastTs = 0, sendAt = 0, lastSent = '';
    const P = { x: 66 * TS, y: 60 * TS, f: 1, moving: false, phase: 0 };
    const others = new Map(), ready = new Map(), emotes = new Map(), floaters = [], held = new Set(), joy = { x: 0, y: 0 };
    // perfil do Mundo (vem do servidor): Bolotas, fome, sede, ferramentas, habilidades e efeitos. A fome e a sede descem aqui também, no mesmo ritmo.
    let prof = { bolotas: 0, hunger: 100, thirst: 100, tools: { ...STARTER_TOOLS }, skills: {}, buffs: {}, at: 0 }, statHtml = '', warn = { h: 0, t: 0 }, bagTab = 'itens', shopTab = 'comprar', curShop = '';
    let fmg = null, reeling = false, dustAt = 0; const parts = [];
    let path = null, want = null, race = null, fish = null, nearAct = null, VW = 320, VH = 208, camX = 0, camY = 0, modal = null, q = { ema: 16, slow: 0, low: false };
    let err3 = 0, r3 = null, ov = null, octx = null, loading3d = false, detach3d = null, codeBuf = '', codeT = 0, codeP = null; // modo 3D (digite pingo3d)
        const toast = (text, bad) => { const t = $('[data-toast]'); t.textContent = text; t.className = 'w-toast' + (bad ? ' bad' : '') + (text ? ' on' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => { t.className = 'w-toast'; }, 3000); };
    const float = (text, x = P.x, y = P.y - 30, col = '#fff') => floaters.push({ text, x, y, t0: performance.now(), col });
    const houseAt = () => houses.map(h => ({ ...h }));
    const myHouse = () => mySt?.house || null;

    /* ───── mapa e colisão ───── */
    let colLand = null; // bichos não usam barco
    const rebuildCol = () => { const base = makeCollider(world, houses); colLand = (x, y) => base(x, y); col = (x, y) => base(x, y, CITY.boatSea()); };
    const free = (tx, ty) => tx >= 0 && ty >= 0 && tx < MW && ty < MH && !col((tx + .5) * TS, (ty + .5) * TS);
    const walkable = (x, y) => !col(x - 4, y - 1) && !col(x + 4, y - 1) && !col(x - 4, y + 3) && !col(x + 4, y + 3);
    const mini = $('[data-mini]'), mctx = mini.getContext('2d'), miniReg = new Map();
    const COL = { [T.G]: [111, 191, 82], [T.P]: [220, 188, 128], [T.W]: [74, 168, 230], [T.S]: [242, 222, 166], [T.TR]: [47, 138, 62], [T.R]: [141, 147, 166], [T.B]: [185, 133, 79], [T.F]: [185, 133, 79], [T.D]: [63, 143, 71], [T.M]: [141, 147, 166], [T.C]: [100, 106, 128], [T.Z]: [201, 191, 174], [T.U]: [140, 154, 120], [T.N]: [236, 244, 255], [T.I]: [170, 222, 244], [T.Y]: [92, 107, 63], [T.Q]: [232, 185, 122], [T.L]: [122, 79, 50], ...MINI_X };
    function regMini(idx) { // retrato de uma região (128×96), feito uma vez
      let cv2 = miniReg.get(idx); if (cv2) return cv2; if (!world.gen[idx]) return null;
      cv2 = document.createElement('canvas'); cv2.width = RW; cv2.height = RH; const c = cv2.getContext('2d'), img = c.createImageData(RW, RH), { x: ox, y: oy } = WM.regOrigin(idx);
      for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) { const c3 = COL[world.g[(oy + y) * MW + ox + x]] || [0, 0, 0], o = (y * RW + x) * 4; img.data[o] = c3[0]; img.data[o + 1] = c3[1]; img.data[o + 2] = c3[2]; img.data[o + 3] = 255; }
      c.putImageData(img, 0, 0); miniReg.set(idx, cv2); return cv2;
    }
    function drawMini(now) {
      const idx = curReg < 0 ? 0 : curReg, base = regMini(idx), { x: ox, y: oy } = WM.regOrigin(idx); if (!base) return; mctx.drawImage(base, 0, 0);
      for (const h of houses) { const b = houseBody(h.plot, h.level); if (regionIdx(b.x, b.y) !== idx) continue; b.x -= ox; b.y -= oy; mctx.fillStyle = h.id === myHouse()?.id ? '#ffe36e' : '#c24b4b'; mctx.fillRect(b.x, b.y, b.w, 3); }
      for (const p of world.props) if ((p.k === 'bancada' || p.k === 'fogao' || p.shop) && regionIdx(p.x, p.y) === idx) { mctx.fillStyle = p.shop ? '#ff9a3d' : '#8be9ff'; mctx.fillRect(p.x - ox, p.y - oy, p.w, p.h); }
      mctx.fillStyle = '#ffe36e'; for (const c of world.chests) if (regionIdx(c.x, c.y) === idx && !daily.chests.includes(c.id)) mctx.fillRect(c.x - ox - 1, c.y - oy - 1, 3, 3);
      mctx.fillStyle = '#fff'; for (const o of others.values()) if (regionIdx(Math.floor(o.x / TS), Math.floor(o.y / TS)) === idx) mctx.fillRect(Math.floor(o.x / TS) - ox - 1, Math.floor(o.y / TS) - oy - 1, 3, 3);
      if (((now / 400) | 0) % 2) { mctx.fillStyle = '#ff2d6f'; mctx.fillRect(Math.floor(P.x / TS) - ox - 2, Math.floor(P.y / TS) - oy - 2, 5, 5); }
      mctx.strokeStyle = 'rgba(255,255,255,.7)'; mctx.lineWidth = 1; mctx.strokeRect(Math.floor(camX / TS) - ox + .5, Math.floor(camY / TS) - oy + .5, Math.ceil(VW / TS), Math.ceil(VH / TS));
    }
    // regiões descobertas (névoa do mapa) e aviso ao entrar
    let curReg = -1, lastTile = '', pendingReg = false, bannerT = 0, tallInit = false; const seenReg = new Set([0]);
    try { for (const i of JSON.parse(localStorage.getItem('pingo-mundo-vis') || '[]')) if (Number.isInteger(i) && i >= 0 && i < NREG) seenReg.add(i); /* antes só guardava 0–8 e esquecia os bairros e a cidade */ } catch { /* sem armazenamento */ }
    function enterRegion(idx) {
      curReg = idx; if (idx < 0) return; X.note('region', idx); Z.region(idx); const first = !seenReg.has(idx); seenReg.add(idx); if (!prof.coll?.['reg:' + idx]) socket?.emit('reg:seen', { i: idx }, () => {}); try { localStorage.setItem('pingo-mundo-vis', JSON.stringify([...seenReg])); } catch { /* sem armazenamento */ }
      const R = REGIONS[idx], b = $('[data-banner]'); b.innerHTML = `<small>${first ? 'Região nova!' : 'Você chegou em'}</small><b>${esc(R.name)}</b><span>${esc(R.sub)}</span>`; b.style.setProperty('--c', R.col); b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
      if (first) sfx.coin?.(); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('on'), first ? 4200 : 3000);
    }
    // monta as regiões que estão ficando perto, uma por quadro (para não dar tranco)
    function stream() {
      if (!tallInit) { tallInit = true; buildTall(world, 0); }
      const tx = Math.floor(P.x / TS), ty = Math.floor(P.y / TS), k = tx + ',' + ty; if (k === lastTile && !pendingReg) return; lastTile = k;
      const need = []; for (const [dx, dy] of [[0, 0], [44, 0], [-44, 0], [0, 44], [0, -44], [44, 44], [-44, 44], [44, -44], [-44, -44]]) { const i = regionIdx(tx + dx, ty + dy); if (i >= 0 && !world.gen[i] && !need.includes(i)) need.push(i); }
      pendingReg = need.length > 0; if (pendingReg) { world.ensure(need[0]); buildTall(world, need[0]); }
      const r = regionIdx(tx, ty); if (r !== curReg && world.gen[r]) enterRegion(r);
    }
    function openMap() {
      return Z.openMap(seenReg, curReg, regMini);
      const cells = REGIONS.map((R, i) => { const seen = seenReg.has(i), cur = i === curReg; return `<div class="w-mcell${seen ? '' : ' fog'}${cur ? ' cur' : ''}" style="--c:${R.col}"><span>${seen ? esc(R.name) : '???'}</span></div>`; }).join('');
      modalOpen(`<h3>Mapa do mundo</h3><p class="muted">Cada região tem coisas diferentes para fazer. As que você ainda não visitou ficam escondidas.</p><div class="w-wmap"><canvas data-wmap width="${RW * 3}" height="${RH * NRY}"></canvas><div class="w-mgrid">${cells}</div></div><div class="w-row"><button class="btn" data-close>Fechar</button></div>`, 'map');
      const cv3 = $('[data-wmap]'), c = cv3.getContext('2d'); c.imageSmoothingEnabled = false; c.fillStyle = '#10143a'; c.fillRect(0, 0, cv3.width, cv3.height);
      for (let i = 0; i < NREG; i++) { const ox = (i % 3) * RW, oy = Math.floor(i / 3) * RH; if (seenReg.has(i) && !world.gen[i]) { world.ensure(i); buildTall(world, i); } if (seenReg.has(i) && world.gen[i]) c.drawImage(regMini(i), ox, oy); else { c.fillStyle = '#1b2052'; c.fillRect(ox + 2, oy + 2, RW - 4, RH - 4); } }
      c.fillStyle = '#ff2d6f'; c.fillRect(Math.floor(P.x / TS) - 3, Math.floor(P.y / TS) - 3, 7, 7); c.strokeStyle = '#fff'; c.lineWidth = 1; c.strokeRect(Math.floor(P.x / TS) - 3.5, Math.floor(P.y / TS) - 3.5, 8, 8);
      for (const h of houses) { const b = houseBody(h.plot, h.level); if (h.id === myHouse()?.id) { c.fillStyle = '#ffe36e'; c.fillRect(b.x, b.y, b.w, 3); } }
    }

    /* ───── conexão ───── */
    function connect() {
      const io = window.parent?.io || window.io;
      if (typeof io !== 'function') { toast('Tempo real indisponível. Recarregue o WifiCord.', true); return; }
      socket = io('/pingo-mundo', { transports: ['websocket', 'polling'], reconnection: true });
      CITY.bindSocket(socket); Z.bind(socket);
      socket.on('hello', d => {
        lakes.clear(); for (const [c, v] of Object.entries(d.lakes || {})) lakes.set(c, v); clockOff = (d.now || Date.now()) - Date.now(); clima = d.weather || weatherAt(Date.now() + clockOff); ovr = d.over || { weather: null, storm: false, season: null, hour: null }; admSpeed = { mul: 1, until: 0 }; admFrozen = 0; if (d.admin) bootAdmin();
        me = d.you; houses = d.houses; mySt = d.state; inv = d.state.inv; daily = d.state.daily; setProf(d.state.prof); best = d.best; { const r0 = regionIdx(Math.floor(d.me.x / TS), Math.floor(d.me.y / TS)); if (r0 >= 0) { world.ensure(r0); buildTall(world, r0); } } rebuildCol();
        P.x = d.me.x; P.y = d.me.y; others.clear(); ready.clear(); fish = null; endMini();
        for (const p of d.players) others.set(p.id, { ...p, tx: p.x, ty: p.y, phase: Math.random() * 6 });
        petPosMap.clear(); for (const fr of d.fires || []) X.remoteFire(fr.id, fr.x, fr.y, fr.left); X.resync();
        for (const n of d.depleted) ready.set(n.id, n.readyAt);
        self = d.me; paintInv(); paintHome(); CITY.refresh();
      });
      socket.on('p:join', p => { others.set(p.id, { ...p, tx: p.x, ty: p.y, phase: Math.random() * 6 }); });
      socket.on('p:leave', p => { others.delete(p.id); petPosMap.delete(p.id); });
      socket.on('p:st', e => { const o = others.get(e.id); if (o) { o.pets = e.pets || []; o.trail = e.trail || ''; o.lantern = e.lantern; } });
      socket.on('p:fire', e => { if (e.id !== me) X.remoteFire(e.id, e.x, e.y, e.left); });
      socket.on('p:note', e => { if (e.id !== me) X.remoteNote(e.i, e.x, e.y); });
      socket.on('p:act', e => { const o = others.get(e.id); if (o) actFx(o, e); });
      socket.on('p', p => { const o = others.get(p.id); if (o) { o.tx = p.x; o.ty = p.y; o.f = p.f; } });
      socket.on('p:emote', p => { emotes.set(p.id, { kind: p.kind, t0: performance.now() / 1000 }); if (p.id !== me) sfx.pop(); });
      socket.on('node', n => ready.set(n.id, n.readyAt));
      socket.on('houses', l => { houses = l; rebuildCol(); const mine = l.find(h => h.id === myHouse()?.id); if (mine && mySt) { mySt.house = mine; paintHome(); } if (modal === 'house') openHousePanel(); });
      socket.on('fix', p => { P.x = p.x; P.y = p.y; path = null; });
      socket.on('kicked', d => { toast(d.reason || 'Desconectado.', true); closeSocket(); });
      socket.on('race', r => {
        const el = $('[data-race]'); if (r.prof) setProf(r.prof);
        if (r.state === 'cp') { race.next = r.next; paintRace(); sfx.pop(); }
        else if (r.state === 'done') { inv = r.inv || inv; paintInv(); const s = (r.ms / 1000).toFixed(2); el.hidden = false; el.innerHTML = `<b>Chegou! ${s} s</b>${r.best ? ' · novo recorde!' : ''}`; race = null; if (r.best) best = r.ms; sfx.coin(); if (Object.keys(r.got || {}).length) float('+ ' + Object.entries(r.got).map(([k, n]) => `${n} ${ITEMS[k][0]}`).join(', '), P.x, P.y - 30, '#ffe36e'); setTimeout(() => { if (!race) el.hidden = true; }, 5000); }
        else { race = null; el.hidden = false; el.textContent = r.state === 'timeout' ? 'O tempo da corrida acabou.' : r.note || 'Corrida cancelada.'; setTimeout(() => { if (!race) el.hidden = true; }, 4000); }
      });
      socket.on('fish', f => {
        if (!fish) return; const t = performance.now() / 1000;
        if (f.state === 'bite' && fish.phase === 'wait') { fish.phase = 'bite'; fish.t0 = t; fish.bite = t; paintFish(); sfx.pop(); if (navigator.vibrate) navigator.vibrate(60); splash(fish.bx, fish.by, 7); }
        else if (f.state === 'cancel') { fish = null; endMini(); paintFish(); if (f.note) toast(f.note, true); }
      });
      socket.on('lake', setLake);
      socket.on('trade:invite', d => { if (trade || modal === 'trade') return emit('trade:cancel', { id: d.id }).catch(() => {}); sfx.pop(); modalOpen(`<h3>Convite de troca</h3><p><b>${esc(d.from)}</b> quer trocar pets e ovos com você.</p><div class="w-row"><button class="btn primary" data-tacc="${d.id}">Aceitar</button><button class="btn" data-tdec="${d.id}">Recusar</button></div>`, 'tinvite'); });
      socket.on('trade', v => { const first = !trade; trade = v; tradeAt = performance.now(); if (first || modal === 'trade' || modal === 'tinvite' || modal === 'pets') openTrade(); });
      socket.on('trade:end', d => { const was = !!trade || modal === 'trade' || modal === 'tinvite'; trade = null; clearInterval(tradeTick); if (d.prof) setProf(d.prof); if (d.inv) { inv = d.inv; paintInv(); } if (!was) return;
        if (d.reason === 'done') { sfx.coin(); modalOpen(`<h3>Troca concluída!</h3><p class="w-sub">Você deu</p>${offerHtml(d.gave, false)}<p class="w-sub">Você recebeu</p>${offerHtml(d.got, false)}<div class="w-row"><button class="btn primary" data-act="pets">Ver meus pets</button><button class="btn" data-close>Fechar</button></div>`, 'tdone'); }
        else { const why = { cancel: 'A troca foi cancelada.', recusou: `${d.with} recusou a troca.`, expirou: 'O convite expirou.', saiu: `${d.with} saiu do Mundo.`, erro: d.msg || 'Algo mudou, e a troca não aconteceu.' }[d.reason] || 'A troca terminou.'; modalClose(); toast(why, true); } });
      socket.on('foe:hp', d => foeFx.set(d.id, { hp: d.hp, max: d.max, t: performance.now() }));
      socket.on('foe:dead', d => { const st = aniNow.get(d.id); if (st) foeBurst(st, true); foeFx.delete(d.id); });
      socket.on('foe:reward', d => { if (d.inv) inv = d.inv; if (d.prof) setProf(d.prof); paintInv(); toast(`Você ajudou a derrotar ${d.name}! +${d.xp} de Combate${d.up ? ` · nível ${d.up.level}!` : ''}`); sfx.coin(); });
      socket.on('ani:sync', l => { aniHide.clear(); for (const [id, u] of l) aniHide.set(id, u); }); socket.on('ani:hide', d => { aniHide.set(d.id, d.until); });
      socket.on('farm', b => { if (b.gone) beds.delete(b.bed); else beds.set(b.bed, b); }); socket.on('connect', loadFarm); loadFarm();
      socket.on('adm:sync', d => { if (d.inv) { inv = d.inv; paintInv(); } if (d.prof) setProf(d.prof); if (d.daily) daily = d.daily; });
      socket.on('adm:world', s => { ovr = s || ovr; });
      socket.on('adm:msg', d => F.msg(d || {}));
      socket.on('adm:fx', d => F.fx(d || {}));
      socket.on('adm:freeze', d => { admFrozen = d?.until || 0; path = null; toast(admFrozen ? 'Você ficou congelado!' : 'Você descongelou.'); });
      socket.on('adm:speed', d => { admSpeed = { mul: d?.mul || 1, until: d?.until || 0 }; if (admSpeed.until) toast(admSpeed.mul > 1 ? 'Você ficou mais rápido!' : 'Você ficou mais lento…'); });
      socket.on('adm:respawn', () => { ready.clear(); toast('Os recursos do mundo renasceram!'); });
      socket.on('adm:lakes', l => { lakes.clear(); for (const [c, v] of Object.entries(l || {})) lakes.set(c, v); });
      socket.on('quest:ready', e => { qs.ready = e.n || 0; qs.at = 0; paintMail(); if (qs.ready) toast(`Você tem ${qs.ready} recompensa${qs.ready > 1 ? 's' : ''} de missão para pegar na Mochila.`); });
      socket.on('wall:new', e => { wall.unseen = Math.max(wall.unseen, e.n || 1); wall.at = 0; paintMail(); sfx.pop(); toast(e.from ? `${e.from} deixou um recado${e.gift ? ' e um presente (' + e.gift + ')' : ''} na sua casa! Veja no Correio.` : 'Você tem recados novos na sua casa! Veja no Correio da Mochila.'); });
      socket.on('bottle:reply', e => { bottles.unseen = Math.max(bottles.unseen, e.n || 1); bottles.at = 0; paintMail(); toast(e.from ? `${e.from} respondeu a sua garrafa! Veja no Correio da Mochila.` : 'Respostas às suas garrafas! Veja no Correio da Mochila.'); sfx.pop(); });
      socket.on('p:fish', e => {
        const o = others.get(e.id); if (!o) return; const t = performance.now() / 1000;
        if (e.state === 'end') { o.fx = null; return; }
        const prev = o.fx; o.fx = { phase: e.state, t0: t, cT: e.state === 'cast' ? t : prev?.cT ?? -9, bx: e.x ?? prev?.bx ?? o.x, by: e.y ?? prev?.by ?? o.y, item: e.item };
        o.f = o.fx.bx >= o.x ? 1 : -1;
        if (e.state === 'bite') splash(o.fx.bx, o.fx.by, 5);
        if (e.state === 'catch') { sparkle(o.x, o.y - 40, 8); setTimeout(() => { if (o.fx?.phase === 'catch') o.fx = null; }, 1700); }
      });
      socket.on('connect_error', e => toast('Conexão: ' + e.message, true));
      socket.on('disconnect', () => { if (!closed) toast('Conexão perdida. Tentando voltar…', true); });
    }
    let self = null;
    const closeSocket = () => { const s = socket; socket = null; try { s?.disconnect(); } catch { /* já caiu */ } };
    const emit = (ev, data) => new Promise((res, rej) => {
      if (!socket?.connected) return rej(new Error('Sem conexão com o mundo.'));
      socket.timeout(4000).emit(ev, data, (err, v) => (err ? rej(new Error('Sem resposta.')) : v?.error ? rej(new Error(v.error)) : (v?.q && noteQ(v.q), res(v))));
    });

    /* ───── HUD ───── */
    const pbo = () => prof.pb || {};
    const needs = () => { const dt = prof.at ? (performance.now() - prof.at) / 1000 : 0; return { hunger: clamp(prof.hunger - dt * NEED_RATE.hunger * (1 - (pbo().fome || 0)), 0, 100), thirst: clamp(prof.thirst - dt * NEED_RATE.thirst * (1 - (pbo().sede || 0)), 0, 100) }; };
    const buffLeft = k => Math.max(0, (prof.buffs[k] || 0) - (prof.at ? (performance.now() - prof.at) / 1000 : 0));
    const speedMul = () => { const n = needs(); return (prof.spd || 1) * (n.hunger <= 0 && n.thirst <= 0 ? .55 : n.hunger <= 0 || n.thirst <= 0 ? .7 : n.hunger < 15 || n.thirst < 15 ? .9 : 1) * (buffLeft('veloz') > 0 ? 1.25 : 1) * (admSpeed.until > Date.now() + clockOff ? admSpeed.mul : 1) * CITY.speedMul(); };
    const mmss = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
    function paintStats() {
      const n = needs(), bar = (id, icon, col, v, tip) => `<button class="w-bar ${v < 20 ? 'low' : ''}" data-act="${id}" title="${tip}" aria-label="${tip}: ${Math.round(v)}%">${pxIcon(icon, col)}<span class="w-fill" style="--c:${col}"><i style="width:${Math.round(v)}%"></i></span></button>`;
      const buffs = Object.keys(BUFFS).filter(k => buffLeft(k) > 0).map(k => `<span class="w-buff" title="${esc(BUFFS[k].note)}">${esc(BUFFS[k].name)} ${mmss(buffLeft(k))}</span>`).join('');
      const html = `<span class="w-bol" title="${MONEY}: a moeda do Mundo">${pxIcon('bolota', '#e0a85c')}<b>${prof.bolotas}</b></span>${(h => bar('hpbar', 'vida', '#ff4a6a', h.now / h.max * 100, `Vida ${Math.round(h.now)} de ${h.max}`))(hpNow())}${bar('hungerbar', 'fome', '#ff6a4a', n.hunger, 'Fome')}${bar('drink', 'sede', '#4ac8ff', n.thirst, 'Sede (toque para beber água quando estiver perto)')}${buffs}`;
      if (html !== statHtml) { statHtml = html; $('[data-inv]').innerHTML = html; }
      root.classList.toggle('w-weak', n.hunger <= 0 || n.thirst <= 0); root.classList.toggle('w-faint', n.hunger <= 0 && n.thirst <= 0); root.classList.toggle('w-hungry', n.hunger < 15 || n.thirst < 15);
      paintHot();
      if (n.hunger < 20 && !warn.h) { warn.h = 1; toast(n.hunger <= 0 ? 'Você está sem forças e anda mais devagar! Coma algo da Mochila.' : 'Sua barriga está roncando! Coma algo da Mochila.', true); } else if (n.hunger > 40) warn.h = 0;
      if (n.thirst < 20 && !warn.t) { warn.t = 1; toast(n.thirst <= 0 ? 'Você está sem forças e anda mais devagar! Beba água em um lago ou rio.' : 'Que sede! Chegue perto da água e beba.', true); } else if (n.thirst > 40) warn.t = 0;
    }
    const setProf = p => { if (!p) return; prof = { ...p, at: performance.now() }; paintStats(); };
    const HOT_TOOLS = ['espada', 'machado', 'picareta', 'vara', 'foice', 'regador'], TOOL_LET = { espada: 'E', machado: 'M', picareta: 'P', vara: 'V', foice: 'F', regador: 'R' };
    let selTool = 'machado', swing = { t: -9 }, brkUi = null, hurtUntil = 0, lastAtk = 0, lastTouch = 0, lastHitC = 0, deadBusy = false, flashK = '', flashAt = 0;
    const foeFx = new Map(), slashes = [];
    const hpNow = () => { const h = prof.hp; if (!h) return { now: 100, max: 100 }; const el = prof.at ? (performance.now() - prof.at) / 1000 : 0, wait = Math.max(0, COMBAT.regenAfter / 1000 - h.ago / 1000); return { now: Math.min(h.max, h.now + Math.max(0, el - wait) * COMBAT.regenPS), max: h.max }; };
    let hotHtml = '', hotSlots = [];
    function paintHot() {
      const foods = Object.keys(FOODS).filter(k => ITEMS[k] && (inv[k] || 0) > 0).sort((a, b) => (inv[b] || 0) - (inv[a] || 0)).slice(0, 4), slots = [];
      for (const k of HOT_TOOLS) slots.push({ kind: 'tool', k });
      for (let i = 0; i < 4; i++) slots.push(foods[i] ? { kind: 'food', k: foods[i] } : { kind: 'empty' });
      hotSlots = slots;
      const html = slots.map((sl, i) => {
        const n = `<kbd>${i + 1}</kbd>`;
        if (sl.kind === 'tool') { const t = prof.tools?.[sl.k] || 1; return `<button class="w-slot tool${selTool === sl.k ? ' sel' : ''}${flashK === sl.k && performance.now() - flashAt < 1400 ? ' flash' : ''}" data-hot="${i}" title="${esc(TOOLS[sl.k].name)} · ${TIER_NAME[t]}" aria-label="${esc(TOOLS[sl.k].name)}, ${TIER_NAME[t]}">${n}${iconImg(toolIcon(sl.k, t), 'ico slot-ico')}${sl.k === 'regador' ? `<span class="w-cnt">${canWater()}</span>` : ''}<span class="w-tier t${t}">${'▮'.repeat(t)}</span></button>`; }
        if (sl.kind === 'food') { const f = FOODS[sl.k]; return `<button class="w-slot food" data-eat="${sl.k}" title="${esc(ITEMS[sl.k][0])} · ${f.t > f.h ? 'beber' : 'comer'}${healOf(f) ? ' · cura ' + healOf(f) + ' de vida' : ''}" aria-label="${esc(ITEMS[sl.k][0])}, ${inv[sl.k]}">${n}${iconImg(itemIcon(sl.k), 'ico slot-ico')}<span class="w-cnt">${inv[sl.k]}</span></button>`; }
        return `<span class="w-slot empty">${n}</span>`;
      }).join('');
      if (html !== hotHtml) { hotHtml = html; const el = $('[data-hot]'); if (el) el.innerHTML = html; }
    }
    const flashSlot = k => { flashK = k; flashAt = performance.now(); hotHtml = ''; paintHot(); setTimeout(() => { hotHtml = ''; paintHot(); }, 1450); };
    const slotOf = k => HOT_TOOLS.indexOf(k) + 1;
    const hotUse = i => { const sl = hotSlots[i]; if (!sl || sl.kind === 'empty') return toast('Slot vazio. Coloque comida na Mochila (B).'); if (sl.kind === 'tool') { const t = prof.tools?.[sl.k] || 1; selTool = sl.k; hotHtml = ''; paintHot(); sfx.pop(); return toast(sl.k === 'regador' ? `Regador ${TIER_NAME[t]} na mão: ${canWater()} de ${canCap()} de água. Encha perto da água.` : `${TOOLS[sl.k].name} ${TIER_NAME[t]} na mão. ${TOOLS[sl.k].note}.`); } root.querySelector(`[data-hot] [data-eat="${sl.k}"]`)?.click(); };
    const toggleFs = () => { try { if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else (root.requestFullscreen || root.webkitRequestFullscreen).call(root); } catch { toast('Seu navegador não deixou entrar em tela cheia.', true); } };
    /* ───── fazenda comunitária ───── */
    const beds = new Map(); let curBed = -1;
    const nowS = () => Date.now() + clockOff;
    const bedInfo = i => { const r = beds.get(i); return r ? { r, ...farmInfo(r, nowS()) } : null; };
    const canWater = () => prof.coll?.['farm:agua'] || 0, canCap = () => FARM.canBase + 2 * (prof.tools?.regador || 1);
    async function loadFarm() { try { const r = await emit('farm:list', {}); beds.clear(); for (const b of r.beds || []) beds.set(b.bed, b); } catch { /* sem fazenda */ } }
    function drawBed(c, bd, info, now) {
      const x = bd.x * TS, y = bd.y * TS, wet = info?.wet && !info.dead;
      c.fillStyle = '#2b1c10'; c.fillRect(x + 1, y + 9, 30, 21); c.fillStyle = wet ? '#4a3019' : '#7a5530'; c.fillRect(x + 2, y + 10, 28, 19); c.fillStyle = wet ? '#3a2412' : '#8f663a'; for (let k = 0; k < 3; k++) c.fillRect(x + 3, y + 13 + k * 6, 26, 2);
      if (!info) return;
      const cr = CROPS[info.r.crop], st = info.dead ? -1 : info.ripe ? 3 : info.frac < .3 ? 0 : info.frac < .65 ? 1 : 2;
      for (let k = 0; k < 6; k++) {
        const px = x + 6 + (k % 3) * 9, py = y + 14 + (k >> 1) % 2 * 0 + (k < 3 ? 0 : 7), sway = Math.sin(now * 2 + k) > .6 ? 1 : 0;
        if (st === -1) { c.fillStyle = '#6b4a2e'; c.fillRect(px + 1, py - 4, 1, 5); c.fillRect(px - 1, py - 2, 1, 1); c.fillRect(px + 3, py - 3, 1, 1); continue; }
        c.fillStyle = '#2f8a3d'; if (st === 0) { c.fillRect(px, py - 2, 1, 2); c.fillRect(px + 2, py - 2, 1, 2); c.fillRect(px + 1, py - 1, 1, 2); }
        else { const h = st === 1 ? 6 : 9; c.fillRect(px + 1 + sway, py - h, 1, h); c.fillRect(px - 1, py - h + 2, 3, 2); c.fillRect(px + 2 + sway, py - h + 4, 3, 2); c.fillStyle = '#58b94f'; c.fillRect(px - 1, py - h + 2, 3, 1); if (st === 3) { c.fillStyle = cr.col; c.fillRect(px + sway, py - h - 1, 3, 3); c.fillRect(px - 2, py - 3, 2, 2); c.fillStyle = '#ffffff55'; c.fillRect(px + sway, py - h - 1, 1, 1); } }
      }
      if (!info.dead && !info.ripe && !info.wet) { const b2 = Math.sin(now * 5) > 0 ? 0 : 1; c.fillStyle = '#171433'; c.fillRect(x + 12, y - 3 + b2, 8, 9); c.fillStyle = '#4ac8ff'; c.fillRect(x + 13, y - 2 + b2, 6, 7); c.fillStyle = '#d6f4ff'; c.fillRect(x + 14, y - 1 + b2, 1, 2); }
      if (info.ripe) { c.fillStyle = '#171433'; c.fillRect(x + 12, y - 3, 8, 9); c.fillStyle = '#ffe36e'; c.fillRect(x + 13, y - 2, 6, 7); c.fillStyle = '#171433'; c.fillRect(x + 15, y - 1, 2, 3); c.fillRect(x + 15, y + 3, 2, 1); }
    }
    function openCrops(i) {
      curBed = i; const lvl = skillLevel(prof.skills.fazenda || 0), mine = [...beds.values()].filter(r => r.uid === me && !farmInfo(r, nowS()).dead).length;
      modalOpen(`<h3>Plantar <small>Fazenda nível ${lvl} · ${mine}/${FARM.maxBeds} canteiros seus</small></h3><p class="muted">A planta só cresce com a terra <b>molhada</b>. Use o regador (encha na água). Sem água por 20 minutos, ela murcha.</p><div class="w-bag">${Object.entries(CROPS).map(([id, c]) => { const ok = (inv.semente || 0) >= c.seed && lvl >= c.lvl; return `<div class="w-rec"><div><b>${esc(c.name)}</b><span class="muted">${c.lvl > lvl ? `precisa de Fazenda nível ${c.lvl}` : `${Math.round(c.grow / 60)} min molhada · rende ${c.y[0]} a ${c.y[1]}`}</span><div class="w-costs">${costLine({ semente: c.seed }, inv)}</div></div><button class="btn ${ok ? 'primary' : ''}" data-crop="${id}" ${ok ? '' : 'disabled'}>Plantar</button></div>`; }).join('')}</div><p class="muted small">Sementes: girassóis e a Feira do Campo.</p><div class="w-row"><button class="btn" data-close>Fechar</button></div>`, 'crops');
    }
    async function bedAct(a) {
      try {
        const i = a.bed, inf = bedInfo(i);
        if (!inf || inf.dead) { if (inf?.dead) { await emit('farm:clear', { bed: i }); toast('Canteiro limpo.'); sfx.tap(); return; } return openCrops(i); }
        if (inf.ripe) { if (inf.r.uid !== me) return toast('Essa plantação é de outra pessoa.', true); const r = await emit('farm:harvest', { bed: i }); afterGain(r); const [k, n] = Object.entries(r.got)[0]; float(`+${n} ${ITEMS[k][0]}${r.extra ? ' (extra!)' : ''}`, (BEDS[i].x + 1) * TS, BEDS[i].y * TS - 4, ITEMS[k][1]); sfx.coin(); return; }
        if (canWater() < 1) return toast('Regador vazio. Encha na água: lago, rio ou mar.', true);
        const r = await emit('farm:water', { bed: i }); setProf(r.prof); sfx.pop(); float('Regou!', (BEDS[i].x + 1) * TS, BEDS[i].y * TS - 4, '#4ac8ff'); for (let k = 0; k < 8; k++) spawn((BEDS[i].x + 1) * TS + (Math.random() - .5) * 20, BEDS[i].y * TS + 4, 0, 40, 120, .5, '#7fd8ff', 1, 2);
      } catch (er) { toast(er.message, true); }
    }
    /* ───── mascotes que seguem o jogador (até 3 equipados) ───── */
    const equipped = () => { const o = []; for (const [k, r] of Object.entries(prof.pets || {})) for (let i = 0; i < (r.eq || 0); i++) o.push(k); return o.slice(0, PET_SLOTS); };
    // cada pet segue o dono (eu ou outro jogador) com corpo inteiro; a posição é guardada por dono e posição no grupo
    const petPosMap = new Map(), petSlot = (owner, i) => { let a = petPosMap.get(owner); if (!a) petPosMap.set(owner, a = []); return a[i] ||= { x: 0, y: 0, ok: false, f: 1 }; };
    function drawPet(c, now, i, key, owner = 'me', ox = P.x, oy = P.y, of = P.f || 1) {
      const pp = parsePetKey(key), pd = pp && PETS[pp.id]; if (!pd) return; const pos = petSlot(owner, i), ac = PET_BONUS[PET_INFO[pp.id].b][3];
      if (!pos.ok) { pos.x = ox - 14 - i * 8; pos.y = oy + 2; pos.ok = true; }
      const dx = ox - (16 + i * 13) * of - pos.x, dy = oy + 3 + (i - 1) * 6 - pos.y, d = Math.hypot(dx, dy); if (d > 110) { pos.x = ox; pos.y = oy; } else if (d > 10) { pos.x += dx * (.08 - i * .01); pos.y += dy * (.08 - i * .01); }
      const moving = d > 12; if (moving && Math.abs(dx) > 2) pos.f = dx > 0 ? 1 : -1; else if (!moving) pos.f = of;
      drawPetBody(c, pp.id, pp.v, { x: pos.x, y: pos.y + 4, f: pos.f, sp: moving ? 60 : 0 }, now, i * 3 + (typeof owner === 'number' ? owner % 7 : 0), ac);
    }
    const petFx = (list, owner, keys, ox, oy, of, now) => keys.slice(0, PET_SLOTS).forEach((k, i) => list.push({ y: (petSlot(owner, i).y || oy) + 4, fn: () => drawPet(ctx, now, i, k, owner, ox, oy, of) }));
    /* ações dos outros jogadores: ferramenta no ar, gotas, comidinha, brilhos */
    const imgCache = new Map(), imgOf = url => { let im = imgCache.get(url); if (!im) { im = new Image(); im.src = url; imgCache.set(url, im); } return im; };
    const SKILL_TOOL = n => { const k = skillOfNode(n); return k === 'lenhador' ? 'machado' : k === 'mineracao' ? 'picareta' : n === 'cacto' ? 'foice' : null; };
    function actFx(o, e) {
      const t = performance.now() / 1000, near = Math.hypot(o.x - P.x, o.y - P.y) < 300, a = e.a; o.act = { ...e, t0: t };
      if (a === 'attack') { const st = aniNow.get(e.fid); if (st) { o.f = (st.x + .5) * TS >= o.x ? 1 : -1; slashes.push({ x: (st.x + .5) * TS - o.f * 4, y: st.y * TS + 2, t0: t, f: o.f }); if (near) sfx.tap?.(); if (e.dead) foeBurst(st, true); } }
      else if (a === 'gather' || a === 'hit') { const nx = (e.x + .5) * TS, ny = (e.y + .5) * TS; o.f = nx >= o.x ? 1 : -1; const def = NODE[e.n]; if (def) { setTimeout(() => { for (let i = 0; i < 6; i++) spawn(nx, ny - 6, (Math.random() - .5) * 40, -18 - Math.random() * 20, 90, .6, def.solid ? (e.n === 'arvore' || e.n === 'carvalho' ? '#5aa04a' : '#b8b8c8') : '#ffe36e', 2, 2); if (near) sfx.tap?.(); }, 260); } }
      else if (a === 'water') { const b = BEDS[e.bed]; if (b) { o.f = (b.x + 1) * TS >= o.x ? 1 : -1; setTimeout(() => { for (let i = 0; i < 8; i++) spawn((b.x + 1) * TS + (Math.random() - .5) * 20, b.y * TS + 4, 0, 10, 60, .5, '#4ac8ff'); if (near) sfx.pop?.(); }, 300); } }
      else if (a === 'plant' || a === 'harvest') { const b = BEDS[e.bed]; if (b) { o.f = (b.x + 1) * TS >= o.x ? 1 : -1; sparkle((b.x + 1) * TS, b.y * TS, a === 'harvest' ? 8 : 4); } }
      else if (a === 'craft') { for (let i = 0; i < 6; i++) spawn(o.x + (Math.random() - .5) * 16, o.y - 20, (Math.random() - .5) * 16, -14 - Math.random() * 10, 20, .8, e.at === 'fogao' ? '#ffb03a' : '#d8d8e8', 2, 2); if (near) sfx.tap?.(); }
      else if (a === 'chest' || a === 'egg' || a === 'shop' || a === 'order' || a === 'job') { sparkle(o.x, o.y - 36, a === 'egg' ? 14 : 8); if (near && a !== 'egg') sfx.coin?.(); }
      else if (a === 'animal') { const st = aniNow.get(e.fid); if (st) aniReacts.push({ x: Math.round(st.x * TS + 8), y: Math.round(st.y * TS + 14), kind: e.tamed ? 'egg' : 'love', t0: t }); }
      else if (a === 'photo') { for (let i = 0; i < 10; i++) spawn(o.x + (Math.random() - .5) * 24, o.y - 26 + (Math.random() - .5) * 20, 0, -4, 0, .25, '#ffffff', 2, 2); if (near) sfx.pop?.(); }
    }
    function drawAct(c, o, now) {
      const e = o.act; if (!e) return; const age = now - e.t0, f = o.f || 1; if (age > 1.2) { o.act = null; return; }
      const x = Math.round(o.x), y = Math.round(o.y);
      if (e.a === 'gather' || e.a === 'water' || e.a === 'hit' || e.a === 'attack') {
        const tool = e.a === 'water' ? 'regador' : e.a === 'attack' ? (e.tool && TOOLS[e.tool] ? e.tool : 'espada') : SKILL_TOOL(e.n); if (!tool || age > .8) return; const im = imgOf(toolIcon(tool, 1)); if (!im.complete) return;
        const k = Math.min(1, age / .6); c.save(); c.imageSmoothingEnabled = false; c.translate(x + f * 11, y - 18); c.rotate(f * (e.a === 'water' ? .4 + Math.sin(k * Math.PI) * .7 : -1.1 + Math.sin(k * Math.PI * 2) * .9 + k * 1.6)); c.scale(f, 1); c.drawImage(im, -8, -14); c.restore();
      } else if (e.a === 'eat') { const k = Math.min(1, age / .9), it = ITEMS[e.item] && imgOf(itemIcon(e.item)); if (it?.complete) { c.save(); c.imageSmoothingEnabled = false; c.globalAlpha = 1 - k * .6; const sc = 1 - k * .5; c.translate(x + f * (8 - k * 6), y - 14 - k * 18); c.scale(sc, sc); c.drawImage(it, -8, -8); c.restore(); } }
    }
    /* ───── ovos: roleta cinematográfica ───── */
    let eggBusy = false;
    async function openEgg(r) {
      if (eggBusy) return; const rar = EGG.rar.find(x => x.id === r); if (!rar || !(inv['ovo_' + r] > 0)) return;
      eggBusy = true; let res;
      try { res = await emit('egg:open', { r }); } catch (er) { eggBusy = false; return toast(er.message, true); }
      let fin = false; const finish = () => { if (fin) return; fin = true; eggBusy = false; afterGain(res); };
      setTimeout(finish, 11000);
      modalOpen(`<div class="w-eggbox" style="--c:${rar.col}"><p class="w-egg-t" data-et>Ovo ${esc(rar.name)}</p><div class="w-egg" data-egg-el>${iconImg(eggIcon(r), 'ico egg-big')}</div><p class="muted" data-es>O ovo está chacoalhando…</p><div class="w-roul" data-roul hidden><div class="w-pin"></div><div class="w-strip" data-strip>${res.strip.map(t => `<div class="w-tl" style="--tc:${t.col};--rc:${(EGG.rar.find(x => x.id === t.r) || rar).col}">${iconImg(prizeIcon(t), 'ico tile-ico')}<span>${esc(t.name)}</span></div>`).join('')}</div></div><div class="w-res" data-res hidden></div></div>`, 'egg');
      const M = $('[data-modal]'), card = M.firstElementChild; card.classList.add('w-eggcard'); card.style.setProperty('--c', rar.col);
      const egg = $('[data-egg-el]'), es = $('[data-es]'), roul = $('[data-roul]'), strip = $('[data-strip]'), resEl = $('[data-res]'), idx = EGG.rar.findIndex(x => x.id === r);
      const FX = startEggFx(card, rar.col, EGG_FX[r] || EGG_FX.c, Perf.profile.fx >= .8 ? 1 : .5); FX.at(.5, .3); FX.phase('shake');
      // 1) chacoalhar, cada vez mais rápido
      let t0 = performance.now(), nextTick = 0; const shake = () => { if (modal !== 'egg' || !egg.isConnected) return finish(); const t = (performance.now() - t0) / 1800; if (t >= 1) return crack(); FX.level(t); egg.style.transform = `rotate(${Math.sin(t * t * 90) * (4 + t * 14)}deg) scale(${1 + t * .12})`; egg.style.filter = `drop-shadow(0 0 ${6 + t * 26}px var(--c))`; if (performance.now() > nextTick) { sfx.tap(); nextTick = performance.now() + 260 - t * 190; } requestAnimationFrame(shake); };
      const crack = () => {
        if (modal !== 'egg') return finish(); egg.classList.add('crack'); es.textContent = 'Rachou!'; sfx.pop(); FX.phase('crack');
        setTimeout(() => { if (modal !== 'egg') return finish(); egg.hidden = true; es.textContent = 'Qual será o prêmio?'; roul.hidden = false; FX.at(.5, .55); FX.size(); FX.phase('spin'); spin(); }, 650);
      };
      // 2) a roleta: corre rápido, desacelera e quase para antes da casa final
      const spin = () => {
        const tiles = strip.children, tw = tiles[0].getBoundingClientRect().width + 6, vw = roul.getBoundingClientRect().width, win = res.win, off = (Math.random() * .6 - .3) * tw, target = win * tw + tw / 2 - vw / 2 + off, dur = 5200 + idx * 400, s0 = performance.now(); let last = -1;
        const ease = t => t < .88 ? 1 - Math.pow(1 - t / .88, 3.2) * .93 - .0 : 1; // chega perto rápido…
        const f = t => { const a = Math.min(1, t / .86); const main = 1 - Math.pow(1 - a, 3.4); const tail = t > .86 ? (t - .86) / .14 : 0; return main * .965 + tail * tail * (3 - 2 * tail) * .035; };
        void ease;
        const go = () => {
          if (modal !== 'egg' || !strip.isConnected) return finish(); const t = Math.min(1, (performance.now() - s0) / dur), x = target * f(t); strip.style.transform = `translateX(${-x}px)`;
          const cur = Math.floor((x + vw / 2) / tw); if (cur !== last) { last = cur; sfx.tap(); roul.classList.add('tick'); setTimeout(() => roul.classList.remove('tick'), 60); }
          if (t < 1) requestAnimationFrame(go); else reveal();
        };
        go();
      };
      const reveal = () => {
        const pz = res.prize, w = strip.children[res.win]; w.classList.add('win'); roul.classList.add('done'); es.textContent = '';
        sfx.coin(); if (idx >= 2) setTimeout(() => sfx.coin(), 220); if (idx >= 3) setTimeout(() => sfx.coin(), 440);
        const more = (res.inv?.['ovo_' + r] || 0) > 0;
        resEl.hidden = false; resEl.innerHTML = `${iconImg(prizeIcon(pz), 'ico res-ico')}<b style="color:${pz.col}">${esc(pz.name)}</b><span class="muted">${pz.k === 'wfna' ? 'Sorte extrema! Fale com a administração para resgatar.' : pz.k === 'pet' ? 'Veja em Pets e Ovos (tecla K).' : pz.k === 'cos' ? 'Guardado na sua Coleção.' : pz.k === 'attr' ? 'Já está valendo!' : 'Já está na sua mochila.'}</span><div class="w-row">${more ? `<button class="btn primary" data-egg="${r}">Abrir outro</button>` : ''}<button class="btn ${more ? '' : 'primary'}" data-act="bag">Mochila</button></div>`;
        card.classList.add('w-burst'); FX.size(); FX.at(.5, .6); FX.phase('win'); float(pz.name, P.x, P.y - 50, pz.col); finish();
      };
      shake();
    }
    const paintInv = () => paintStats();
    const paintHome = () => { const b = root.querySelector('[data-act="home"]'); if (b) b.hidden = !mySt; if (b) { const t = (myHouse() ? 'Minha casa' : 'Casa Pingo') + ' (H)'; b.title = t; b.setAttribute('aria-label', t); } };
    function paintRace() { const el = $('[data-race]'); el.hidden = !race; if (race) { const t = ((performance.now() - race.t0) / 1000).toFixed(1); el.innerHTML = `<b>Corrida</b> ${t}s · ponto ${race.next + 1}/${race.of}`; } }
    function paintFish() {
      const el = $('[data-fish]'); const ph = fish?.phase; el.hidden = !(ph === 'wait' || ph === 'bite' || ph === 'cast'); if (el.hidden) return;
      el.innerHTML = ph === 'bite' ? '<b class="bite">PUXA! (E ou toque)</b>' : '<b>Esperando o peixe morder…</b> <small>(mexa-se para desistir)</small>';
    }
    /* ───── pesca: partículas, minijogo da barra, animações ───── */
    const spawn = (x, y, vx, vy, g, life, col, w = 1, h = 1) => { if (parts.length < 90 && Perf.profile.fx >= .4) parts.push({ x, y, vx, vy, g, t0: performance.now() / 1000, life, col, w, h }); };
    const splash = (x, y, n = 6) => { for (let i = 0; i < n; i++) spawn(x, y, (Math.random() - .5) * 34, -26 - Math.random() * 22, 120, .55, Math.random() < .5 ? '#ffffff' : '#bfe6ff'); };
    const sparkle = (x, y, n = 8) => { for (let i = 0; i < n; i++) spawn(x, y, (Math.random() - .5) * 50, -10 - Math.random() * 30, 70, .8, Math.random() < .5 ? '#ffe36e' : '#ffffff', 2, 2); };
    const DUST = { [T.S]: '#efe2b0', [T.Q]: '#e8c08a', [T.N]: '#ffffff', [T.I]: '#e6f6ff', [T.Y]: '#7a6a45', [T.P]: '#dccaa0', [T.G]: '#a8dc8a', [T.D]: '#7fbf6a', [T.L]: '#8a5a3a', [T.M]: '#b8bccc', [T.Z]: '#d8d0c0' };
    function dust(x, y, f, big) { const t = world.g[Math.floor(y / TS) * MW + Math.floor(x / TS)], col = DUST[t] || '#d8dcec'; for (let i = 0; i < (big ? 3 : 2); i++) spawn(x - f * (3 + i * 2) + (Math.random() - .5) * 3, y - 1, -f * (10 + Math.random() * 14), -8 - Math.random() * 8, 14, .4 + Math.random() * .15, col, i ? 2 : 3, i ? 2 : 3); }
    function speedLines(x, y, f) { for (let i = 0; i < 2; i++) spawn(x - f * (10 + i * 3), y - 8 - i * 9 - Math.random() * 6, -f * 70, 0, 0, .22, 'rgba(255,255,255,.7)', 7, 1); }
    const startMini = r => {
      fmg = { ...fishInit(r.fish, r.tier, r.lvl), name: ITEMS[r.fish][0] }; reeling = false; fish.phase = 'fight'; fish.t0 = performance.now() / 1000; paintFish();
      const d = FISH[r.fish].d, known = !!(prof.dex || {})[r.fish]; $('[data-fmtitle]').innerHTML = `${known ? esc(ITEMS[r.fish][0]) : '???'}<br><small>${'★'.repeat(Math.max(1, Math.round(d / 2)))}</small>`; $('[data-fm]').hidden = false; $('[data-prompt]').hidden = true;
    };
    function endMini() { fmg = null; reeling = false; const fm = $('[data-fm]'); if (fm) fm.hidden = true; }
    async function finishMini(res) {
      const m = fmg, perfect = m.inT / Math.max(.1, m.t) >= .75; endMini(); const bx = fish?.bx ?? P.x, by = fish?.by ?? P.y;
      try {
        const r = await emit('fish:end', { win: res === 1, perfect });
        if (r.lost) { fish = null; toast('O peixe escapou! Tente de novo.', true); splash(bx, by, 8); return; }
        afterGain(r); X.note('fish', r); setLake(r.lake); const t = performance.now() / 1000; fish = { phase: 'catch', t0: t, cT: -9, bx, by, item: r.fish };
        sfx.coin(); sparkle(P.x, P.y - 40, r.perfect ? 16 : 8);
        const n = r.got[r.fish]; toast(`${r.perfect ? 'Perfeito! ' : ''}Pescou ${n} ${ITEMS[r.fish][0].toLowerCase()}!${r.first ? ' Novo no livro de peixes!' : ''}${r.treasure ? ' E achou um tesouro!' : ''}${r.lake && r.lake.s < 45 ? ` O pesqueiro está ${lakeName(r.lake.s)}: deixe a água descansar.` : ''}`);
        float(`+${n} ${ITEMS[r.fish][0]}`, P.x, P.y - 58, ITEMS[r.fish][1]);
        if (r.bottle) { bottles.found.unshift(r.bottle); bottles.at = 0; setTimeout(() => { if (!modal) { sfx.pop(); openBottleFound(r.bottle); } else toast('Você pescou uma garrafa! Veja no Correio da Mochila.'); }, 1500); } setTimeout(() => { if (fish?.phase === 'catch') { fish = null; paintFish(); } }, 1700);
      } catch (e) { fish = null; toast(e.message, true); }
      paintFish();
    }
    const FISHPIX = ['...XXXX....', '.XXXXXXXX.X', 'XXXXXXXXOXX', '.xxxxxxxx.X', '...xxxx....'];
    function pixFish(c, x, y, col, f = 1) { const lt = lighten(col, .45); x = Math.round(x); y = Math.round(y); FISHPIX.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const ch = row[i]; if (ch === '.') continue; c.fillStyle = ch === 'X' ? col : ch === 'x' ? lt : '#171433'; c.fillRect(x + (f > 0 ? i : 10 - i) - 5, y + j - 2, 1, 1); } }); }
    function paintFm() {
      const cv2 = $('[data-fmc]'), c = cv2.getContext('2d'), m = fmg; if (!m) return; c.imageSmoothingEnabled = false;
      c.fillStyle = '#171433'; c.fillRect(0, 0, 46, 110); c.fillStyle = '#4a52a8'; c.fillRect(1, 1, 44, 108); c.fillStyle = '#171433'; c.fillRect(2, 2, 42, 106);
      c.fillStyle = '#1f5f9f'; c.fillRect(4, 4, 25, 102); for (let y = 8; y < 104; y += 8) { c.fillStyle = '#2a76bb'; c.fillRect(4, y, 25, 1); }
      const zt = 105 - m.zb - m.p.zone, zh = m.p.zone; c.fillStyle = m.inside ? '#4be09a' : '#2e9c6a'; c.fillRect(5, zt, 23, zh); c.fillStyle = '#c8ffe4'; c.fillRect(5, zt, 23, 1); c.fillRect(5, zt + zh - 1, 23, 1);
      pixFish(c, 17, 105 - m.fp, ITEMS[m.id][1]);
      c.fillStyle = '#0a0820'; c.fillRect(32, 4, 10, 102); const ph = Math.round(m.prog), col = m.prog > 66 ? '#4be09a' : m.prog > 33 ? '#ffe36e' : '#ff6a4a'; c.fillStyle = col; c.fillRect(33, 105 - ph, 8, ph);
    }
    // vara, linha, boia, marolas e o peixe subindo — vale para você e para quem está por perto
    const pxl = (c, x0, y0, x1, y1, col) => { c.fillStyle = col; x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy; for (let n = 0; n < 200; n++) { c.fillRect(x0, y0, 1, 1); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } };
    function ring(c, x, y, r, a) { c.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`; const n = Math.max(8, Math.round(r * 3.2)); for (let i = 0; i < n; i++) { const t = i / n * 6.2832; c.fillRect(Math.round(x + Math.cos(t) * r), Math.round(y + Math.sin(t) * r * .5), 1, 1); } }
    function drawFishFx(c, fx, px, py, f, now) {
      const age = now - fx.t0, cage = now - fx.cT, hx = px + f * 6, hy = py - 13, bx = fx.bx, by = fx.by;
      let tx = px + f * 21, ty = py - 33 + Math.sin(now * 1.6) * .6, slack = 8, bobx = bx, boby = by, bob = 0, line = true;
      if (cage < .45) { const k = cage / .45; tx = px + f * (-12 + 34 * (1 - (1 - k) * (1 - k))); ty = py - 36 + Math.sin(k * Math.PI) * -4; bobx = px + f * 8 + (bx - px - f * 8) * k; boby = py - 22 + (by - py + 22) * k - Math.sin(k * Math.PI) * 18; slack = 0; }
      else if (fx.phase === 'bite') { bob = 2 + (Math.sin(now * 34) > 0 ? 1 : 0); slack = 3; }
      else if (fx.phase === 'fight') { tx += Math.sin(now * 40) * 1.2; ty += 5 + Math.sin(now * 27) * 1.5; slack = 0; bob = Math.sin(now * 21) * 1.2; bobx += Math.sin(now * 13) * 3; }
      else if (fx.phase === 'catch') { tx = px + f * 14; ty = py - 42; line = false; }
      else bob = Math.sin(now * 2.6) * .8;
      pxl(c, hx, hy, tx, ty, '#8a5d33'); pxl(c, hx, hy - 1, tx, ty - 1, '#d29c60'); c.fillStyle = '#5e3d22'; c.fillRect(Math.round(hx - f), Math.round(hy), 2, 2);
      if (fx.phase === 'catch') {
        const k = Math.min(1, age / .55), fxp = k < 1 ? bx + (px - bx) * k : px, fyp = k < 1 ? by + (py - 44 - by) * k - Math.sin(k * Math.PI) * 18 : py - 44 + Math.sin(now * 6) * 1;
        const col = ITEMS[fx.item]?.[1] || '#fff'; pixFish(c, fxp, fyp, col, f); if (age > .55 && age < 1.5) { c.fillStyle = '#fff'; c.fillRect(Math.round(px - 9), Math.round(py - 54), 1, 1); c.fillRect(Math.round(px + 9), Math.round(py - 50), 1, 1); }
        if (k >= 1 && fx.t0 === fx.t0) { /* peixe no ar acima da cabeça */ }
        return;
      }
      const ex = bobx + (cage < .45 ? 0 : 0), ey = boby + bob;
      if (line) { c.fillStyle = 'rgba(244,246,255,.85)'; const len = Math.max(6, Math.round(Math.hypot(ex - tx, ey - ty))); for (let i = 0; i <= len; i++) { const t = i / len; c.fillRect(Math.round(tx + (ex - tx) * t), Math.round(ty + (ey - ty) * t + slack * 4 * t * (1 - t)), 1, 1); } }
      if (cage >= .45) {
        const r1 = (now * 5) % 8; ring(c, bx, by + 1, r1, .65 * (1 - r1 / 8)); if (fx.phase === 'bite' || fx.phase === 'fight') { const r2 = (now * 9 + 4) % 8; ring(c, bx, by + 1, r2, .7 * (1 - r2 / 8)); }
        if (fx.phase === 'fight') { const a = now * 3; c.fillStyle = 'rgba(8,30,70,.45)'; c.fillRect(Math.round(bx + Math.cos(a) * 9) - 3, Math.round(by + Math.sin(a) * 4), 7, 3); c.fillRect(Math.round(bx + Math.cos(a) * 9) + 4 * (Math.sin(a) > 0 ? -1 : 1), Math.round(by + Math.sin(a) * 4) - 1, 2, 5); }
      }
      c.fillStyle = '#e8505b'; c.fillRect(Math.round(ex) - 1, Math.round(ey) - 3, 3, 2); c.fillStyle = '#ffffff'; c.fillRect(Math.round(ex) - 1, Math.round(ey) - 1, 3, 2);
      if (fx.phase === 'bite') bubble(c, 'surpreso', px + 8, py - 48, .5);
    }
    function modalOpen(html, name) { const m = $('[data-modal]'), keep = name && name === modal ? m.firstElementChild?.scrollTop || 0 : 0; modal = name || 'x'; m.hidden = false; m.innerHTML = `<div class="w-card" role="document"><button class="w-xc" data-close aria-label="Fechar">×</button>${html}</div>`; if (keep) m.firstElementChild.scrollTop = keep; held.clear(); joy.x = joy.y = 0; }
    // depois de qualquer ação que muda mochila, Bolotas ou habilidades
    function afterGain(r) { if (r.inv) inv = r.inv; if (r.prof) setProf(r.prof); else paintInv(); if (r.up) { toast(`${SKILLS[r.up.skill]} subiu para o nível ${r.up.level}!`); sfx.coin(); float(`${SKILLS[r.up.skill]} nível ${r.up.level}!`, P.x, P.y - 44, '#6ff0b8'); } }
    function modalClose() { modal = null; const m = $('[data-modal]'); m.hidden = true; m.innerHTML = ''; }

    /* ───── o que dá para fazer perto de mim ───── */
    const dist = (x, y) => Math.hypot(P.x - x, P.y - y);
    const nearBuf = [];
    function findAction() {
      let best = null; const consider = (d, a) => { if (!best || d < best.d) best = { d, ...a }; };
      const ptx = Math.floor(P.x / TS), pty = Math.floor(P.y / TS);
      for (const n of world.nodesIn(ptx - 3, pty - 3, ptx + 3, pty + 3, (nearBuf.length = 0, nearBuf))) {
        const cx = (n.x + .5) * TS, cy = (n.y + .5) * TS, d = dist(cx, cy); if (d > REACH + 12) continue;
        if (n.type === 'pesca') consider(d, { kind: 'cast', node: n, label: `Pescar · pesqueiro ${lakeName(lakeAt(n))}` });
        else if ((ready.get(n.id) || 0) <= Date.now()) { const rq = NODE[n.type].tool, lock = rq && (prof.tools[rq[0]] || 1) < rq[1], hq = HITS[n.type] > 1 ? toolForNode(n.type) : null, pg = brkUi && brkUi.id === n.id && performance.now() - brkUi.t < 5000 ? ` ${brkUi.n}/${brkUi.need}` : ''; consider(d, { kind: 'gather', node: n, locked: lock ? rq : null, label: lock ? `${NODE[n.type].name} · precisa de ${TOOLS[rq[0]].name} de ${TIER_NAME[rq[1]]}` : hq ? (selTool === hq ? `Bater · ${NODE[n.type].name}${pg}` : `${NODE[n.type].name} · selecione ${TOOLS[hq].name} (slot ${slotOf(hq)})`) : `Coletar · ${NODE[n.type].name}` }); }
      }
      for (const c of world.chests) { const d = dist((c.x + .5) * TS, (c.y + .5) * TS); if (d <= REACH + 10) consider(d, { kind: 'chest', chest: c, label: daily.chests.includes(c.id) ? 'Baú (já aberto hoje)' : `Abrir ${CHESTS.find(x => x.id === c.id).name}` }); }
      refreshNpcs(); for (const n of NPCS) { const st = npcNow.get(n.id); if (!st || st.hidden) continue; const d = dist((st.x + .5) * TS, (st.y + .5) * TS); if (d <= (st.moving ? 70 : 58)) consider(d, { kind: 'npc', npc: n, label: `Falar com ${n.name}` }); }
      for (const [id, st] of aniNow) { const def = ANI[ANI_SPAWNS[id].sp], d = dist((st.x + .5) * TS, (st.y + .5) * TS); if (d > ANI_ACT.reach - 8) continue; if (FOE[def.id]) { if (d <= COMBAT.reach + 12) consider(d - 2, { kind: 'foe', ani: ANI_SPAWNS[id], label: `Atacar ${def.name} (R)` }); continue; } const L = def.kind === 'dom' ? `Dar ${ITEMS[def.food][0]} para ${def.name} (fazer amizade)` : def.kind === 'hos' ? `Enxotar ${def.name}` : def.kind === 'farm' ? `Pegar ovo da ${def.name.toLowerCase()}` : `Observar ${def.name}`; consider(d + 6, { kind: 'ani', ani: ANI_SPAWNS[id], label: L }); }
      for (const h of houses) { const s = doorStand(h.plot, h.level), d = dist(s.x, s.y - 4); if (d <= 30) consider(d, { kind: 'door', house: h, label: h.id === myHouse()?.id ? 'Entrar na minha casa' : `Visitar ${h.name}` }); }
      { const s = world.race.start, d = dist((s.x + .5) * TS, (s.y + .5) * TS); if (d <= 52) consider(d, { kind: 'race', label: race ? 'Corrida em andamento' : 'Começar a corrida' }); }
      { const pl = world.props.find(p => p.k === 'placar'), d = dist((pl.x + 1) * TS, (pl.y + 2.2) * TS); if (d <= 44) consider(d, { kind: 'board', label: 'Ver o placar da corrida' }); }
      const propDist = p => Math.hypot(Math.max(p.x * TS - P.x, 0, P.x - (p.x + p.w) * TS), Math.max(p.y * TS - P.y, 0, P.y - (p.y + p.h) * TS));
      for (const p of world.props) { if (p.k === 'bancada' || p.k === 'fogao' || p.shop) { const d = propDist(p); if (d <= 30) consider(d, p.shop ? { kind: 'shop', prop: p, label: `Comprar e vender · ${SHOPS[p.shop].name}` } : p.k === 'bancada' ? { kind: 'bench', prop: p, label: 'Usar a bancada de trabalho' } : { kind: 'stove', prop: p, label: 'Cozinhar no fogão' }); } }
      BEDS.forEach((bd, i) => { const d = dist((bd.x + 1) * TS, (bd.y + 1) * TS); if (d > 34) return; const inf = bedInfo(i); consider(d, { kind: 'bed', bed: i, label: !inf ? 'Plantar neste canteiro' : inf.dead ? 'Limpar a planta murcha' : inf.ripe ? (inf.r.uid === me ? `Colher ${CROPS[inf.r.crop].name}` : `${CROPS[inf.r.crop].name} de ${esc(inf.r.name || 'alguém')}`) : `Regar ${CROPS[inf.r.crop].name} · ${Math.round(inf.frac * 100)}%${inf.wet ? ' (molhado)' : ' (com sede!)'}` }); });
      { const tx0 = Math.floor(P.x / TS), ty0 = Math.floor(P.y / TS); if (needs().thirst < 98 || canWater() < canCap()) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const x = tx0 + i, y = ty0 + j; if (x >= 0 && y >= 0 && x < MW && y < MH && world.gen[regionIdx(x, y)] && world.g[y * MW + x] === T.W) { consider(36, { kind: 'drink', label: 'Beber água' }); j = 2; break; } } }
      if (jobActive && jobActive.until > Date.now() + clockOff) { const bp = world.props.find(q => q.shop === jobActive.to); if (bp) { const d = dist((bp.x + 2) * TS, (bp.y + 1.5) * TS); if (d <= 72) consider(d - 4, { kind: 'jobdeliver', label: `Entregar a encomenda (${SHOP_DEFS[jobActive.to].name})` }); } }
      for (const p of world.props) { if (p.job) { const d = dist((p.x + 1) * TS, (p.y + 2.2) * TS); if (d <= 56) consider(d, { kind: 'jobs', label: 'Ver o Mural de Empregos' }); } else if (p.k === 'placa') { const d = dist((p.x + .5) * TS, (p.y + .5) * TS); if (d <= 30) consider(d, { kind: 'sign', prop: p, label: 'Ler a placa' }); } else if (p.k === 'caverna') { const d = dist((p.x + 2) * TS, (p.y + 2.6) * TS); if (d <= 40) consider(d, { kind: 'cave', prop: p, label: `Espiar a ${p.text}` }); } }
      CITY.consider(consider, dist, houses); Z.consider(consider, dist);
      return best;
    }
    async function doAction(a = nearAct) {
      if (!a || modal) return;
      if (fish) {
        if (fish.phase === 'bite') { fish.phase = 'reeling'; try { const r = await emit('reel', {}); if (!r.ok) { fish = null; toast(r.note || 'Escapou!', true); paintFish(); return; } startMini(r); } catch (e) { fish = null; toast(e.message, true); paintFish(); } return; }
        if (fish.phase === 'wait' || fish.phase === 'cast') toast('Ainda não mordeu… espere a boia mexer.'); return;
      }
      if (CITY.handles(a.kind)) return CITY.act(a);
      if (Z.handles(a.kind)) return Z.act(a);
      sfx.tap();
      try {
        if (a.kind === 'gather') {
          if (a.locked) return toast(`Você precisa de ${TOOLS[a.locked[0]].name} de ${TIER_NAME[a.locked[1]]}. Melhore na bancada de trabalho da praça!`, true);
          const hq = HITS[a.node.type] > 1 ? toolForNode(a.node.type) : null;
          if (hq && selTool !== hq) { flashSlot(hq); return toast(`Clique em ${TOOLS[hq].name} na barra de itens (slot ${slotOf(hq)}) para pegar na mão. Depois bata em ${NODE[a.node.type].name.toLowerCase()} várias vezes.`, true); }
          { const t2 = performance.now(); if (t2 - lastHitC < 230) return; lastHitC = t2; } P.f = (a.node.x + .5) * TS >= P.x ? 1 : -1; swing = { t: performance.now() / 1000 };
          const r = await emit('gather', { id: a.node.id, tool: hq || undefined });
          if (r.partial) { brkUi = { id: a.node.id, n: r.hit, need: r.need, t: performance.now() }; const nx = (a.node.x + .5) * TS, ny = (a.node.y + .5) * TS; for (let i = 0; i < 5; i++) spawn(nx, ny - 4, (Math.random() - .5) * 50, -20 - Math.random() * 22, 100, .5, NODE[a.node.type].solid ? (/arvore|carvalho|coqueiro|macieira/.test(a.node.type) ? '#8a5a2a' : '#b8b8c8') : '#ffe36e', 2, 2); sfx.tap(); nearAct = null; return; }
          brkUi = null; afterGain(r); X.note('gather'); ready.set(a.node.id, Date.now() + NODE[a.node.type].re * 1000); const [k, n] = Object.entries(r.got)[0]; float(`+${n} ${ITEMS[k][0]}${r.extra ? ' (extra!)' : ''}`, (a.node.x + .5) * TS, a.node.y * TS - 8, ITEMS[k][1]); sfx.pop(); if (r.egg) { const rr = EGG.rar.find(x => x.id === r.egg); float(`Achou um ovo ${rr.name}!`, P.x, P.y - 58, rr.col); toast(`Você achou um ovo ${rr.name.toLowerCase()} no arbusto! Abra na Mochila.`); sfx.coin(); }
        }
        else if (a.kind === 'foe') await attack(a);
        else if (a.kind === 'bed') await bedAct(a);
        else if (a.kind === 'drink') { const r = await emit('drink', {}); setProf(r.prof); sfx.pop(); toast(r.filled && r.drank ? 'Glub glub! E o regador está cheio.' : r.filled ? 'Regador cheio!' : 'Glub glub! Que água fresquinha.'); }
        else if (a.kind === 'bench') openBench();
        else if (a.kind === 'stove') openStove();
        else if (a.kind === 'shop') openShop(a.prop.shop);
        else if (a.kind === 'cast') { const r = await emit('cast', { id: a.node.id }); setLake(r.lake); const t = performance.now() / 1000; fish = { phase: 'wait', cT: t, t0: t, bx: r.x, by: r.y }; P.f = r.x >= P.x ? 1 : -1; path = null; paintFish(); }
        else if (a.kind === 'chest') { const r = await emit('chest', { id: a.chest.id }); daily = r.daily; afterGain(r); X.note('chest'); sfx.coin(); toast('Baú aberto! ' + Object.entries(r.got).map(([k, n]) => `+${n} ${ITEMS[k][0]}`).join(', ') + ` e +${r.bol} ${MONEY}`); }
        else if (a.kind === 'npc') openNpc(a.npc);
        else if (a.kind === 'ani') {
          const def = ANI[a.ani.sp]; if (def.kind === 'neu') { sfx.pop(); { const st = aniNow.get(a.ani.id); if (st) { st.noticeT = performance.now() / 1000; st.inr = true; } } return toast(`${def.name}: ${def.fact}`); }
          if (def.kind === 'dom' && !(inv[def.food] > 0)) return toast(`Você precisa de ${ITEMS[def.food][0]} para fazer amizade com ${def.name}.`, true);
          const aid = a.ani.id, r = await emit('animal:act', { id: aid }); afterGain(r); aniFx(aid, def.kind === 'hos' ? 'shoo' : r.tamed || def.kind === 'farm' ? 'egg' : 'love');
          if (def.kind === 'dom') { if (r.tamed) { sfx.coin(); float(`${def.name} virou seu amigo!`, P.x, P.y - 50, '#ffd34d'); toast(`${def.name} virou seu amigo! Veja em Pets (K).`); } else { sfx.pop(); toast(`${def.name} comeu e saiu correndo. Tente de novo mais tarde!`); } }
          else { sfx.coin(); toast(def.kind === 'hos' ? `${def.name} fugiu! Você achou ${Object.entries(r.got).map(([k, n]) => n + '× ' + ITEMS[k][0]).join(', ')}.` : `Você pegou ${Object.entries(r.got).map(([k, n]) => n + '× ' + ITEMS[k][0]).join(', ')}.`); }
        }
        else if (a.kind === 'door') openDoor(a.house);
        else if (a.kind === 'race') { if (race) return toast('Siga os pontos até as ruínas!'); const r = await emit('race:start', {}); race = { t0: performance.now(), next: 0, of: r.of, cps: r.cps }; paintRace(); toast('Valendo! Corra pelos pontos até as ruínas lá no norte.'); }
        else if (a.kind === 'board') openBoard();
        else if (a.kind === 'jobs') openJobs();
        else if (a.kind === 'jobdeliver') { try { const r = await emit('job:deliver', {}); jobActive = r.state.active; afterGain(r); sfx.coin(); float(`+${r.pay} ${MONEY}`, P.x, P.y - 46, '#ffd34d'); toast(`Entrega feita! +${r.pay} ${MONEY}.${r.promoted ? ' Você foi promovido a ' + r.promoted + '!' : ''}`); } catch (er) { toast(er.message, true); } }
        else if (a.kind === 'sign') toast(a.prop.text);
        else if (a.kind === 'cave') toast(`${a.prop.text}: está escuro lá dentro. Em breve dá para explorar com tocha e picareta!`);
      } catch (e) { toast(e.message, true); }
    }

    /* ───── janelas ───── */
    function openNpc(n) {
      const o = orderFor(n.id, dayIndex()), done = daily.orders.includes(n.id), can = o && Object.entries(o.need).every(([k, v]) => (inv[k] || 0) >= v);
      refreshNpcs(); const st = npcNow.get(n.id) || {}, ACT = { trabalha: 'trabalhando', come: 'almoçando', passeia: 'passeando', descansa: 'descansando', anda: 'a caminho de algum lugar', dorme: 'dormindo' }, say = n.lines?.[st.act] || n.hello;
      modalOpen(`<h3>${esc(n.name)}</h3><p class="muted">${esc(n.job || '')}${n.job ? ' · ' : ''}agora ${ACT[st.act] || 'por aqui'}</p><p>${esc(say)}</p>${o ? `<p class="w-sub">Pedido de hoje</p><p>Preciso de ${costLine(o.need, inv)}</p><p>Em troca, você ganha ${itemChips(o.give)}</p>${done ? '<p class="w-ok">Você já entregou hoje. Volte amanhã!</p>' : ''}` : ''}
        <div class="w-row">${o && !done ? `<button class="btn primary" data-do-order="${n.id}" ${can ? '' : 'disabled'}>Entregar</button>` : ''}<button class="btn" data-close>Fechar</button></div>`, 'npc');
    }
    function openDoor(h) {
      const mine = h.id === myHouse()?.id, p = `${esc(h.owner)} · ${LEVEL_NAME[h.level]} · ${h.members} morador${h.members > 1 ? 'es' : ''}`;
      modalOpen(`<h3>${esc(h.name)}</h3><p>${p}</p><p class="w-sub">${mine ? 'Sua casa.' : { todos: 'Aberta para todos.', amigos: 'Aberta para amigos dos moradores.', ninguem: 'Fechada para visitas.' }[h.visit]}</p>
        ${mine ? '' : '<div class="w-notes" data-mural><p class="muted">Lendo o mural…</p></div>'}<div class="w-row"><button class="btn primary" data-enter="${h.id}">${mine ? 'Entrar' : 'Bater na porta'}</button><button class="btn" data-close>Agora não</button></div>`, 'door');
      if (!mine) loadMural(h);
    }
    async function loadMural(h) {
      try {
        const r = await emit('wall:list', { house: h.id }); const el = modal === 'door' && $('[data-mural]'); if (!el) return;
        el.innerHTML = r.closed ? '' : `<p class="w-sub">Mural da casa</p>${r.posts.length ? r.posts.map(p => `<div class="w-note"><span class="muted">${esc(p.from)} · ${ago(p.at)}${p.gift ? ' · deixou um presente' : ''}</span><p class="w-paper">${esc(p.text)}</p></div>`).join('') : '<p class="muted">Ainda não tem recados. Seja a primeira pessoa!</p>'}${r.canPost ? `<button class="btn" data-wall="write:${h.id}">Deixar um recado</button>` : r.posted ? '<p class="muted">Você já deixou um recado aqui hoje.</p>' : '<p class="muted">Chegue bem perto da porta para deixar um recado.</p>'}`;
      } catch { const el = $('[data-mural]'); if (el) el.innerHTML = ''; }
    }
    function openWallWrite(hid) {
      const own = Object.keys(ITEMS).filter(k => (inv[k] || 0) > 0 && k !== 'garrafa');
      modalOpen(`<h3>Recado na casa</h3><p class="muted">Deixe algo simpático. Você pode deixar 1 recado por casa por dia, sem links. Se quiser, deixe um presente: o dono pega depois.</p><textarea class="w-ta" data-btext maxlength="${BOTTLE.MAX}" rows="3" placeholder="Que casa linda! Passei por aqui…"></textarea><p class="small" data-bcount>0/${BOTTLE.MAX}</p><select class="w-ta" data-wgift aria-label="Presente"><option value="">Sem presente</option>${own.map(k => `<option value="${k}">${esc(ITEMS[k][0])} (você tem ${inv[k]})</option>`).join('')}</select><div class="w-row"><button class="btn primary" data-wall="send:${hid}">Deixar recado</button><button class="btn" data-close>Cancelar</button></div>`, 'wwrite');
      setTimeout(() => $('[data-btext]')?.focus(), 60);
    }

    async function openBoard() {
      modalOpen('<h3>Placar da corrida</h3><p class="muted">Carregando…</p>', 'board');
      try { const { board } = await wapi('GET', '/board'); if (modal !== 'board') return; $('.w-card').innerHTML = `<h3>Placar da corrida</h3><p class="w-sub">Da praça até as ruínas, passando pelos pontos. ${best ? 'Seu recorde: ' + (best / 1000).toFixed(2) + ' s' : 'Você ainda não correu.'}</p><ol class="w-board">${board.map(b => `<li><b>${esc(b.name)}</b><span>${(b.ms / 1000).toFixed(2)} s</span></li>`).join('') || '<li class="muted">Ninguém correu ainda. Seja o primeiro!</li>'}</ol><div class="w-row"><button class="btn" data-close>Fechar</button></div>`; }
      catch (e) { toast(e.message, true); modalClose(); }
    }
    const USO = { lenha: 'Casa, tábuas e fogueira', pedra: 'Casa, tijolos e ferramentas', fruta: 'Comer, pedidos e enfeites', cogumelo: 'Omelete e sopa', flor: 'Canteiros, bandeira e pedidos', peixe: 'Peixe assado e pedidos', garrafa: 'Escreva um recado e jogue no mar', cristal: 'Casa e ferramentas de cristal', estrela: 'Rara: castelinho e moinho',
      concha: 'Praia: enfeites e trocas', coco: 'Suco de coco', perola: 'Rara: vale muito', cacto: 'Deserto: água e comida', osso: 'Deserto: enfeites', ambar: 'Joias e ferramentas de cristal',
      gelo: 'Neve: gelar e conservar', pinha: 'Neve: enfeites', bagaazul: 'Geleia de baga', junco: 'Corda e sopa', lirio: 'Chá de lírio', lodo: 'Tijolos',
      ferro: 'Barra de ferro', cobre: 'Ferramentas de ferro', carvao: 'Barra de ferro e tochas', mel: 'Tortas, chá e geleia', ovo: 'Omelete', maca: 'Torta de maçã',
      tora: 'Móveis fortes', trigo: 'Pão', semente: 'Plantar na horta (em breve)',
      tabua: 'Ferramentas e casa', corda: 'Ferramentas', tijolo: 'Casa', barraferro: 'Ferramentas melhores', tocha: 'Iluminar cavernas (em breve)',
      lambari: 'Cozinhar ou vender', sardinha: 'Cozinhar ou vender', tilapia: 'Cozinhar ou vender', carpa: 'Cozinhar ou vender', bagre: 'Cozinhar ou vender', truta: 'Cozinhar ou vender', atum: 'Cozinhar ou vender', lula: 'Cozinhar ou vender', salmao: 'Cozinhar ou vender', peixegelo: 'Cozinhar ou vender', enguia: 'Cozinhar ou vender', arraia: 'Cozinhar ou vender', peixeareia: 'Cozinhar ou vender', peixecristal: 'Rarinho: vale muito', peixedourado: 'Lendário!',
      pao: 'Comida', omelete: 'Comida', torta: 'Comida', sopa: 'Comida', suco: 'Bebida', cha: 'Bebida', geleia: 'Comida', peixeassado: 'Comida' };
    const canPay = cost => Object.entries(cost).every(([k, n]) => haveOf(inv, k) >= n);
    const effectOf = k => { const f = FOODS[k]; if (!f) return ''; const b = f.buff ? ` · ${esc(BUFFS[f.buff[0]].name)} ${Math.round(f.buff[1] / 60)} min` : ''; return `${healOf(f) ? 'vida +' + healOf(f) + (f.h || f.t ? ' · ' : '') : ''}${f.h ? 'fome +' + f.h : ''}${f.h && f.t ? ' · ' : ''}${f.t ? 'sede +' + f.t : ''}${b}`; };
    const tiersRow = k => { const t = prof.tools[k] || 1; return `<span class="w-tiers" aria-label="${TIER_NAME[t]}">${[1, 2, 3, 4].map(i => `<i class="${i <= t ? 'on' : ''} t${i}"></i>`).join('')}</span> <small>${TIER_NAME[t]}</small>`; };
    const tabsRow = (list, cur, pre) => `<div class="w-tabs" role="tablist">${list.map(([id, nm]) => `<button class="w-tab ${id === cur ? 'on' : ''}" role="tab" aria-selected="${id === cur}" data-tab="${pre}:${id}">${nm}</button>`).join('')}</div>`;
    /* ───── D1: mensagem na garrafa ───── */
    const lakes = new Map(); let clockOff = 0, clima = 'limpo';
    // painel de adm: o servidor pode forçar clima, hora e estação; velocidade e congelamento vêm por evento
    let ovr = { weather: null, storm: false, season: null, hour: null }, admSpeed = { mul: 1, until: 0 }, admFrozen = 0, adminUi = null;
    /* ───── bichos: passeiam sozinhos; os bravos perseguem; dá para domar, enxotar ou pegar ovo ───── */
    const aniHide = new Map(), aniNow = new Map(), aniReacts = []; let aniHurt = 0;
    const aniFx = (id, kind) => { const st = aniNow.get(id); if (st) aniReacts.push({ x: Math.round(st.x * TS + 8), y: Math.round(st.y * TS + 14), kind, t0: performance.now() / 1000 }); };
    const aniOff = () => clockOff;
    /* ───── combate ───── */
    const hurtFlash = () => { hurtUntil = performance.now() + 320; const el = $('[data-hurtfx]'); if (el) { el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); } };
    const nearestFoe = () => { let best = null; for (const [id, st] of aniNow) { const def = ANI[ANI_SPAWNS[id].sp]; if (!FOE[def.id] || !(st.dp < COMBAT.reach + 12)) continue; if (!best || st.dp < best.st.dp) best = { ani: ANI_SPAWNS[id], st, def }; } return best; };
    function foeBurst(st, big) { const x = st.x * TS + 8, y = st.y * TS + 6; for (let i = 0; i < (big ? 26 : 10); i++) spawn(x, y, (Math.random() - .5) * 90, -30 - Math.random() * 40, 120, .7, i % 3 ? '#ffe36e' : '#fff', 2, 2); }
    async function attack(a) {
      if (modal || fmg || fish) return; if (Z.attack()) return; // arma do arsenal equipada (lote 8) const t = performance.now(); if (t - lastAtk < COMBAT.cd * .85) return; lastAtk = t;
      const tgt = a?.ani ? { ani: a.ani, st: aniNow.get(a.ani.id), def: ANI[a.ani.sp] } : nearestFoe();
      swing = { t: t / 1000 }; sfx.tap();
      if (!tgt || !tgt.st) { slashes.push({ x: P.x + (P.f || 1) * 12, y: P.y - 10, t0: t / 1000, f: P.f || 1 }); return; }
      const { ani, st, def } = tgt; P.f = (st.x + .5) * TS >= P.x ? 1 : -1; slashes.push({ x: (st.x + .5) * TS - P.f * 4, y: st.y * TS + 2, t0: t / 1000, f: P.f });
      try {
        const r = await emit('foe:hit', { id: ani.id, tool: selTool }); if (r.slow) return;
        const fx = (st.x + .5) * TS, fy = st.y * TS - 6;
        float(`-${r.dmg}${r.crit ? '!' : ''}`, fx, fy, r.crit ? '#ffd34d' : '#ffffff'); sfx.pop();
        const ax = (st.x + .5) * TS - P.x, ay = (st.y + .5) * TS - P.y, al = Math.hypot(ax, ay) || 1; st.kx = ax / al * 5; st.ky = ay / al * 5; st.kbT = .16;
        if (!r.dead) { foeFx.set(ani.id, { hp: r.hp, max: r.max, t: performance.now() }); if (!WEAPON[selTool]) toast('Dica: a Espada (slot 1) bate bem mais forte.'); return; }
        afterGain(r); sfx.coin(); foeFx.delete(ani.id);
        float(`+${r.bol} ${MONEY}`, P.x, P.y - 46, '#e0a85c');
        toast(`Você derrotou ${r.name}!${Object.keys(r.got || {}).length ? ' Achou ' + Object.entries(r.got).map(([k, n]) => `${n}× ${ITEMS[k][0]}`).join(', ') + '.' : ''}`);
      } catch (er) { toast(er.message, true); }
    }
    async function touchFoe(a, st, def, sp = 0) {
      try {
        const r = await emit('foe:touch', { id: a.id, sp }); if (r.slow) return;
        const ax = P.x - (st.x + .5) * TS, ay = P.y - (st.y + .5) * TS, al = Math.hypot(ax, ay) || 1;
        for (const m of [26, 18, 10]) { const nx = P.x + ax / al * m, ny = P.y + ay / al * m; if (walkable(nx, ny)) { P.x = nx; P.y = ny; break; } }
        setProf(r.prof); hurtFlash(); sfx.pop(); float(`-${r.dmg}`, P.x, P.y - 34, '#ff5a6a');
        if (r.dead && !deadBusy) { deadBusy = true; P.x = r.x; P.y = r.y; path = null; want = null; held.clear(); modalOpen(`<h3>Você desmaiou…</h3><p class="w-sub">${esc(def.name)} foi mais forte desta vez.</p><p>Você acordou na praça da Vila com metade da vida${r.loss ? ` e perdeu ${r.loss} ${MONEY} no caminho` : ''}. Coma ou beba algo para se curar, treine Combate e leve uma arma melhor!</p><div class="w-row"><button class="btn primary" data-close>Continuar</button></div>`, 'dead'); deadBusy = false; }
      } catch { /* o bicho já foi embora */ }
    }
    /* desenhos do combate e da quebra aos golpes */
    function drawFoeBar(c, id, st, def, now) {
      const fx = foeFx.get(id), F = FOE[def.id], boss = !!F.boss, recent = fx && performance.now() - fx.t < 8000, near = st.dp < 120;
      if (!recent && !(boss && st.dp < 200) && !near) return;
      const hp = recent ? fx.hp : F.hp, w = boss ? 40 : 22, x = Math.round(st.x * TS + 8 - w / 2), y = Math.round(st.y * TS + 14 - (8 + 9 * (def.sz || 1)));
      label(c, def.name, st.x * TS + 8, y - 6, boss ? '#ffd34d' : '#ffb4b4');
      c.fillStyle = '#171433'; c.fillRect(x - 1, y - 1, w + 2, 5); c.fillStyle = '#5a1e2e'; c.fillRect(x, y, w, 3); c.fillStyle = hp / F.hp > .5 ? '#6ff0b8' : hp / F.hp > .25 ? '#ffd34d' : '#ff5a6a'; c.fillRect(x, y, Math.max(1, Math.round(w * hp / F.hp)), 3);
    }
    function drawSlash(c, sl, age) {
      const k = age / .26; c.save(); c.globalAlpha = 1 - k; for (let j = 0; j < 11; j++) { const a = -1.15 + j * .23 + k * .5; c.fillStyle = j > 6 ? '#ffe36e' : '#ffffff'; c.fillRect(Math.round(sl.x + sl.f * Math.cos(a) * (11 + k * 5)), Math.round(sl.y + Math.sin(a) * (11 + k * 5)), 2, 2); } c.restore();
    }
    function drawBreak(c, n) {
      const k = brkUi, age = performance.now() - k.t; if (age > 5000) { if (brkUi === k) brkUi = null; return; }
      const prog = k.n / k.need, cx = (n.x + .5) * TS, cy = (n.y + .5) * TS;
      c.save(); c.fillStyle = 'rgba(23,20,51,.72)'; const m = Math.floor(prog * 6);
      for (let i = 0; i < m; i++) { const ox = ((n.id * 7 + i * 5) % 13) - 6, oy = ((n.id * 3 + i * 7) % 11) - 8; c.fillRect(cx + ox, cy + oy, 1, 3); c.fillRect(cx + ox + 1, cy + oy + 3, 3, 1); c.fillRect(cx + ox + 3, cy + oy + 4, 1, 3); }
      const w = 20, x = Math.round(cx - w / 2), y = Math.round(n.y * TS - 10); c.fillStyle = '#171433'; c.fillRect(x - 1, y - 1, w + 2, 5); c.fillStyle = '#3a3f7a'; c.fillRect(x, y, w, 3); c.fillStyle = '#ffb03a'; c.fillRect(x, y, Math.round(w * prog), 3); c.restore();
    }
    function drawHeld(c, now) {
      if (!selTool || fish) return; const im = imgOf(toolIcon(selTool, prof.tools?.[selTool] || 1)); if (!im.complete) return;
      const f = P.f || 1, k = (now - swing.t) / .3, sw = k >= 0 && k < 1, ang = sw ? -1.3 + k * 2.5 : -.3 + Math.sin(now * 3) * .05;
      c.save(); c.imageSmoothingEnabled = false; c.translate(Math.round(P.x + f * 8), Math.round(P.y - 11)); c.scale(f, 1); c.rotate(ang); c.drawImage(im, -3, -14); c.restore();
    }
    const FSPD = { ...FOE_SPD_X, lobosombrio: 2.5, golempedra: 1.1, reigosma: 1.2, fantasma: 1.5, gosma: 1.2, morcego: 2.2, cogumonstro: 1.4, esqueleto: 1.7, javali: 2, cobra: 1.9, jacare: 1.5 };
    function refreshAnimals(dt) {
      const ms = Date.now() + clockOff, hr = npcHour(ms, ovr.hour), nowT = performance.now();
      for (const a of ANI_SPAWNS) {
        const def = ANI[a.sp], dx0 = a.hx * TS - P.x, dy0 = a.hy * TS - P.y, cl = def.swim ? (x, y) => !WM.BOAT_WATER[world.g[Math.floor(y / TS) * MW + Math.floor(x / TS)]] : colLand; if (Math.abs(dx0) > 700 || Math.abs(dy0) > 520) { aniNow.delete(a.id); continue; }
        if ((aniHide.get(a.id) || 0) > ms || !aniAwake(a, hr)) { aniNow.delete(a.id); continue; }
        const base = aniPos(a, ms); let st = aniNow.get(a.id);
        if (!st) { st = { x: base.x, y: base.y, f: base.f, run: false, sp: 0, dp: 999, pf: 1 }; aniNow.set(a.id, st); }
        const ox = st.x, oy = st.y;
        if (def.kind === 'hos') {
          const dp = Math.hypot(P.x - (st.x + .5) * TS, P.y - (st.y + .5) * TS), chase = dp < 100 * (1 - (pbo().escudo || 0)) && !modal && Math.hypot(P.x - (a.hx + .5) * TS, P.y - (a.hy + .5) * TS) < (a.rx + a.ry + 8) * TS;
          const tx = chase ? (P.x - 8) / TS : base.x, ty = chase ? (P.y - 8) / TS : base.y, d = Math.hypot(tx - st.x, ty - st.y), v = (chase ? (FSPD[def.id] || 1.7) : 3) * dt;
          if (st.kbT > 0) { st.kbT -= dt; const nx2 = st.x + st.kx * dt, ny2 = st.y + st.ky * dt; if (!cl((nx2 + .5) * TS, (ny2 + .5) * TS)) { st.x = nx2; st.y = ny2; } } else if (d > .05) { const nx = st.x + (tx - st.x) / d * Math.min(v, d), ny = st.y + (ty - st.y) / d * Math.min(v, d); if (!cl((nx + .5) * TS, (ny + .5) * TS)) { st.f = nx >= st.x ? 1 : -1; st.x = nx; st.y = ny; } else if (!chase) { st.x = base.x; st.y = base.y; } }
          st.run = chase;
          if (chase && !(st.kbT > 0) && dp < 11 + (def.sz || 1) * 3 && nowT - lastTouch > 900 && FOE[def.id]) { lastTouch = nowT; touchFoe(a, st, def); }
        } else { st.x = base.x; st.y = base.y; st.f = base.f; }
        const mvx = st.x - ox, mvy = st.y - oy; st.sp += (Math.hypot(mvx, mvy) / Math.max(dt, .001) - st.sp) * Math.min(1, dt * 8);
        st.dp = Math.hypot(P.x - (st.x + .5) * TS, P.y - (st.y + .5) * TS); st.pf = P.x >= (st.x + .5) * TS ? 1 : -1;
        st.want = def.kind === 'dom' && (inv[def.food] || 0) > 0;
      }
    }
    const npcNow = new Map(); let npcAtMs = -1e9;
    const refreshNpcs = () => { const t = performance.now(); if (t - npcAtMs < 60) return; npcAtMs = t; const hr = npcHour(Date.now() + clockOff, ovr.hour); for (const n of NPCS) npcNow.set(n.id, npcAt(n, hr)); };
    const hourNow = () => (ovr.hour != null ? ovr.hour : (d => d.getHours() + d.getMinutes() / 60)(new Date()));
    const lakeAt = n => { const v = lakes.get(lakeCell(n.x, n.y)); return v ? lakeNow(v[0], v[1], Date.now() + clockOff) : LAKE.MAX; };
    const setLake = l => { if (l) lakes.set(l.c, [l.s, l.t]); };
    let bottles = { found: [], mine: [], unseen: 0, left: BOTTLE.DAILY, at: 0 }, bottleNode = null;
    let qs = { quests: [], bonus: {}, ready: 0, event: null, at: 0 };
    const QNAME = Object.fromEntries(QUEST_POOL.map(q => [q.id, q.text]));
    // as respostas das ações trazem `q` quando uma missão fica pronta ou o evento da semana soma pontos
    function noteQ(q) {
      if (q.done?.length) { qs.ready += q.done.length; qs.at = 0; paintMail(); setTimeout(() => { sfx.coin(); toast(q.done.length > 1 ? 'Missões prontas! Pegue na Mochila › Missões.' : 'Missão pronta! Pegue na Mochila › Missões.'); }, 1500); }
      if (q.pts) float(`+${q.pts} pt evento`, P.x, P.y - 74, '#ffe36e');
    }
    const refreshQuests = async () => { try { const r = await emit('quest:list', {}); qs = { quests: r.quests, bonus: r.bonus, ready: r.ready, event: r.event, at: Date.now() }; paintMail(); } catch { /* sem missões agora */ } };
    const left = ms => { const m = Math.max(0, Math.round(ms / 60000)); return m >= 1440 ? `${Math.floor(m / 1440)} d ${Math.floor((m % 1440) / 60)} h` : m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
    function missoesHtml() {
      const e = qs.event, bar = (n, g) => `<span class="w-qbar"><i style="width:${Math.round(100 * Math.min(n, g) / g)}%"></i></span>`;
      const rows = qs.quests.map(q => `<div class="w-rec"><div><b>${esc(q.text)}</b><div class="w-costs">${bar(q.n, q.goal)}<span class="muted">${q.n}/${q.goal}</span><span class="w-arrow">→</span><span class="w-chip" style="--c:#e0a85c">${iconImg(miscIcon('bolota'))}${q.bol} ${MONEY}</span>${itemChips(q.item)}</div></div><button class="btn ${q.n >= q.goal && !q.claimed ? 'primary' : ''}" data-q="claim:${q.id}" ${q.n >= q.goal && !q.claimed ? '' : 'disabled'}>${q.claimed ? 'Pego' : q.n >= q.goal ? 'Pegar' : 'Em andamento'}</button></div>`).join('') || '<p class="muted">Carregando as missões…</p>';
      const b = qs.bonus || {}, bonus = qs.quests.length ? `<div class="w-rec"><div><b>Bônus: as 3 missões do dia</b><div class="w-costs"><span class="w-chip" style="--c:#e0a85c">${iconImg(miscIcon('bolota'))}${b.bol} ${MONEY}</span>${itemChips(b.item)}</div></div><button class="btn ${b.ready ? 'primary' : ''}" data-q="claim:_bonus" ${b.ready ? '' : 'disabled'}>${b.claimed ? 'Pego' : b.ready ? 'Pegar' : 'Falta pegar as 3'}</button></div>` : '';
      let ev = '';
      if (e) {
        const pv = e.prev;
        ev = `<p class="w-sub">Evento da semana · ${esc(e.name)}</p><p class="muted">${esc(e.how)} Termina em ${left(e.endsAt - (Date.now() + clockOff))}. Você precisa de ${e.min} pontos para ganhar prêmio.</p><p>Seus pontos: <b>${e.mine}</b>${e.pos ? ` · ${e.pos}º lugar` : ''}</p><div class="w-costs">${bar(e.community.pts, e.community.goal)}<span class="muted">Meta do servidor: ${e.community.pts}/${e.community.goal} (se bater, todo mundo ganha 1 cristal extra)</span></div>${e.top.length ? `<div class="w-notes">${e.top.map(t => `<div class="w-rank"><b>${t.pos}º</b> ${esc(t.name)} <span class="muted">${t.pts} pontos</span></div>`).join('')}</div>` : '<p class="muted">Ninguém pontuou ainda. Seja a primeira pessoa!</p>'}${pv ? `<div class="w-rec"><div><b>Prêmio da semana passada (${esc(pv.name)})</b><div class="w-costs"><span class="muted">${pv.pos}º lugar · ${pv.pts} pontos</span><span class="w-arrow">→</span><span class="w-chip" style="--c:#e0a85c"><i></i>${pv.bol} ${MONEY}</span>${itemChips(pv.items)}</div></div><button class="btn ${pv.claimed ? '' : 'primary'}" data-ev="claim" ${pv.claimed ? 'disabled' : ''}>${pv.claimed ? 'Pego' : 'Pegar'}</button></div>` : ''}`;
      }
      return `<p class="muted">Três missões novas por dia, rápidas de fazer. Elas contam sozinhas enquanto você joga.</p><div class="w-bag">${rows}${bonus}</div>${ev}`;
    }
    let wall = { posts: [], visits: [], unseen: 0, gifts: 0, at: 0, has: false };
    const paintMail = () => { const b = $('[data-act="bag"]'); if (b) b.classList.toggle('mail', bottles.unseen + wall.unseen + qs.ready > 0); };
    const setBottles = r => { if (r?.found) bottles = { found: r.found, mine: r.mine, unseen: r.unseen, left: r.left, at: Date.now() }; paintMail(); };
    const refreshBottles = async () => { try { setBottles(await emit('bottle:list', {})); } catch { /* sem correio agora */ } if (myHouse()) { try { const w = await emit('wall:list', {}); wall = { posts: w.posts, visits: w.visits, unseen: w.unseen, gifts: w.gifts, at: Date.now(), has: true }; paintMail(); } catch { /* sem mural */ } } };
    const ago = t => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };
    function correioHtml() {
      const mine = bottles.mine.map(m => `<div class="w-note ${m.unseen ? 'new' : ''}"><p class="w-paper">${esc(m.text)}</p><span class="muted">${m.found ? (m.reply ? 'Alguém achou e respondeu!' : 'Alguém achou, sem resposta ainda') : 'Ainda boiando no mar'} · ${ago(m.at)}</span>${m.reply ? `<p class="w-paper reply">${esc(m.reply)}</p>` : ''}</div>`).join('') || '<p class="muted">Você ainda não jogou nenhuma garrafa. Compre uma garrafa vazia no Mercadinho da Vila e escreva um recado perto da água.</p>';
      const found = bottles.found.map(f => `<div class="w-note"><span class="muted">De ${esc(f.from)} · ${ago(f.at)}</span><p class="w-paper">${esc(f.text)}</p>${f.reply ? `<p class="w-paper reply">Você respondeu: ${esc(f.reply)}</p>` : ''}<div class="w-row">${!f.sys && !f.reply ? `<button class="btn primary" data-bottle="reply:${f.id}">Responder</button>` : ''}<button class="btn" data-bottle="drop:${f.id}">Descartar</button>${f.sys ? '' : `<button class="btn" data-bottle="report:${f.id}">Denunciar</button>`}</div></div>`).join('') || '<p class="muted">Pesque para achar garrafas de outros jogadores. Às vezes uma vem junto com o peixe.</p>';
      const casa = myHouse() ? `<p class="w-sub">Recados da sua casa</p>${wall.gifts ? `<button class="btn primary" data-wall="claim">Pegar ${wall.gifts} presente${wall.gifts > 1 ? 's' : ''}</button>` : ''}<div class="w-notes">${wall.posts.map(p => `<div class="w-note ${p.seen === false ? 'new' : ''}"><span class="muted">${esc(p.from)} · ${ago(p.at)}${p.gift ? ` · presente: ${esc(ITEMS[p.gift]?.[0] || p.gift)}${p.claimed ? ' (já pego)' : ''}` : ''}</span><p class="w-paper">${esc(p.text)}</p><div class="w-row"><button class="btn" data-wall="del:${p.id}">Apagar</button></div></div>`).join('') || '<p class="muted">Quem visitar a sua casa pode deixar recados e presentes aqui, perto da porta.</p>'}</div>${wall.visits.length ? `<p class="w-sub">Visitas recentes</p><p class="muted">${wall.visits.map(v => `${esc(v.name)} (${ago(v.at)})`).join(' · ')}</p>` : ''}` : '';
      return `${casa}<p class="w-sub">Garrafas</p><p class="muted">Você pode jogar mais ${bottles.left} garrafa${bottles.left === 1 ? '' : 's'} hoje.</p><button class="btn primary" data-bottle="new">Escrever e jogar uma garrafa</button><p class="w-sub">Achadas por você</p><div class="w-notes">${found}</div><p class="w-sub">Jogadas por você</p><div class="w-notes">${mine}</div>`;
    }
    function openBottleThrow() {
      if (!(inv.garrafa > 0)) return toast('Você precisa de uma garrafa vazia. Compre no Mercadinho da Vila.', true);
      const a = findAction(); if (a?.kind !== 'cast') return toast('Chegue perto da água, onde dá para pescar, para jogar a garrafa.', true);
      bottleNode = a.node;
      modalOpen(`<h3>Mensagem na garrafa</h3><p class="muted">Escreva algo gentil. Outro jogador pode pescar a sua garrafa e responder. Sem links. Máximo ${BOTTLE.DAILY} por dia.</p><textarea class="w-ta" data-btext maxlength="${BOTTLE.MAX}" rows="4" placeholder="Oi! Se você achou esta garrafa…"></textarea><p class="small" data-bcount>0/${BOTTLE.MAX}</p><div class="w-row"><button class="btn primary" data-bottle="send">Jogar no mar</button><button class="btn" data-close>Cancelar</button></div>`, 'bthrow');
      setTimeout(() => $('[data-btext]')?.focus(), 60);
    }
    function openBottleReply(id) {
      const f = bottles.found.find(x => x.id === id); if (!f) return;
      modalOpen(`<h3>Responder garrafa</h3><p class="w-paper">${esc(f.text)}</p><textarea class="w-ta" data-btext maxlength="${BOTTLE.MAX}" rows="3" placeholder="Escreva a sua resposta…"></textarea><p class="small" data-bcount>0/${BOTTLE.MAX}</p><div class="w-row"><button class="btn primary" data-bottle="sendreply:${id}">Enviar resposta</button><button class="btn" data-bottle="back">Voltar</button></div>`, 'breply');
      setTimeout(() => $('[data-btext]')?.focus(), 60);
    }
    function openBottleFound(f) {
      modalOpen(`<h3>Você pescou uma garrafa!</h3><span class="muted">De ${esc(f.from)}</span><p class="w-paper">${esc(f.text)}</p><div class="w-row">${f.sys ? '' : `<button class="btn primary" data-bottle="reply:${f.id}">Responder</button>`}<button class="btn" data-close>Guardar no Correio</button></div>`, 'bfound');
    }
    let jobActive = null;
    async function openJobs(st) {
      if (!st) { modalOpen('<h3>Mural de Empregos</h3><p class="muted">Carregando as vagas…</p>', 'jobs'); try { st = await emit('job:list', {}); } catch (er) { modalClose(); return toast(er.message, true); } if (modal !== 'jobs') return; }
      jobActive = st.active; const c = st.career, ci = (st.jobs || []);
      const bar = c.next ? `<span class="w-qbar"><i style="width:${Math.round(100 * (c.n - (CAREER_LO(c.lv))) / (c.next - CAREER_LO(c.lv)))}%"></i></span>` : '';
      const rows = ci.map(j => {
        const pay = Math.round(j.pay * c.mul);
        if (j.trip) { const act = st.active && st.active.id === j.id; return `<div class="w-rec"><div><b>${esc(j.t)}</b><span class="muted">${esc(j.d)}</span><div class="w-costs"><span class="w-chip" style="--c:#e0a85c">${iconImg(miscIcon('bolota'))}${pay} ${MONEY}</span></div></div>${j.done ? '<span class="w-ok">Feito hoje</span>' : act ? `<div class="w-btnrow"><span class="muted">Leve até ${esc(SHOP_DEFS[j.trip[1]].name)}</span><button class="btn" data-job="abandon:${j.id}">Desistir</button></div>` : `<button class="btn primary" data-job="take:${j.id}">Pegar encomenda</button>`}</div>`; }
        const can = Object.entries(j.need).every(([k, v]) => (inv[k] || 0) >= v);
        return `<div class="w-rec"><div><b>${esc(j.t)}</b><span class="muted">${esc(j.d)} Entrega na ${esc(SHOP_DEFS[j.at].name)}.</span><div class="w-costs">${costLine(j.need, inv)}<span class="w-arrow">→</span><span class="w-chip" style="--c:#e0a85c">${iconImg(miscIcon('bolota'))}${pay} ${MONEY}</span></div></div>${j.done ? '<span class="w-ok">Feito hoje</span>' : `<button class="btn ${can ? 'primary' : ''}" data-job="do:${j.id}" ${can ? '' : 'disabled'}>Entregar</button>`}</div>`;
      }).join('');
      modalOpen(`<h3>Mural de Empregos</h3><p class="muted">Cidade Aurora · vagas de hoje. Você é <b>${esc(c.name)}</b> (${c.n} serviços feitos, pagamento ×${c.mul}).${c.next ? ` Faltam ${c.next - c.n} para ${esc(c.nextName)}.` : ' Carreira completa!'}</p>${bar}${st.active ? `<p class="w-lock">Você está com uma encomenda. Leve até ${esc(SHOP_DEFS[st.active.to].name)} e aperte E lá.</p>` : ''}<div class="w-bag">${rows}</div><p class="muted">As vagas mudam todo dia. Para entregar itens, vá até a loja indicada; para entregas a pé, pegue a caixa na primeira loja e caminhe até a segunda.</p><div class="w-row"><button class="btn" data-close>Fechar</button></div>`, 'jobs');
    }
    const CAREER_LO = lv => [0, 3, 8, 15, 30, 60][lv] || 0;
    function openBag(tab = bagTab) {
      bagTab = tab; const n = needs(); let body = '';
      if (tab === 'itens') {
        const own = Object.keys(ITEMS).filter(k => (inv[k] || 0) > 0);
        body = own.length ? `<div class="w-bag">${own.map(k => `<div class="w-bagrow"><span class="w-chip big" style="--c:${ITEMS[k][1]}">${itemImg(k)}${inv[k]}</span><div><b>${esc(ITEMS[k][0])}</b><span class="muted">${FOODS[k] ? effectOf(k) : esc(USO[k] || '')}${PRICE[k] ? ` · vale ${PRICE[k]} ${MONEY}` : ''}</span></div>${FOODS[k] ? `<button class="btn" data-eat="${k}">${FOODS[k].t > FOODS[k].h ? 'Beber' : 'Comer'}</button>` : k === 'garrafa' ? '<button class="btn primary" data-bottle="new">Jogar no mar</button>' : k.startsWith('ovo_') ? `<button class="btn primary" data-egg="${k.slice(4)}">Abrir</button>` : '<span></span>'}</div>`).join('')}</div>` : '<p class="muted">Sua mochila está vazia. Colete madeira, pedras, frutas e flores, ou pesque perto da água!</p>';
      } else if (tab === 'colecao') {
        const c = prof.coll || {}, own = c['claim:wfna'];
        const cos = Object.entries(COSM).map(([id, nm]) => { const n = c['cos:' + id] || 0; return `<span class="w-col ${n ? 'on' : ''}">${iconImg(cosIcon(id), 'ico pet-ico' + (n ? '' : ' dark'))}<b>${n ? esc(nm) : '???'}</b>${n > 1 ? `<small>×${n}</small>` : ''}</span>`; }).join('');
        const att = Object.entries(ATTRS).map(([id, [nm, note]]) => { const n = Math.min(5, c['attr:' + id] || 0); return `<p>${iconImg(attrIcon(id), 'ico')} <b>${esc(nm)}</b> ${'★'.repeat(n)}${'☆'.repeat(5 - n)}<br><span class="muted">${esc(note)}</span></p>`; }).join('');
        body = `<p class="muted">Ovos aparecem escondidos nos <b>arbustos</b> (às vezes ao colher frutinhas). Abra em Pets e Ovos (tecla K): quanto mais raro, melhor o prêmio!</p>${own ? '<p class="w-ok">Você ganhou WFNA grátis por 1 mês! Fale com a administração para resgatar.</p>' : ''}<div class="w-row"><button class="btn primary" data-act="pets">Abrir Pets e Ovos</button></div><p class="w-sub">Adereços</p><div class="w-colgrid">${cos}</div><p class="w-sub">Atributos</p>${att}`;
      } else if (tab === 'ferramentas') {
        body = `<div class="w-bag">${Object.entries(TOOLS).map(([k, t]) => `<div class="w-bagrow tool">${iconImg(toolIcon(k, prof.tools[k] || 1), 'ico big')}<div><b>${t.name}</b><span class="muted">${t.note}</span></div>${tiersRow(k)}</div>`).join('')}</div><p class="muted">Melhore as ferramentas na <b>bancada de trabalho</b>, na praça da Vila. Ferramentas melhores abrem recursos novos e rendem mais.</p>`;
      } else if (tab === 'missoes') {
        if (Date.now() - qs.at > 2500) refreshQuests().then(() => { if (modal === 'bag' && bagTab === 'missoes') openBag('missoes'); });
        body = missoesHtml();
      } else if (tab === 'correio') {
        if (Date.now() - bottles.at > 2500) refreshBottles().then(() => { if (modal === 'bag' && bagTab === 'correio') openBag('correio'); });
        body = correioHtml(); if (bottles.unseen) { bottles.unseen = 0; emit('bottle:seen', {}).catch(() => {}); } if (wall.unseen) { wall.unseen = 0; emit('wall:seen', {}).catch(() => {}); } paintMail();
      } else if (tab === 'receitas') {
        body = `<p class="muted">Livro de receitas. Mesa de trabalho e fogão ficam na praça da Vila; lá você coloca os ingredientes na grade (ou toca na receita para preencher sozinho). Verde = você já tem tudo.</p>${['bench', 'stove'].map(kd => `<p class="w-sub">${kd === 'bench' ? 'Mesa de trabalho' : 'Fogão'}</p><div class="w-bag">${tblEntries(kd).map(en => `<div class="w-rec"><div><span class="w-line">${iconImg(en.icon, 'ico')}<b>${esc(en.name)}</b></span><div class="w-costs">${costLine(en.cost, inv)}</div></div></div>`).join('')}</div>`).join('')}`;
      } else if (tab === 'bestiario') {
        const regs = sp => [...new Set(ANI_SPAWNS.filter(a => a.sp === sp).map(a => REGIONS[regionIdx(a.hx, a.hy)]?.name || ''))].filter(Boolean).join(', ');
        body = `<p class="muted">Bestiário: bichos bravos e monstros. Selecione a Espada (slot 1), chegue perto e aperte <b>R</b> (ou toque em ⚔). A Vida volta sozinha depois de uns segundos sem apanhar; comidas e poções curam na hora. Treine Combate para bater mais forte e aguentar mais.</p><div class="w-bag">${Object.keys(FOE).map(sp => { const F = FOE[sp], df = ANI[sp]; return `<div class="w-rec"><div><b>${esc(df.name)}${F.boss ? ' (chefe)' : ''}</b><span class="muted">vida ${F.hp} · ataque ${F.atk}${df.night ? ' · só de noite' : ''}</span><div class="muted">${esc(regs(sp))}</div><div class="w-costs">${[df.drop, ...F.drops.map(x => x[0])].filter((x, i, a) => x && a.indexOf(x) === i).map(k => `<span class="w-chip" style="--c:${ITEMS[k][1]}">${itemImg(k)}${esc(ITEMS[k][0])}</span>`).join('')}</div></div></div>`; }).join('')}</div>`;
      } else if (tab === 'peixes') {
        const dex = prof.dex || {}, got = FISH_LIST.filter(k => dex[k]).length;
        body = `<p class="muted">Livro de peixes: ${got} de ${FISH_LIST.length} descobertos. Cada peixe aparece só em certas regiões e é mais difícil quanto mais estrelas tiver. Vara melhor e nível de pesca alto ajudam nos difíceis.</p><p class="muted">Agora: <b>${WEATHER[clima]}</b> · ${SEASON[seasonOf(Date.now() + clockOff)]}. ${WEATHER_NOTE[clima]} Nesta estação saem mais: ${Object.keys(SEASON_FISH[seasonOf(Date.now() + clockOff)]).map(k => ITEMS[k][0]).join(', ')}. Cada peixe pescado esvazia um pouco o pesqueiro; sem descanso, os peixes raros somem. Ele enche sozinho com o tempo.</p><div class="w-bag">${FISH_LIST.slice().sort((a, b) => FISH[a].d - FISH[b].d).map(k => { const f = FISH[k], has = !!dex[k]; return `<div class="w-bagrow fishrow ${has ? '' : 'unk'}"><span class="w-chip" style="--c:${has ? ITEMS[k][1] : '#4a5090'}">${iconImg(itemIcon(k), 'ico' + (has ? '' : ' dark'))}${has ? dex[k] : '?'}</span><div><b>${has ? esc(ITEMS[k][0]) : '???'}</b><span class="muted">${'★'.repeat(Math.max(1, Math.round(f.d / 2)))} · ${f.regs.length > 8 ? 'qualquer água' : f.regs.map(i => esc(REGIONS[i].name)).join(', ')}</span></div><span></span></div>`; }).join('')}</div>`;
      } else {
        body = `<div class="w-bag">${Object.entries(SKILLS).filter(([k]) => k !== 'pesca' || (prof.skills.pesca || 0) > 0).map(([k, nm]) => { const xp = prof.skills[k] || 0, L = skillLevel(xp), lo = 12 * L * L, hi = 12 * (L + 1) * (L + 1), pct = L >= 10 ? 100 : Math.round((xp - lo) / (hi - lo) * 100); return `<div class="w-bagrow skill"><div><b>${nm}</b><span class="muted">nível ${L} de 10${L ? ` · +${L * 3}% de render mais` : ''}</span></div><span class="w-fill small" style="--c:#6ff0b8"><i style="width:${pct}%"></i></span></div>`; }).join('')}</div><p class="muted">Cada vez que você coleta ou fabrica, a habilidade ganha experiência. Níveis altos fazem os recursos renderem mais.</p>`;
      }
      modalOpen(`<h3>Mochila</h3><p class="w-need">${pxIcon('fome', '#ff6a4a')}<span>Fome ${Math.round(n.hunger)}%</span>${pxIcon('sede', '#4ac8ff')}<span>Sede ${Math.round(n.thirst)}%</span>${pxIcon('vida', '#ff4a6a')}<span>Vida ${Math.round(hpNow().now)}/${hpNow().max}</span>${pxIcon('bolota', '#e0a85c')}<span>${prof.bolotas} ${MONEY}</span></p>${tabsRow([['itens', 'Itens'], ['ferramentas', 'Ferramentas'], ['habilidades', 'Habilidades'], ['receitas', 'Receitas'], ['bestiario', 'Bestiário'], ['peixes', 'Peixes'], ['missoes', 'Missões' + (qs.ready ? ' •' : '')], ['colecao', 'Coleção'], ['correio', 'Correio' + (bottles.unseen + wall.unseen ? ' •' : '')]], tab, 'bag')}${body}<div class="w-row"><button class="btn primary" data-act="home">Ir para a minha casa</button><button class="btn" data-close>Fechar</button></div>`, 'bag');
    }
    function recipeRow(r, kind) {
      const ok = canPay(r.cost), lvl = skillLevel(prof.skills[r.skill] || 0);
      return `<div class="w-rec"><div><b>${esc(r.name)}</b>${kind === 'stove' ? `<span class="muted">${effectOf(Object.keys(r.give)[0])}</span>` : ''}<div class="w-costs">${costLine(r.cost, inv)}<span class="w-arrow">→</span>${itemChips(r.give)}</div></div><button class="btn ${ok ? 'primary' : ''}" data-craft="${r.id}" ${ok ? '' : 'disabled'}>${kind === 'stove' ? 'Cozinhar' : 'Fazer'}</button></div>`;
    }
    /* ───── mesa de trabalho e fogão: grade 3×3, livro de receitas e resultado (como num jogo de blocos) ───── */
    let tbl = { kind: 'bench', grid: Array(9).fill(null), sel: '', q: '', tab: 'all' };
    const isFish = k => k === 'peixe' || FISH_LIST.includes(k);
    const tblEntries = kind => {
      const at = kind === 'bench' ? 'bancada' : 'fogao', out = RECIPES.filter(r => r.at === at).map(r => ({ id: 'r:' + r.id, name: r.name, cost: r.cost, give: r.give, icon: itemIcon(Object.keys(r.give)[0]), skill: r.skill, rid: r.id }));
      if (kind === 'bench') for (const [k, t] of Object.entries(TOOLS)) { const tier = prof.tools[k] || 1; if (tier >= 5 || !t.cost[tier + 1]) continue; out.push({ id: 't:' + k, name: `${t.name} de ${TIER_NAME[tier + 1]}`, cost: t.cost[tier + 1], tool: k, icon: toolIcon(k, tier + 1), skill: 'artesanato' }); }
      return out;
    };
    const gridTot = () => { const t = {}; for (const c of tbl.grid) if (c && !c.g) { const k = isFish(c.k) ? '@peixe' : c.k; t[k] = (t[k] || 0) + c.n; } return t; };
    const gridMatch = ents => { const t = gridTot(), keys = Object.keys(t); if (!keys.length) return null; for (const e of ents) { const ck = Object.keys(e.cost); if (ck.length !== keys.length || !ck.every(k => t[k] >= e.cost[k])) continue; return { e, n: Math.min(...ck.map(k => Math.floor(t[k] / e.cost[k]))) }; } return null; };
    const placedOf = k => tbl.grid.reduce((a, c) => a + (c && !c.g && c.k === k ? c.n : 0), 0);
    function tblFill(e) {
      const g = Array(9).fill(null); let i = 0;
      for (const [k, n] of Object.entries(e.cost)) {
        if (i >= 9) break;
        if (k === '@peixe') { let need = n; for (const fk of [...FISH_LIST, 'peixe']) { const h = inv[fk] || 0; if (h > 0 && need > 0 && i < 9) { const u = Math.min(h, need); g[i++] = { k: fk, n: u }; need -= u; } } if (need > 0 && i < 9) g[i++] = { k: 'lambari', n: need, g: 1 }; }
        else g[i++] = { k, n, g: (inv[k] || 0) >= n ? 0 : 1 };
      }
      tbl.grid = g; tbl.sel = e.id;
    }
    function tblTake(cost, n) {
      for (const [k, need0] of Object.entries(cost)) { let need = need0 * n; for (let i = 0; i < 9 && need > 0; i++) { const c = tbl.grid[i]; if (!c || c.g || (k === '@peixe' ? !isFish(c.k) : c.k !== k)) continue; const u = Math.min(c.n, need); c.n -= u; need -= u; if (c.n <= 0) tbl.grid[i] = null; } }
    }
    function paintTable() {
      const kind = tbl.kind, stove = kind === 'stove', ents = tblEntries(kind), m = gridMatch(ents), sel = ents.find(e => e.id === tbl.sel) || m?.e;
      const q = tbl.q.trim().toLowerCase(), list = ents.filter(e => (!q || e.name.toLowerCase().includes(q)) && (tbl.tab !== 'can' || canPay(e.cost)));
      const cell = (c, i) => `<button class="mc-s ${c?.g ? 'ghost' : ''}" data-mcc="${i}" aria-label="${c ? esc(ITEMS[c.k][0]) : 'vazio'}">${c ? itemImg(c.k, 'ico') + `<span class="w-cnt">${c.n}</span>` : ''}</button>`;
      const resE = m?.e || (sel && tbl.grid.some(c => c?.g) ? sel : null), resOk = !!m;
      const resIcon = resE ? iconImg(resE.icon, 'ico') + (resE.give ? `<span class="w-cnt">${Object.values(resE.give)[0] * (resOk ? m.n : 1)}</span>` : '') : '';
      const inInv = Object.keys(ITEMS).filter(k => !k.startsWith('ovo_') && (inv[k] || 0) > 0);
      const info = sel ? `<b>${esc(sel.name)}</b>${stove && sel.give ? `<span class="muted"> · ${effectOf(Object.keys(sel.give)[0])}</span>` : ''}<div class="w-costs">${costLine(sel.cost, inv)}</div>${resOk ? `<span class="muted">Pronto! Toque no resultado${m.n > 1 ? ` (Shift: faz ${Math.min(m.n, 10)} de uma vez)` : ''}.</span>` : `<span class="muted">${tbl.grid.some(c => c?.g) ? 'Faltam ingredientes (os vermelhos). Colete mais!' : 'Coloque os ingredientes na grade.'}</span>`}` : `<span class="muted">Escolha uma receita no livro ou toque nos itens da mochila para colocar na grade. A ordem não importa.</span>`;
      modalOpen(`<h3>${stove ? 'Fogão da praça' : 'Mesa de trabalho'} <small>${stove ? 'Culinária' : 'Artesanato'} nível ${skillLevel(prof.skills[stove ? 'culinaria' : 'artesanato'] || 0)}</small></h3>
        <div class="mc-top"><div class="mc-craft"><div class="mc-row"><div class="mc-grid">${tbl.grid.map(cell).join('')}</div><div class="mc-arrow ${resOk ? 'go' : ''}">${stove ? '🔥' : '➜'}</div><button class="mc-s mc-res ${resOk ? 'ok' : resE ? 'ghost' : ''}" data-mcx aria-label="Resultado">${resIcon}</button></div><div class="mc-info">${info}</div><div class="w-btnrow"><button class="btn" data-mcclear>Limpar a grade</button></div></div>
        <div class="mc-book"><input class="mc-search" id="mc-search" data-tsearch type="search" placeholder="Buscar no livro de receitas" value="${esc(tbl.q)}" autocomplete="off"><div class="mc-tabs"><button class="w-tab ${tbl.tab === 'all' ? 'on' : ''}" data-mct="all">Livro</button><button class="w-tab ${tbl.tab === 'can' ? 'on' : ''}" data-mct="can">Posso fazer</button></div><div class="mc-list" data-rblist>${rbHtml(list)}</div></div></div>
        <p class="w-sub">Sua mochila</p><div class="mc-inv">${inInv.length ? inInv.map(k => `<button class="mc-s" data-mci="${k}" title="${esc(ITEMS[k][0])}" aria-label="${esc(ITEMS[k][0])}">${itemImg(k, 'ico')}<span class="w-cnt">${(inv[k] || 0) - placedOf(k)}</span></button>`).join('') : '<span class="muted">Mochila vazia. Vá coletar!</span>'}</div>
        <div class="w-row"><button class="btn" data-close>Fechar</button></div>`, kind);
      $('[data-modal]').firstElementChild?.classList.add('w-mc');
    }
    const rbHtml = list => list.length ? list.map(e => `<button class="mc-rb ${canPay(e.cost) ? 'ok' : 'no'} ${tbl.sel === e.id ? 'on' : ''}" data-mcr="${e.id}" title="${esc(e.name)}" aria-label="${esc(e.name)}">${iconImg(e.icon, 'ico')}</button>`).join('') : '<span class="muted">Nenhuma receita assim.</span>';
    const openBench = () => { tbl = { kind: 'bench', grid: Array(9).fill(null), sel: '', q: '', tab: 'all' }; paintTable(); };
    const openStove = () => { tbl = { kind: 'stove', grid: Array(9).fill(null), sel: '', q: '', tab: 'all' }; paintTable(); };
    async function tblCraft(shift) {
      const ents = tblEntries(tbl.kind), m = gridMatch(ents);
      if (!m) { const e = ents.find(x => x.id === tbl.sel); return toast(e && tbl.grid.some(c => c?.g) ? 'Faltam ingredientes (os vermelhos).' : 'Coloque os ingredientes certos na grade para ver o resultado.', true); }
      const e = m.e, n = e.tool ? 1 : shift ? Math.min(m.n, 10) : 1;
      try {
        if (e.tool) { const r = await emit('tool:up', { tool: e.tool }); afterGain(r); sfx.coin(); toast(`${TOOLS[r.tool].name} agora é de ${TIER_NAME[r.tier]}!`); }
        else { const r = await emit('craft', { id: e.rid, n }); afterGain(r); X.note('craft'); sfx.coin(); float('+' + Object.entries(r.got).map(([k, q]) => `${q} ${ITEMS[k][0]}`).join(', '), P.x, P.y - 44, '#6ff0b8'); }
        tblTake(e.cost, n); if (!gridMatch(tblEntries(tbl.kind))) { /* sobrou pouco: mantém o que restou na grade */ }
        if (modal === tbl.kind) paintTable();
      } catch (er) { toast(er.message, true); }
    }
    function tblClick(d, e) {
      if (d.mcr) { const en = tblEntries(tbl.kind).find(x => x.id === d.mcr); if (en) { tblFill(en); sfx.pop(); paintTable(); } return true; }
      if (d.mcc !== undefined) { const i = +d.mcc, c = tbl.grid[i]; if (c) { if (e.shiftKey || c.g) tbl.grid[i] = null; else { c.n -= 1; if (c.n <= 0) tbl.grid[i] = null; } sfx.tap(); paintTable(); } return true; }
      if (d.mci) {
        tbl.grid = tbl.grid.map(c => (c?.g ? null : c)); tbl.sel = '';
        const k = d.mci, room = (inv[k] || 0) - placedOf(k); if (room <= 0) return true; const add = Math.min(room, e.shiftKey ? 10 : 1);
        let i = tbl.grid.findIndex(c => c && c.k === k); if (i < 0) i = tbl.grid.findIndex(c => !c); if (i < 0) { toast('A grade está cheia. Tire algo ou toque em Limpar.', true); return true; }
        tbl.grid[i] = { k, n: (tbl.grid[i]?.n || 0) + add }; sfx.tap(); paintTable(); return true;
      }
      if (d.mcx !== undefined) { tblCraft(e.shiftKey); return true; }
      if (d.mcclear !== undefined) { tbl.grid = Array(9).fill(null); tbl.sel = ''; paintTable(); return true; }
      if (d.mct) { tbl.tab = d.mct; paintTable(); return true; }
      return false;
    }
    function openShop(id, tab = shopTab) {
      shopTab = tab; curShop = id; const S = SHOPS[id]; let body = '';
      if (tab === 'comprar') body = `<div class="w-bag">${Object.entries(S.sells).map(([k, price]) => `<div class="w-rec"><div><span class="w-line"><span class="w-chip big" style="--c:${ITEMS[k][1]}">${itemImg(k)}${inv[k] || 0}</span><b>${esc(ITEMS[k][0])}</b></span><span class="muted">${price} ${MONEY}${FOODS[k] ? ' · ' + effectOf(k) : ''}</span></div><div class="w-btnrow"><button class="btn ${prof.bolotas >= price ? 'primary' : ''}" data-buy="${id}|${k}|1" ${prof.bolotas >= price ? '' : 'disabled'}>Comprar</button><button class="btn" data-buy="${id}|${k}|5" ${prof.bolotas >= price * 5 ? '' : 'disabled'}>×5</button></div></div>`).join('')}</div>`;
      else { const own = Object.keys(ITEMS).filter(k => (inv[k] || 0) > 0 && PRICE[k]); body = own.length ? `<div class="w-bag">${own.map(k => `<div class="w-rec"><div><span class="w-line"><span class="w-chip big" style="--c:${ITEMS[k][1]}">${itemImg(k)}${inv[k]}</span><b>${esc(ITEMS[k][0])}</b></span><span class="muted">paga ${shopPrice(id, k)} ${MONEY} cada${shopPrice(id, k) > PRICE[k] ? ' · aqui paga mais!' : ''}</span></div><div class="w-btnrow"><button class="btn" data-sell="${id}|${k}|1">Vender</button><button class="btn" data-sell="${id}|${k}|all">Tudo</button></div></div>`).join('')}</div>` : '<p class="muted">Você não tem nada para vender. Colete recursos por aí!</p>'; }
      modalOpen(`<h3>${esc(S.name)}</h3><p class="w-need">${pxIcon('bolota', '#e0a85c')}<span>${prof.bolotas} ${MONEY}</span></p>${tabsRow([['comprar', 'Comprar'], ['vender', 'Vender']], tab, 'shop')}${body}<div class="w-row"><button class="btn" data-close>Fechar</button></div>`, 'shop');
    }
    const GUIDE = [
      ['Andar e explorar', `<p>Use as <b>setas</b> ou <b>W A S D</b>. No celular, use a alavanca ou toque no chão para ir até lá.</p><p>O mundo é enorme. Siga as estradas e as placas; <b>M</b> abre o mapa. Para ver em 3D, digite <b>pingo3d</b> no mundo. <b>F</b> liga a tela cheia.</p>`],
      ['Coletar e pescar', `<p>Chegue perto de árvores, pedras, flores, cogumelos e cristais e aperte <b>E</b>. Eles voltam depois de um tempo.</p><p>Perto da água, <b>E</b> lança a vara. Quando a boia mexer, aperte <b>E</b>; no duelo, segure <b>E</b> para manter o peixe na barra verde. Veja seus peixes na Mochila, aba Peixes.</p>`],
      ['Quebrar e fabricar', `<p>Árvores e pedras não caem de uma vez. Primeiro <b>pegue a ferramenta na mão</b>: clique nela na barra de itens (ou aperte o número) &mdash; o <b>Machado</b> para árvores, a <b>Picareta</b> para pedras e minérios, a <b>Foice</b> para cactos. Depois chegue perto e <b>bata várias vezes</b> (E, Espaço ou clique na própria árvore). Aparecem rachaduras e uma barrinha mostra o progresso. Ferramenta melhor quebra com menos golpes.</p><p>Na <b>mesa de trabalho</b> e no <b>fogão</b> da praça tem uma grade 3×3 e um <b>livro de receitas</b>: toque numa receita para a grade se preencher, ou coloque os itens da mochila você mesmo. O resultado aparece ao lado; toque nele para fabricar (Shift faz vários). Na Mochila, a aba Receitas lista tudo.</p>`],
      ['Lutar', `<p>Bichos bravos e monstros têm <b>vida</b> e te atacam se você chegar perto. Sua vida aparece no coração, lá em cima. Pegue a <b>Espada</b> (slot 1), chegue perto e aperte <b>R</b> (ou toque em ⚔). Cada golpe tira um pouco da vida do monstro; os fortes dão mais Bolotas, XP de Combate e itens raros.</p><p>Se a sua vida acabar você desmaia, acorda na praça com metade da vida e perde algumas Bolotas. Ela volta sozinha depois de alguns segundos sem apanhar; comidas e <b>Poções de cura</b> (fogão) curam na hora. Veja todos os monstros na Mochila, aba Bestiário. Fantasmas e Lobos Sombrios só saem de noite!</p>`],
      ['Fome e sede', `<p>As barras no topo descem com o tempo. Abaixo de <b>15%</b> você fica mais lento; em <b>zero</b>, bem mais lento e a tela escurece. Com as duas em zero, mal consegue andar.</p><p>Beba em lagos e rios (<b>E</b>). Coma pela <b>barra de itens</b> embaixo: teclas <b>6 a 9</b> ou toque no slot.</p>`],
      ['Barra de itens', `<p>Embaixo da tela fica a barra de itens, como num jogo de blocos. Os slots <b>1 a 5</b> mostram suas ferramentas (a quinta é o regador, com a água que ele tem) e o nível delas; os slots <b>6 a 9</b> guardam as comidas e bebidas que você mais tem.</p><p>A Mochila (<b>B</b>) mostra tudo. As carinhas agora são <b>Shift + número</b>.</p>`],
      ['Ferramentas e cozinha', `<p>Na praça da Vila, a <b>bancada</b> melhora machado, picareta e foice (Madeira, Pedra, Ferro, Cristal) e faz tábuas, cordas e tijolos. O <b>fogão</b> faz pão, tortas, sopas e sucos, alguns com efeitos como <b>Pés leves</b> e <b>Sorte</b>.</p>`],
      ['Fazenda e ovos', `<p>Nos <b>Campos do Leste</b> há canteiros para todo mundo. Chegue perto e <b>plante</b> (precisa de sementes). A planta só cresce com a terra molhada: <b>encha o regador</b> na água e regue. Sem água por 20 minutos, ela murcha. Colha quando estiver madura.</p><p>Ao colher arbustos você pode achar <b>ovos</b> de várias raridades: abra em <b>Pets e Ovos</b> (tecla K) e veja a roleta!</p><p>Os <b>pets</b> têm bônus (velocidade, sorte, fazenda). Equipe até 3 e eles andam com você. Junte 5 iguais para fundir em um <b>Dourado</b> e depois <b>Arco-íris</b>. Na aba <b>Troca</b> você troca pets e ovos com quem está pertinho.</p>`],
      ['Bolotas e moradores', `<p>As barracas compram o que você coleta e vendem coisas úteis; a moeda é a <b>Bolota</b>. Os moradores pedem coisas todo dia e pagam bem. Os baús escondidos dão prêmios uma vez por dia.</p><p>Todo dia há 3 missões na Mochila, e toda semana um evento.</p>`],
      ['Cidade Aurora', `<p>A <b>Cidade Aurora</b> é a cidade grande, cheia de prédios e de gente. Chegue na porta de um prédio ou de uma loja e aperte <b>E</b> para <b>trabalhar</b>: são mais de 30 empregos, cada turno é um minijogo curto (apertar, acertar a faixa verde, segurar e soltar, lembrar uma sequência). Quanto mais turnos, mais você é promovido e mais ganha.</p><p>Qualquer pessoa pode comprar um <b>terreno</b> com Bolotas (até 3), plantar, colher e vender o que plantou, de preferência no <b>carrinho de venda</b>, que paga mais na cidade. Aperte <b>U</b> para ver seus <b>veículos</b>: fabrique na bancada da praça; os mais raros só saem dos ovos.</p>`],
      ['Mares e Profundezas', `<p>O mundo ficou <b>muito maior</b>. No <b>Porto da Aurora</b> (leste da Cidade Aurora) dá para comprar ou fabricar <b>barcos</b>: Jangada e Canoa andam em rio, lago e mar raso; <b>Veleiro</b>, Lancha e Navio abissal aguentam o <b>mar fundo</b> (azul-escuro) e chegam a todas as ilhas, até a distante <b>Ilha dos Girassóis</b>, depois do Oceano Sem Fim. Equipe o barco com <b>U</b>.</p><p>As <b>cavernas</b> agora abrem de verdade (Serra das Cavernas, Cânion, Floresta Encantada, Selva, Ilha Vulcânica…): é uma camada inteira de 15 cavernas ligadas. Fabrique uma <b>Lanterna</b> para enxergar longe. Os prédios têm <b>interior</b>: entre pela porta e trabalhe no balcão.</p><p><b>T</b> abre a <b>Bancada portátil</b> em qualquer lugar. <b>O</b> abre os <b>Portais</b>: coloque Pedras de portal e viaje entre elas. São <b>20 chefões</b> espalhados pelo mundo: fuja dos círculos vermelhos e junte os troféus no Museu do Porto.</p>`],
      ['Sua casa', `<p>Aperte <b>H</b>. Lá você evolui a casa por <b>24 níveis</b> (de Casinha a Lenda Pingo), escolhe cores, telhado, cerca, varanda, caminho, luzinhas, até 24 enfeites e uma <b>piscina</b> no quintal dos fundos, e decora por dentro (a sala por dentro cresce em alas conforme a casa evolui). Seu lote fica nos bairros Jardim e Colina, ao sul do mapa.</p><p>Bata na porta de outra casa para visitar, se o dono deixar.</p>`],
    ];
    function openGuide(pg = 0) {
      pg = Math.max(0, Math.min(GUIDE.length - 1, pg)); const [title, body] = GUIDE[pg];
      modalOpen(`<h3>${esc(title)} <small>${pg + 1} de ${GUIDE.length}</small></h3><div class="w-dots">${GUIDE.map((_, i) => `<button class="w-pg ${i === pg ? 'on' : ''}" data-gp="${i}" aria-label="Passo ${i + 1}"></button>`).join('')}</div>${body}
        <div class="w-row">${pg ? `<button class="btn" data-gp="${pg - 1}">Voltar</button>` : ''}${pg < GUIDE.length - 1 ? `<button class="btn primary" data-gp="${pg + 1}">Próximo</button>` : '<button class="btn primary" data-close>Entendi</button>'}</div>`, 'guide');
      try { localStorage.setItem('pingo-mundo-guia', '1'); } catch { /* sem armazenamento */ }
    }
    let draft = null;
    function openHousePanel() {
      const h = myHouse(); modal = 'house';
      if (!h) return modalOpen('<h3>Casa Pingo</h3><p>Você ainda não mora em uma casa. Crie uma ou entre na de um amigo para ganhar um terreno na Vila!</p><div class="w-row"><button class="btn primary" data-enter-lobby>Ir para a Casa Pingo</button><button class="btn" data-close>Fechar</button></div>', 'house');
      const owner = h.ownerId === me, lv = h.level, nxt = LEVELS[lv + 1]; draft = draft && draft.hid === h.id ? draft : { hid: h.id, f: cleanFacade(h.facade, lv) }; const f = draft.f;
      const sw = (key, n) => `<div class="w-sw">${Array.from({ length: n }, (_, i) => `<button class="w-dot ${f[key] === i ? 'on' : ''}" style="background:${PAL[key][i]}" data-fk="${key}" data-fv="${i}" aria-label="${key} ${i + 1}"></button>`).join('')}</div>`;
      const pick = (key, names, minLv = {}) => `<div class="w-sw">${names.map((nm, i) => `<button class="chip ${f[key] === i ? 'on' : ''}" data-fk="${key}" data-fv="${i}" ${(minLv[i] || 1) > lv ? 'disabled title="Evolua a casa"' : ''}>${esc(nm)}</button>`).join('')}</div>`;
      const newCost = {}; for (const d of f.deco) if (!h.facade.deco.includes(d)) for (const [k, n] of Object.entries(DECOS[d].cost)) newCost[k] = (newCost[k] || 0) + n;
      if (f.pool && f.pool !== h.facade.pool) for (const [k, n] of Object.entries(WM.POOLS[f.pool].cost)) newCost[k] = (newCost[k] || 0) + n;
      const dirty = JSON.stringify(f) !== JSON.stringify(cleanFacade(h.facade, lv)), canPay = Object.entries(newCost).every(([k, n]) => (inv[k] || 0) >= n);
      modalOpen(`<h3>${esc(h.name)} <small>${LEVEL_NAME[lv]} · nível ${lv}/${LV_MAX}</small></h3>
        <div class="w-prev"><canvas data-prev width="192" height="176"></canvas></div>
        <p class="w-sub">Evoluir a casa</p>
        ${nxt ? `<p>Próximo: <b>${LEVEL_NAME[lv + 1]}</b> (cabem ${nxt.cap} móveis).</p><p>${costLine(nxt.cost, inv)}</p><div class="w-row"><button class="btn primary" data-upgrade ${owner && Object.entries(nxt.cost).every(([k, n]) => (inv[k] || 0) >= n) ? '' : 'disabled'}>Evoluir</button></div>${owner ? '' : '<p class="muted small">Só o dono pode evoluir a casa.</p>'}` : '<p>Sua casa chegou ao nível máximo: uma lenda dos Pingos!</p>'}
        ${owner ? `<p class="w-sub">Por fora</p>
        <p class="small">Paredes</p>${sw('wall', lv >= 6 ? 16 : 8)}<p class="small">Telhado</p>${sw('roof', lv >= 6 ? 16 : 8)}<p class="small">Porta</p>${sw('door', lv >= 6 ? 16 : 8)}${lv < 6 ? '<p class="muted small">Mais 8 cores no nível 6.</p>' : ''}
        <p class="small">Formato do telhado</p>${pick('style', ROOF_STYLES, { 2: 3, 3: 3 })}<p class="small">Cerca</p>${pick('fence', FENCES, { 2: 2 })}
        <p class="small">Varanda</p>${pick('porch', WM.PORCHES, { 1: 2, 2: 2, 3: 2 })}<p class="small">Caminho até a porta</p>${pick('path', WM.PATHS, { 1: 2, 2: 2, 3: 2 })}
        <p class="small">Piscina no quintal dos fundos (o pingo nada nela)</p>${pick('pool', ['Sem piscina', ...WM.POOLS.slice(1).map(q => q.name)], Object.fromEntries(WM.POOLS.slice(1).map((q, i) => [i + 1, q.lv])))}
        <p class="small">Enfeites (até ${Math.min(24, 4 + lv)}, ${f.deco.length} escolhidos)</p><div class="w-sw">${Object.entries(DECOS).map(([id, d]) => `<button class="chip ${f.deco.includes(id) ? 'on' : ''}" data-deco="${id}" ${d.lv > lv ? 'disabled title="Evolua a casa"' : ''}>${esc(d.name)}</button>`).join('')}</div>
        <div class="w-sw"><button class="chip ${f.chimney ? 'on' : ''}" data-chimney ${lv < 2 ? 'disabled' : ''}>Chaminé</button><button class="chip ${f.sign ? 'on' : ''}" data-sign>Placa com o nome</button><button class="chip ${f.lights ? 'on' : ''}" data-lights ${lv < 2 ? 'disabled' : ''}>Luzinhas de festa</button></div>
        ${Object.keys(newCost).length ? `<p>Enfeites novos custam ${costLine(newCost, inv)}</p>` : ''}
        <div class="w-row"><button class="btn primary" data-savef ${dirty && canPay ? '' : 'disabled'}>Salvar a fachada</button></div>
        <p class="w-sub">Quem pode visitar</p><div class="w-sw">${[['amigos', 'Amigos dos moradores'], ['todos', 'Todo mundo'], ['ninguem', 'Ninguém']].map(([v, nm]) => `<button class="chip ${h.visit === v ? 'on' : ''}" data-visit="${v}">${nm}</button>`).join('')}</div>` : ''}
        <div class="w-row"><button class="btn" data-gohome>Ir até minha porta</button><button class="btn" data-close>Fechar</button></div>`, 'house');
      const pv = $('[data-prev]'); if (pv) { const c = pv.getContext('2d'); c.imageSmoothingEnabled = false; c.fillStyle = '#62b24d'; c.fillRect(0, 0, 192, 176); const s = houseSprite(h.plot, lv, f, h.name); const b = houseBody(h.plot, lv); const k = Math.min(192 / s.cv.width, 176 / s.cv.height), w = Math.round(s.cv.width * k), hh = Math.round(s.cv.height * k); c.drawImage(s.cv, (192 - w) >> 1, 176 - hh, w, hh); void b; }
    }

    /* ───── inventário de pets e ovos + troca entre jogadores ───── */
    let petTab = 'pets', petSel = '', trade = null, tradeAt = 0, tradeTick = 0;
    const rarOf = id => EGG.rar.find(x => x.id === PET_INFO[id]?.r) || EGG.rar[0];
    const varTag = v => PET_VAR[v]?.tag || '';
    const petTile = (k, n, o = {}) => {
      const p = parsePetKey(k); if (!p || !PETS[p.id]) return ''; const rar = rarOf(p.id), col = PETS[p.id][1], v = PET_VAR[p.v];
      return `<button class="w-pet v${p.v} ${o.sel ? 'sel' : ''}" style="--c:${rar.col}" ${o.attr || ''} title="${esc(PETS[p.id][0])} · ${esc(v.name)} · ${esc(rar.name)}">${iconImg(petIcon(p.id, p.v), 'ico pet-ico')}<b>${esc(PETS[p.id][0])}</b><em>${v.tag}${v.tag ? ' ' : ''}${esc(rar.name)}</em>${n > 1 ? `<small>×${n}</small>` : ''}${o.eq ? `<u>${o.eq}</u>` : ''}</button>`;
    };
    const bonusLine = k => { const p = parsePetKey(k), pi = PET_INFO[p.id], b = PET_BONUS[pi.b], val = pi.v * PET_VAR[p.v].mul; return `<b>${esc(b[0])}</b>: ${esc(b[1])} (+${Math.round(val * 100)}%)`; };
    function openPets(tab = petTab) {
      petTab = tab; const mine = prof.pets || {}, eq = equipped(); let body = '';
      if (tab === 'pets') {
        const keys = Object.keys(mine).filter(k => mine[k].n > 0 && PETS[parsePetKey(k)?.id]).sort((a, b) => { const A = parsePetKey(a), B = parsePetKey(b); return (EGG.rar.findIndex(x => x.id === PET_INFO[B.id].r) - EGG.rar.findIndex(x => x.id === PET_INFO[A.id].r)) || (B.v - A.v) || PETS[A.id][0].localeCompare(PETS[B.id][0]); });
        if (petSel && !mine[petSel]) petSel = '';
        const slots = [0, 1, 2].map(i => eq[i] ? petTile(eq[i], 1, { attr: `data-peteq="${eq[i]}"` }) : `<div class="w-pet empty">vazio</div>`).join('');
        const tot = (() => { const o = petBonuses(eq); return Object.entries(o).filter(([, v]) => v > 0).map(([b, v]) => `${PET_BONUS[b][0]} +${Math.round(Math.min(v, PET_BONUS[b][2]) * 100)}%`).join(' · ') || 'nenhum bônus ainda'; })();
        let det = '';
        if (petSel) { const p = parsePetKey(petSel), r = mine[petSel], can = r.eq < r.n && eq.length < PET_SLOTS, fuse = p.v < 2 && r.n >= PET_FUSE; det = `<div class="w-petdet"><b>${esc(PETS[p.id][0])} ${varTag(p.v)}</b><span class="muted">${bonusLine(petSel)}<br>Você tem ${r.n}${r.eq ? ` · ${r.eq} equipado` : ''}.${p.v < 2 ? ` Junte ${PET_FUSE} iguais e funda em 1 ${PET_VAR[p.v + 1].name} (bônus ${PET_VAR[p.v + 1].mul}×).` : ' Variante máxima!'}</span><div class="w-row"><button class="btn primary" data-petdo="eq" ${can ? '' : 'disabled'}>Equipar</button>${r.eq ? '<button class="btn" data-petdo="un">Tirar</button>' : ''}<button class="btn ${fuse ? 'primary' : ''}" data-petdo="fuse" ${fuse ? '' : 'disabled'}>Fundir ×${PET_FUSE}</button></div></div>`; }
        body = `<p class="w-sub">Equipados <small>(${eq.length} de ${PET_SLOTS}, andam com você)</small></p><div class="w-petgrid slots">${slots}</div><p class="muted">${esc(tot)}</p><p class="w-sub">Seus pets <small>(${keys.length} tipos)</small></p>${keys.length ? `<div class="w-petgrid">${keys.map(k => petTile(k, mine[k].n, { sel: k === petSel, eq: mine[k].eq, attr: `data-petsel="${k}"` })).join('')}</div>` : '<p class="muted">Ainda não tem pets. Ache ovos nos arbustos e abra na aba Ovos!</p>'}${det}`;
      } else if (tab === 'ovos') {
        body = `<p class="muted">Ovos ficam escondidos nos <b>arbustos</b> e às vezes vêm ao colher frutinhas. Quanto mais raro o ovo, melhor o prêmio. Pets repetidos podem ser fundidos em variantes Douradas e Arco-íris.</p><div class="w-eggs">${EGG.rar.map(r => { const n = inv['ovo_' + r.id] || 0; return `<div class="w-eggrow" style="--c:${r.col}"><span class="w-eggi">${iconImg(eggIcon(r.id), 'ico big')}</span><div><b>Ovo ${esc(r.name)}</b><span class="muted">${n ? `Você tem ${n}` : 'Você não tem'}</span></div><button class="btn ${n ? 'primary' : ''}" data-egg="${r.id}" ${n ? '' : 'disabled'}>Abrir</button></div>`; }).join('')}</div>`;
      } else {
        const near = [...others].filter(([, o]) => Math.hypot(o.x - P.x, o.y - P.y) <= TRADE.range);
        body = `<p class="muted">Troque pets e ovos com quem estiver pertinho de você. Os dois montam a oferta, confirmam, e a troca só sai depois de 3 segundos para ninguém ser enganado.</p>${trade ? `<div class="w-row"><button class="btn primary" data-act="trade">Voltar para a troca</button></div>` : ''}<p class="w-sub">Perto de você</p>${near.length ? `<div class="w-bag">${near.map(([id, o]) => `<div class="w-bagrow"><div><b>${esc(o.name || 'Jogador')}</b></div><button class="btn primary" data-tinv="${id}" ${trade ? 'disabled' : ''}>Convidar</button></div>`).join('')}</div>` : '<p class="muted">Ninguém por perto agora. Chegue perto de outro jogador.</p>'}`;
      }
      modalOpen(`<h3>Pets e Ovos</h3>${tabsRow([['pets', 'Pets'], ['ovos', 'Ovos'], ['troca', 'Troca']], tab, 'pets')}${body}<div class="w-row"><button class="btn" data-close>Fechar</button></div>`, 'pets');
    }
    const offerCount = o => Object.keys(o.pets).length + Object.keys(o.eggs).length;
    const offerHtml = (o, mineSide) => {
      const items = [...Object.entries(o.pets).map(([k, n]) => petTile(k, n, { attr: mineSide ? `data-trem="p:${k}"` : 'disabled' })), ...Object.entries(o.eggs).map(([r, n]) => { const rar = EGG.rar.find(x => x.id === r); return `<button class="w-pet egg" style="--c:${rar.col}" ${mineSide ? `data-trem="e:${r}"` : 'disabled'}>${iconImg(eggIcon(r), 'ico pet-ico')}<b>Ovo ${esc(rar.name)}</b>${n > 1 ? `<small>×${n}</small>` : ''}</button>`; })];
      return items.length ? `<div class="w-petgrid">${items.join('')}</div>` : '<p class="muted">Nada ainda.</p>';
    };
    function openTrade() {
      if (!trade) return; const T = trade, mine = prof.pets || {}, lock = T.state === 'lock';
      const secs = lock ? Math.max(0, Math.ceil((T.lockAt - T.now - (performance.now() - tradeAt)) / 1000)) : 0;
      const picks = [...Object.keys(mine).filter(k => PETS[parsePetKey(k)?.id]).map(k => [k, mine[k].n - (T.mine.offer.pets[k] || 0), 'p']), ...EGG.rar.map(r => [r.id, (inv['ovo_' + r.id] || 0) - (T.mine.offer.eggs[r.id] || 0), 'e'])].filter(x => x[1] > 0);
      const pickHtml = picks.length ? `<div class="w-petgrid sm">${picks.map(([k, n, t]) => t === 'p' ? petTile(k, n, { attr: `data-tadd="p:${k}"` }) : (() => { const rar = EGG.rar.find(x => x.id === k); return `<button class="w-pet egg" style="--c:${rar.col}" data-tadd="e:${k}">${iconImg(eggIcon(k), 'ico pet-ico')}<b>Ovo ${esc(rar.name)}</b>${n > 1 ? `<small>×${n}</small>` : ''}</button>`; })()).join('')}</div>` : '<p class="muted">Você não tem mais nada para oferecer.</p>';
      if (T.state === 'invite') { modalOpen(`<h3>Troca com ${esc(T.with.name)}</h3><p class="muted">Esperando ${esc(T.with.name)} aceitar…</p><div class="w-row"><button class="btn" data-tcancel>Cancelar convite</button></div>`, 'trade'); return; }
      modalOpen(`<h3>Troca com ${esc(T.with.name)}</h3><div class="w-trade"><div class="w-tcol ${T.mine.ok ? 'ok' : ''}"><p class="w-sub">Sua oferta ${T.mine.ok ? '<small class="okk">pronto</small>' : ''}</p>${offerHtml(T.mine.offer, true)}</div><div class="w-tcol ${T.theirs.ok ? 'ok' : ''}"><p class="w-sub">Oferta de ${esc(T.with.name)} ${T.theirs.ok ? '<small class="okk">pronto</small>' : ''}</p>${offerHtml(T.theirs.offer, false)}</div></div>${lock ? `<p class="w-lock" data-tlock>Confirmando em ${secs}… mude qualquer coisa para parar.</p>` : '<p class="muted">Toque em um item seu abaixo para oferecer. Toque na oferta para tirar.</p>'}<p class="w-sub">Seus itens</p>${pickHtml}<div class="w-row"><button class="btn ${T.mine.ok ? '' : 'primary'}" data-tready="${T.mine.ok ? 0 : 1}" ${offerCount(T.mine.offer) + offerCount(T.theirs.offer) ? '' : 'disabled'}>${T.mine.ok ? 'Desfazer pronto' : 'Pronto!'}</button><button class="btn" data-tcancel>Cancelar troca</button></div>`, 'trade');
      clearInterval(tradeTick); if (lock) tradeTick = setInterval(() => { const el = $('[data-tlock]'); if (!el || modal !== 'trade') return clearInterval(tradeTick); el.textContent = `Confirmando em ${Math.max(0, Math.ceil((T.lockAt - T.now - (performance.now() - tradeAt)) / 1000))}… mude qualquer coisa para parar.`; }, 250);
    }
    const sendOffer = async (mut) => { if (!trade) return; const o = JSON.parse(JSON.stringify(trade.mine.offer)); mut(o); try { await emit('trade:offer', { id: trade.id, offer: o }); } catch (er) { toast(er.message, true); } };
    const petAct = async (ev, key) => { try { const r = await emit(ev, { key }); setProf(r.prof); sfx.pop(); if (r.made) { petSel = r.made; toast('Fusão feita! Veja o novo pet.'); float('Fusão!', P.x, P.y - 40, '#ffd34d'); } openPets('pets'); } catch (er) { toast(er.message, true); } };
    root.addEventListener('input', e => { if (e.target.matches?.('[data-tsearch]')) { tbl.q = e.target.value; const L = $('[data-rblist]'); if (L) { const q = tbl.q.trim().toLowerCase(); L.innerHTML = rbHtml(tblEntries(tbl.kind).filter(x => (!q || x.name.toLowerCase().includes(q)) && (tbl.tab !== 'can' || canPay(x.cost)))); } } });
    /* ───── cliques ───── */
    root.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (b.hasAttribute('data-x')) return modal ? modalClose() : close();
      if (b.hasAttribute('data-close')) return modalClose();
      if (b.hasAttribute('data-fs')) return toggleFs();
      if (d.hot !== undefined && b.classList.contains('w-slot')) return hotUse(+d.hot);
      if ((modal === 'bench' || modal === 'stove') && tblClick(d, e)) return;
      if (d.gp !== undefined) return openGuide(+d.gp);
      if (d.crop) { try { const r = await emit('farm:plant', { bed: curBed, crop: d.crop }); afterGain(r); modalClose(); sfx.pop(); toast(`${CROPS[d.crop].name} plantado! Agora é regar.`); } catch (er) { toast(er.message, true); } return; }
      if (d.egg) return openEgg(d.egg);
      if (d.petsel) { petSel = petSel === d.petsel ? '' : d.petsel; return openPets('pets'); }
      if (d.peteq) { petSel = d.peteq; return openPets('pets'); }
      if (d.petdo) return petAct(d.petdo === 'eq' ? 'pet:equip' : d.petdo === 'un' ? 'pet:unequip' : 'pet:fuse', petSel);
      if (d.job) { const [act, id] = d.job.split(':'); try { const r = await emit(act === 'do' ? 'job:do' : act === 'take' ? 'job:take' : 'job:abandon', { id }); if (r.inv) inv = r.inv; if (r.prof) setProf(r.prof); jobActive = r.state?.active || null; if (act === 'do') { sfx.coin(); float(`+${r.pay} ${MONEY}`, P.x, P.y - 46, '#ffd34d'); toast(`Serviço entregue! +${r.pay} ${MONEY}.${r.promoted ? ' Você foi promovido a ' + r.promoted + '!' : ''}`); } if (act === 'take') { sfx.pop(); toast(`Encomenda na mão! Leve até ${SHOP_DEFS[r.state.active.to].name}.`); } paintInv(); openJobs(r.state); } catch (er) { toast(er.message, true); } return; }
      if (d.act === 'pets') return openPets();
      if (d.act === 'trade') return openTrade();
      if (d.tinv) { try { await emit('trade:invite', { to: +d.tinv }); } catch (er) { toast(er.message, true); } return; }
      if (d.tadd) { const [t, k] = [d.tadd.slice(0, 1), d.tadd.slice(2)]; return sendOffer(o => { (t === 'p' ? o.pets : o.eggs)[k] = ((t === 'p' ? o.pets : o.eggs)[k] || 0) + 1; }); }
      if (d.trem) { const [t, k] = [d.trem.slice(0, 1), d.trem.slice(2)]; return sendOffer(o => { const m = t === 'p' ? o.pets : o.eggs; if ((m[k] -= 1) <= 0) delete m[k]; }); }
      if (d.tready !== undefined && trade) { try { await emit('trade:ready', { id: trade.id, ok: d.tready === '1' }); } catch (er) { toast(er.message, true); } return; }
      if (b.hasAttribute('data-tcancel')) { if (trade) emit('trade:cancel', { id: trade.id }).catch(() => {}); trade = null; clearInterval(tradeTick); return modalClose(); }
      if (d.tacc) { try { await emit('trade:accept', { id: +d.tacc }); } catch (er) { toast(er.message, true); } return; }
      if (d.tdec) { emit('trade:cancel', { id: +d.tdec }).catch(() => {}); return modalClose(); }
      if (d.act === 'attack') return attack();
      if (d.act === 'hpbar') { const h = hpNow(); return toast(`Vida ${Math.round(h.now)} de ${h.max}. Ela volta sozinha se você ficar uns segundos sem apanhar; comidas e poções curam na hora.`); }
      if (d.act === 'do') return doAction(nearAct);
      if (d.city) return CITY.click(d.city);
      if (d.mg) return CITY.mgClick(d.mg);
      if (d.x6) return X.click(d.x6);
      if (d.act === 'x6') return X.journal();
      if (d.act === 'emotes') { const el = $('[data-emotes]'); el.hidden = !el.hidden; return; }
      if (d.act === 'home') return openHousePanel();
      if (d.act === 'bag') return openBag();
      if (d.act === 'more') return modalOpen(`<h3>Mais</h3><div class="w-row"><button class="btn" data-act="guide">${pxIcon('guia', '#8be9ff')} Como jogar</button><button class="btn" data-act="perf">${pxIcon('perf', '#9fffd0')} Desempenho</button><button class="btn" data-city="vehmenu">Veículos e carrinhos</button></div><p class="small">Atalhos: E agir · U veículos · H minha casa · B mochila · M mapa · G guia · 1 a 0 carinhas</p><div class="w-row"><button class="btn" data-close>Fechar</button></div>`, 'more');
      if (d.act === 'guide') return openGuide();
      if (d.act === 'map') return openMap();
      if (d.act === 'perf') { modalClose(); return openMenu(); }
      if (d.act === 'drink') { const a = findAction(); if (a?.kind === 'drink') return doAction(a); return toast('Chegue perto de um lago, rio ou do mar para beber. Ou use bebidas da Mochila.', true); }
      if (d.act === 'hungerbar') return toast('Coma algo da Mochila (frutas, pão, sopa…). Você cozinha no fogão da praça.');
      if (d.tab) { const [w, id] = d.tab.split(':'); return w === 'bag' ? openBag(id) : w === 'pets' ? openPets(id) : openShop(curShop, id); }
      if (d.eat) { try { const r = await emit('eat', { item: d.eat }); afterGain(r); X.note('eat'); sfx.pop(); toast(r.buff ? `Nham! Efeito: ${BUFFS[r.buff].name}.` : 'Nham!'); if (modal === 'bag') openBag(); } catch (er) { toast(er.message, true); } return; }
      if (d.craft) { const rc = RECIPES.find(x => x.id === d.craft); try { const r = await emit('craft', { id: d.craft }); afterGain(r); X.note('craft'); sfx.coin(); toast('Pronto! ' + Object.entries(r.got).map(([k, n]) => `+${n} ${ITEMS[k][0]}`).join(', ')); rc?.at === 'fogao' ? openStove() : openBench(); } catch (er) { toast(er.message, true); } return; }
      if (d.toolup) { try { const r = await emit('tool:up', { tool: d.toolup }); afterGain(r); sfx.coin(); toast(`${TOOLS[r.tool].name} agora é de ${TIER_NAME[r.tier]}!`); openBench(); } catch (er) { toast(er.message, true); } return; }
      if (d.buy) { const [sh, k, n] = d.buy.split('|'); try { const r = await emit('shop:buy', { shop: sh, item: k, n: Number(n) }); afterGain(r); sfx.coin(); openShop(sh); } catch (er) { toast(er.message, true); } return; }
      if (d.sell) { const [sh, k, n] = d.sell.split('|'); try { const r = await emit('shop:sell', { shop: sh, item: k, n: n === 'all' ? inv[k] || 1 : Number(n) }); afterGain(r); sfx.coin(); toast(`+${r.earned} ${MONEY}`); openShop(sh); } catch (er) { toast(er.message, true); } return; }
      if (d.q || d.ev) {
        try {
          const r = d.q ? await emit('quest:claim', { id: d.q.split(':')[1] }) : await emit('event:claim', {});
          if (r.inv) inv = r.inv; if (r.prof) setProf(r.prof); qs = { quests: r.quests, bonus: r.bonus, ready: r.ready, event: r.event, at: Date.now() }; paintInv(); paintMail(); sfx.coin();
          toast(`Recompensa: +${r.bol} ${MONEY}${Object.entries(r.got || {}).map(([k, n]) => `, +${n} ${ITEMS[k][0]}`).join('')}`); openBag('missoes');
        } catch (er) { toast(er.message, true); }
        return;
      }
      if (d.wall) {
        const [act, rid] = d.wall.split(':'), id = Number(rid);
        if (act === 'write') return openWallWrite(id);
        try {
          if (act === 'send') { const r = await emit('wall:post', { house: id, text: $('[data-btext]')?.value || '', gift: $('[data-wgift]')?.value || undefined }); if (r.inv) inv = r.inv; paintInv(); sfx.coin(); modalClose(); toast('Recado deixado no mural! O dono vai ver.'); }
          else if (act === 'claim' || act === 'del') { const r = await emit(act === 'claim' ? 'wall:claim' : 'wall:del', { id }); if (r.inv) inv = r.inv; wall = { posts: r.posts, visits: r.visits, unseen: r.unseen, gifts: r.gifts, at: Date.now(), has: true }; paintInv(); sfx.coin(); if (act === 'claim') toast(Object.keys(r.got || {}).length ? 'Presentes na mochila: ' + Object.entries(r.got).map(([k, n]) => `+${n} ${ITEMS[k][0]}`).join(', ') : 'Nenhum presente novo.'); openBag('correio'); }
        } catch (er) { toast(er.message, true); }
        return;
      }
      if (d.bottle) {
        const [act, rid] = d.bottle.split(':'), id = Number(rid);
        if (act === 'new') return openBottleThrow();
        if (act === 'reply') return openBottleReply(id);
        if (act === 'back') return openBag('correio');
        try {
          if (act === 'send') { const r = await emit('bottle:throw', { id: bottleNode?.id, text: $('[data-btext]')?.value || '' }); if (r.inv) inv = r.inv; setBottles(r); paintInv(); sfx.pop(); if (bottleNode) splash((bottleNode.x + .5) * TS, (bottleNode.y + .5) * TS, 9); modalClose(); toast('Garrafa jogada! Alguém pode achá-la em breve.'); }
          else if (act === 'sendreply') { const r = await emit('bottle:reply', { id, text: $('[data-btext]')?.value || '' }); setBottles(r); sfx.coin(); toast('Resposta enviada! A pessoa vai ver no Correio.'); openBag('correio'); }
          else if (act === 'drop' || act === 'report') { setBottles(await emit('bottle:' + act, { id })); if (act === 'report') toast('Denúncia enviada. A garrafa foi escondida.'); openBag('correio'); }
        } catch (er) { toast(er.message, true); }
        return;
      }
      if (d.emote) { sfx.pop(); emit('emote', { kind: d.emote }).catch(() => {}); return; }
      if (b === $('[data-prompt]')) return doAction(nearAct);
      if (d.doOrder) { try { const r = await emit('order', { npc: d.doOrder }); daily = r.daily; afterGain(r); sfx.coin(); modalClose(); toast('Entregue! ' + Object.entries(r.got).map(([k, n]) => `+${n} ${ITEMS[k][0]}`).join(', ') + ` e +${r.bol} ${MONEY}`); } catch (er) { toast(er.message, true); } return; }
      if (d.enter) { const id = Number(d.enter), mine = id === myHouse()?.id; modalClose(); return close({ goto: { house: id, visit: !mine } }); }
      if (b.hasAttribute('data-enter-lobby')) { modalClose(); return close({ goto: { house: 0, visit: false } }); }
      if (b.hasAttribute('data-upgrade')) { try { const r = await wapi('POST', '/upgrade'); mySt = r; inv = r.inv; paintInv(); draft = null; sfx.coin(); openHousePanel(); toast('Sua casa evoluiu!'); } catch (er) { toast(er.message, true); } return; }
      if (d.fk !== undefined) { draft.f[d.fk] = Number(d.fv); return openHousePanel(); }
      if (d.deco) { const l = draft.f.deco, i = l.indexOf(d.deco); if (i >= 0) l.splice(i, 1); else if (l.length < Math.min(24, 4 + (myHouse()?.level || 1))) l.push(d.deco); else toast(`No máximo ${Math.min(24, 4 + (myHouse()?.level || 1))} enfeites nesta casa. Evolua a casa para ter mais lugar.`, true); return openHousePanel(); }
      if (b.hasAttribute('data-chimney')) { draft.f.chimney = draft.f.chimney ? 0 : 1; return openHousePanel(); }
      if (b.hasAttribute('data-lights')) { draft.f.lights = draft.f.lights ? 0 : 1; return openHousePanel(); }
      if (b.hasAttribute('data-sign')) { draft.f.sign = draft.f.sign ? 0 : 1; return openHousePanel(); }
      if (b.hasAttribute('data-savef')) { try { const r = await wapi('POST', '/facade', { facade: draft.f }); mySt = r; inv = r.inv; paintInv(); draft = null; sfx.coin(); openHousePanel(); toast('Fachada nova!'); } catch (er) { toast(er.message, true); } return; }
      if (d.visit) { try { const r = await wapi('POST', '/visit', { visit: d.visit }); mySt = r; openHousePanel(); } catch (er) { toast(er.message, true); } return; }
      if (b.hasAttribute('data-gohome')) { const h = myHouse(); modalClose(); if (h) walkTo(doorStand(h.plot, h.level)); return; }
    });
    root.addEventListener('input', e => { if (e.target.matches?.('[data-btext]')) { const c = $('[data-bcount]'); if (c) c.textContent = `${e.target.value.length}/${BOTTLE.MAX}`; } });
    root.addEventListener('keydown', e => { if (e.key === 'Escape') e.stopPropagation(); });

    /* ───── controles ───── */
    const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName);
    const keyDn = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
      if (e.key === 'Escape') { if (modal) modalClose(); else if (fmg) finishMini(-1); else close(); return; }
      if (modal) return;
      if (fmg) { if (['KeyE', 'Space', 'Enter', 'ArrowUp', 'KeyW'].includes(e.code)) { e.preventDefault(); reeling = true; } return; }
      if (codeKey(e)) return;
      if (r3) { const k3 = { BracketLeft: () => r3.orbit(.22, 0), BracketRight: () => r3.orbit(-.22, 0), PageUp: () => r3.zoom(.84), PageDown: () => r3.zoom(1.19), Home: () => r3.reset() }[e.code]; if (k3) { e.preventDefault(); k3(); return; } }
      if (X.key(e)) { e.preventDefault(); return; }
      if (e.code === 'KeyU' && !e.repeat) { e.preventDefault(); CITY.openVeh(); return; }
      if (Z.key(e)) { e.preventDefault(); return; }
      const d = KEYDIR[e.code]; if (d) { if (fish && fish.phase !== 'catch') stopFishing(); held.add(d); path = null; want = null; e.preventDefault(); return; }
      if ((e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') && (!e.repeat || nearAct?.kind === 'gather' || nearAct?.kind === 'foe')) { e.preventDefault(); return void doAction(nearAct); }
      if (e.code === 'KeyR') { e.preventDefault(); return void attack(); }
      if (e.code === 'KeyH' && !e.repeat) return openHousePanel();
      if (e.code === 'KeyG' && !e.repeat) return openGuide();
      if (e.code === 'KeyM' && !e.repeat) return openMap();
      if (e.code === 'KeyB' && !e.repeat) return openBag();
      if (e.code === 'KeyK' && !e.repeat) return trade ? openTrade() : openPets();
      if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey) return toggleFs();
      const i = KEYCODE.indexOf(e.code); if (i >= 0 && !e.repeat && !e.shiftKey && i < 10) { e.preventDefault(); return hotUse(i); }
      if (i >= 0 && !e.repeat && e.shiftKey) { e.preventDefault(); sfx.pop(); emit('emote', { kind: EMOTES[i][0] }).catch(() => {}); }
    };
    const keyUp = e => { const d = KEYDIR[e.code]; if (d) held.delete(d); if (['KeyE', 'Space', 'Enter', 'ArrowUp', 'KeyW'].includes(e.code)) reeling = false; };
    const stopFishing = () => { fish = null; paintFish(); emit('fish:stop', {}).catch(() => {}); };
    const relRel = () => { reeling = false; }; addEventListener('pointerup', relRel); addEventListener('pointercancel', relRel);
    { const fm = $('[data-fm]'); fm.addEventListener('pointerdown', e => { e.preventDefault(); reeling = true; }); }
    root.addEventListener('pointerdown', e => { const b = e.target.closest?.('[data-mg="hold"]'); if (b) { e.preventDefault(); CITY.mgDown('hold'); } });
    root.addEventListener('pointerup', e => { if (e.target.closest?.('[data-mg="hold"]')) CITY.mgUp('hold'); });
    root.querySelector('[data-act="do"]')?.addEventListener('pointerdown', () => { if (fmg) reeling = true; });
    const keyOff = () => { held.clear(); joy.x = joy.y = 0; };
    addEventListener('keydown', keyDn); addEventListener('keyup', keyUp); addEventListener('blur', keyOff);
    // alavanca na tela
    const stick = $('[data-stick]'), knob = stick.querySelector('i'); let stickId = null;
    const setStick = e => { const r = stick.getBoundingClientRect(), R = r.width / 2, dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R), m = Math.hypot(dx, dy) || 1, k = Math.min(1, m / R); joy.x = dx / m * k; joy.y = dy / m * k; knob.style.transform = `translate(${joy.x * R * .6}px, ${joy.y * R * .6}px)`; if (Math.hypot(joy.x, joy.y) < .22) { joy.x = joy.y = 0; } else { path = null; want = null; if (fish && (fish.phase === 'wait' || fish.phase === 'bite' || fish.phase === 'cast')) stopFishing(); } };
    stick.addEventListener('pointerdown', e => { e.preventDefault(); stickId = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch { /* sem captura */ } setStick(e); });
    stick.addEventListener('pointermove', e => { if (e.pointerId === stickId) setStick(e); });
    const stickEnd = e => { if (e.pointerId !== stickId) return; stickId = null; joy.x = joy.y = 0; knob.style.transform = ''; };
    stick.addEventListener('pointerup', stickEnd); stick.addEventListener('pointercancel', stickEnd);
    // toque no chão = andar até lá (ou até a coisa tocada)
    function walkTo(pt, act) {
      const sx = Math.floor(P.x / TS), sy = Math.floor(P.y / TS); let tx = Math.floor(pt.x / TS), ty = Math.floor(pt.y / TS);
      if (!free(tx, ty)) { let bestT = null; for (let r = 1; r <= 3 && !bestT; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (free(tx + dx, ty + dy) && (!bestT || Math.hypot(dx, dy) < bestT.d)) bestT = { x: tx + dx, y: ty + dy, d: Math.hypot(dx, dy) }; if (!bestT) return toast('Não dá para ir até lá.', true); tx = bestT.x; ty = bestT.y; }
      const p = findPath(free, sx, sy, tx, ty); if (!p) return toast('Não achei caminho até lá.', true);
      path = p.map(([x, y]) => ({ x: (x + .5) * TS, y: (y + .5) * TS })); want = act || null;
    }
    cv.addEventListener('pointerdown', e => {
      if (modal) return; sfx.unlock?.(); const r = cv.getBoundingClientRect(), wx = camX + (e.clientX - r.left) / r.width * VW, wy = camY + (e.clientY - r.top) / r.height * VH;
      if (fmg) { reeling = true; return; }
      if (fish && fish.phase !== 'catch') return void doAction(nearAct);
      { const a = nearAct; if (a && (a.kind === 'gather' || a.kind === 'foe')) { let tx, ty; if (a.node) { tx = (a.node.x + .5) * TS; ty = (a.node.y + .5) * TS - 8; } else { const st = aniNow.get(a.ani.id); if (st) { tx = (st.x + .5) * TS; ty = (st.y + .5) * TS - 4; } } if (tx != null && Math.abs(wx - tx) < 15 && wy > ty - 26 && wy < ty + 14) return void doAction(a); } }
      walkTo({ x: wx, y: wy }, null);
    });
    $('[data-prompt]').addEventListener('pointerdown', e => e.stopPropagation());
    mini.style.pointerEvents = 'auto';
    { let lp = null, fired = false; // segurar o mapinha por 1 segundo abre a caixa de código (para quem está no celular)
      mini.addEventListener('pointerdown', () => { fired = false; clearTimeout(lp); lp = setTimeout(() => { fired = true; if (!modal) openCodeBox(); }, 1000); });
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) mini.addEventListener(ev, () => clearTimeout(lp));
      mini.addEventListener('click', () => { if (fired) { fired = false; return; } if (!modal) openMap(); }); }

    /* ───── modo 3D: digite pingo3d (e pingo2d para voltar) ───── */
    const CODES = ['pingo3d', 'pingo2d'];
    function codeFlush() { clearTimeout(codeP); codeP = null; if (codeBuf === 'p') { codeBuf = ''; if (r3) toast('A foto só funciona no modo 2D (digite pingo2d).'); else X.key({ code: 'KeyP', repeat: false }); } else codeBuf = ''; }
    function codeKey(e) { // as letras do código são teclas do jogo também (P = foto, D = andar…): só as engole quando já formam o começo do código
      const ch = e.key && e.key.length === 1 ? e.key.toLowerCase() : ''; if (!ch) return false;
      const t = performance.now(); if (t - codeT > 1500) codeBuf = ''; codeT = t;
      if (e.repeat) return codeBuf.length > 1;
      const next = codeBuf + ch;
      if (CODES.some(c => c.startsWith(next))) {
        clearTimeout(codeP); codeBuf = next; e.preventDefault();
        if (next === 'p') { codeP = setTimeout(() => { if (codeBuf === 'p') codeFlush(); }, 420); return true; }
        if (CODES.includes(next)) { codeBuf = ''; codeRun(next); }
        return true;
      }
      if (codeBuf === 'p') codeFlush();
      codeBuf = ''; if (ch === 'p') return codeKey(e);
      return false;
    }
    const codeRun = w => { if (w === 'pingo3d') { if (r3) toast('Você já está no 3D! Digite pingo2d para voltar.'); else enable3D(); } else disable3D(); };
    function openCodeBox() {
      modalOpen(`<h3>Código secreto</h3><p class="muted">Digite um código e confirme.</p><div class="w-row"><input data-code maxlength="12" autocomplete="off" autocapitalize="none" spellcheck="false" style="flex:1;min-width:0;padding:10px;font:inherit;border-radius:8px;border:2px solid #171433"><button class="btn" data-codego>OK</button></div><div class="w-row"><button class="btn" data-x2>Fechar</button></div>`, 'code');
      const m = $('[data-modal]'), inp = m.querySelector('[data-code]'), go = () => { const v = inp.value.trim().toLowerCase(); modalClose(); if (CODES.includes(v)) codeRun(v); else if (v) toast('Esse código não existe.', true); };
      inp.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') go(); }); m.querySelector('[data-codego]').addEventListener('click', go); m.querySelector('[data-x2]').addEventListener('click', modalClose); setTimeout(() => inp.focus(), 50);
    }
    async function enable3D(silent) {
      if (r3 || loading3d || closed) return; loading3d = true; if (!silent) toast('Carregando o mundo em 3D…');
      try {
        const m = await import('./pingo3d.mjs?v=20261127-casas'); if (closed) return;
        r3 = m.createScene3D({ root, world, fx: () => Perf.profile.fx });
        ov = document.createElement('canvas'); ov.className = 'w-cv w-ov'; ov.setAttribute('aria-label', 'Mundo em 3D. Use as setas ou W A S D para andar, arraste para girar a câmera.'); root.insertBefore(ov, cv.nextSibling); octx = ov.getContext('2d'); octx.imageSmoothingEnabled = false;
        r3.canvas.style.imageRendering = 'auto'; ov.style.touchAction = 'none'; cv.style.display = 'none'; root.classList.add('w-3d');
        root.addEventListener('pingo3d-lost', () => { if (r3) { toast('O 3D parou de funcionar neste aparelho; voltando ao 2D.', true); disable3D(); } });
        detach3d = r3.attach(ov, {
          down: () => { if (modal) return; sfx.unlock?.(); if (fmg) reeling = true; },
          tap: e => { if (modal || fmg) return; if (fish && fish.phase !== 'catch') return void doAction(nearAct); const pt = r3.pick(e.clientX, e.clientY); if (pt) walkTo(pt, null); },
        });
        try { localStorage.setItem('pingo-mundo-3d', '1'); } catch { /* sem armazenamento */ }
        resize(); if (!silent) toast('Modo 3D! Arraste para girar, role para aproximar. Digite pingo2d para voltar.'); else toast('Modo 3D ligado (digite pingo2d para voltar).');
      } catch (err) { console.warn('3D', err); try { r3?.dispose(); } catch { /* já caiu */ } r3 = null; ov?.remove(); ov = null; octx = null; cv.style.display = ''; root.classList.remove('w-3d'); toast('Seu aparelho não conseguiu abrir o 3D.', true); }
      finally { loading3d = false; }
    }
    function disable3D() {
      if (!r3) return toast('Você já está no modo 2D.');
      detach3d?.(); detach3d = null; r3.dispose(); r3 = null; ov?.remove(); ov = null; octx = null; cv.style.display = ''; root.classList.remove('w-3d');
      try { localStorage.removeItem('pingo-mundo-3d'); } catch { /* sem armazenamento */ } resize(); toast('Voltou ao modo 2D.');
    }
    const e3 = { hour: 12, clima: 'limpo', storm: null, ready: null, houses: [], players: [], chests: [], flags: [], fishers: [] };
    function draw3D(dt, now) {
      const cw = ovr.weather || weatherAt(Date.now() + clockOff);
      if (cw !== clima) { clima = cw; toast(cw === 'chuva' ? 'Começou a chover! Os peixes raros mordem mais.' : cw === 'neblina' ? 'A neblina chegou. Os peixes raros se aproximam.' : cw === 'nublado' ? 'O céu fechou um pouco.' : 'O tempo abriu.'); }
      refreshNpcs(); e3.npcNow = npcNow; e3.aniNow = aniNow; e3.hour = hourNow(); e3.clima = clima; e3.storm = ovr.weather ? ovr.storm : null; e3.ready = ready; e3.houses = houses; e3.chests = daily.chests;
      const L = e3.players; L.length = 0; e3.flags.length = 0; e3.fishers.length = 0;
      const mk = (p, id, isMe, name) => {
        const base = lookOf(p), em = emotes.get(isMe ? (me ?? 0) : id), act = em && now - em.t0 < 2.4 ? EMO[em.kind] : null, dance = em && em.kind === 'dancar' && act;
        return { id: isMe ? 'me' : id, x: p.x, y: p.y, f: p.f || 1, moving: p.moving || !!dance, phase: dance ? now * 9 : p.phase, look: act ? { ...base, eyesState: act.e, mouthState: act.m } : base, mood: act?.mood || 'calm', emo: act ? em : null, name: name || '', isMe };
      };
      for (const [id, o] of others) { L.push(mk(o, id, false, o.name)); if (o.fx && o.fx.phase !== 'catch') e3.fishers.push({ id, x: o.x, y: o.y, fx: o.fx, dir: o.f || 1 }); }
      L.push(mk({ ...P, name: self?.name || '', look: self?.look }, 'me', true, self?.name));
      if (fish && fish.phase !== 'catch') e3.fishers.push({ id: 'me', x: P.x, y: P.y, fx: fish, dir: P.f });
      { const s = world.race.start; e3.flags.push({ x: s.x, y: s.y, col: '#e8505b' }); }
      if (race) race.cps.forEach((c, i) => { if (i >= race.next) e3.flags.push({ x: c.x, y: c.y, col: i === race.next ? '#ffe36e' : '#8be9ff' }); });
      try { r3.render(dt, now, e3, P); err3 = 0; } catch (err) { console.warn('3D', err); if (++err3 > 8) { toast('O 3D deu problema; voltando ao 2D.', true); disable3D(); return; } }
      // por cima do 3D: nomes, balões de emoção, números que sobem e poeira, em pixel art
      const c = octx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, VW, VH);
      for (const p of L) {
        const s = r3.project(p.x, p.y, 2.0 + (p.hop3 || 0), VW, VH); if (!s.vis || Math.hypot(p.x - P.x, p.y - P.y) > 640) continue;
        label(c, (p.name || '').slice(0, 14), s.x, s.y - 5, p.isMe ? '#ffe36e' : '#ffffff');
        if (p.emo) bubble(c, p.emo.kind, s.x + 8, s.y - 8, now - p.emo.t0);
      }
      const tn = performance.now() / 1000;
      for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i], a = tn - p.t0; if (a >= p.life) { parts.splice(i, 1); continue; } const lift = Math.max(0, -(p.vy * a + p.g * a * a / 2) / 16) + .08, s = r3.project(p.x + p.vx * a, p.y, lift, VW, VH); if (!s.vis) continue; c.globalAlpha = 1 - (a / p.life) * (a / p.life); c.fillStyle = p.col; c.fillRect(Math.round(s.x), Math.round(s.y), Math.max(1, p.w), Math.max(1, p.h)); } c.globalAlpha = 1;
      for (let i = floaters.length - 1; i >= 0; i--) { const f = floaters[i], a = (performance.now() - f.t0) / 1300; if (a >= 1) { floaters.splice(i, 1); continue; } const s = r3.project(f.x, f.y + 30, 1.9, VW, VH); if (!s.vis) continue; c.globalAlpha = 1 - a * a; label(c, f.text, s.x, s.y - a * 22, f.col); c.globalAlpha = 1; }
    }

    /* ───── tamanho ───── */
    function resize() {
      const w = Math.max(2, root.clientWidth), h = Math.max(2, root.clientHeight), S = Perf.profile.view;
      if (w >= h) { VH = S; VW = clamp(Math.ceil(S * w / h), 200, 480); } else { VW = S; VH = clamp(Math.ceil(S * h / w), 200, 480); }
      if (cv.width !== VW || cv.height !== VH) { cv.width = VW; cv.height = VH; ctx.imageSmoothingEnabled = false; }
      if (r3) { const fxq = Perf.profile.fx; r3.resize(w, h, fxq >= .8 ? Math.min(window.devicePixelRatio || 1, 1.75) : fxq >= .4 ? 1 : .75); if (ov && (ov.width !== VW || ov.height !== VH)) { ov.width = VW; ov.height = VH; octx.imageSmoothingEnabled = false; } }
    }
    new ResizeObserver(resize).observe(root);

    /* ───── movimento ───── */
    function step(dt, now) {
      let vx = 0, vy = 0;
      if (held.size) { vx = (held.has('r') ? 1 : 0) - (held.has('l') ? 1 : 0); vy = (held.has('d') ? 1 : 0) - (held.has('u') ? 1 : 0); }
      if (!vx && !vy && (joy.x || joy.y)) { vx = joy.x; vy = joy.y; }
      if (r3 && (vx || vy)) { const [fx, fz] = r3.fwd(), a = -vy, b = vx; vx = fx * a - fz * b; vy = fz * a + fx * b; } // no 3D, "para cima" é para onde a câmera olha
      if (!vx && !vy && path?.length) {
        const t = path[0], dx = t.x - P.x, dy = t.y - P.y, d = Math.hypot(dx, dy);
        if (d < 3) { path.shift(); if (!path.length) { path = null; } } else { vx = dx / d; vy = dy / d; }
      }
      const riding = !!CITY.S().veh.eq && CITY.vehDef(CITY.S().veh.eq)?.kind === 'ride';
      if (riding) { const tm = Math.hypot(vx, vy), tx = tm ? vx / Math.max(1, tm) : 0, ty = tm ? vy / Math.max(1, tm) : 0, a = Math.min(1, dt * (tm ? 2.6 : 1.3)); P.tilt = (P.tilt || 0) * .9 + ((P.rv?.x || 0) * .07 - (tx - (P.rv?.x || 0)) * .06) * .1; P.rv = { x: (P.rv?.x || 0) + (tx - (P.rv?.x || 0)) * a, y: (P.rv?.y || 0) + (ty - (P.rv?.y || 0)) * a }; vx = P.rv.x; vy = P.rv.y; P.spd = Math.hypot(vx, vy); if (P.spd < .04) { vx = vy = 0; P.rv = { x: 0, y: 0 }; P.spd = 0; } } else { P.rv = null; P.tilt = 0; P.spd = 0; }
      const m = Math.hypot(vx, vy);
      if (m > 0) {
        const k = Math.min(1, m) / m * SPEED * speedMul() * dt * (fish && fish.phase !== 'catch' ? 0 : 1) * (admFrozen > Date.now() + clockOff ? 0 : 1), nx = P.x + vx * k, ny = P.y + vy * k;
        if (walkable(nx, ny)) { P.x = nx; P.y = ny; } else if (walkable(nx, P.y)) P.x = nx; else if (walkable(P.x, ny)) P.y = ny; else if (path) path = null;
        if (Math.abs(vx) > .1) P.f = vx > 0 ? 1 : -1;
        P.moving = true; P.phase += dt * 11;
      } else P.moving = false;
      if (P.moving && now - dustAt > 110) { dustAt = now; dust(P.x, P.y, P.f, false); if (buffLeft('veloz') > 0) speedLines(P.x, P.y, P.f); }
      P.x = clamp(P.x, 8, MW * TS - 8); P.y = clamp(P.y, 8, MH * TS - 8);
      if (!P.moving && want && !path) { const a = want; want = null; doAction(a); }
      // manda a posição ~10 vezes por segundo, só se mudou
      if (socket?.connected && now - sendAt > 100) { const s = `${Math.round(P.x)},${Math.round(P.y)},${P.f}`; if (s !== lastSent) { lastSent = s; socket.volatile.emit('pos', { x: Math.round(P.x), y: Math.round(P.y), f: P.f }); } sendAt = now; }
      for (const o of others.values()) { const dx = o.tx - o.x, dy = o.ty - o.y, d = Math.hypot(dx, dy); o.moving = d > .6; o.spd = (o.spd || 0) + ((o.moving ? 1 : 0) - (o.spd || 0)) * Math.min(1, dt * 5); o.tilt = (o.tilt || 0) * .9 + Math.max(-1, Math.min(1, dx * .1)) * .007; if (d > 80) { o.x = o.tx; o.y = o.ty; } else { const k = Math.min(1, dt * 11); o.x += dx * k; o.y += dy * k; } if (o.moving) o.phase += dt * 11; if (o.moving && now - (o.dustAt || 0) > 140 && Math.abs(o.x - P.x) < 260 && Math.abs(o.y - P.y) < 200) { o.dustAt = now; dust(o.x, o.y, o.f || 1, false); } if (o.fx?.phase === 'fight' && Math.random() < .1) splash(o.fx.bx, o.fx.by, 2); }
    }

    /* ───── desenho ───── */
    const label = (c, text, x, y, col = '#fff') => { drawTextCentered(c, String(text).slice(0, 16), Math.round(x), Math.round(y), col); };
    const BUB = { feliz: ['♥'], coracao: ['♥'], risada: ['HA!'], sono: ['ZZ'], bravo: ['#!'], pensando: ['…'], surpreso: ['!'], ola: ['OI!'], dancar: ['♪'], chorar: ['BUA'], festa: ['★'], fome: ['NHAM'] };
    const bubble = (c, kind, x, y, age) => {
      const g = (BUB[kind] || [''])[0]; if (!g) return; const rise = Math.min(1, age * 4) * 5; c.globalAlpha = age > 2 ? Math.max(0, 1 - (age - 2) / .4) : 1;
      const w = textWidth(g) + 6, bx = Math.round(x), by = Math.round(y - rise);
      c.fillStyle = '#171433'; c.fillRect(bx - 1, by - 12, w + 2, 11); c.fillRect(bx + 2, by - 1, 3, 3);
      c.fillStyle = '#f6f4ff'; c.fillRect(bx, by - 11, w, 9); c.fillRect(bx + 3, by - 2, 1, 3);
      const col = kind === 'coracao' || kind === 'feliz' ? '#e8505b' : kind === 'festa' ? '#e8a82a' : '#2a2f55';
      drawText(c, g, bx + 3, by - 9, col, { shadow: false }); c.globalAlpha = 1;
    };
    const EMO = { feliz: { e: 'happy', m: 'smile', mood: 'joy' }, coracao: { e: 'love', m: 'smile', mood: 'joy' }, risada: { e: 'happy', m: 'open', mood: 'joy' }, sono: { mood: 'sleep' }, bravo: { mood: 'hungry', m: 'frown' }, pensando: { m: 'tiny' }, surpreso: { e: 'wide', m: 'open' }, ola: { e: 'happy', m: 'smile', mood: 'joy' }, dancar: { e: 'happy', m: 'smile', mood: 'joy' }, chorar: { mood: 'sad', m: 'frown' }, festa: { e: 'happy', m: 'open', mood: 'joy' }, fome: { mood: 'hungry', m: 'frown' } };
    const lookCache = new Map();
    function lookOf(p) { const room = p.look?.room || {}, k = JSON.stringify(room); let l = lookCache.get(k); if (!l) { l = lookFromRoom(room); lookCache.set(k, l); if (lookCache.size > 60) lookCache.delete(lookCache.keys().next().value); } return l; }
    function drawPlayer(c, p, id, isMe, now) {
      const base = lookOf(p), em = emotes.get(id), act = em && now - em.t0 < 2.4 ? EMO[em.kind] : null, dance = em && em.kind === 'dancar' && act;
      const look = act ? { ...base, eyesState: act.e, mouthState: act.m } : base;
      const phase = dance ? now * 9 : p.phase;
      const pool = CITY.swimAt(houses, p.x, p.y), vid = isMe ? CITY.S().veh.eq : p.veh;
      const dp = (dy, still) => drawPixelPingo(c, p.x, p.y + dy, look, { f: p.f || 1, moving: still ? false : p.moving || !!dance, phase: still ? 0 : phase, mood: act?.mood || 'calm', t: now, seed: id });
      if (pool) { CITY.drawSwim(c, p.x, p.y, now, false); dp(3); CITY.drawSwim(c, p.x, p.y, now, true); } else if (vid) CITY.drawRider(c, p, vid, dp, now); else dp(0);
      label(c, (p.name || '').slice(0, 14), p.x, p.y - 46, isMe ? '#ffe36e' : '#ffffff');
      if (act) bubble(c, em.kind, p.x + 8, p.y - 48, now - em.t0);
      const fx = isMe ? fish : p.fx; if (fx) drawFishFx(c, fx, p.x, p.y, p.f || 1, now);
    }
    let statTick = -1, findAt = 0; const drawBuf = [];
    function frame(ts) {
      if (closed) return; raf = requestAnimationFrame(frame); if (document.hidden) { lastTs = 0; return; }
      const iv = 1000 / Perf.profile.fps; if (lastTs && ts - lastTs < iv - 1.5) return; Perf.tick(ts, iv);
      const dt = Math.min(.1, lastTs ? (ts - lastTs) / 1000 : .016), now = ts / 1000; lastTs = ts; refreshAnimals(dt);
      if (!col) { ctx.fillStyle = '#1c2150'; ctx.fillRect(0, 0, VW, VH); drawTextCentered(ctx, 'ENTRANDO NO MUNDO', VW / 2, VH / 2, '#fff'); return; }
      if (!modal) step(dt, ts); else P.moving = false; X.tick(dt, now);
      if (fmg && !modal) { const res = fishStep(fmg, reeling, dt); paintFm(); if (res) finishMini(res); }
      if (fish?.phase === 'fight' && Math.random() < .2) splash(fish.bx, fish.by, 2);
      if (fish?.phase === 'bite' && now - fish.bite > 1.8 + .2) { fish = null; paintFish(); toast('O peixe escapou… puxe mais rápido na próxima!', true); }
      camX = Math.round(clamp(P.x - VW / 2, 0, MW * TS - VW)); camY = Math.round(clamp(P.y - VH / 2, 0, MH * TS - VH));
      ctx.setTransform(1, 0, 0, 1, 0, 0); stream();
      if (r3) draw3D(dt, now); else {
      // chão
      for (let cy = Math.floor(camY / 256); cy <= Math.floor((camY + VH) / 256); cy++) for (let cx = Math.floor(camX / 256); cx <= Math.floor((camX + VW) / 256); cx++) if (cx >= 0 && cy >= 0 && cx < MW / 16 && cy < MH / 16) ctx.drawImage(chunk(world, cx, cy), cx * 256 - camX, cy * 256 - camY);
      ctx.translate(-camX, -camY); X.ground(ctx, now); CITY.ground(ctx, now, camX, camY, VW, VH);
      // objetos e gente, do fundo para a frente
      const list = [], vis = (x, y, m = 64) => x > camX - m && x < camX + VW + m && y > camY - m && y < camY + VH + m + 40;
      const nowMs = Date.now();
      for (const n of world.nodesIn(Math.floor(camX / TS) - 4, Math.floor(camY / TS) - 3, Math.ceil((camX + VW) / TS) + 4, Math.ceil((camY + VH) / TS) + 4, (drawBuf.length = 0, drawBuf))) { const x = (n.x + .5) * TS, y = (n.y + 1) * TS; if (vis(x, y)) list.push({ y, fn: () => { drawNode(ctx, n, n.type === 'pesca' || (ready.get(n.id) || 0) <= nowMs, now); if (brkUi && brkUi.id === n.id) drawBreak(ctx, n); } }); }
      for (const c of world.chests) { const y = (c.y + 1) * TS; if (vis(c.x * TS, y)) list.push({ y, fn: () => drawChest(ctx, c.x, c.y, daily.chests.includes(c.id)) }); }
      for (const [id, st] of aniNow) { if (!vis(st.x * TS, (st.y + 1) * TS)) continue; const def = ANI[ANI_SPAWNS[id].sp]; list.push({ y: (st.y + 1) * TS, fn: () => { drawAnimal(ctx, def, st, now, id); if (FOE[def.id]) drawFoeBar(ctx, id, st, def, now); } }); }
      for (let i = slashes.length - 1; i >= 0; i--) { const sl = slashes[i], age = now - sl.t0; if (age > .26) { slashes.splice(i, 1); continue; } list.push({ y: sl.y + 40, fn: () => drawSlash(ctx, sl, age) }); }
      for (let i = aniReacts.length - 1; i >= 0; i--) { const q = aniReacts[i], age = now - q.t0; if (age > 1.5) { aniReacts.splice(i, 1); continue; } list.push({ y: q.y + 40, fn: () => drawReact(ctx, q.x, q.y, q.kind, age) }); }
      refreshNpcs(); for (const n of NPCS) { const st = npcNow.get(n.id); if (!st || st.hidden) continue; const y = (st.y + 1) * TS; if (vis(st.x * TS, y)) list.push({ y, fn: () => { drawNpc(ctx, { ...n, x: st.x, y: st.y }, now, st); if (Math.hypot(P.x - (st.x + .5) * TS, P.y - (st.y + .5) * TS) < 120) label(ctx, n.name, st.x * TS + 8, st.y * TS - 36, '#ffe36e'); } }); }
      { const s = world.race.start; list.push({ y: (s.y + 1) * TS, fn: () => drawFlag(ctx, s.x, s.y, '#e8505b', now) }); }
      if (race) race.cps.forEach((c, i) => { if (i >= race.next) list.push({ y: (c.y + 1) * TS, fn: () => drawFlag(ctx, c.x, c.y, i === race.next ? '#ffe36e' : '#8be9ff', now) }); });
      const hs = [];
      BEDS.forEach((bd, i) => { if (vis((bd.x + 1) * TS, (bd.y + 1) * TS, 40)) list.push({ y: (bd.y + 2) * TS - 2, fn: () => drawBed(ctx, bd, bedInfo(i), now) }); });
      for (const h of houses) { const s = houseSprite(h.plot, h.level, h.facade, h.name); if (vis(s.ox + (s.cv.width >> 1), s.base, (s.cv.width >> 1) + 64)) { hs.push(s); list.push({ y: s.base, fn: () => ctx.drawImage(s.cv, s.ox, s.oy) }); } }
      tallInView(camX, camY, VW, VH, list); if (Perf.profile.fx >= .4) waterFx(ctx, world, camX, camY, VW, VH, now);
      for (const [id, o] of others) if (vis(o.x, o.y)) { list.push({ y: o.y, fn: () => { drawPlayer(ctx, o, id, false, now); drawAct(ctx, o, now); } }); if (o.pets?.length) petFx(list, id, o.pets, o.x, o.y, o.f || 1, now); }
      list.push({ y: P.y, fn: () => { drawPlayer(ctx, { ...P, name: self?.name || '', look: self?.look }, me ?? 0, true, now); drawHeld(ctx, now); } });
      petFx(list, 'me', equipped(), P.x, P.y, P.f || 1, now);
      X.entities(list, vis, now); CITY.entities(list, vis, now, houses); Z.entities(list, vis, now); list.sort((a, b) => a.y - b.y); for (const it of list) it.fn(ctx); X.above(ctx, now);
      { const tn = performance.now() / 1000; for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i], a = tn - p.t0; if (a >= p.life) { parts.splice(i, 1); continue; } ctx.globalAlpha = 1 - (a / p.life) * (a / p.life); ctx.fillStyle = p.col; ctx.fillRect(Math.round(p.x + p.vx * a), Math.round(p.y + p.vy * a + p.g * a * a / 2), p.w, p.h); } ctx.globalAlpha = 1; }
      { const T0 = timeInfo(hourNow()); if (Perf.profile.fx >= .4) for (const s of hs) houseFx(ctx, s, 1 - T0.day, now); }
      // números que sobem (+3 Lenha)
      for (let i = floaters.length - 1; i >= 0; i--) { const f = floaters[i], a = (performance.now() - f.t0) / 1300; if (a >= 1) { floaters.splice(i, 1); continue; } ctx.globalAlpha = 1 - a * a; label(ctx, f.text, f.x, f.y - a * 18, f.col); ctx.globalAlpha = 1; }
      // luz: de noite escurece e esfria
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const T2 = timeInfo(hourNow()), outdoors = Z.layer() === 'surface' || Z.layer() === 'sea', night = outdoors ? 1 - T2.day : 0; if (outdoors) X.night(ctx, night * (1 - (pbo().luz || 0)), now); // cavernas e salas têm luz própria
      { // clima: igual para todos, muda a cada 45 minutos
        const cw = ovr.weather || weatherAt(Date.now() + clockOff); if (cw !== clima) { clima = cw; toast(cw === 'chuva' ? 'Começou a chover! Os peixes raros mordem mais.' : cw === 'neblina' ? 'A neblina chegou. Os peixes raros se aproximam.' : cw === 'nublado' ? 'O céu fechou um pouco.' : 'O tempo abriu.'); }
        if (clima !== 'limpo' && outdoors) { // um retângulo de cor é barato em qualquer aparelho; só as gotas dependem do desempenho
          ctx.fillStyle = clima === 'chuva' ? 'rgba(20,32,80,.2)' : clima === 'neblina' ? 'rgba(225,232,246,.28)' : 'rgba(30,40,90,.1)'; ctx.fillRect(0, 0, VW, VH);
          if (clima === 'chuva' && Perf.profile.fx >= .4) { ctx.fillStyle = 'rgba(200,230,255,.7)'; const N = Perf.profile.fx >= .8 ? 64 : 34; for (let i = 0; i < N; i++) ctx.fillRect(((i * 137.5 + now * 36) % VW) | 0, ((i * 61.3 + now * 290 + (i % 5) * 40) % VH) | 0, 1, 5); }
        }
      }
      Z.over(ctx, now, night, camX, camY, VW, VH, Perf.profile.fx); X.over(ctx, now); }
      // o que dá para fazer aqui
      if (!modal && !fmg && now - findAt > (Perf.profile.fx < .7 ? .16 : .08)) { findAt = now; /* procurar o que dá para fazer não precisa ser a cada quadro */ const a = findAction(); const key = a ? a.kind + (a.node?.id ?? a.chest?.id ?? a.npc?.id ?? (a.ani ? 'a' + a.ani.id : undefined) ?? a.house?.id ?? (a.prop ? a.prop.x + ',' + a.prop.y : '') + (a.kind === 'cast' || a.kind === 'gather' || a.kind === 'foe' ? a.label : '')) : ''; if (key !== (nearAct?._k || '')) { nearAct = a ? { ...a, _k: key } : null; const pr = $('[data-prompt]'); pr.hidden = !nearAct || (!!fish && fish.phase !== 'catch') || !!fmg; if (nearAct) pr.textContent = (matchMedia('(pointer: coarse)').matches ? '' : 'E · ') + nearAct.label; } }
      if (race && ((now * 4) | 0) % 2 === 0) paintRace(); if (((now * 4) | 0) % 2 === 0) drawMini(ts); if ((now | 0) !== statTick) { statTick = now | 0; paintStats(); }
    }

    function close(result) {
      if (closed) return; closed = true; detach3d?.(); r3?.dispose(); X.destroy(); Z.destroy(); F.destroy(); adminUi?.destroy?.(); offPerf(); cancelAnimationFrame(raf); closeSocket();
      removeEventListener('keydown', keyDn); removeEventListener('keyup', keyUp); removeEventListener('blur', keyOff); removeEventListener('pointerup', relRel); removeEventListener('pointercancel', relRel);
      root.remove(); hooks.onClose?.(result); resolve(result || null);
    }
    const X = createExtras({ root, $, P, TS, MW, T, world, REGIONS, regionIdx, toast, float, sfx, esc, timeInfo, walkable, modalOpen, modalClose, textWidth, drawText, getClima: () => clima, hour: () => ovr.hour, storm: () => (ovr.weather ? ovr.storm : null), season: () => ({ verao: 'Verão', outono: 'Outono', inverno: 'Inverno', primavera: 'Primavera' })[ovr.season] || null, cam: () => ({ x: camX, y: camY, w: VW, h: VH }), fx: () => Perf.profile.fx, busy: () => !!(modal || fmg || fish), send: d => { if (!socket) return false; socket.emit('fx', d); return true; } });
    X.setOthers(others);
    const CITY = createCity({ TS, RW, RH, emit, toast, float, sfx, esc, modalOpen, modalClose, itemImg, afterGain, getInv: () => inv, getProf: () => prof, now: () => Date.now() + clockOff, P, MONEY, PRICE, ITEMS, WM, label, me: () => me, modalIs: n => modal === n, setOtherVeh: (id, v) => { const o = others.get(id); if (o) o.veh = v; }, world, night: () => 1 - timeInfo(hourNow()).day });
    const Z = createX7({ root, $, P, TS, world, WM, CITY, toast, float, sfx, esc, modalOpen, modalClose, emit, itemImg, label, afterGain, getInv: () => inv, getProf: () => prof, me: () => me, seenReg, myHome: () => { const h = myHouse(); if (!h || h.plot == null) return null; const b = houseBody(h.plot, h.level); return { x: b.door.x, y: b.door.y }; }, aniNow, others: () => others, hourNow, timeInfo, openBench: () => openBench(), touchFoe: (a, st, def, sp) => touchFoe(a, st, def, sp), setPos: (x, y) => { P.x = x; P.y = y; path = null; want = null; held.clear(); lastSent = ''; lastTile = ''; stream(); } });
    const F = createAdmFx({ root, esc, toast, modalOpen, X });
    function bootAdmin() { if (adminUi) return; adminUi = {}; import('./adminpanel.mjs?v=20261125-adm').then(m => { if (closed) { adminUi = null; return; } adminUi = m.createAdminPanel({ root, esc, toast, socket: () => socket }); }).catch(() => { adminUi = null; }); }
    const offPerf = Perf.on(resize); Perf.setLabel('mundo');
    resize(); paintInv(); connect(); raf = requestAnimationFrame(frame);
    try { if (localStorage.getItem('pingo-mundo-3d') === '1') setTimeout(() => enable3D(true), 500); } catch { /* sem armazenamento */ }
    { let seen = false; try { seen = !!localStorage.getItem('pingo-mundo-guia'); } catch { /* sem armazenamento */ } if (!seen) setTimeout(() => { if (!closed && !modal) openGuide(); }, 900); }
    window.__mundo = { x6: X, z7: Z, get qs() { return qs; }, openDoor, get wall() { return wall; }, get perf() { return Perf.profile; }, lakes, lakeAt, get clima() { return clima; }, openBottleFound, get bottles() { return bottles; }, get fish() { return fish; }, get fmg() { return fmg; }, get parts() { return parts; }, get P() { return P; }, others, ready, get inv() { return inv; }, get houses() { return houses; }, get q() { return q; }, doAction, findAction, get nearAct() { return nearAct; }, held, walkTo, get path() { return path; }, get race() { return race; }, world, get r3() { return r3; }, enable3D, disable3D };
  });
}
