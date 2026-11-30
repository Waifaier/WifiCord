// Mundo do Pingo 3D — modelos de árvores, pedras, plantas, minérios, barracas e outras coisas do mapa.
// Todos têm a base em y = 0 e cerca de 1 quadradinho de largura (as árvores são maiores). Cores do pixel art original.
import { GB } from './pingo3d-geo.mjs?v=20261127-casas';

const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const pick = l => l[Math.floor(Math.random() * l.length)];
const TR = '#8a5a3c', TRD = '#6e4528', TRL = '#a8703f';
const G3 = [.72, 1.12];

/* ───── árvores ───── */
export function tree(gb, kind, x, y, z, s = 1, ry = 0) {
  const o = { ry, j: .1 };
  switch (kind) {
    case 'p': { // pinheiro
      gb.cyl(.2 * s, .14 * s, 1.1 * s, x, y, z, TRD, 6, { g: [.7, 1] });
      const cols = ['#2f7a45', '#388a4c', '#43985a'];
      for (let i = 0; i < 4; i++) gb.cone((1.15 - i * .22) * s, 1.25 * s, x, y + (.65 + i * .75) * s, z, cols[i % 3], 7, { g: [.7, 1.12], j: .12, ry: i });
      break;
    }
    case 's': { // pinheiro com neve
      gb.cyl(.2 * s, .14 * s, 1.1 * s, x, y, z, TRD, 6, { g: [.7, 1] });
      for (let i = 0; i < 4; i++) { const r = (1.15 - i * .22) * s; gb.cone(r, 1.25 * s, x, y + (.65 + i * .75) * s, z, '#3a7d58', 7, { g: [.7, 1.1], ry: i }); gb.cone(r * .86, .8 * s, x, y + (.95 + i * .75) * s, z, '#f1f8ff', 7, { g: [.9, 1.1], ry: i }); }
      break;
    }
    case 'palm': {
      const lean = rnd(-.3, .3);
      for (let i = 0; i < 4; i++) gb.cyl((.19 - i * .02) * s, (.17 - i * .02) * s, .8 * s, x + lean * i * .25 * s, y + i * .75 * s, z, i % 2 ? '#b98a5e' : '#a4784c', 6, { g: G3 });
      const tx = x + lean * 1.0 * s, ty = y + 3 * s;
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + rnd(-.2, .2); gb.box(1.9 * s, .06 * s, .55 * s, tx + Math.cos(a) * .85 * s, ty - .1 * s, z + Math.sin(a) * .85 * s, i % 2 ? '#3f9a4a' : '#56b25a', { ry: -a, rz: -.42, g: [.8, 1.15] }); }
      for (const [dx, dz] of [[.2, .1], [-.18, .12], [0, -.2]]) gb.sph(.17 * s, .17 * s, .17 * s, tx + dx * s, ty - .25 * s, z + dz * s, '#8a6038', 6);
      break;
    }
    case 'cactus': case 'cactusb': {
      const c = kind === 'cactus' ? '#4fb36a' : '#3f9a58';
      gb.cyl(.33 * s, .27 * s, 2.2 * s, x, y, z, c, 8, { g: G3 }); gb.sph(.27 * s, .22 * s, .27 * s, x, y + 2.25 * s, z, c, 8);
      gb.cyl(.17 * s, .17 * s, .55 * s, x + .5 * s, y + .9 * s, z, c, 7, { rz: 0 }); gb.box(.55 * s, .32 * s, .32 * s, x + .3 * s, y + .95 * s, z, c, { g: G3 }); gb.sph(.17 * s, .17 * s, .17 * s, x + .5 * s, y + 1.55 * s, z, c, 7);
      if (kind === 'cactus') { gb.cyl(.15 * s, .15 * s, .5 * s, x - .46 * s, y + 1.3 * s, z, c, 7); gb.box(.5 * s, .3 * s, .3 * s, x - .26 * s, y + 1.3 * s, z, c); gb.sph(.15 * s, .15 * s, .15 * s, x - .46 * s, y + 1.85 * s, z, c, 7); gb.ico(.12 * s, .1 * s, .12 * s, x, y + 2.5 * s, z, '#ff8fb8', 0); }
      break;
    }
    case 'swamp': {
      gb.cyl(.24 * s, .15 * s, 1.5 * s, x, y, z, '#4a4332', 6, { g: [.6, 1], rz: rnd(-.12, .12) });
      for (const [dx, dz] of [[.3, .2], [-.3, .1], [.1, -.3]]) gb.cyl(.08 * s, .03 * s, .5 * s, x + dx * s, y, z + dz * s, '#4a4332', 5, { rz: dx > 0 ? -.7 : .7 });
      gb.ico(1.0 * s, .6 * s, 1.0 * s, x, y + 2.0 * s, z, '#5f7a44', 0, { g: G3, j: .15 }); gb.ico(.7 * s, .45 * s, .7 * s, x + .6 * s, y + 1.65 * s, z + .2 * s, '#6e8a4e', 0, { j: .15 });
      for (const [dx, dz] of [[.4, .5], [-.5, .3], [.1, -.6]]) gb.cone(.09 * s, .9 * s, x + dx * s, y + .8 * s, z + dz * s, '#8fb08a', 5, { rx: Math.PI, g: [1, .8] });
      break;
    }
    case 'a': case 'f': case 'r': default: {
      gb.cyl(.22 * s, .15 * s, 1.15 * s, x, y, z, TR, 7, { g: [.7, 1] });
      gb.cyl(.07 * s, .05 * s, .5 * s, x + .22 * s, y + .8 * s, z, TR, 5, { rz: -.9 });
      const cols = kind === 'a' ? ['#e0883a', '#e8a63a', '#c9553a'] : ['#4ea84c', '#5cb956', '#44964a'];
      gb.ico(1.05 * s, .95 * s, 1.05 * s, x, y + 1.95 * s, z, cols[0], 1, { g: G3, j: .14, ry });
      gb.ico(.78 * s, .7 * s, .78 * s, x - .7 * s, y + 1.55 * s, z + .15 * s, cols[1], 0, { g: G3, j: .14 }); gb.ico(.8 * s, .72 * s, .8 * s, x + .7 * s, y + 1.65 * s, z - .1 * s, cols[2], 0, { g: G3, j: .14 });
      gb.ico(.62 * s, .55 * s, .62 * s, x + .05 * s, y + 2.65 * s, z, cols[1], 0, { g: G3, j: .14 });
      if (kind === 'f') for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + rnd(0, 1); gb.sph(.1 * s, .1 * s, .1 * s, x + Math.cos(a) * .9 * s, y + 1.7 * s + rnd(0, .8) * s, z + Math.sin(a) * .9 * s, '#e8505b', 5); }
    }
  }
}

