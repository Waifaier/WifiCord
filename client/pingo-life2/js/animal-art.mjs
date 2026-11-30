/* ───── bichos do mundo: um desenho de pixels para cada espécie, com animação e reação ─────
   Cada bicho anda, respira, pisca e faz algo de vez em quando (bicar, lamber, comer, abanar a cauda).
   E reage a você: olha na sua direção, se assusta, pede comida, fica furioso quando persegue.
   st = { x, y, f (direção), run, sp (velocidade), dp (distância até o jogador em px), pf (lado do jogador), want (você tem a comida dele) } */
const TS = 16, D = '#171433';
const SHY = new Set(['passarinho', 'pombo', 'gaivota', 'coelhinho', 'borboleta', 'libelula', 'sapinho', 'caranguejo', 'lagarto', 'pinguim', 'pato']);
const hexRgb = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(x => x + x).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const sh = (h, d) => '#' + hexRgb(h).map(v => Math.max(0, Math.min(255, v + d)).toString(16).padStart(2, '0')).join('');

/* pintor: coordenadas locais (x para a frente do bicho, y para cima a partir do chão); desenha contorno em tudo e depois o preenchimento */
class Sp {
  constructor(c, x, y, f) { this.c = c; this.x = x; this.y = y; this.f = f; this.l = []; }
  sx(lx, w) { return this.x + (this.f > 0 ? lx : -lx - w); }
  r(lx, ly, w, h, col, o = 1) { this.l.push([Math.round(lx), Math.round(ly), w, h, col, o]); }
  px(lx, ly, col) { this.r(lx, ly, 1, 1, col, 0); }
  flush() {
    const c = this.c;
    for (const [lx, ly, w, h, , o] of this.l) if (o) { c.fillStyle = D; c.fillRect(this.sx(lx, w) - 1, this.y - ly - h - 1, w + 2, h + 2); }
    for (const [lx, ly, w, h, col] of this.l) { c.fillStyle = col; c.fillRect(this.sx(lx, w), this.y - ly - h, w, h); }
  }
}

/* ícones de emoção em pixels */
const GLY = {
  '!': ['..#..', '..#..', '..#..', '.....', '..#..'],
  '?': ['.###.', '#...#', '..##.', '.....', '..#..'],
  '♥': ['.#.#.', '#####', '#####', '.###.', '..#..'],
  'z': ['####.', '...#.', '..#..', '.#...', '####.'],
  'v': ['#...#', '.#.#.', '#####', '.#.#.', '#...#'], // veia de raiva
  '~': ['.....', '.#...', '#.#.#', '...#.', '.....'], // gota de suor
};
function glyph(c, x, y, g, col) {
  const p = GLY[g]; if (!p) return;
  c.fillStyle = D; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) if (p[j][i] === '#') c.fillRect(x + i * 2 - 1, y + j * 2 - 1, 4, 4);
  c.fillStyle = col; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) if (p[j][i] === '#') c.fillRect(x + i * 2, y + j * 2, 2, 2);
}

/* contexto de animação de um bicho neste quadro */
function mood(def, st, t, seed) {
  const sp = st.sp || 0, moving = st.run || sp > .12, d = st.dp ?? 999, hos = def.kind === 'hos';
  const near = d < 58, calm = !moving && !hos;
  // primeira vez que você chega perto: pulinho de susto/curiosidade
  if (d < 64 && !st.inr) { st.inr = true; st.noticeT = t; } else if (d > 96) st.inr = false;
  const noticed = st.noticeT != null && t - st.noticeT < .8 && st.inr;
  const skittish = SHY.has(def.id), angry = hos && (st.run || (near && d < 40));
  const scared = skittish && d < 42 && !angry, curious = !angry && !scared && near && !hos;
  const want = !!st.want && d < 80 && def.kind === 'dom';
  const ph = moving ? t * (st.run ? 15 : 8) + seed * 1.7 : 0;
  const u = ((t * .11 + seed * .37) % 1);      // ciclo lento de “fazer coisinhas”
  const idle = calm && !near ? (u < .13 ? 1 : u > .5 && u < .56 ? 2 : 0) : 0; // 1 = ação própria (bicar, lamber…), 2 = olhar em volta
  const blink = ((t * .9 + seed * 2.3) % 4) > 3.86;
  let f = st.f >= 0 ? 1 : -1; if ((curious || want || scared || noticed) && !moving) f = st.pf >= 0 ? 1 : -1; if (angry && st.pf) f = st.pf >= 0 ? 1 : -1;
  const breathe = Math.round(Math.sin(t * 2.2 + seed) * .5 + .5);
  const hopY = def.id === 'coelhinho' ? (moving ? Math.round(Math.abs(Math.sin(ph * .8)) * 3) : 0) : moving ? (Math.abs(Math.sin(ph)) > .75 ? 1 : 0) : breathe * 0;
  const jump = noticed ? Math.round(Math.sin((t - st.noticeT) / .8 * Math.PI) * (scared ? 5 : 3)) : want ? Math.round(Math.abs(Math.sin(t * 6 + seed)) * 2) : 0;
  const shake = angry ? Math.round(Math.sin(t * 50)) : scared ? Math.round(Math.sin(t * 40)) : 0;
  return { sp, moving, near, calm, noticed, skittish, angry, scared, curious, want, ph, idle, blink, f, breathe, hopY, jump, shake, t, seed, d,
    swing: moving ? Math.sin(ph) : 0, dip: idle === 1 ? Math.round((Math.sin(t * 5 + seed) * .5 + .5) * 3) : 0, up: curious || want || noticed ? 1 : 0, wag: Math.sin(t * (want ? 18 : 6) + seed) };
}

/* ───── quadrúpedes ───── */
function eye(S, X, ex, ey, o = {}) {
  if (X.blink && !o.noBlink) { S.r(ex, ey, 2, 1, D, 0); return; }
  if (X.angry) { S.r(ex, ey, 2, 2, '#ff3b3b', 0); S.r(ex - 1, ey + 2, 4, 1, D, 0); return; }
  S.r(ex, ey, 2, 2, o.c || D, 0); S.px(ex + 1, ey + 1, '#fff');
}
function quad(S, X, A) {
  const { bw, bh, lh, col } = A, lc = A.lc || sh(col, -38), by = X.hopY + X.jump, x0 = -Math.round(bw / 2), hw = A.hw, hh = A.hh, sg = X.swing * (A.stride || 1);
  const lift = k => X.moving && !A.hop ? Math.max(0, Math.sin(X.ph + k)) * 2 : 0;
  const leg = (lx, k, c2) => { const lf = Math.round(lift(k)), fx = Math.round(Math.cos(X.ph + k) * (X.moving ? 1 : 0)); S.r(lx + fx, lf, A.lw || 2, Math.max(1, lh + by - lf - (A.hop ? 1 : 0)), c2); };
  if (A.tail) A.tail(S, X, x0, lh + bh + by, bw);
  leg(x0 + 2, 0, lc); leg(x0 + bw - 5, Math.PI, lc);
  A.back?.(S, X, x0, lh + by, bh);
  S.r(x0, lh + by, bw, bh, col);
  if (A.bel) S.r(x0 + 1, lh + by, bw - 2, 2, A.bel, 0);
  A.pat?.(S, X, x0, lh + by, bw, bh);
  leg(x0 + 5, Math.PI, A.lcn || col); leg(x0 + bw - 2 - 3, 0, A.lcn || col);
  // cabeça (levanta ao ficar curioso, abaixa ao comer)
  const hxp = x0 + bw - 2 + (A.hx || 0), hyp = lh + by + bh - hh + 2 + (A.hy || 0) + X.up - X.dip * (A.dipMul ?? 1) + (X.idle === 2 ? Math.round(Math.sin(X.t * 2.5 + X.seed)) : 0);
  if (A.neck) S.r(x0 + bw - 3, lh + by + bh - 2, A.neck[0], hyp - (lh + by + bh - 2) + 2, col);
  A.behind?.(S, X, hxp, hyp, hw, hh);
  S.r(hxp, hyp, hw, hh, A.hcol || col);
  if (A.sn) S.r(hxp + hw, hyp, A.sn[0], A.sn[1], A.sn[2]);
  A.face?.(S, X, hxp, hyp, hw, hh);
  eye(S, X, hxp + hw - 3 - (A.eyeBack || 0), hyp + hh - 3 - (A.eyeLow || 0));
  A.ears?.(S, X, hxp, hyp, hw, hh);
  A.ex?.(S, X, hxp, hyp, hw, hh, x0, lh + by, bw, bh);
  return { top: hyp + hh + (A.ear || 0), hx: hxp + hw / 2 };
}
const tailStub = col => (S, X, x0, ty) => S.r(x0 - 2, ty - 4 + Math.round(X.wag), 3, 3, col);
const earsPt = (col, inn, h = 3) => (S, X, hx, hy, hw, hh) => { const e = h + X.up + (X.scared ? 1 : 0), tw = X.idle === 2 ? Math.round(Math.sin(X.t * 14)) : 0; S.r(hx, hy + hh, 2, e, col); S.r(hx + hw - 3, hy + hh, 2, e, col); if (inn) { S.px(hx, hy + hh, inn); S.px(hx + hw - 3, hy + hh + tw, inn); } };

