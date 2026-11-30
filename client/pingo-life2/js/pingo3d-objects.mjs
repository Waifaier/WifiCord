// Mundo do Pingo 3D — tudo o que fica em cima do chão: árvores, pedras, casas, barracas, recursos para coletar, baús.
// Cada pedaço do mapa (32×32) vira uma malha só; os recursos (que somem e voltam) são desenhados com "instâncias".
import { THREE, GB, hash, noise2 } from './pingo3d-geo.mjs?v=20261127-casas';
import * as M from './pingo3d-models.mjs?v=20261127-casas';
import { PLOTS, houseBody, PAL, MW, MH, REGIONS, regionIdx, T } from '../shared/world.mjs?v=20261213-veiculo2';


// bichos em 3D: uma malha por espécie (blocos coloridos), de frente para +z
const aniCache = new Map();
export function animalGeo(def) {
  if (aniCache.has(def.id)) return aniCache.get(def.id);
  const b = new GB(), z = def.sz || 1, c = def.col, a = def.acc, D = '#171433';
  if (def.sh === 'quad') {
    b.box(.34 * z, .26 * z, .56 * z, 0, .34 * z, 0, c); b.box(.26 * z, .24 * z, .26 * z, 0, .46 * z, .34 * z, c); b.box(.04, .04, .04, -.07 * z, .5 * z, .47 * z, D); b.box(.04, .04, .04, .07 * z, .5 * z, .47 * z, D);
    for (const [lx, lz] of [[-.1, -.2], [.1, -.2], [-.1, .2], [.1, .2]]) b.box(.07 * z, .22 * z, .07 * z, lx * z, .11 * z, lz * z, D);
    if (def.ears) { b.box(.06 * z, (def.ears === 1 ? .1 : .18) * z, .06 * z, -.09 * z, .64 * z, .3 * z, c); b.box(.06 * z, (def.ears === 1 ? .1 : .18) * z, .06 * z, .09 * z, .64 * z, .3 * z, c); }
    if (def.horns) { b.box(.04, .12 * z, .04, -.08 * z, .66 * z, .3 * z, a); b.box(.04, .12 * z, .04, .08 * z, .66 * z, .3 * z, a); }
    if (def.tail) b.box(.08 * z, .08 * z, .26 * z, 0, .38 * z, -.4 * z, a); if (def.hump) b.box(.22 * z, .16 * z, .24 * z, 0, .56 * z, 0, a); if (def.wool) b.box(.4 * z, .3 * z, .6 * z, 0, .36 * z, 0, '#ffffff'); if (def.spots) { b.box(.36 * z, .08, .14 * z, 0, .48 * z, .05, a); }
  } else if (def.sh === 'bird') {
    b.octa(.14 * z, .12 * z, .2 * z, 0, .28 * z, 0, c); b.octa(.1 * z, .1 * z, .1 * z, 0, .42 * z, .14 * z, c); b.box(.05, .04, .1 * z, 0, .4 * z, .27 * z, a === c ? '#ffb13b' : a); b.box(.02, .13, .02, -.04, .08, 0, '#ffb13b'); b.box(.02, .13, .02, .04, .08, 0, '#ffb13b'); b.box(.03, .03, .03, .06 * z, .45 * z, .2 * z, D); b.box(.03, .03, .03, -.06 * z, .45 * z, .2 * z, D); b.box(.04, .1 * z, .22 * z, .15 * z, .3 * z, 0, a); b.box(.04, .1 * z, .22 * z, -.15 * z, .3 * z, 0, a);
  } else if (def.sh === 'bug' || def.sh === 'bat') {
    b.box(.06, .06, .12, 0, .15, 0, c); b.box(.2, .02, .12, .13, .2, 0, a); b.box(.2, .02, .12, -.13, .2, 0, a);
  } else if (def.sh === 'bug8') {
    b.octa(.12, .08, .14, 0, .14, 0, c); b.box(.04, .04, .04, .04, .18, .13, a); b.box(.04, .04, .04, -.04, .18, .13, a); for (const sx of [-1, 1]) for (const lz of [-.08, -.02, .04, .1]) b.box(.2, .02, .02, sx * .15, .1, lz, D);
  } else if (def.sh === 'crab') {
    b.box(.26 * z, .1 * z, .18 * z, 0, .1, 0, c); b.box(.1, .1, .1, -.18, .17, .1, a); b.box(.1, .1, .1, .18, .17, .1, a); b.box(.02, .08, .02, -.05, .2, .1, '#fff'); b.box(.02, .08, .02, .05, .2, .1, '#fff'); if (def.id === 'escorpiao') b.box(.05, .22, .05, 0, .26, -.18, a);
  } else if (def.sh === 'snake') {
    for (let i = 0; i < 6; i++) b.box(.1 * z, .1 * z, .12 * z, Math.sin(i * .9) * .06, .06 * z, -.3 + i * .1, i % 2 ? a : c); b.box(.13 * z, .11 * z, .14 * z, 0, .07 * z, .34, c);
  } else if (def.sh === 'shell') {
    b.octa(.2 * z, .12 * z, .22 * z, 0, .14 * z, 0, c); b.octa(.12 * z, .04, .14 * z, 0, .24 * z, 0, a); b.box(.1, .1, .1, 0, .1, .26 * z, c); b.box(.05, .06, .05, -.14, .04, .12, c); b.box(.05, .06, .05, .14, .04, .12, c);
  }
  const g = b.build(); aniCache.set(def.id, g); return g;
}