export function rock(gb, x, y, z, s = 1, tone = '', ry = 0) {
  const c = tone === 'sand' ? ['#c9ad7a', '#d6bd8a'] : tone === 'snow' ? ['#a9b6cc', '#c6d3e6'] : tone === 'dark' ? ['#5f647a', '#6e748a'] : ['#8b90a4', '#9aa0b4'];
  gb.ico(.78 * s, .6 * s, .72 * s, x, y + .38 * s, z, c[0], 0, { g: [.65, 1.12], j: .1, ry }); gb.ico(.5 * s, .4 * s, .46 * s, x + .5 * s, y + .22 * s, z + .2 * s, c[1], 0, { g: [.7, 1.1], j: .1 });
  if (tone === 'snow') gb.ico(.6 * s, .22 * s, .55 * s, x, y + .8 * s, z, '#f4f8ff', 0, { g: [.9, 1.1] });
}

export function cliffBlock(gb, x, y, z, hgt, col, seed = 0, top = '#9aa0b4') {
  gb.box(1.02, hgt, 1.02, x, y + hgt / 2, z, col, { g: [.74, 1.12], j: .08 });
  gb.box(.9, .22, .9, x + ((seed % 3) - 1) * .04, y + hgt + .1, z, top, { g: [.95, 1.1] });
}