const QUAD = {
  coelhinho: (S, X) => quad(S, X, { bw: 11, bh: 7, lh: 3, col: '#f4f0f0', hw: 7, hh: 6, hop: 1, lw: 3, bel: '#ffd0de', sn: [1, 2, '#ffb0c8'],
    tail: (S, X, x0, ty) => S.r(x0 - 3, ty - 5, 4, 4, '#fff'),
    ears: (S, X, hx, hy, hw, hh) => { const e = 7 + X.up * 2 - (X.idle === 1 ? 2 : 0), tw = X.idle === 2 ? Math.round(Math.sin(X.t * 16)) : 0; S.r(hx + 1, hy + hh, 2, e, '#f4f0f0'); S.r(hx + 4 + tw, hy + hh, 2, e, '#f4f0f0'); S.r(hx + 1, hy + hh + 1, 1, e - 2, '#ffb0c8', 0); S.r(hx + 4 + tw, hy + hh + 1, 1, e - 2, '#ffb0c8', 0); }, ear: 8 }),
  gatinho: (S, X) => quad(S, X, { bw: 11, bh: 6, lh: 3, col: '#f0c58a', bel: '#fff0d8', hw: 7, hh: 6, sn: [1, 2, '#ffb0a0'],
    tail: (S, X, x0, ty) => { const w = Math.round(Math.sin(X.t * (X.want ? 9 : 3) + X.seed) * 1.5); S.r(x0 - 2, ty - 5, 2, 4, '#f0c58a'); S.r(x0 - 3 + w, ty - 1, 2, 5, '#f0c58a'); S.r(x0 - 3 + w, ty + 3, 2, 2, '#8a5a2a'); },
    pat: (S, X, x0, by, bw, bh) => { S.r(x0 + 2, by + bh - 1, 2, 1, '#8a5a2a', 0); S.r(x0 + 5, by + bh - 1, 2, 1, '#8a5a2a', 0); S.r(x0 + 8, by + bh - 1, 2, 1, '#8a5a2a', 0); },
    face: (S, X, hx, hy, hw, hh) => { S.px(hx + hw + 1, hy + 2, D); S.px(hx + hw + 1, hy, D); },
    ears: earsPt('#f0c58a', '#ffb0a0', 3), ear: 3 }),
  raposinha: (S, X) => quad(S, X, { bw: 12, bh: 6, lh: 4, col: '#ff9a4a', bel: '#fff3e0', lc: '#3a2a22', lcn: '#3a2a22', hw: 7, hh: 6, sn: [2, 2, '#fff3e0'], eyeLow: 0,
    tail: (S, X, x0, ty) => { const w = Math.round(X.wag * (X.moving ? 1 : 2)); S.r(x0 - 6, ty - 6 + w, 6, 5, '#ff9a4a'); S.r(x0 - 8, ty - 6 + w, 3, 4, '#fff3e0'); },
    face: (S, X, hx, hy, hw) => S.r(hx + hw - 4, hy, 4, 2, '#fff3e0', 0), ears: earsPt('#ff9a4a', '#3a2a22', 4), ear: 4 }),
  lobinho: (S, X) => quad(S, X, { bw: 14, bh: 8, lh: 5, col: '#9aa3b8', bel: '#e8eef8', hw: 8, hh: 7, sn: [3, 3, '#c8d0e0'], lw: 3, stride: 1.4,
    tail: (S, X, x0, ty) => S.r(x0 - 4, ty - 8 + Math.round(X.wag * .5), 4, 6, '#7e8aa6'),
    face: (S, X, hx, hy, hw, hh) => { if (X.angry) { S.r(hx + hw, hy - 1, 3, 1, '#fff', 0); } else S.px(hx + hw + 2, hy + 2, D); },
    pat: (S, X, x0, by, bw, bh) => S.r(x0 + bw - 5, by + bh - 2, 4, 2, '#7e8aa6', 0), ears: earsPt('#7e8aa6', '#e8eef8', 4), ear: 4 }),
  ursinho: (S, X) => quad(S, X, { bw: 14, bh: 9, lh: 4, col: '#b07a4a', lw: 4, hw: 8, hh: 7, sn: [2, 3, '#e0b080'], bel: '#9a6a3c',
    tail: tailStub('#b07a4a'),
    ears: (S, X, hx, hy, hw, hh) => { S.r(hx, hy + hh, 3, 3, '#b07a4a'); S.r(hx + hw - 4, hy + hh, 3, 3, '#b07a4a'); S.px(hx + 1, hy + hh + 1, '#e0b080'); },
    face: (S, X, hx, hy, hw) => S.px(hx + hw + 1, hy + 2, D), ear: 3 }),
  panda: (S, X) => quad(S, X, { bw: 14, bh: 9, lh: 4, col: '#f6f6f6', lc: '#1a1a22', lcn: '#1a1a22', lw: 4, hw: 8, hh: 7, sn: [2, 2, '#f6f6f6'],
    pat: (S, X, x0, by, bw, bh) => S.r(x0 + bw - 6, by, 4, bh, '#1a1a22', 0), tail: tailStub('#f6f6f6'),
    ears: (S, X, hx, hy, hw, hh) => { S.r(hx, hy + hh, 2, 2, '#1a1a22'); S.r(hx + hw - 3, hy + hh, 2, 2, '#1a1a22'); },
    face: (S, X, hx, hy, hw, hh) => { S.r(hx + hw - 4, hy + hh - 4, 3, 3, '#1a1a22', 0); S.px(hx + hw + 1, hy + 3, D); }, ear: 2 }),
  camelo: (S, X) => quad(S, X, { bw: 16, bh: 8, lh: 8, col: '#d6a860', bel: '#b88a40', lw: 3, hw: 6, hh: 5, hx: 2, hy: 2, neck: [3], sn: [2, 3, '#c89850'], stride: 1.3,
    tail: tailStub('#b88a40'), back: undefined,
    pat: (S, X, x0, by, bw, bh) => { S.r(x0 + 4, by + bh, 6, 4, '#c8964a'); S.r(x0 + 5, by + bh + 4, 4, 1, '#c8964a'); },
    ears: (S, X, hx, hy, hw, hh) => S.r(hx, hy + hh, 2, 2, '#d6a860'), face: (S, X, hx, hy, hw) => S.px(hx + hw + 1, hy + 2, D), ear: 2 }),
  vaca: (S, X) => quad(S, X, { bw: 18, bh: 10, lh: 6, col: '#f6f6f6', lc: '#d8d8d8', lcn: '#f6f6f6', lw: 3, hw: 8, hh: 7, bel: '#ffc8c8', sn: [2, 4, '#ffb0b0'],
    tail: (S, X, x0, ty) => { const w = Math.round(Math.sin(X.t * 3 + X.seed)); S.r(x0 - 2 + w, ty - 9, 1, 8, '#2a2a30'); S.r(x0 - 3 + w, ty - 11, 3, 3, '#2a2a30'); },
    pat: (S, X, x0, by, bw, bh) => { S.r(x0 + 3, by + 4, 5, 5, '#2a2a30', 0); S.r(x0 + 10, by + 1, 4, 4, '#2a2a30', 0); S.r(x0 + 1, by + 1, 2, 3, '#2a2a30', 0); S.r(x0 + 8, by - 3 + 3, 3, 2, '#ffb0b0', 0); },
    face: (S, X, hx, hy, hw, hh) => { S.r(hx + 1, hy + 1, 3, 3, '#2a2a30', 0); },
    ears: (S, X, hx, hy, hw, hh) => { S.r(hx - 2, hy + hh - 3, 3, 2, '#2a2a30'); S.r(hx + 1, hy + hh, 1, 3, '#e8e0c0'); S.r(hx + hw - 3, hy + hh, 1, 3, '#e8e0c0'); }, ear: 3 }),
  ovelha: (S, X) => quad(S, X, { bw: 14, bh: 9, lh: 4, col: '#f0eee4', lc: '#4a4238', lcn: '#4a4238', hw: 6, hh: 6, hcol: '#4a4238', hx: 1, sn: [1, 3, '#4a4238'], lw: 2,
    tail: tailStub('#f0eee4'),
    pat: (S, X, x0, by, bw, bh) => { for (let i = 0; i < 4; i++) S.r(x0 + i * 3 - 1, by + bh - 1 + (i % 2), 4, 3, '#fff', 0); S.r(x0 + 3, by + 3, 3, 3, '#e0ddd0', 0); },
    behind: (S, X, hx, hy, hw, hh) => { S.r(hx - 1, hy + hh - 1, 5, 3, '#f0eee4'); },
    ears: (S, X, hx, hy, hw, hh) => { S.r(hx - 2, hy + 2 + (X.idle === 2 ? Math.round(Math.sin(X.t * 12)) : 0), 3, 2, '#4a4238'); }, face: (S, X, hx, hy, hw, hh) => { S.px(hx + hw - 1, hy + hh - 4, '#fff'); }, eyeBack: 1, ear: 3 }),
  cabra: (S, X) => quad(S, X, { bw: 12, bh: 7, lh: 5, col: '#e8e0d0', lc: '#8a8070', lcn: '#8a8070', hw: 6, hh: 6, bel: '#cfc6b4', sn: [2, 3, '#d8cfbb'], lw: 2,
    tail: (S, X, x0, ty) => S.r(x0 - 2, ty - 3 + Math.round(X.wag), 2, 3, '#e8e0d0'),
    pat: (S, X, x0, by, bw, bh) => S.r(x0 + 2, by + bh - 2, 5, 2, '#cfc6b4', 0),
    face: (S, X, hx, hy, hw, hh) => S.r(hx + hw + 1, hy - 3, 1, 3, '#8a8070'),
    ears: (S, X, hx, hy, hw, hh) => { S.r(hx - 2, hy + hh - 2, 3, 1, '#e8e0d0'); S.r(hx + 1, hy + hh, 1, 4, '#8a8070'); S.r(hx, hy + hh + 3, 1, 2, '#8a8070'); S.r(hx + hw - 3, hy + hh, 1, 4, '#8a8070'); S.r(hx + hw - 4, hy + hh + 3, 1, 2, '#8a8070'); }, ear: 5 }),
  javali: (S, X) => quad(S, X, { bw: 16, bh: 9, lh: 4, col: '#6b5646', lc: '#3a2e26', lcn: '#3a2e26', lw: 3, hw: 8, hh: 7, sn: [3, 4, '#8a6a58'], stride: 1.4, hy: -1,
    tail: (S, X, x0, ty) => S.r(x0 - 2, ty - 3, 2, 2, '#3a2e26'),
    pat: (S, X, x0, by, bw, bh) => { for (let i = 0; i < 5; i++) S.r(x0 + 2 + i * 2, by + bh, 1, 2 + (i % 2), '#3a2e26', 0); },
    face: (S, X, hx, hy, hw, hh) => { S.r(hx + hw, hy - 2, 1, 3, '#e8e0c8'); S.r(hx + hw + 1, hy - 3, 1, 2, '#e8e0c8'); S.px(hx + hw + 1, hy + 2, D); },
    ears: (S, X, hx, hy, hw, hh) => S.r(hx + 1, hy + hh, 2, 3, '#3a2e26'), ear: 3 }),
};