export const objMat = new THREE.MeshLambertMaterial({ vertexColors: true });
export const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
const CH = 32;

// bancos, vasos, lampiões… espalhados no mapa (os mesmos do jogo em 2D)
const DECOR = [];
for (const [x, y] of [[57, 59], [69, 59], [56, 62], [70, 62]]) DECOR.push({ k: 'bench', x, y });
for (const [x, y] of [[49, 50], [76, 50], [49, 63], [76, 63], [60, 52], [65, 52]]) DECOR.push({ k: 'pot', x, y });
for (const [x, y] of [[59, 33], [64, 33], [59, 43], [64, 43], [59, 69], [64, 69], [59, 79], [64, 79], [48, 47], [77, 47], [109, 40], [109, 60], [112, 70], [112, 50]]) DECOR.push({ k: 'lamp', x, y });
for (const [x, y] of [[61, 30], [65, 66], [33, 37], [108, 29], [48, 12]]) DECOR.push({ k: 'sign', x, y });
for (const [x, y] of [[55, 52], [73, 52]]) DECOR.push({ k: 'barrel', x, y });
for (const [x, y] of [[6, 30], [12, 52], [18, 74], [24, 40]]) DECOR.push({ k: 'log', x, y });

// copia um modelo pronto (em outro GB) para uma posição, girando e mudando o tamanho
export function append(dst, src, x, y, z, ry = 0, s = 1) {
  const c = Math.cos(ry), sn = Math.sin(ry), p = src.pos, n = src.nor;
  for (let i = 0; i < p.length; i += 3) {
    const px = p[i] * s, py = p[i + 1] * s, pz = p[i + 2] * s;
    dst.pos.push(px * c + pz * sn + x, py + y, -px * sn + pz * c + z);
    dst.nor.push(n[i] * c + n[i + 2] * sn, n[i + 1], -n[i] * sn + n[i + 2] * c);
  }
  for (const v of src.col) dst.col.push(v);
}
function place(dst, glow, fn, x, y, z, ry = 0, s = 1) { const t = new GB(), tg = new GB(); fn(t, tg); append(dst, t, x, y, z, ry, s); if (glow && tg.pos.length) append(glow, tg, x, y, z, ry, s); }

const TREE_OF = (kind, h) => kind === 'palm' ? 'palm' : kind === 'cactus' ? 'cactus' : kind === 'snow' ? 's' : kind === 'swamp' ? 'swamp' : kind === 'autumn' ? (h < .5 ? 'a' : 'f') : kind === 'dark' ? (h < .62 ? 'p' : 'r') : (h < .62 ? 'r' : h < .82 ? 'p' : 'f');
const CLIFF = { 0: ['#8a90a6', '#aab0c2'], 3: ['#7a8478', '#9aa690'], 4: ['#cfa86a', '#e6c68a'], 5: ['#b8c6de', '#f1f6ff'], 7: ['#848ba2', '#a9b0c6'], 8: ['#a39674', '#c2b88e'], 1: ['#cdb88a', '#e6d3a4'] };
const FLOWERS = ['#ff8fb8', '#ffd54a', '#ffffff', '#b9a0ff', '#ff9a6b', '#8be9ff'];