/* ───── coisas que se coletam (ready=cor viva) ───── */
export const NODE_MODEL = {
  arvore: g => tree(g, 'r', 0, 0, 0, 1.05), macieira: g => { tree(g, 'f', 0, 0, 0, 1.0); for (const [x, z] of [[.5, .5], [-.6, .2], [.1, -.7], [.7, -.2]]) g.sph(.12, .12, .12, x, 1.5 + (x > 0 ? .2 : 0), z, '#e8433f', 6); },
  carvalho: g => { g.cyl(.4, .28, 1.5, 0, 0, 0, '#7a5030', 8, { g: [.65, 1] }); g.ico(1.5, 1.2, 1.5, 0, 2.5, 0, '#3f8a45', 1, { g: G3, j: .14 }); g.ico(1, .8, 1, -1, 2.0, .3, '#4ea04c', 0, { j: .14 }); g.ico(1.0, .85, 1.0, 1, 2.2, -.2, '#44964a', 0, { j: .14 }); g.ico(.8, .6, .8, 0, 3.4, 0, '#58b252', 0, { j: .14 }); },
  coqueiro: g => tree(g, 'palm', 0, 0, 0, 1.05),
  cacto: g => tree(g, 'cactusb', 0, 0, 0, .9),
  arbusto: g => { g.ico(.62, .42, .55, 0, .38, 0, '#4ea04c', 0, { g: G3, j: .12 }); g.ico(.4, .32, .4, .42, .28, .12, '#58b252', 0, { j: .1 }); g.ico(.4, .3, .4, -.4, .28, -.1, '#44964a', 0, { j: .1 }); for (const [x, y, z] of [[.2, .62, .35], [-.35, .55, .2], [.45, .45, -.1], [-.1, .7, -.2], [.0, .5, .5]]) g.sph(.085, .085, .085, x, y, z, '#ff5b7a', 5); },
  bagaazul: g => { g.ico(.62, .42, .55, 0, .38, 0, '#3f8f60', 0, { g: G3, j: .12 }); g.ico(.4, .32, .4, .4, .28, .1, '#4aa06a', 0, { j: .1 }); for (const [x, y, z] of [[.2, .62, .35], [-.35, .55, .2], [.45, .45, -.1], [-.1, .7, -.2], [.0, .5, .5]]) g.sph(.085, .085, .085, x, y, z, '#6a7cff', 5); },
  cogumelo: g => { for (const [x, z, s] of [[0, 0, 1], [.35, .2, .65], [-.3, .18, .75]]) { g.cyl(.07 * s, .06 * s, .38 * s, x, 0, z, '#f4ead2', 6); g.ico(.24 * s, .15 * s, .24 * s, x, .42 * s, z, '#e8505b', 0, { g: [.8, 1.1] }); g.sph(.04 * s, .03 * s, .04 * s, x + .08 * s, .54 * s, z, '#fff', 4); } },
  flor: g => { for (const [x, z, c] of [[0, 0, '#ff8fb8'], [.3, .18, '#ffd54a'], [-.28, .15, '#b9a0ff'], [.05, -.3, '#ffffff'], [-.1, .35, '#ff9a6b']]) { g.cyl(.018, .018, .42, x, 0, z, '#3f9a4a', 4); g.ico(.09, .07, .09, x, .47, z, c, 0, { g: [.9, 1.15] }); g.sph(.035, .035, .035, x, .5, z, '#ffe36e', 4); } },
  girassol: g => { for (const [x, z, h] of [[0, 0, 1.25], [.4, .15, .95], [-.38, .1, 1.05]]) { g.cyl(.03, .03, h, x, 0, z, '#3f8a3d', 4); g.box(.32, .02, .14, x + .18, h * .5, z, '#4fa04a', { rz: .4 }); g.cyl(.2, .2, .06, x, h, z, '#ffd23a', 10, { rx: Math.PI / 2 - .35 }); g.cyl(.1, .1, .08, x, h + .01, z + .02, '#6e4528', 8, { rx: Math.PI / 2 - .35 }); } },
  trigo: g => { for (let i = 0; i < 9; i++) { const x = (i % 3 - 1) * .3 + rnd(-.05, .05), z = (Math.floor(i / 3) - 1) * .3 + rnd(-.05, .05), h = .75 + rnd(0, .3); g.cyl(.02, .015, h, x, 0, z, '#d9b44a', 4, { rz: rnd(-.12, .12) }); g.ico(.045, .17, .045, x, h + .02, z, '#f0c95a', 0); } },
  junco: g => { for (const [x, z, h] of [[0, 0, 1.2], [.2, .1, 1.5], [-.2, .1, .95], [.05, -.2, 1.3]]) { g.cyl(.03, .018, h, x, 0, z, '#7c9a45', 4, { rz: x * .4 }); g.cyl(.05, .05, .24, x - x * .2, h - .05, z, '#7a5230', 5); } },
  lirio: g => { g.cyl(.55, .55, .035, 0, -.02, 0, '#4f9a45', 12, { g: [.9, 1.1] }); g.box(.2, .04, .5, .22, .02, 0, '#e9f6e0', { ry: .5 }); g.ico(.16, .1, .16, 0, .08, .02, '#ff9bd0', 0); g.ico(.1, .07, .1, .02, .14, 0, '#ffd2e8', 0); g.cyl(.28, .28, .03, .6, -.02, .3, '#5aa84e', 8); },
  lodo: g => { g.cyl(.65, .6, .06, 0, -.02, 0, '#5a4632', 12); g.cyl(.42, .4, .04, .05, .03, 0, '#7a6044', 10); for (const [x, z] of [[.2, .1], [-.15, -.1]]) g.sph(.07, .05, .07, x, .1, z, '#8a7050', 5); },
  pedra: g => rock(g, 0, 0, 0, 1.15),
  cristal: g => { for (const [x, z, h, rz] of [[0, 0, 1.15, 0], [.34, .12, .7, -.35], [-.3, .1, .75, .3], [.05, -.3, .55, .1]]) g.cone(.2, h, x, 0, z, '#8be9ff', 5, { rz, g: [.9, 1.3] }); g.cyl(.55, .45, .12, 0, 0, 0, '#6a7090', 8); },
  ambar: g => { for (const [x, z, h, rz] of [[0, 0, 1.0, 0], [.3, .15, .62, -.35], [-.3, .1, .7, .3]]) g.cone(.22, h, x, 0, z, '#ffb13b', 5, { rz, g: [.9, 1.3] }); g.cyl(.55, .45, .12, 0, 0, 0, '#7a6a48', 8); },
  gelo: g => { g.box(.95, .8, .8, 0, .4, 0, '#bfe9ff', { ry: .3, g: [.75, 1.2] }); g.box(.6, .55, .6, .35, .3, .25, '#d7f3ff', { ry: -.4, g: [.8, 1.2] }); g.cone(.2, .5, -.2, .8, 0, '#e8f9ff', 4, { g: [.9, 1.2] }); },
  pinha: g => { for (const [x, z, a] of [[-.15, 0, .4], [.2, .15, -.5]]) { g.ico(.13, .2, .13, x, .16, z, '#a86f45', 0, { rz: a, g: [.8, 1.15], j: .15 }); } g.box(.06, .02, .3, 0, .02, -.2, '#6f4f2e', { ry: .5 }); },
  osso: g => { g.cyl(.07, .07, 1.0, -.5, .08, .0, '#eadfc8', 6, { rz: Math.PI / 2 - .25, g: [.85, 1.1] }); g.sph(.13, .13, .13, -.55, .1, 0, '#eadfc8', 6); g.sph(.11, .11, .11, .42, .24, 0, '#eadfc8', 6); g.cyl(.04, .04, .6, 0, .06, .26, '#d8ccb2', 5, { rz: Math.PI / 2, ry: .4 }); },
  concha: g => { for (const [x, z, s] of [[0, 0, 1], [.3, .18, .7]]) { g.ico(.2 * s, .12 * s, .17 * s, x, .1, z, '#ffc9c0', 0, { g: [.85, 1.15], ry: x }); g.box(.34 * s, .02, .02, x, .22 * s, z, '#e8a89e', { ry: x }); } },
  perola: g => { g.ico(.42, .16, .34, 0, .15, 0, '#8a7f78', 0, { g: [.75, 1.1] }); g.sph(.14, .12, .14, 0, .26, 0, '#f1eeff', 8); },
  ferro: g => { rock(g, 0, 0, 0, 1.1, 'dark'); for (const [x, y, z] of [[.3, .6, .35], [-.35, .5, .3], [.0, .8, -.1]]) g.box(.14, .14, .14, x, y, z, '#c9d2e8', { ry: x * 4 }); },
  cobre: g => { rock(g, 0, 0, 0, 1.1, 'dark'); for (const [x, y, z] of [[.3, .6, .35], [-.35, .5, .3], [.0, .8, -.1]]) g.box(.15, .15, .15, x, y, z, '#e0894f', { ry: x * 4 }); },
  carvao: g => { rock(g, 0, 0, 0, 1.1, 'dark'); for (const [x, y, z] of [[.3, .6, .35], [-.35, .5, .3], [.0, .8, -.1]]) g.box(.15, .15, .15, x, y, z, '#23253a', { ry: x * 4 }); },
  colmeia: g => { g.box(.7, .08, .7, 0, .04, 0, '#8a5d33'); g.ico(.38, .46, .38, 0, .52, 0, '#f0b030', 0, { g: [.8, 1.15] }); for (const y of [.35, .5, .66]) g.cyl(.4, .4, .03, 0, y, 0, '#c98a20', 10); g.cyl(.07, .07, .1, 0, .38, .35, '#3a2a14', 6, { rx: Math.PI / 2 }); },
  ninho: g => { g.ico(.55, .2, .55, 0, .14, 0, '#8a6038', 0, { g: [.8, 1.1] }); g.ico(.34, .1, .34, 0, .24, 0, '#5a3e20', 0); for (const [x, z] of [[.1, 0], [-.12, .08], [.02, -.12]]) g.sph(.085, .11, .085, x, .3, z, '#fff1d0', 7); },
  pesca: g => { g.cyl(.03, .03, .55, .45, 0, .45, TR, 5); g.box(.28, .2, .03, .45, .5, .45, TRL); g.ico(.22, .02, .22, 0, .0, 0, '#ffffff', 0, { sy: .1 }); },
};
export const NODE_TREE_SOLID = new Set(['arvore', 'macieira', 'carvalho', 'coqueiro', 'cacto']);
export const NODE_PLANT = new Set(['arbusto', 'bagaazul', 'cogumelo', 'flor', 'girassol', 'trigo', 'junco', 'lirio', 'pinha']);