/* ───── aves ───── */
function bird(S, X, A) {
  const { col, wing } = A, flying = A.fly, by = flying ? 0 : X.hopY + X.jump, bw = A.bw, bh = A.bh, up = A.upright;
  const fl = flying ? Math.sin(X.t * 18 + X.seed) : X.moving ? Math.sin(X.ph * 1.5) * .4 : 0;
  const lh = flying ? 0 : A.lh ?? 3, waddle = A.waddle && X.moving ? Math.round(Math.sin(X.ph) * 1) : 0;
  if (!flying) { const l1 = X.moving ? Math.max(0, Math.sin(X.ph)) : 0, l2 = X.moving ? Math.max(0, -Math.sin(X.ph)) : 0; S.r(-2, Math.round(l1), 1, lh - Math.round(l1) + by, A.legc || '#ff9a2a'); S.r(1, Math.round(l2), 1, lh - Math.round(l2) + by, A.legc || '#ff9a2a'); if (A.feet) { S.r(-3, Math.round(l1), 3, 1, A.legc, 0); S.r(0, Math.round(l2), 3, 1, A.legc, 0); } }
  A.tail?.(S, X, lh + by, bw);
  S.r(-bw / 2 + waddle, lh + by, bw, bh, col);
  if (A.bel) S.r(-bw / 2 + 2 + waddle, lh + by, bw - 3, up ? bh - 2 : 3, A.bel, 0);
  // asa
  const wy = lh + by + bh - 3 + (flying ? Math.round(fl * 3) : 0);
  if (flying) { S.r(-3, wy + 1, 4, 3 + Math.round(fl * 2), wing || col); S.r(-6, wy + 2 + Math.round(fl * 3), 4, 2, wing || col); }
  else S.r(-bw / 2 + 2 + waddle, lh + by + 1 + (X.moving && A.flap ? Math.round(Math.max(0, fl) * 2) : 0), 4, 3, wing || sh(col, -25), 0);
  const peck = (X.idle === 1 && !flying) ? Math.round((Math.sin(X.t * 9 + X.seed) * .5 + .5) * (up ? 2 : 5)) : 0, hs = A.hs || 5;
  const hx = bw / 2 - 2 + waddle + (A.hx || 0), hy = lh + by + bh - 1 + (up ? 0 : 0) + (A.hy || 0) - peck + (X.up && !flying ? 1 : 0) + (A.bobHead && X.moving ? Math.round(Math.abs(Math.sin(X.ph)) * -1 + 1) : 0);
  if (A.neck) S.r(hx - 1, lh + by + bh - 2, 3, hy - (lh + by + bh - 2) + 1, A.neckc || col);
  S.r(hx, hy, hs, hs, A.hcol || col);
  A.crest?.(S, X, hx, hy, hs);
  A.beak(S, X, hx, hy, hs);
  eye(S, X, hx + hs - 3, hy + hs - 3, { c: A.eyec });
  A.ex?.(S, X, hx, hy, hs, lh + by, bw, bh);
  return { top: hy + hs + (A.crestH || 0) + (flying ? 3 : 0), hx: hx + 2 };
}
const BIRD = {
  passarinho: (S, X) => bird(S, X, { col: '#7fd8ff', wing: '#4aa8e0', bel: '#e6fbff', bw: 8, bh: 6, fly: X.fly, flap: 1, legc: '#ffb13b', lh: 3, hx: 0,
    beak: (S, X, hx, hy, hs) => S.r(hx + hs, hy + 1, 2, 2, '#ffd34d'), crest: (S, X, hx, hy) => { S.r(hx + 1, hy + 5, 1, 2, '#4aa8e0'); S.r(hx + 2, hy + 5, 1, 3, '#4aa8e0'); },
    tail: (S, X, lh, bw) => S.r(-bw / 2 - 3, lh + 1 + Math.round(X.wag * .6), 4, 2, '#4aa8e0'), crestH: 3 }),
  pato: (S, X) => bird(S, X, { col: '#f6f0e0', wing: '#d8d0b8', bel: '#fff', bw: 11, bh: 6, waddle: 1, legc: '#ff9a2a', feet: 1, lh: 3, hs: 5, hy: 1, hx: 0, neck: 1,
    beak: (S, X, hx, hy, hs) => S.r(hx + hs, hy, 4, 2, '#ff9a2a'), tail: (S, X, lh) => S.r(-8, lh + 4 + Math.round(X.wag * .5), 3, 3, '#f6f0e0'), hcol: '#5a8a4a', neckc: '#5a8a4a' }),
  pombo: (S, X) => bird(S, X, { col: '#b9c0d8', wing: '#8a92b0', bel: '#d8dcec', bw: 9, bh: 6, bobHead: 1, legc: '#e8788a', lh: 3, hs: 5,
    beak: (S, X, hx, hy, hs) => S.r(hx + hs, hy + 1, 2, 1, '#e8c8c8'), tail: (S, X, lh) => S.r(-8, lh + 1, 4, 2, '#6b7396'), hcol: '#8a92b0',
    ex: (S, X, hx, hy, hs, lh) => S.r(hx - 1, hy - 1, 3, 2, '#5ac8a0', 0) }),
  gaivota: (S, X) => bird(S, X, { col: '#ffffff', wing: '#a8b2c8', bel: '#fff', bw: 11, bh: 6, fly: X.fly, legc: '#ffb13b', lh: 4, hs: 5, flap: 1,
    beak: (S, X, hx, hy, hs) => { S.r(hx + hs, hy + 1, 3, 2, '#ffb13b'); S.px(hx + hs + 2, hy, '#e8503a'); }, tail: (S, X, lh) => S.r(-9, lh + 2, 4, 2, '#a8b2c8') }),
  coruja: (S, X) => bird(S, X, { col: '#a07a55', wing: '#7a5a3a', bel: '#e0c8a0', bw: 9, bh: 9, upright: 1, hs: 8, hy: -3, hx: -1, legc: '#e0a030', lh: 2, eyec: '#ffe9a0',
    beak: (S, X, hx, hy, hs) => S.r(hx + 3, hy + 1, 2, 2, '#ffb13b', 1),
    crest: (S, X, hx, hy, hs) => { S.r(hx, hy + hs, 2, 3, '#7a5a3a'); S.r(hx + hs - 2, hy + hs, 2, 3, '#7a5a3a'); },
    ex: (S, X, hx, hy, hs) => { const w = X.blink ? 1 : 3; S.r(hx + 1, hy + 3, 3, w, '#ffe9a0', 0); S.r(hx + 5, hy + 3, 3, w, '#ffe9a0', 0); if (!X.blink) { S.px(hx + 2 + (X.f !== X.f ? 0 : 0), hy + 4, D); S.px(hx + 6, hy + 4, D); } },
    tail: (S, X, lh) => S.r(-6, lh, 3, 3, '#7a5a3a'), crestH: 3 }),
  pinguim: (S, X) => bird(S, X, { col: '#2b3250', wing: '#1a2038', bel: '#fff', bw: 9, bh: 11, upright: 1, waddle: 1, legc: '#ffb13b', feet: 1, lh: 2, hs: 6, hy: -3, hx: -1, bob: 1,
    beak: (S, X, hx, hy, hs) => S.r(hx + hs, hy + 1, 3, 2, '#ffb13b'), ex: (S, X, hx, hy, hs, lh, bw, bh) => { S.r(-bw / 2 - 1 + (X.moving ? Math.round(Math.sin(X.ph) * 1) : 0), lh + 2, 2, 6, '#1a2038'); } }),
  galinha: (S, X) => bird(S, X, { col: '#fff3d6', wing: '#e8d8b0', bel: '#fffaf0', bw: 10, bh: 7, legc: '#ffb13b', lh: 3, hs: 5, hy: 1, bobHead: 1,
    beak: (S, X, hx, hy, hs) => { S.r(hx + hs, hy + 1, 2, 2, '#ffb13b'); S.r(hx + hs - 1, hy - 1, 2, 2, '#e8503a', 0); },
    crest: (S, X, hx, hy, hs) => { S.r(hx + 1, hy + hs, 3, 2, '#e8503a'); S.r(hx + 2, hy + hs + 2, 1, 1, '#e8503a'); },
    tail: (S, X, lh) => { S.r(-9, lh + 3, 3, 5, '#e8d8b0'); S.r(-8, lh + 7, 2, 2, '#e8d8b0'); }, crestH: 3 }),
};