export function createObjects(world, getTerrain, opts = {}) {
  const grassP = opts.lite ? .09 : .2;
  const g = world.g;
  const tileAt = (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH ? 0 : g[y * MW + x]);
  const tcol = new THREE.Color();

  /* ───── pedaço fixo ───── */
  function buildStatic(cx, cy) {
    const terrain = getTerrain(), gb = new GB(), glow = new GB(), x0 = cx * CH, y0 = cy * CH, reg = regionIdx(x0, y0), kind = REGIONS[reg]?.tree || 'v';
    const hy = (x, z) => terrain.heightAt(x, z);
    for (let y = y0; y < y0 + CH; y++) for (let x = x0; x < x0 + CH; x++) {
      const t = g[y * MW + x], h1 = hash(x, y, 11), h2 = hash(x, y, 12), h3 = hash(x, y, 13), px = x + .5 + (h2 - .5) * .3, pz = y + .5 + (h3 - .5) * .3;
      if (t === T.TR) { const k = TREE_OF(kind, h1); M.tree(gb, k, px, hy(px, pz) - .04, pz, .92 + h2 * .32, h3 * 6.28); }
      else if (t === T.R) M.rock(gb, px, hy(px, pz) - .05, pz, .95 + h2 * .4, reg === 4 ? 'sand' : reg === 5 ? 'snow' : reg === 7 ? 'dark' : '', h3 * 6);
      else if (t === T.C) { const base = hy(x + .5, y + .5); const cc = CLIFF[reg] || CLIFF[0]; M.cliffBlock(gb, x + .5, base - .45, y + .5, 1.45 + h1 * .55, tcol.set(cc[0]), x + y, cc[1]); }
      else if (t === T.F) {
        const base = hy(x + .5, y + .5); gb.box(.14, .95, .14, x + .5, base + .47, y + .5, '#b98450', { g: [.75, 1.05] }); gb.sph(.1, .06, .1, x + .5, base + .97, y + .5, '#d29c60', 5);
        if (tileAt(x + 1, y) === T.F) { gb.box(1, .09, .07, x + 1, base + .72, y + .5, '#d29c60'); gb.box(1, .09, .07, x + 1, base + .4, y + .5, '#c08a54'); }
        if (tileAt(x, y + 1) === T.F) { gb.box(.07, .09, 1, x + .5, base + .72, y + 1, '#d29c60'); gb.box(.07, .09, 1, x + .5, base + .4, y + 1, '#c08a54'); }
      } else if (t === T.B) {
        gb.box(1.02, .14, 1.02, x + .5, -.04, y + .5, ((x + y) & 1) ? '#b98450' : '#c18f58', { g: [.8, 1.05] });
        gb.box(1.0, .03, .04, x + .5, .04, y + .25, '#8a5d33'); gb.box(1.0, .03, .04, x + .5, .04, y + .75, '#8a5d33');
        for (const [dx, dz, nx, nz] of [[-1, 0, 0, 0], [1, 0, 0, 0], [0, -1, 0, 0], [0, 1, 0, 0]]) {
          if (tileAt(x + dx, y + dz) !== T.W) continue; void nx; void nz;
          const ex = x + .5 + dx * .46, ez = y + .5 + dz * .46;
          gb.box(.1, .7, .1, ex, -.3, ez, '#8a5d33', { g: [.5, 1] }); gb.box(dx ? .06 : 1, .07, dx ? 1 : .06, ex, .46, ez, '#d29c60');
        }
      } else if (t === T.G || t === T.D) {
        if (h1 < grassP && reg !== 4) { terrain.tileColor(x, y); const c = terrain.tileColor(x, y); tcol.setRGB(Math.min(1, c[0] * 1.18), Math.min(1, c[1] * 1.22), Math.min(1, c[2] * 1.1)); M.grassTuft(gb, px, hy(px, pz) - .02, pz, tcol.clone(), .8 + h2 * .6); }
        else if (h1 > .965 && (reg === 0 || reg === 3 || reg === 8 || reg === 1)) M.smallFlower(gb, px, hy(px, pz) - .02, pz, FLOWERS[(h2 * 6) | 0]);
      }
    }
    for (const p of world.props) {
      if (p.x < x0 || p.x >= x0 + CH || p.y < y0 || p.y >= y0 + CH) continue;
      const cxp = p.x + p.w / 2, czp = p.y + p.h / 2, base = hy(cxp, czp) - .02;
      if (p.k === 'fonte') place(gb, glow, g1 => M.fonte(g1), cxp, base, czp);
      else if (p.k === 'barraca') place(gb, glow, g1 => M.barraca(g1, p.shop), cxp, base, czp);
      else if (p.k === 'bancada') place(gb, glow, g1 => M.bancada(g1), cxp, base, czp);
      else if (p.k === 'fogao') place(gb, glow, (g1, gg) => M.fogao(g1, gg), cxp, base, czp);
      else if (p.k === 'placar') place(gb, glow, g1 => M.placar(g1), cxp, base, czp);
      else if (p.k === 'placa') place(gb, glow, g1 => M.placa(g1), cxp, base, czp);
      else if (p.k === 'caverna') place(gb, glow, g1 => M.caverna(g1), cxp, base - .1, czp);
    }
    for (const d of DECOR) {
      if (d.x < x0 || d.x >= x0 + CH || d.y < y0 || d.y >= y0 + CH) continue;
      const cxp = d.x + .5, czp = d.y + .5, base = hy(cxp, czp) - .02, f = { bench: M.bench, pot: M.pot, lamp: null, sign: M.signboard, barrel: M.barrel, log: M.logPile }[d.k];
      if (d.k === 'lamp') place(gb, glow, (g1, gg) => M.poste(g1, gg), cxp, base, czp); else place(gb, glow, g1 => f(g1), cxp, base, czp, hash(d.x, d.y, 3) * .5 - .25);
    }
    // postes ao lado das placas de região também ganham luz: já tratados acima. Monta as malhas:
    const out = [];
    if (gb.pos.length) { const m = new THREE.Mesh(gb.build(), objMat); m.castShadow = true; m.receiveShadow = true; m.matrixAutoUpdate = false; out.push(m); }
    if (glow.pos.length) { const m = new THREE.Mesh(glow.build(), glowMat); m.matrixAutoUpdate = false; m.renderOrder = 3; out.push(m); }
    return out;
  }

  /* ───── recursos que somem e voltam (instâncias) ───── */
  const geoOf = {}, inst = {}, CAP = 1400, buf = [], TALL = new Set(['arvore', 'macieira', 'carvalho', 'coqueiro', 'cacto', 'pedra', 'cristal', 'ferro', 'cobre', 'carvao', 'ambar', 'gelo']);
  const mat4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), col = new THREE.Color(), WHITE = new THREE.Color(1, 1, 1), DIM = new THREE.Color(.5, .46, .44);
  const nodeGroup = new THREE.Group();
  function meshFor(type) {
    let m = inst[type]; if (m) return m;
    let geo = geoOf[type]; if (!geo) { const gb = new GB(); (M.NODE_MODEL[type] || M.NODE_MODEL.pedra)(gb); geo = geoOf[type] = gb.build(); }
    m = new THREE.InstancedMesh(geo, objMat, CAP); m.frustumCulled = false; m.castShadow = TALL.has(type); m.receiveShadow = true; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.setColorAt(0, WHITE); m.instanceColor.setUsage(THREE.DynamicDrawUsage); inst[type] = m; nodeGroup.add(m); return m;
  }
  function updateNodes(tx, ty, R, ready, nowMs) {
    const terrain = getTerrain(), counts = {}; buf.length = 0; world.nodesIn(tx - R, ty - R, tx + R, ty + R, buf);
    for (const n of buf) {
      const m = meshFor(n.type), i = counts[n.type] = (counts[n.type] || 0) + 1; if (i > CAP) continue;
      const ok = n.type === 'pesca' || (ready.get(n.id) || 0) <= nowMs, h1 = hash(n.x, n.y, 21), sc = (.92 + h1 * .22) * (ok ? 1 : (TALL.has(n.type) && !/pedra|cristal|ferro|cobre|carvao|ambar|gelo/.test(n.type) ? .3 : .38));
      const x = n.x + .5, z = n.y + .5, y = terrain.heightAt(x, z) - .02;
      e.set(0, h1 * 6.28, 0); q.setFromEuler(e); v3.set(x, y, z); s3.set(sc, sc * (ok ? 1 : .55), sc); mat4.compose(v3, q, s3);
      m.setMatrixAt(i - 1, mat4); m.setColorAt(i - 1, ok ? WHITE : DIM);
    }
    for (const t in inst) { const m = inst[t]; m.count = Math.min(CAP, counts[t] || 0); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }

  /* ───── baús ───── */
  const chestGeo = {}; const cg = open => chestGeo[open] || (chestGeo[open] = (b => { M.chest(b, !!open); return b.build(); })(new GB()));
  const starGeo = (() => { const b = new GB(); b.octa(.16, .26, .16, 0, 0, 0, '#ffe36e'); return b.build(); })();
  const starMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const flagGeo = {};
  const flagG = c => flagGeo[c] || (flagGeo[c] = (b => { M.flag(b, c); return b.build(); })(new GB()));

  /* ───── casas ───── */
  const signTex = new Map();
  function nameTex(name) {
    let t = signTex.get(name); if (t) return t;
    const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#d29c60'; x.fillRect(0, 0, 256, 96); x.strokeStyle = '#8a5d33'; x.lineWidth = 8; x.strokeRect(4, 4, 248, 88);
    x.fillStyle = '#4b2e14'; x.font = 'bold 40px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; let s = String(name || 'Casa').slice(0, 14); x.fillText(s, 128, 50, 230);
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; signTex.set(name, t); if (signTex.size > 40) { const [k0, v0] = signTex.entries().next().value; v0.dispose(); signTex.delete(k0); } return t;
  }
  function buildHouse(h) {
    const terrain = getTerrain(), b = houseBody(h.plot, h.level), pl = PLOTS[h.plot], L = Math.min(24, Math.max(1, h.level || 1)), f = h.facade || {};
    const wall = PAL.wall[f.wall | 0] || PAL.wall[0], roofC = PAL.roof[f.roof | 0] || PAL.roof[0], doorC = PAL.door[f.door | 0] || PAL.door[0];
    const gb = new GB(), glow = new GB(), W = b.w, D = Math.max(3.4, b.h - 1.1), zF = b.y + b.h - .12, cx = b.x + W / 2, cz = zF - D / 2, y0 = terrain.heightAt(cx, zF) + .02, dx = b.door.x + .5;
    const stories = L >= 6 ? 2 + Math.floor((L - 5) / 4) : L >= 3 ? 2 : 1, SH = 2.35, H = SH * stories, wcol = new THREE.Color(wall), trim = wcol.clone().multiplyScalar(.78), anim = [];
    gb.box(W + .3, .4, D + .3, cx, y0 + .1, cz, '#9097ab', { g: [.7, 1.05] });
    gb.box(W, H, D, cx, y0 + .3 + H / 2, cz, wcol, { g: [.86, 1.04] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) gb.box(.2, H, .2, cx + sx * (W / 2), y0 + .3 + H / 2, cz + sz * (D / 2), trim);
    if (stories > 1) gb.box(W + .12, .14, D + .12, cx, y0 + .3 + SH, cz, trim);
    const top = y0 + .3 + H, rs = f.style | 0;
    if (L >= 5) { // castelinho: duas torres redondas
      for (const sx of [-1, 1]) { const tx = cx + sx * (W / 2 + .1); gb.cyl(1.0, 1.0, H + 1.3, tx, y0 + .1, zF - 1.0, wcol, 14, { g: [.8, 1.06] }); gb.cone(1.3, 1.9, tx, top + 1.2, zF - 1.0, roofC, 14, { g: [.8, 1.12] }); gb.cyl(.03, .03, .8, tx, top + 3.1, zF - 1.0, '#6e4528', 5); gb.box(.5, .3, .03, tx + .28, top + 3.65, zF - 1.0, '#ffd54a'); for (let i = 0; i < 2; i++) gb.box(.34, .46, .1, tx, y0 + 1.5 + i * 2.3, zF - 1.0 + .98, '#6a4a8a'); }
      for (let i = 0; i < Math.floor(W * 1.4); i++) gb.box(.34, .36, .34, cx - W / 2 + .3 + i * .7, top + .18, zF - .1, wcol);
    }
    if (rs === 2 && L >= 3) { gb.cyl(W / 2 + .2, W / 2 + .2, .22, cx, top, cz, trim, 18); gb.sph(W / 2 * .98, 1.9, D / 2 * 1.05, cx, top + .2, cz, roofC, 18, { g: [.8, 1.15] }); gb.cone(.14, .8, cx, top + 2.0, cz, '#ffd54a', 6); gb.sph(.16, .16, .16, cx, top + 2.85, cz, '#ffd54a', 8); }
    else if (rs === 3) { gb.box(W + .3, .3, D + .3, cx, top + .1, cz, '#8a5a3c', { g: [.8, 1.05] }); gb.box(W - .1, .18, D - .1, cx, top + .3, cz, '#5fb04a', { g: [.9, 1.1] }); for (let i = 0; i < 7; i++) { const hx = hash(h.plot, i, 31), hz = hash(h.plot, i, 32); M.smallFlower(gb, cx - W / 2 + .4 + hx * (W - .8), top + .38, cz - D / 2 + .4 + hz * (D - .8), FLOWERS[i % 6]); } gb.ico(.5, .4, .5, cx - W / 2 + .9, top + .6, cz, '#3f9a4a', 0, { j: .15 }); gb.ico(.4, .34, .4, cx + W / 2 - 1, top + .55, cz - .4, '#4ea84c', 0, { j: .15 }); }
    else if (rs === 1) { gb.gable(W, D, 2.7, cx, top, cz, roofC, { ov: .55 }); gb.gable(2.2, 1.5, 1.4, dx, top - .1, zF + .25, roofC, { ov: .2, dark: .85 }); gb.box(W + 1.2, .1, .12, cx, top - .02, zF + .6, '#6e4528'); }
    else gb.gable(W, D, 1.8 + L * .08, cx, top, cz, roofC, { ov: .38 });
    if (f.chimney) { gb.box(.62, 1.7, .62, cx + W / 2 - 1.25, top + .8, cz - .5, '#8d6a5a', { g: [.8, 1.1] }); gb.box(.8, .14, .8, cx + W / 2 - 1.25, top + 1.7, cz - .5, '#5a443a'); anim.push({ k: 'smoke', x: cx + W / 2 - 1.25, y: top + 1.9, z: cz - .5 }); }
    // porta
    gb.box(1.3, 2.0, .12, dx, y0 + .3 + 1.0, zF + .02, '#f6f2e6'); gb.box(1.0, 1.82, .14, dx, y0 + .3 + .93, zF + .06, doorC, { g: [.85, 1.08] }); gb.box(.7, .5, .15, dx, y0 + .3 + 1.25, zF + .075, new THREE.Color(doorC).multiplyScalar(1.15)); gb.sph(.07, .07, .07, dx + .32, y0 + .3 + .9, zF + .16, '#ffd54a', 6);
    gb.box(1.8, .2, .8, dx, y0 + .1, zF + .45, '#a1a7ba', { g: [.8, 1.1] }); gb.box(1.5, .18, 1.0, dx, y0 - .02, zF + .98, '#b4bacb', { g: [.8, 1.1] });
    gb.box(1.9, .1, .9, dx, y0 + .3 + 2.15, zF + .45, roofC, { rx: .3 }); for (const sx of [-.8, .8]) gb.box(.08, 2.1, .08, dx + sx, y0 + .3 + 1.05, zF + .85, '#8a5d33');
    // janelas
    const wins = []; for (let s = 0; s < stories; s++) { const wy = y0 + .3 + s * SH + SH * .62; for (let x = cx - W / 2 + 1.1; x <= cx + W / 2 - .9; x += 1.9) { if (s === 0 && Math.abs(x - dx) < 1.25) continue; wins.push([x, wy]); } }
    for (const [x, wy] of wins) {
      gb.box(1.0, 1.0, .12, x, wy, zF + .02, '#f6f2e6'); gb.box(.82, .82, .14, x, wy, zF + .05, '#7fb8e8', { g: [.8, 1.15] }); gb.box(.06, .82, .15, x, wy, zF + .07, '#f6f2e6'); gb.box(.82, .06, .15, x, wy, zF + .07, '#f6f2e6');
      gb.box(1.15, .1, .3, x, wy - .55, zF + .18, '#8a5d33'); gb.box(.4, .16, .2, x - .25, wy - .44, zF + .22, '#4ea04c'); gb.sph(.07, .07, .07, x - .25, wy - .3, zF + .22, '#ff8fb8', 5);
      glow.box(.78, .78, .06, x, wy, zF + .12, '#ffe39a');
    }
    for (const sx of [-1, 1]) { gb.box(.12, 1.0, .9, cx + sx * (W / 2 + .01), y0 + .3 + SH * .62, cz, '#f6f2e6'); glow.box(.07, .78, .7, cx + sx * (W / 2 + .06), y0 + .3 + SH * .62, cz, '#ffe39a'); }
    // cerca da frente
    const fx0 = pl.x + 3, fx1 = pl.x + 28, fz = b.y + b.h + 2.7;
    if (f.fence) for (let x = fx0; x <= fx1; x += 1) {
      if (Math.abs(x - dx) < 1.05) continue; const gy = terrain.heightAt(x, fz);
      if (f.fence === 1) { gb.box(.14, .9, .14, x, gy + .45, fz, '#b98450', { g: [.75, 1.05] }); gb.box(1, .09, .06, x + .5, gy + .72, fz, '#d29c60'); gb.box(1, .09, .06, x + .5, gy + .4, fz, '#c08a54'); }
      else if (f.fence === 2) gb.box(1.02, .62, .32, x + .5, gy + .31, fz, ((x | 0) & 1) ? '#8d93a8' : '#9aa0b4', { g: [.75, 1.1], j: .1 });
      else gb.ico(.6, .5, .45, x + .5, gy + .38, fz, ((x | 0) & 1) ? '#3f9a4a' : '#4ea84c', 0, { g: [.75, 1.15], j: .15 });
    }
    // enfeites
    const fzs = b.y + b.h + 1.4, slots = [[b.x - 2, fzs], [b.x + W + 2, fzs], [b.x - 3.4, fzs - 3], [b.x + W + 3.4, fzs - 3], [b.x - 5, fzs], [b.x + W + 5, fzs], [b.x - 5.4, fzs - 3], [b.x + W + 5.4, fzs - 3]];
    (f.deco || []).slice(0, 8).forEach((d, i) => {
      const [sx, sz] = slots[i], gy = terrain.heightAt(sx, sz) - .02;
      if (d === 'flores') place(gb, glow, g1 => { g1.box(1.3, .22, .7, 0, 0, 0, '#6e4528'); for (let k = 0; k < 8; k++) { M.smallFlower(g1, -.5 + (k % 4) * .34, .2, -.18 + (k >> 2) * .36, FLOWERS[k % 6]); g1.ico(.14, .1, .14, -.5 + (k % 4) * .34, .26, -.18 + (k >> 2) * .36, '#4ea04c', 0); } }, sx, gy, sz);
      else if (d === 'arvore') place(gb, glow, g1 => M.tree(g1, 'r', 0, 0, 0, 1.0), sx, gy, sz, i);
      else if (d === 'lanterna') place(gb, glow, (g1, gg) => M.poste(g1, gg), sx, gy, sz);
      else if (d === 'correio') place(gb, glow, g1 => { g1.box(.1, .9, .1, 0, 0, 0, '#8a5d33'); g1.box(.5, .32, .34, 0, .9, 0, '#c24b4b', { g: [.85, 1.1] }); g1.ico(.27, .12, .17, 0, 1.22, 0, '#c24b4b', 0); g1.box(.04, .22, .02, .27, 1.1, .2, '#ffd54a'); }, sx, gy, sz);
      else if (d === 'banco') place(gb, glow, g1 => M.bench(g1), sx, gy, sz);
      else if (d === 'bandeira') place(gb, glow, g1 => M.flag(g1, roofC), sx, gy, sz);
      else if (d === 'espantalho') place(gb, glow, g1 => { g1.cyl(.05, .05, 1.8, 0, 0, 0, '#8a5d33', 5); g1.box(1.1, .08, .08, 0, 1.25, 0, '#8a5d33'); g1.ico(.3, .3, .3, 0, 1.72, 0, '#f0c95a', 0); g1.cone(.34, .3, 0, 1.95, 0, '#6e4528', 8); g1.box(.4, .6, .22, 0, .75, 0, '#4e6bff'); }, sx, gy, sz, .3);
      else if (d === 'balanco') place(gb, glow, g1 => { for (const s2 of [-.8, .8]) { g1.cyl(.05, .05, 2.0, s2, 0, -.4, '#8a5d33', 5, { rx: .25 }); g1.cyl(.05, .05, 2.0, s2, 0, .4, '#8a5d33', 5, { rx: -.25 }); } g1.box(1.8, .08, .08, 0, 1.95, 0, '#8a5d33'); g1.box(.04, 1.2, .04, -.3, .8, 0, '#9aa3bb'); g1.box(.04, 1.2, .04, .3, .8, 0, '#9aa3bb'); g1.box(.8, .08, .3, 0, .75, 0, '#d29c60'); }, sx, gy, sz);
      else if (d === 'fonte') place(gb, glow, g1 => M.fonte(g1), sx, gy, sz, 0, .55);
      else if (d === 'moinho') { place(gb, glow, g1 => { g1.cyl(.9, .55, 3.0, 0, 0, 0, '#f4e3c1', 10, { g: [.75, 1.05] }); g1.cone(.8, 1.0, 0, 3.0, 0, '#c24b4b', 10); g1.box(.5, .8, .1, 0, .4, .8, '#8a5d33'); }, sx, gy, sz); anim.push({ k: 'mill', x: sx, y: gy + 2.6, z: sz + .75 }); }
    });
    const group = new THREE.Group(); group.userData.anim = anim;
    const m1 = new THREE.Mesh(gb.build(), objMat); m1.castShadow = true; m1.receiveShadow = true; group.add(m1);
    if (glow.pos.length) { const m2 = new THREE.Mesh(glow.build(), glowMat); m2.renderOrder = 3; group.add(m2); }
    if (f.sign !== 0) {
      const gy = terrain.heightAt(dx + 1.5, zF + 1.3), post = new GB(); post.box(.1, 1.0, .1, 0, .5, 0, '#8a5d33'); const pm = new THREE.Mesh(post.build(), objMat); pm.position.set(dx + 1.6, gy, zF + 1.3); group.add(pm);
      const sm = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .42), new THREE.MeshLambertMaterial({ map: nameTex(h.name), side: THREE.DoubleSide })); sm.position.set(dx + 1.6, gy + 1.0, zF + 1.36); group.add(sm);
    }
    // fumaça e hélice
    for (const a of anim) {
      if (a.k === 'mill') { const bl = new GB(); for (let i = 0; i < 4; i++) { bl.box(.22, 1.9, .06, 0, 1.05, 0, '#f6f2e6', { rz: i * Math.PI / 2, sy: 1 }); bl.box(.16, .12, .08, 0, 0, 0, '#8a5d33'); } for (let i = 0; i < 4; i++) bl.box(.5, 1.2, .04, .3, 1.3, .03, '#e8505b', { rz: i * Math.PI / 2 }); const bm = new THREE.Mesh(bl.build(), objMat); bm.position.set(a.x, a.y, a.z); group.add(bm); a.obj = bm; }
      if (a.k === 'smoke') { const sg = new THREE.Group(); sg.position.set(a.x, a.y, a.z); const mt = new THREE.MeshBasicMaterial({ color: 0xe8ecf4, transparent: true, opacity: .5, depthWrite: false }); a.puffs = []; for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(.22, 0), mt); sg.add(p); a.puffs.push(p); } a.mat = mt; group.add(sg); a.obj = sg; }
    }
    group.userData.dispose = () => { group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material !== objMat && o.material !== glowMat && !o.material.color?.isColor === false) o.material.dispose?.(); } }); };
    return group;
  }
  function animHouse(group, t) {
    for (const a of group.userData.anim || []) {
      if (a.k === 'mill' && a.obj) a.obj.rotation.z = t * .8;
      if (a.k === 'smoke') a.puffs.forEach((p, i) => { const k = ((t * .35 + i / a.puffs.length) % 1); p.position.set(Math.sin(t + i) * .1 + k * .5, k * 2.2, 0); p.scale.setScalar(.5 + k * 1.3); });
    }
  }

  return { animalGeo, buildStatic, updateNodes, nodeGroup, chestGeo: cg, starGeo, starMat, flagG, buildHouse, animHouse, DECOR, noise2 };
}