/* ───── coisas fixas do mapa ───── */
export function fonte(gb, glow) {
  gb.cyl(2.0, 1.95, .55, 0, 0, 0, '#a1a7ba', 20, { g: [.7, 1.1] }); gb.cyl(1.7, 1.7, .12, 0, .5, 0, '#c6ccdc', 20);
  gb.cyl(1.55, 1.55, .08, 0, .56, 0, '#4aa8e6', 20); // água do tanque (brilho vem do reflexo)
  gb.cyl(.3, .22, 1.2, 0, .5, 0, '#b9bfd0', 10, { g: G3 }); gb.cyl(.85, .5, .22, 0, 1.55, 0, '#a1a7ba', 14, { g: G3 }); gb.cyl(.72, .72, .06, 0, 1.76, 0, '#4aa8e6', 14);
  gb.cyl(.12, .1, .6, 0, 1.7, 0, '#c6ccdc', 8); gb.sph(.2, .2, .2, 0, 2.35, 0, '#8fd4ff', 8);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; gb.box(.28, .18, .1, Math.cos(a) * 1.95, .6, Math.sin(a) * 1.95, '#c6ccdc', { ry: -a, g: [.8, 1.1] }); }
  void glow;
}
const SHOP = {
  vila1: { c: '#e8505b', d: '#c0394a', goods: ['#ffd54a', '#ff8fb8', '#8be9ff', '#ff9a3d'] }, vila2: { c: '#3d7be0', d: '#2a58a8', goods: ['#aeb6cf', '#d29c60', '#ffb347', '#8a5d33'] },
  campo1: { c: '#4caf50', d: '#2f7d3a', goods: ['#f0c95a', '#ffe9a0', '#d9b25c', '#e07a4a'] }, campo2: { c: '#ffb62e', d: '#c88416', goods: ['#e8b86a', '#e07a4a', '#8a78ff', '#f4f0d8'] },
  aurora1: { c: '#2fb59a', d: '#1f8a76', goods: ['#ff6b8b', '#ffb0e0', '#f0c95a', '#ff9a3d'] }, aurora2: { c: '#3a8ad8', d: '#2a64a8', goods: ['#9fc8e8', '#e8933a', '#d98fa0', '#4a6fb8'] },
  aurora3: { c: '#9a5ae0', d: '#6e3aa8', goods: ['#8be9ff', '#f1eeff', '#ffb13b', '#ffe36e'] }, aurora4: { c: '#c8603a', d: '#9a4426', goods: ['#e07a4a', '#f4f0d8', '#ffb0d8', '#e8b86a'] },
  aurora5: { c: '#5cb83a', d: '#3f8a28', goods: ['#ff9a3d', '#ff4a6a', '#ff4b3b', '#ffa030'] }, aurora6: { c: '#d0902a', d: '#9a6a18', goods: ['#c46a4a', '#d29c60', '#aeb6cf', '#ffb347'] },
};
export function barraca(gb, shop) {
  const A = SHOP[shop] || SHOP.vila1, W = 3.6, D = 2.2;
  gb.box(W, .9, 1.0, 0, .45, -.45, '#b98450', { g: [.7, 1.05] }); gb.box(W + .1, .12, 1.15, 0, .95, -.42, '#d29c60');
  gb.box(W, 1.8, .12, 0, .9, -D / 2 + .1, '#8a5d33', { g: [.7, 1.0] });
  for (const x of [-W / 2 + .05, W / 2 - .05]) for (const z of [-D / 2 + .1, D / 2 - .15]) gb.cyl(.07, .07, 2.15, x, 0, z, '#8a5d33', 5);
  for (let i = 0; i < 9; i++) { const x = -W / 2 + .05 + (i + .5) * (W - .1) / 9; gb.box((W - .1) / 9 + .01, .06, D + .4, x, 2.2, -.05, i % 2 ? '#ffffff' : A.c, { rx: .26, g: [.95, 1.1] }); gb.box((W - .1) / 9 + .01, .26, .06, x, 2.0, D / 2 + .2, i % 2 ? '#ffffff' : A.c); }
  gb.box(W + .3, .1, .12, 0, 2.3, -D / 2 - .1, A.d);
  A.goods.forEach((c, i) => { const x = -1.35 + i * .9; gb.box(.5, .34, .5, x, 1.18, -.4, c, { ry: i, g: [.8, 1.15] }); gb.sph(.15, .15, .15, x, 1.45, -.4, A.c, 6); });
  gb.box(1.0, .5, .5, -1.2, .25, .65, '#8a5d33', { g: [.7, 1.05] }); gb.box(.7, .4, .5, 1.3, .2, .6, '#b98450', { ry: .3 }); gb.ico(.35, .28, .3, 1.3, .55, .6, A.goods[2], 0);
}
export function bancada(gb) {
  gb.box(2.8, .24, 1.3, 0, 1.0, 0, '#d29c60', { g: [.85, 1.1] }); for (const [x, z] of [[-1.25, -.5], [1.25, -.5], [-1.25, .5], [1.25, .5]]) gb.box(.18, 1.0, .18, x, .5, z, '#8a5d33');
  gb.box(2.5, .1, .9, 0, .35, 0, '#b98450'); gb.box(.9, .22, .5, -.8, 1.22, -.1, '#e9bf84'); gb.box(.7, .3, .45, .9, 1.28, 0, '#7d869f', { g: [.8, 1.2] }); gb.box(.1, .5, .1, .9, 1.55, 0, '#aeb6cf');
  gb.box(.12, .5, .12, .1, 1.35, .2, '#d29c60', { rz: 1.2 }); gb.box(.34, .16, .16, .0, 1.55, .12, '#9aa3bb', { rz: .5 }); gb.box(.7, .2, .2, -.3, 1.14, .3, '#cdd3e6', { ry: .4 });
}
export function fogao(gb, glow) {
  gb.box(2.0, 1.35, 1.25, 0, .68, 0, '#8d93a8', { g: [.7, 1.1] }); gb.box(2.1, .16, 1.35, 0, 1.4, 0, '#4a4e63');
  gb.box(.6, 1.9, .6, .6, 1.4 + .95, -.2, '#6f7590', { g: [.7, 1.1] }); gb.box(.78, .14, .78, .6, 3.26, -.2, '#555b74');
  gb.box(.95, .7, .1, -.1, .65, .65, '#1a1626'); gb.box(.7, .4, .06, -.1, .55, .68, '#ff9a3d'); glow.box(.34, .3, .06, -.1, .62, .72, '#ffe36e');
  gb.cyl(.45, .42, .35, -.55, 1.62, 0, '#555b74', 12); gb.cyl(.4, .4, .06, -.55, 1.95, 0, '#7fbf6a', 12);
  for (let i = 0; i < 4; i++) gb.box(2.0, .03, 1.27, 0, .3 + i * .28, 0, '#6a7088');
}
export function placar(gb) {
  for (const x of [-.7, .7]) gb.box(.14, 1.8, .14, x, .9, 0, '#8a5d33'); gb.box(1.9, 1.25, .12, 0, 1.85, 0, '#b98450', { g: [.8, 1.1] }); gb.box(1.65, 1.02, .05, 0, 1.85, .07, '#ecd3a0');
  for (const [x, y, w, h, c] of [[-.45, 2.15, .6, .45, '#ffffff'], [.35, 2.15, .6, .38, '#fff3c4'], [-.4, 1.65, .5, .42, '#fff3c4'], [.3, 1.6, .7, .5, '#ffffff']]) gb.box(w, h, .03, x, y, .1, c);
}
export function poste(gb, glow) {
  gb.cyl(.11, .08, 2.1, 0, 0, 0, '#2f3a6b', 6, { g: [.7, 1.1] }); gb.box(.4, .1, .4, 0, 2.1, 0, '#2f3a6b'); gb.box(.34, .38, .34, 0, 2.2, 0, '#ffe9a6'); glow.box(.3, .34, .3, 0, 2.2, 0, '#fff4c0');
  gb.pyramid(.5, .5, .22, 0, 2.58, 0, '#2f3a6b'); gb.box(.34, .08, .34, 0, 2.15, 0, '#2f3a6b');
}
export function placa(gb) { gb.box(.1, 1.05, .1, 0, .52, 0, '#8a5d33'); gb.box(.95, .38, .08, .12, .98, .05, '#d29c60', { g: [.8, 1.1] }); gb.box(.22, .38, .08, .62, .98, .05, '#d29c60', { rz: .78 }); }
export function caverna(gb) {
  gb.ico(2.2, 1.8, 1.5, -.9, .85, -.4, '#7a8098', 1, { g: [.65, 1.1], j: .12 }); gb.ico(2.2, 1.8, 1.5, .9, .85, -.4, '#80869c', 1, { g: [.65, 1.1], j: .12 }); gb.ico(2.4, 1.3, 1.5, 0, 2.2, -.4, '#8a90a6', 1, { g: [.7, 1.1], j: .12 });
  gb.box(1.9, 1.7, .5, 0, .85, .45, '#10111f'); gb.box(1.5, 1.4, .1, 0, .75, .72, '#1c1d34');
  gb.box(.2, 1.9, .2, -1.0, .95, .62, '#8a5d33'); gb.box(.2, 1.9, .2, 1.0, .95, .62, '#8a5d33'); gb.box(2.3, .22, .24, 0, 1.9, .62, '#8a5d33', { g: [.8, 1.1] }); gb.box(.7, .26, .06, 0, 2.2, .7, '#d29c60');
}
export function bench(gb) { gb.box(1.7, .12, .5, 0, .6, 0, '#d29c60', { g: [.85, 1.1] }); gb.box(1.7, .5, .1, 0, .9, -.24, '#b98450'); for (const x of [-.7, .7]) gb.box(.12, .6, .46, x, .3, 0, '#8a5d33'); }
export function pot(gb) { gb.cyl(.32, .24, .45, 0, 0, 0, '#c46a3a', 8, { g: [.8, 1.1] }); gb.cyl(.35, .35, .1, 0, .4, 0, '#d9803f', 8); gb.ico(.34, .3, .34, 0, .7, 0, '#4ea04c', 0, { j: .1 }); for (const [x, y, z, c] of [[.12, .95, .05, '#ff8fb8'], [-.12, .9, .1, '#ffd54a'], [0, 1.0, -.1, '#b9a0ff']]) gb.sph(.09, .09, .09, x, y, z, c, 5); }
export function barrel(gb) { gb.cyl(.38, .32, .85, 0, 0, 0, '#b98450', 10, { g: [.75, 1.1] }); for (const y of [.2, .62]) gb.cyl(.4, .4, .05, 0, y, 0, '#6e7a99', 10); gb.cyl(.33, .33, .04, 0, .84, 0, '#d29c60', 10); }
export function logPile(gb) { gb.cyl(.2, .2, 1.4, 0, .2, 0, TR, 8, { rz: Math.PI / 2, g: [.8, 1.1] }); gb.cyl(.2, .2, 1.4, 0, .2, .38, TRL, 8, { rz: Math.PI / 2 }); gb.cyl(.2, .2, 1.3, .05, .5, .18, TR, 8, { rz: Math.PI / 2 }); }
export function signboard(gb) { gb.box(.1, 1.0, .1, 0, .5, 0, '#8a5d33'); gb.box(.95, .5, .09, 0, 1.1, .05, '#d29c60', { g: [.85, 1.1] }); for (const y of [1.2, 1.05]) gb.box(.6, .04, .02, 0, y, .11, '#5e3d22'); }
export function chest(gb, open) {
  gb.box(.95, .5, .65, 0, .25, 0, '#8a5a3c', { g: [.7, 1.1] }); gb.box(.97, .08, .67, 0, .46, 0, '#b6865a'); for (const x of [-.32, .32]) gb.box(.08, .52, .68, x, .27, 0, '#d9b25c');
  if (!open) { gb.box(.95, .28, .65, 0, .66, 0, '#9a6a44', { g: [.8, 1.1] }); gb.box(.12, .15, .08, 0, .5, .34, '#ffd54a'); } else { gb.box(.95, .28, .1, 0, .88, -.3, '#9a6a44', { rx: -.3 }); gb.box(.85, .04, .55, 0, .5, 0, '#ffd54a'); }
}
export function flag(gb, col) { gb.cyl(.05, .04, 2.4, 0, 0, 0, '#6e4528', 6); gb.box(.7, .42, .03, .36, 2.1, 0, col, { g: [.9, 1.1] }); gb.sph(.08, .08, .08, 0, 2.42, 0, '#ffd54a', 6); }
export function lampDecor(gb, glow) { poste(gb, glow); }

export function grassTuft(gb, x, y, z, col, s = 1) { for (let i = 0; i < 4; i++) { const a = i * 1.57 + rnd(-.3, .3); gb.cone(.06 * s, (.32 + rnd(0, .2)) * s, x + Math.cos(a) * .08, y, z + Math.sin(a) * .08, col, 3, { rz: Math.cos(a) * .25, rx: Math.sin(a) * .25, g: [.7, 1.2] }); } }
export function smallFlower(gb, x, y, z, col) { gb.cyl(.012, .012, .26, x, y, z, '#3f9a4a', 3); gb.ico(.07, .05, .07, x, y + .3, z, col, 0, { g: [.9, 1.2] }); }
export { pick, rnd };