/* ───── insetos, aranha, morcego ───── */
const BUG = {
  borboleta: (S, X) => { const fl = Math.abs(Math.sin(X.t * 12 + X.seed)), w = 1 + Math.round(fl * 5), y = 8 + Math.round(Math.sin(X.t * 3 + X.seed) * 2);
    S.r(-1, y - 2, 2, 5, '#4a2a3a'); S.px(-1, y + 3, '#4a2a3a'); S.px(1, y + 3, '#4a2a3a');
    S.r(-w - 1, y + 1, w, 5, '#ff9ad5'); S.r(1, y + 1, w, 5, '#ff9ad5'); S.r(-w, y - 2, Math.max(1, w - 1), 3, '#ffe36e'); S.r(1, y - 2, Math.max(1, w - 1), 3, '#ffe36e'); S.px(-w, y + 3, '#fff', 0); S.px(w, y + 3, '#fff', 0);
    return { top: y + 8, hx: 0, air: y }; },
  libelula: (S, X) => { const y = 9 + Math.round(Math.sin(X.t * 2 + X.seed) * 2), fl = Math.sin(X.t * 34 + X.seed) > 0 ? 1 : 0, W = 'rgba(210,245,255,.9)';
    S.r(-9, y, 12, 2, '#8be9ff'); S.r(-9, y, 4, 2, '#4aa8d8'); S.r(-6, y, 1, 2, '#fff', 0); S.r(3, y - 1, 4, 4, '#8be9ff'); eye(S, X, 5, y + 1, { noBlink: 1 }); S.r(5, y + 1, 2, 2, '#4a8a6a', 0); S.px(6, y + 2, '#fff');
    S.r(-4, y + 2, 3, 5 - fl * 2, W); S.r(0, y + 2, 3, 5 - fl * 2, W); S.r(-6, y + 2, 2, 4 + fl, W); S.r(2, y + 2, 2, 4 + fl, W);
    return { top: y + 9, hx: 2, air: y }; },
  aranha: (S, X) => { const by = X.hopY + X.jump + (X.angry ? 1 : 0);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const o = X.moving ? Math.round(Math.sin(X.ph * 1.4 + i * 1.3 + (s > 0 ? 1 : 0))) : 0; S.r(s * (3 + i) - (s < 0 ? 1 : 0) , 1 + o + (i === 0 ? 2 : 0), 1, 3 - (i === 3 ? 0 : 0), '#2a2438', 0); S.r(s * (5 + i) - (s < 0 ? 1 : 0), 0 + o, 1, 2, '#2a2438', 0); S.r(s * 3 - (s < 0 ? 1 : 0) + s * i, 3 + o, 3, 1, '#2a2438', 0); }
    S.r(-4, 2 + by, 6, 5, '#2a2438'); S.r(2, 2 + by, 4, 4, '#3a3050'); S.r(-3, 4 + by, 2, 2, '#ff4a6a', 0); // marca vermelha nas costas
    S.r(5, 4 + by, 1, 1, X.angry ? '#ff4a4a' : '#ff4a6a', 0); S.r(6, 3 + by, 1, 1, '#ff4a6a', 0); S.r(5, 2 + by, 1, 1, '#ff4a6a', 0);
    return { top: 10, hx: 1 }; },
  morcego: (S, X) => { const fl = Math.sin(X.t * 16 + X.seed), y = 9 + Math.round(Math.sin(X.t * 2 + X.seed) * 2), w = 3 + Math.round(Math.abs(fl) * 2);
    S.r(-2, y, 4, 5, '#4a3a66'); S.r(-3, y + 4, 2, 3, '#4a3a66'); S.r(1, y + 4, 2, 3, '#4a3a66');
    S.r(-2 - w, y + 2 + Math.round(fl * 3), w, 3, '#4a3a66'); S.r(2, y + 2 + Math.round(fl * 3), w, 3, '#4a3a66'); S.r(-2 - w, y + 1 + Math.round(fl * 3), 2, 2, '#4a3a66'); S.r(2 + w - 2, y + 1 + Math.round(fl * 3), 2, 2, '#4a3a66');
    S.r(-1, y + 3, 1, 1, X.angry ? '#ff4a4a' : '#ff7a9a', 0); S.r(1, y + 3, 1, 1, X.angry ? '#ff4a4a' : '#ff7a9a', 0); if (X.angry || X.idle) { S.r(-1, y, 1, 1, '#fff', 0); S.r(1, y, 1, 1, '#fff', 0); }
    return { top: y + 8, hx: 0, air: y }; },
};

/* ───── caranguejo e escorpião ───── */
const CRAB = {
  caranguejo: (S, X) => { const cl = X.angry || X.scared ? Math.sin(X.t * 14) : Math.sin(X.t * 4 + X.seed), by = X.jump, side = X.moving ? Math.round(Math.sin(X.ph)) : 0;
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const o = X.moving ? (Math.sin(X.ph * 1.2 + i + (s > 0 ? 2 : 0)) > 0 ? 1 : 0) : 0; S.r(s * (3 + i * 1.5 | 0) - (s < 0 ? 1 : 0) + s * 2, o, 1, 3, '#d84a3a', 0); }
    S.r(-5, 2 + by, 10, 5, '#ff6a5a'); S.r(-4, 3 + by, 8, 1, '#ffb0a0', 0);
    for (const s of [-1, 1]) { const up = s < 0 ? Math.round(cl) : Math.round(-cl); S.r(s * 7 - (s < 0 ? 3 : 0), 5 + by + up + 1, 4, 3, '#ff6a5a'); S.r(s * 5 - (s < 0 ? 1 : 0), 4 + by, 2, 2, '#ff6a5a'); S.px(s * 7 - (s < 0 ? 0 : -3), 8 + by + up, D); S.r(s * 2 - (s < 0 ? 1 : 0), 7 + by, 1, 3, '#ff6a5a', 0); S.px(s * 2 - (s < 0 ? 1 : 0), 10 + by, '#fff'); S.px(s * 2 - (s < 0 ? 1 : 0), 10 + by, X.blink ? '#ff6a5a' : '#fff'); }
    void side; return { top: 12, hx: 0 }; },
  escorpiao: (S, X) => { const by = X.jump, sw = Math.sin(X.t * (X.angry ? 10 : 3) + X.seed);
    for (let i = 0; i < 4; i++) { const o = X.moving ? (Math.sin(X.ph * 1.3 + i) > 0 ? 1 : 0) : 0; S.r(-3 + i * 2, o, 1, 3, '#5a3a1a', 0); }
    S.r(-5, 2 + by, 10, 4, '#c4803a'); S.r(-3, 5 + by, 5, 1, '#e0a060', 0);
    // cauda curvada com ferrão
    S.r(-7, 3 + by, 2, 2, '#c4803a'); S.r(-9, 5 + by, 2, 3, '#c4803a'); S.r(-9 + 1, 8 + by, 3, 2, '#c4803a'); S.r(-7 + Math.round(sw), 10 + by, 3, 2, '#c4803a'); S.r(-5 + Math.round(sw), 11 + by, 2, 2, '#ff4a4a');
    for (const dy of [0, 1]) { S.r(5, 3 + by + dy * 2, 3, 2, '#c4803a'); S.r(7 + Math.round(sw * .5), 5 + by + dy * 2 - dy, 3, 2, '#e0a060'); }
    S.r(4, 5 + by, 1, 1, X.angry ? '#ff4a4a' : D, 0); return { top: 14, hx: 0 }; },
};

/* ───── répteis ───── */
function tongue(S, X, x, y) { if (((X.t * 1.3 + X.seed) % 3) > 2.7 || X.angry) { S.r(x, y, 3, 1, '#e8503a', 0); S.r(x + 3, y + 1, 1, 1, '#e8503a', 0); S.r(x + 3, y - 1, 1, 1, '#e8503a', 0); } }
const REP = {
  cobra: (S, X) => { const n = 9, wv = X.moving ? 2.2 : 1, raised = X.angry || X.curious || X.noticed || X.idle === 2;
    for (let i = n - 1; i >= 0; i--) { const wx = -i * 2 - 2, wy = Math.round(Math.sin(X.ph * .8 + X.t * 2 + i * .9) * wv) + 1; S.r(wx, wy, 4, 4, i % 2 ? '#2f6a2a' : '#6ab04c'); }
    const hh = raised ? 9 : 2; for (let k = 0; k < hh; k += 2) S.r(1, 2 + k, 4, 3, k % 4 ? '#6ab04c' : '#2f6a2a');
    if (X.angry) { S.r(-1, 2 + hh, 8, 4, '#6ab04c'); S.r(0, 3 + hh, 6, 2, '#e8e0a0', 0); }
    S.r(1, 2 + hh, 6, 4, '#6ab04c'); eye(S, X, 4, 4 + hh - 1 + 1); tongue(S, X, 7, 3 + hh); if (X.angry) { S.px(5, 2 + hh, '#fff'); S.px(6, 2 + hh, '#fff'); }
    return { top: 8 + hh, hx: 4 }; },
  lagarto: (S, X) => { const bob = X.moving ? 0 : Math.round(Math.sin(X.t * 5 + X.seed) * .5 + .5), sw = Math.sin(X.ph);
    const lg = (lx, k) => { const l = X.moving ? Math.max(0, Math.sin(X.ph + k)) : 0; S.r(lx + (X.moving ? Math.round(Math.cos(X.ph + k)) : 0), Math.round(l), 2, 2 - Math.round(l * .5), '#8a7a20'); };
    lg(-5, 0); lg(3, Math.PI); S.r(-6 + Math.round(sw), 2, 3, 2, '#d8c050'); S.r(-9 + Math.round(sw * 2), 2, 3, 1, '#d8c050'); S.r(-12 + Math.round(sw * 2.5), 3, 3, 1, '#d8c050');
    S.r(-5, 2, 11, 3, '#d8c050'); S.r(-3, 4, 7, 1, '#e8d878', 0); for (let i = 0; i < 3; i++) S.r(-3 + i * 3, 5, 1, 1, '#8a7a20', 0);
    lg(-3, Math.PI); lg(5, 0); const hy = 3 + bob + (X.up ? 1 : 0) - X.dip; S.r(5, hy, 5, 3, '#d8c050'); eye(S, X, 7, hy + 1); tongue(S, X, 10, hy + 1);
    return { top: 9, hx: 7 }; },
  jacare: (S, X) => { const sw = Math.sin(X.t * (X.moving ? 6 : 1.5) + X.seed), open = X.angry ? 2 + Math.round((Math.sin(X.t * 12) * .5 + .5) * 2) : X.idle === 1 ? 2 : 0;
    const lg = (lx, k) => { const l = X.moving ? Math.max(0, Math.sin(X.ph + k)) : 0; S.r(lx, Math.round(l), 3, 3 - Math.round(l), '#3a7a2a'); };
    lg(-10, 0); lg(5, Math.PI);
    for (let i = 0; i < 5; i++) S.r(-16 + i * 3, 3 + Math.round(sw * (1 - i / 5) * 1.5), 4, 3 - Math.round(i / 4), '#4a8a3a');
    S.r(-5, 3, 14, 5, '#4a8a3a'); S.r(-5, 3, 14, 2, '#cfe8a0', 0); for (let i = 0; i < 5; i++) S.r(-4 + i * 3, 8, 2, 1, '#2f6a2a', 0);
    lg(-6, Math.PI); lg(8, 0);
    S.r(9, 3, 8, 3, '#4a8a3a'); if (open) { S.r(9, 3 - open + 1, 8, 1, '#4a8a3a', 0); S.r(9, 3 + 3, 8, 3, '#4a8a3a'); S.r(10, 3 + 3, 7, 1, '#e8503a', 0); for (let i = 0; i < 4; i++) S.px(10 + i * 2, 3 + 3 - 0, '#fff'); } else S.r(9, 6, 8, 2, '#4a8a3a');
    S.r(10, 8, 3, 2, '#4a8a3a'); eye(S, X, 11, 9); S.px(16, 7, D);
    return { top: 13, hx: 12 }; },
};

/* ───── tartaruga e sapinho ───── */
const SHELL = {
  tartaruga: (S, X) => { const hide = X.scared || X.noticed, lg = (lx, k) => { const l = X.moving ? Math.max(0, Math.sin(X.ph * .7 + k)) : 0; S.r(lx, Math.round(l), 3, 2 - Math.round(l * .5), '#58b94f'); };
    lg(-6, 0); lg(2, Math.PI); S.r(-7, 2, 14, 7, '#8a6a3a'); S.r(-6, 8, 12, 1, '#a88a50', 0); S.r(-5, 3, 4, 3, '#a88a50', 0); S.r(0, 3, 4, 3, '#a88a50', 0); S.r(-3, 6, 4, 2, '#a88a50', 0); S.r(2, 6, 3, 2, '#6a4a2a', 0);
    lg(-3, Math.PI); lg(5, 0); S.r(-8, 2, 2, 2, '#58b94f');
    if (hide) S.r(7, 3, 2, 3, '#58b94f'); else { const hy = 3 + (X.up ? 1 : 0) - (X.idle === 1 ? 1 : 0); S.r(7, hy, 5, 4, '#58b94f'); eye(S, X, 10, hy + 2); }
    return { top: 12, hx: 9 }; },
  sapinho: (S, X) => { const hop = X.moving ? Math.round(Math.abs(Math.sin(X.ph * .7)) * 4) : 0, by = hop + X.jump, th = Math.sin(X.t * 4 + X.seed) * .5 + .5;
    S.r(-5, by, 3, 2, '#2f8a4a'); S.r(2, by, 3, 2, '#2f8a4a'); if (hop) { S.r(-7, by + 1, 3, 1, '#2f8a4a', 0); }
    S.r(-5, 2 + by, 10, 5, '#6fd27a'); S.r(-4, 2 + by, 8, 2 + Math.round(th), '#cfffd6', 0); S.r(-3, 5 + by, 2, 2, '#2f8a4a', 0); S.r(1, 6 + by, 2, 2, '#2f8a4a', 0);
    S.r(-1, 6 + by, 6, 3, '#6fd27a'); S.r(-1, 8 + by, 3, 2, '#6fd27a'); S.r(2, 8 + by, 3, 2, '#6fd27a');
    S.px(0, 9 + by, '#fff', 0); S.px(0, 9 + by, X.blink ? '#6fd27a' : '#fff'); S.px(3, 9 + by, X.blink ? '#6fd27a' : '#fff'); S.px(0, 9 + by, X.blink ? '#6fd27a' : D); S.px(3, 9 + by, X.blink ? '#6fd27a' : D);
    S.r(5, 3 + by, 3, 2, '#6fd27a'); if (X.idle === 1 || X.want) { S.r(7, 4 + by, 4 + Math.round(Math.sin(X.t * 20) * 1), 1, '#e8503a', 0); }
    return { top: 12 + by, hx: 2 }; },
};

/* ───── mascotes de ovo (pets): corpo inteiro, um desenho para cada um ───── */
const wingFlap = (S, X, x, y, w, h, col, up = 1) => { const fl = Math.sin(X.t * (X.moving ? 14 : 5) + X.seed), k = Math.round(fl * 2); S.r(x, y + (up ? k : 0), w, h, col); S.r(x - 2, y + h - 1 + (up ? k * 1.5 | 0 : 0), w, 2, col); };
const PET = {
  pintinho: (S, X) => bird(S, X, { col: '#ffe27a', wing: '#ffd04a', bel: '#fff3b8', bw: 9, bh: 8, hs: 6, hy: -1, hx: -1, legc: '#ff9a2a', lh: 2, flap: 1,
    beak: (S, X, hx, hy, hs) => S.r(hx + hs, hy + 1, 2, 2, '#ff9a2a'), crest: (S, X, hx, hy, hs) => { S.r(hx + 2, hy + hs, 1, 2, '#ffd04a'); S.r(hx + 3, hy + hs, 1, 3, '#ffd04a'); },
    tail: (S, X, lh) => S.r(-7, lh + 4 + Math.round(X.wag * .6), 3, 3, '#ffd04a'), crestH: 3, ex: (S, X, hx, hy, hs) => S.r(hx + 1, hy + 1, 2, 1, '#ffb0a0', 0) }),
  joaninha: (S, X) => { const by = X.hopY + (X.moving ? 0 : X.up), open = X.idle === 1 || X.want || X.moving && Math.sin(X.ph * 2) > .6;
    for (const s of [-3, 0, 3]) { const o = X.moving ? (Math.sin(X.ph * 1.3 + s) > 0 ? 1 : 0) : 0; S.r(s - 1, o, 1, 3, D, 0); S.r(s + 2, o, 1, 3, D, 0); }
    S.r(-6, 2 + by, 12, 7, '#ff5a5f'); S.r(-5, 8 + by, 10, 2, '#ff5a5f'); S.r(0, 2 + by, 1, 8, D, 0); if (open) { S.r(-7, 9 + by, 3, 3, 'rgba(255,255,255,.7)', 0); S.r(4, 9 + by, 3, 3, 'rgba(255,255,255,.7)', 0); }
    S.r(-4, 4 + by, 2, 2, D, 0); S.r(2, 5 + by, 2, 2, D, 0); S.r(-3, 8 + by, 1, 1, D, 0); S.r(3, 3 + by, 1, 1, D, 0);
    S.r(6, 3 + by, 4, 5, D); S.r(7, 6 + by, 1, 2, '#fff', 0); S.r(9, 6 + by, 1, 2, X.blink ? D : '#fff', 0); S.px(8, 9 + by, D); S.px(10, 10 + by, D); S.px(6, 9 + by, D);
    return { top: 12 + by, hx: 7 }; },
  dragaozinho: (S, X) => quad(S, X, { bw: 11, bh: 7, lh: 3, col: '#7a4dff', bel: '#d9c8ff', hw: 7, hh: 6, sn: [2, 3, '#9a78ff'], lc: '#5a30d0', hy: 1,
    tail: (S, X, x0, ty) => { const w = Math.round(X.wag * .8); S.r(x0 - 4, ty - 5 + w, 4, 3, '#7a4dff'); S.r(x0 - 7, ty - 4 + w, 3, 2, '#7a4dff'); S.r(x0 - 9, ty - 5 + w, 2, 4, '#ffd34d'); for (let i = 0; i < 3; i++) S.r(x0 + 1 + i * 3, ty, 2, 2, '#ffd34d', 0); },
    back: (S, X, x0, by, bh) => wingFlap(S, X, x0 + 1, by + bh, 5, 5, '#a78bff'),
    ears: (S, X, hx, hy, hw, hh) => { S.r(hx + 1, hy + hh, 1, 3, '#ffd34d'); S.r(hx + hw - 3, hy + hh, 1, 3, '#ffd34d'); },
    ex: (S, X, hx, hy, hw, hh) => { if (X.idle === 1 || X.angry || X.want) { const k = Math.round(Math.sin(X.t * 22) * 1); S.r(hx + hw + 2, hy + 1, 3, 2 + k, '#ff9a3d', 0); S.r(hx + hw + 3, hy + 1, 2, 1, '#ffe36e', 0); } }, ear: 3 }),
  unicornio: (S, X) => quad(S, X, { bw: 12, bh: 7, lh: 6, col: '#fdf0ff', lc: '#d8c0e8', bel: '#f3dcff', hw: 6, hh: 6, hx: 1, hy: 1, sn: [2, 3, '#ffd0f0'], lw: 2,
    tail: (S, X, x0, ty) => { const w = Math.round(Math.sin(X.t * 3 + X.seed) * 1.5), c4 = ['#ff9ac8', '#ffd34d', '#8be9ff', '#b79cff']; for (let i = 0; i < 4; i++) S.r(x0 - 3 + (i % 2) + w, ty - 2 - i * 2, 3, 2, c4[i]); },
    pat: (S, X, x0, by, bw, bh) => { const c4 = ['#ff9ac8', '#ffd34d', '#8be9ff', '#b79cff']; for (let i = 0; i < 4; i++) S.r(x0 + 1 + i * 3, by + bh, 3, 2, c4[i], 0); },
    ears: (S, X, hx, hy, hw, hh) => { S.r(hx + 1, hy + hh, 2, 2, '#fdf0ff'); S.r(hx + hw - 2, hy + hh, 1, 5, '#ffd34d'); S.px(hx + hw - 2, hy + hh + 4, '#fff6b8'); },
    face: (S, X, hx, hy, hw, hh) => { S.r(hx - 1, hy, 2, hh, '#ff9ac8', 0); }, ear: 5 }),
  fenix: (S, X) => { const y = 7 + Math.round(Math.sin(X.t * 2.5 + X.seed) * 2) + X.up, fl = Math.sin(X.t * 12 + X.seed), k = Math.round(fl * 3), tl = Math.round(Math.sin(X.t * 5 + X.seed) * 1.5);
    S.r(-4 + tl, y - 7, 2, 6, '#ff5a1a', 0); S.r(-6 + tl * 2, y - 9, 2, 5, '#ffb13b', 0); S.r(-2, y - 8, 2, 5, '#ffe36e', 0);
    S.r(-6, y + 2 + (k > 0 ? 1 : 0), 6, 4 + k, '#ff7a2a'); S.r(-9, y + 3 + k, 4, 3, '#ffb13b'); S.r(1, y + 2 + (k > 0 ? 1 : 0), 4, 4 + k, '#ff7a2a'); S.r(-1, y + 5 + k, 5, 3, '#ffb13b');
    S.r(-5, y - 1, 10, 6, '#ff9a3d'); S.r(-3, y - 1, 6, 3, '#ffe36e', 0); S.r(3, y + 4, 5, 5, '#ff9a3d'); S.r(8, y + 5, 2, 2, '#ffd34d'); eye(S, X, 6, y + 6); S.r(4, y + 9, 1, 2, '#ff5a1a'); S.r(6, y + 9, 1, 3, '#ffb13b'); S.r(5, y + 10, 1, 2, '#ffe36e', 0);
    return { top: y + 13, hx: 6, air: y }; },
  tigre: (S, X) => quad(S, X, { bw: 13, bh: 8, lh: 4, col: '#ffb13b', bel: '#fff3e0', hw: 7, hh: 6, sn: [2, 2, '#fff3e0'], lc: '#e8901a', lw: 3,
    tail: (S, X, x0, ty) => { const w = Math.round(Math.sin(X.t * 4 + X.seed)); S.r(x0 - 3, ty - 5 + w, 3, 2, '#ffb13b'); S.r(x0 - 5, ty - 3 + w, 3, 2, '#1a1a22'); S.r(x0 - 6, ty - 1 + w, 3, 2, '#ffb13b'); },
    pat: (S, X, x0, by, bw, bh) => { for (let i = 0; i < 4; i++) S.r(x0 + 2 + i * 3, by + 3, 1, bh - 3, '#1a1a22', 0); },
    face: (S, X, hx, hy, hw, hh) => { S.r(hx + 1, hy + hh - 1, 1, 1, '#1a1a22', 0); S.r(hx + 3, hy + hh - 1, 1, 1, '#1a1a22', 0); S.px(hx + hw + 1, hy + 1, D); },
    ears: earsPt('#ffb13b', '#1a1a22', 3), ear: 3 }),
  golem: (S, X) => { const sw = X.moving ? Math.sin(X.ph) : 0, by = Math.round(Math.abs(sw) * 1) + X.hopY, fl = Math.sin(X.t * 2 + X.seed);
    S.r(-4, 0, 3, 4 - Math.round(Math.max(0, sw)), '#5aa8c8'); S.r(1, 0, 3, 4 - Math.round(Math.max(0, -sw)), '#5aa8c8');
    S.r(-5, 4 + by, 10, 8, '#8be9ff'); S.r(-3, 5 + by, 3, 4, '#c8f6ff', 0); S.r(1, 8 + by, 3, 3, '#5aa8c8', 0); S.px(-4, 10 + by, '#fff');
    S.r(-8, 5 + by + Math.round(sw), 3, 6, '#6fcde8'); S.r(5, 5 + by - Math.round(sw), 3, 6, '#6fcde8');
    S.r(-3, 12 + by, 7, 5, '#a8f0ff'); S.r(-2, 17 + by, 1, 2, '#c8f6ff', 0); S.r(1, 17 + by, 1, 3, '#c8f6ff', 0); S.r(2, 14 + by, 2, 1, X.blink ? '#a8f0ff' : '#fff', 0); S.r(-2, 14 + by, 2, 1, X.blink ? '#a8f0ff' : '#fff', 0);
    S.r(-9, 15 + Math.round(fl * 2), 2, 3, '#c8f6ff', 0); S.r(8, 13 - Math.round(fl * 2), 2, 3, '#c8f6ff', 0);
    return { top: 21 + by, hx: 0 }; },
  dragaorei: (S, X) => quad(S, X, { bw: 15, bh: 9, lh: 5, col: '#e8505b', bel: '#ffd0a0', hw: 8, hh: 7, sn: [3, 3, '#f0707a'], lc: '#b8303c', lw: 3, hy: 1, stride: 1.2,
    tail: (S, X, x0, ty) => { const w = Math.round(X.wag * .8); S.r(x0 - 4, ty - 6 + w, 5, 4, '#e8505b'); S.r(x0 - 8, ty - 5 + w, 4, 3, '#e8505b'); S.r(x0 - 11, ty - 6 + w, 3, 5, '#ffd34d'); for (let i = 0; i < 4; i++) S.r(x0 + 1 + i * 3, ty, 2, 3, '#ffd34d', 0); },
    back: (S, X, x0, by, bh) => wingFlap(S, X, x0 + 1, by + bh, 7, 7, '#ff8a92'),
    ears: (S, X, hx, hy, hw, hh) => { S.r(hx, hy + hh, 2, 2, '#ffd34d'); S.r(hx + 2, hy + hh, 2, 4, '#ffd34d'); S.r(hx + 4, hy + hh, 2, 2, '#ffd34d'); S.r(hx + hw - 2, hy + hh, 1, 3, '#fff0a0'); },
    ex: (S, X, hx, hy, hw, hh) => { if (X.idle === 1 || X.angry || X.want) { const k = Math.round(Math.sin(X.t * 22)); S.r(hx + hw + 3, hy + 1, 4, 3 + k, '#ff9a3d', 0); S.r(hx + hw + 4, hy + 2, 3, 1, '#ffe36e', 0); } }, ear: 4 }),
  espirito: (S, X) => { const y = 5 + Math.round(Math.sin(X.t * 2 + X.seed) * 2) + X.up, W = 'rgba(214,200,255,.95)', tl = Math.round(Math.sin(X.t * 5 + X.seed) * 1);
    S.r(-5, y + 4, 10, 7, W); S.r(-4, y + 11, 8, 2, W); S.r(-3, y + 13, 6, 2, W); S.r(-5, y, 3, 4, W, 0); S.r(2, y, 3, 4, W, 0);
    S.r(-5, y + 1, 10, 3, W); S.r(-6 + tl, y + 3, 2, 3, W); S.r(5 - tl, y + 3, 2, 3, W); S.r(-6, y - 1, 12, 2, 'rgba(230,222,255,.95)', 0);
    S.r(-3, y + 7, 2, X.blink ? 1 : 3, D, 0); S.r(2, y + 7, 2, X.blink ? 1 : 3, D, 0); S.px(-3, y + 8, '#fff'); S.px(2, y + 8, '#fff'); S.r(-4, y + 5, 2, 1, '#ffb0e0', 0); S.r(3, y + 5, 2, 1, '#ffb0e0', 0);
    S.r(-1, y + 11, 3, 1, D, 0); const a = X.t * 1.6 + X.seed; for (let i = 0; i < 3; i++) { const aa = a + i * 2.1; S.r(Math.round(Math.cos(aa) * 9) - 1, y + 7 + Math.round(Math.sin(aa) * 4), 2, 2, i === 1 ? '#fff6b8' : '#ffe36e', 0); }
    return { top: y + 17, hx: 0, air: y }; },
};

/* ───── monstros ───── */
function blobArt(S, X, A) {
  const w = A.w, sq = X.moving ? Math.round(Math.sin(X.ph * .9) * (A.h / 7)) : Math.round(X.breathe * (A.h / 14)), h = A.h - sq + X.jump + X.hopY;
  for (let i = 0; i < h; i++) { const yy = (i + .5) / h, ww = Math.max(2, Math.round((w + sq) * Math.sqrt(1 - yy * yy * .92))); S.r(-Math.round(ww / 2), i, ww, 1, i > h * .66 ? A.hi : A.col); }
  S.r(-Math.round(w / 2) + 1, 0, w - 2, Math.max(1, Math.round(A.h / 9)), A.dk, 0);
  S.r(-Math.round(w * .28), Math.round(h * .68), Math.max(2, Math.round(w / 6)), Math.max(1, Math.round(w / 10)), '#fff', 0);
  const ey = Math.round(h * .38), g = Math.max(3, Math.round(w / 4)), ex = Math.round(w * .06);
  eye(S, X, ex, ey, { c: D }); eye(S, X, ex + g, ey, { c: D });
  if (X.angry) S.r(ex, ey - 2, g + 2, 1, D, 0); else S.r(ex + 1, ey - 2, g, 1, A.dk, 0);
  if (A.crown) { const cy = h - 1, cw = Math.round(w * .5); S.r(-Math.round(cw / 2), cy, cw, 3, A.gold); for (let k = 0; k < 4; k++) S.r(-Math.round(cw / 2) + k * Math.round(cw / 3.2), cy + 3, 3, 3, A.gold); S.r(-1, cy + 1, 3, 2, '#ff4a6a', 0); }
  if (X.angry) { S.r(ex, ey - 4 + 2, 2, 1, '#ff3b3b', 0); }
  return { top: h + (A.crown ? 6 : 1), hx: 0 };
}
const MON = {
  gosma: (S, X) => blobArt(S, X, { w: 13, h: 9, col: '#7ad66a', hi: '#9fe888', dk: '#4a9a44' }),
  reigosma: (S, X) => blobArt(S, X, { w: 30, h: 22, col: '#58b84a', hi: '#7ad66a', dk: '#357a30', crown: 1, gold: '#ffd34d' }),
  cogumonstro: (S, X) => { const by = X.hopY + X.jump, sw = Math.round(X.swing * 2);
    S.r(-4 + sw, 0, 3, 3 + by, '#e8dcc0'); S.r(2 - sw, 0, 3, 3 + by, '#e8dcc0'); S.r(-5, 3 + by, 10, 6, '#f4e8d0');
    S.r(-10, 8 + by, 20, 5, '#c8503a'); S.r(-8, 12 + by, 16, 2, '#c8503a'); S.r(-10, 8 + by, 20, 1, '#8a2a22', 0);
    S.r(-7, 10 + by, 3, 2, '#fff', 0); S.r(2, 12 + by, 3, 2, '#fff', 0); S.r(6, 9 + by, 2, 2, '#fff', 0);
    eye(S, X, 0, 5 + by); eye(S, X, 3, 5 + by); if (X.angry) S.r(0, 3 + by, 4, 1, D, 0);
    return { top: 15 + by, hx: 1 }; },
  esqueleto: (S, X) => { const by = X.jump, sw = Math.round(X.swing * 2), B = '#e8e4d4', Bd = '#b8b4a4';
    S.r(-3 + sw, 0, 2, 6, B); S.r(1 - sw, 0, 2, 6, B); S.r(-4, 6 + by, 8, 6, B); S.r(-3, 7 + by, 6, 1, Bd, 0); S.r(-3, 9 + by, 6, 1, Bd, 0);
    S.r(3, 6 + by + Math.round(sw * .5), 2, 5, B); S.r(-5, 6 + by - Math.round(sw * .5), 2, 5, Bd);
    S.r(-4, 12 + by, 8, 6, B); S.r(-4, 12 + by, 8, 1, Bd, 0); S.r(-3, 15 + by, 2, 2, X.angry ? '#ff3b3b' : D, 0); S.r(1, 15 + by, 2, 2, X.angry ? '#ff3b3b' : D, 0);
    S.r(-1, 13 + by, 2, 1, D, 0);
    if (X.angry) S.r(5, 9 + by, 6, 2, '#a8a8b8'); // espadinha
    return { top: 19 + by, hx: 0 }; },
  fantasma: (S, X) => { const y = 5 + Math.round(Math.sin(X.t * 2 + X.seed) * 2), C = '#cfd8ff', tl = Math.round(Math.sin(X.t * 5 + X.seed));
    S.r(-5, y + 5, 10, 8, C); S.r(-4, y + 13, 8, 2, C); S.r(-6, y + 7, 2, 4, C); S.r(4, y + 7, 2, 4, C);
    S.r(-5, y + 1 + tl, 3, 4, C); S.r(-1, y - 1 - tl, 3, 6, C); S.r(3, y + 1 + tl, 3, 4, C);
    S.r(-3, y + 9, 2, X.angry ? 2 : 3, X.angry ? '#6a5aff' : D, 0); S.r(2, y + 9, 2, X.angry ? 2 : 3, X.angry ? '#6a5aff' : D, 0);
    S.r(-1, y + 6, 3, X.angry ? 3 : 1, D, 0);
    return { top: y + 16, hx: 0, air: y }; },
  lobosombrio: (S, X) => quad(S, X, { bw: 17, bh: 9, lh: 5, col: '#3a3550', lc: '#241f36', bel: '#5a5278', hw: 9, hh: 8, sn: [3, 3, '#241f36'], lw: 3, stride: 1.5,
    tail: (S2, X2, x0, ty) => S2.r(x0 - 4, ty - 8 + Math.round(X2.wag * .5), 4, 7, '#241f36'),
    face: (S2, X2, hx, hy, hw) => { if (X2.angry) S2.r(hx + hw, hy - 1, 3, 1, '#fff', 0); },
    ears: (S2, X2, hx, hy, hw, hh) => { S2.r(hx + 1, hy + hh, 3, 4, '#3a3550'); S2.r(hx + hw - 3, hy + hh, 3, 4, '#3a3550'); S2.px(hx + 2, hy + hh + 1, '#ff4a5a'); } }),
  golempedra: (S, X) => { const by = X.jump, sw = Math.round(X.swing * 2), R = '#8a94a6', Rd = '#6a7486', Rl = '#aab4c6', glow = X.angry ? '#ff6a4a' : '#6ff0b8';
    S.r(-8 + sw, 0, 5, 7, Rd); S.r(3 - sw, 0, 5, 7, Rd); S.r(-10, 7 + by, 20, 11, R); S.r(-10, 16 + by, 20, 2, Rl, 0); S.r(-8, 9 + by, 4, 3, Rd, 0); S.r(4, 12 + by, 5, 3, Rd, 0);
    S.r(-2, 10 + by, 4, 4, glow, 0); S.r(-15, 6 + by - sw, 5, 12, Rd); S.r(10, 6 + by + sw, 5, 12, R); S.r(10, 17 + by + sw, 5, 2, Rl, 0);
    S.r(-5, 18 + by, 10, 6, R); S.r(-5, 23 + by, 10, 1, Rl, 0); S.r(-3, 20 + by, 2, 2, glow, 0); S.r(1, 20 + by, 2, 2, glow, 0);
    return { top: 25 + by, hx: 1 }; },
};
const TABLE = { ...QUAD, ...MON, ...BIRD, ...BUG, ...CRAB, ...REP, ...SHELL };
const PETART = { ...QUAD, ...BIRD, ...REP, ...SHELL, ...PET };
const AIR = new Set(['borboleta', 'libelula', 'morcego', 'fantasma']);
// lote 7: bichos e chefões novos reaproveitam o desenho de um bicho que já existe, maiores (escala inteira, pixels grossos)
// e com outra cor (mantém a luz e a sombra: troca só o tom). Olhos, contornos e brancos ficam como estão.
const hsl = h => { const [r, g, b] = hexRgb(h).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return [0, 0, l]; const d = mx - mn, s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); let hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [hh / 6, s, l]; };
const rgbOf = (h, s, l) => { const f = n => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return '#' + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join(''); };
export function aliasArt(id, baseId, o = {}) {
  const base = TABLE[baseId]; if (!base || TABLE[id]) return;
  const sc = Math.max(1, Math.round(o.sc || 1)), A = o.col ? hsl(o.col) : null, B = o.acc ? hsl(o.acc) : null, memo = new Map();
  const tint = col => { if (!A || typeof col !== 'string' || col[0] !== '#') return col; let v = memo.get(col); if (v) return v; const [h, s, l] = hsl(col); v = s < .12 || l < .12 || l > .93 ? col : rgbOf((s > .6 && B ? B : A)[0], Math.max(.2, (s > .6 && B ? B : A)[1] * .9), l); memo.set(col, v); return v; };
  TABLE[id] = (S, X) => { const W2 = { sx: (lx, w) => S.sx(lx * sc, w * sc), r: (lx, ly, w, h, col, o2) => S.r(lx * sc, ly * sc, w * sc, h * sc, tint(col), o2), px: (lx, ly, col) => S.r(lx * sc, ly * sc, sc, sc, tint(col), 0) }; const out = base(W2, X) || { top: 14, hx: 0 }; return { top: (out.top ?? 14) * sc, hx: (out.hx ?? 0) * sc }; };
  if (AIR.has(baseId)) AIR.add(id); if (SHY.has(baseId)) SHY.add(id);
}

export function drawAnimal(c, def, st, t, seed = 0) {
  const draw = TABLE[def.id]; if (!draw) return;
  const X = mood(def, st, t, seed), air = AIR.has(def.id);
  X.fly = (def.id === 'passarinho' || def.id === 'gaivota') && def.day && !X.near ? 1 : 0; if (X.fly) X.moving = true;
  const x = Math.round(st.x * TS + 8) + X.shake, y0 = Math.round(st.y * TS + 14);
  // sombra (menor quando o bicho voa ou pula)
  const lift = (X.fly || air ? 8 : 0) + X.hopY + X.jump, sw = Math.max(5, 10 - lift * .5);
  c.fillStyle = 'rgba(0,30,20,.25)'; c.fillRect(Math.round(x - sw / 2), y0 - 1, Math.round(sw), 3);
  const yy = y0 - (X.fly ? 9 + Math.round(Math.sin(t * 3 + seed) * 2) : 0);
  const J = X.jump; X.jump = 0; const S = new Sp(c, x, yy - J, X.f); const o = draw(S, X) || { top: 14, hx: 0 }; S.flush();
  // emoções: aparecem acima da cabeça
  const gx = S.sx(o.hx ?? 0, 0) - 5, gy = yy - J - (o.top ?? 14) - 14;
  if (X.angry) { glyph(c, gx + 4, gy + Math.round(Math.sin(t * 20)), 'v', '#ff3b3b'); if (st.run && ((t * 8) % 1) < .3) { c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(S.sx(-14, 0), yy - 3, 4, 1); c.fillRect(S.sx(-17, 0), yy - 6, 3, 1); } }
  else if (X.scared || X.noticed && X.skittish) { glyph(c, gx, gy, '!', '#ffe27a'); glyph(c, gx + 6, gy + 3 + Math.round((t * 6) % 3), '~', '#8be9ff'); }
  else if (X.want) glyph(c, gx, gy - Math.round(Math.abs(Math.sin(t * 5 + seed)) * 2), '♥', '#ff6a8a');
  else if (X.noticed) glyph(c, gx, gy, '?', '#fff');
  else if (X.curious && ((t * 1.2 + seed) % 5) < .9) glyph(c, gx, gy, '?', '#fff');
}
/* reação de um bicho que acabou de ser alimentado, enxotado ou chamado (usa o mundo, porque ele some logo depois) */
export const ANI_REACT = { love: ['♥', '#ff6a8a'], shoo: ['!', '#ffe27a'], egg: ['♥', '#ffd34d'] };
export function drawReact(c, x, y, kind, age) {
  const [g, col] = ANI_REACT[kind] || ANI_REACT.love; if (age > 1.4) return;
  for (let i = 0; i < 3; i++) { const a = age * 1.1 - i * .18; if (a < 0 || a > 1) continue; glyph(c, Math.round(x - 10 + i * 9 + Math.sin(age * 6 + i) * 2), Math.round(y - 18 - a * 22), g, col); }
}

/* pet com corpo inteiro (variantes: Dourado brilha, Arco-íris troca de cor). st = { x, y (pés, em px), f, sp } */
let petCv = null;
export function drawPetBody(c, id, v, st, t, seed = 0, glow = '#fff') {
  const draw = PETART[id]; if (!draw) return false;
  if (!petCv) petCv = document.createElement('canvas'); const W = 56, H = 56; if (petCv.width !== W) { petCv.width = W; petCv.height = H; }
  const o = petCv.getContext('2d'); o.clearRect(0, 0, W, H);
  const X = mood({ id, kind: 'dom' }, { sp: st.sp || 0, dp: 999, f: st.f, run: st.sp > 1.4 && false }, t, seed); X.f = st.f >= 0 ? 1 : -1; X.up = st.up || 0;
  if (st.sp > 40) X.moving = true;
  const S = new Sp(o, W / 2, H - 6, X.f); draw(S, X); S.flush();
  if (v === 1) { o.globalCompositeOperation = 'source-atop'; o.fillStyle = 'rgba(255,206,60,.42)'; o.fillRect(0, 0, W, H); o.fillStyle = 'rgba(255,255,220,.25)'; o.fillRect(0, ((t * 14) % 70) - 12, W, 5); o.globalCompositeOperation = 'source-over'; }
  else if (v === 2) { o.globalCompositeOperation = 'source-atop'; const g = o.createLinearGradient(0, 0, W, H), h = (t * 120) % 360; g.addColorStop(0, `hsla(${h},95%,58%,.72)`); g.addColorStop(.5, `hsla(${(h + 120) % 360},95%,60%,.72)`); g.addColorStop(1, `hsla(${(h + 240) % 360},95%,58%,.72)`); o.fillStyle = g; o.fillRect(0, 0, W, H); o.globalCompositeOperation = 'source-over'; }
  const x = Math.round(st.x), y = Math.round(st.y);
  c.fillStyle = 'rgba(0,30,20,.28)'; c.beginPath(); c.ellipse(x, y + 1, 7, 2.2, 0, 0, 7); c.fill();
  c.save(); c.globalAlpha = .2 + Math.sin(t * 2.4 + seed) * .07; c.fillStyle = glow; c.beginPath(); c.ellipse(x, y + 1, 10, 3.4, 0, 0, 7); c.fill(); c.restore();
  c.drawImage(petCv, x - W / 2, y - (H - 6));
  if (v) for (let k = 0; k < (v === 2 ? 3 : 2); k++) { const ph = (t * .8 + seed * .3 + k * .37) % 1; c.save(); c.globalAlpha = Math.sin(ph * Math.PI); c.fillStyle = v === 2 ? `hsl(${Math.round(t * 200 + k * 90) % 360},95%,72%)` : '#fff3a0'; const sx = x + Math.round(Math.sin(t * 2 + k * 2.4 + seed) * 8), sy = y - 6 - Math.round(ph * 22); c.fillRect(sx - 1, sy, 3, 1); c.fillRect(sx, sy - 1, 1, 3); c.restore(); }
  return true;
}
