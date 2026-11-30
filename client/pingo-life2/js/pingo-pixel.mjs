// O Pingo em pixel art de verdade (Mundo do Pingo).
// Nada aqui é o desenho vetorial "pixelado": o corpo, cada cor, os olhos, a boca, as bochechas, as
// estampas, as antenas, as auras e as roupas são desenhados quadradinho por quadradinho, com 4 tons de cada
// cor, luz vindo de cima à esquerda e contorno colorido. O corpo tem 24×24 pixels.
import { SZ, Layer, M, ramp, mix, lighten, darken } from './pixel.mjs?v=20261118-pixel1';
import { palette, OUTLINES, mixHex } from '../shared/content.mjs?v=20261116-life2f';
import { drawWear } from './pingo-pixel-wear.mjs?v=20261118-pixel1';

export const FEET = { x: 32, y: 57 };      // onde o Pingo pisa dentro da camada de 64×64
const CX = 31.5, TOP = 33, BOT = 56;       // eixo do corpo e primeira/última linha
const WIDTHS = [2, 4, 6, 6, 8, 10, 12, 14, 14, 16, 18, 18, 20, 22, 22, 24, 24, 24, 24, 24, 22, 22, 20, 14];
const bodyMold = (() => { const m = M(); WIDTHS.forEach((w, r) => m.rect(32 - w / 2, TOP + r, w, 1)); return m; })();
const inBody = (x, y) => bodyMold.has(x, y);
const edge = (x, y) => inBody(x, y) && (!inBody(x - 1, y) || !inBody(x + 1, y) || !inBody(x, y - 1) || !inBody(x, y + 1));
const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

/* ───── cores do corpo: 4 tons por cor de pele ───── */
export function skinRamp(look, t) {
  const pal = palette(look.skin, look.custom, t), o = OUTLINES[look.appearance?.outline];
  let line = pal.line; if (o?.anim) { const h = (t * 60) % 360; line = hsl(h, 1, .68); } else if (o) line = o.line;
  const b0 = pal.body0, b1 = pal.body1;
  return {
    pal, hi: lighten(b0, .5), c0: lighten(b0, .06), c1: mixHex(b0, b1, .38), c2: mixHex(b0, b1, .72), c3: darken(b1, .08), sh: darken(b1, .34),
    line: mixHex(line, b0, .12), lineDk: darken(line, .38), eye: pal.eye, dark: pal.dark, patA: pal.patA, patB: pal.patB, stars: pal.stars, glow: o ? o.glow : pal.glow,
  };
}
const hsl = (h, s, l) => { h = ((h % 360) + 360) % 360; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return '#' + [f(0), f(8), f(4)].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join(''); };

/* ───── estampas: cada uma decide a cor de cada pixel do corpo (0 = nada, 1 = tom claro, 2 = tom escuro) ───── */
const lx = x => x - 20, ly = y => y - TOP; // coordenadas do corpo, 0..23
const PATS = {
  'estampa-barriga': (x, y) => { const a = lx(x) - 11.5, b = ly(y) - 17; return a * a / 40 + b * b / 24 <= 1 ? 1 : 0; },
  'estampa-bolinhas': (x, y) => ((ly(y) % 5 === 2 || ly(y) % 5 === 3) && ((lx(x) + (ly(y) / 5 | 0) * 3) % 6 < 2)) ? 1 : 0,
  'estampa-listras': (x, y) => ly(y) > 7 && ly(y) % 5 < 2 ? 2 : 0,
  'estampa-manchas': (x, y) => { for (const [a, b, r] of [[6, 14, 2.4], [15, 12, 2.9], [10, 19, 2.2], [17, 19, 1.8], [8, 8, 1.6]]) if ((lx(x) - a) ** 2 + (ly(y) - b) ** 2 <= r * r) return 2; return 0; },
  'estampa-ondas': (x, y) => ly(y) > 6 && ((ly(y) + Math.round(Math.sin(lx(x) * .7) * 1.4)) % 5 === 0) ? 1 : 0,
  'estampa-coracoes': (x, y) => { for (const [a, b] of [[6, 13], [15, 11], [10, 18], [17, 18]]) { const u = lx(x) - a, v = ly(y) - b; if ((v === 0 && (u === 0 || u === 2)) || (v === 1 && u >= 0 && u <= 2) || (v === 2 && u === 1)) return 1; } return 0; },
  'estampa-xadrez': (x, y) => ly(y) > 6 && ((lx(x) / 3 | 0) + (ly(y) / 3 | 0)) % 2 ? 2 : 0,
  'estampa-estrelas': (x, y) => { for (const [a, b] of [[6, 12], [16, 10], [11, 17], [18, 18], [5, 19]]) { const u = lx(x) - a, v = ly(y) - b; if ((u === 0 && Math.abs(v) <= 1) || (v === 0 && Math.abs(u) <= 1)) return 1; } return 0; },
  'estampa-raios': (x, y) => { const p = [[13, 9], [12, 10], [11, 11], [12, 12], [11, 13], [10, 14], [11, 15], [12, 15], [10, 16], [9, 17], [10, 17]]; return p.some(([a, b]) => lx(x) === a && ly(y) === b) ? 1 : 0; },
  'x-pat-diagonal': (x, y) => ly(y) > 5 && (lx(x) + ly(y)) % 6 < 2 ? 2 : 0,
  'x-pat-bolonas': (x, y) => { for (const [a, b, r] of [[6, 13, 3], [15, 12, 3.4], [11, 19, 3]]) if ((lx(x) - a) ** 2 + (ly(y) - b) ** 2 <= r * r) return 1; return 0; },
  'x-pat-camuflagem': (x, y) => { const h = hash(lx(x) >> 2, ly(y) >> 2, 3), h2 = hash(lx(x) >> 1, ly(y) >> 1, 8); return ly(y) < 4 ? 0 : h < .34 ? 2 : h2 < .26 ? 1 : 0; },
  'x-pat-espiral': (x, y) => { const a = lx(x) - 11.5, b = ly(y) - 16.5, r = Math.hypot(a, b), th = Math.atan2(b, a); return r < 9 && Math.abs(((r * .9 + th * .95) % 3.1 + 3.1) % 3.1 - 1.5) < .55 ? 2 : 0; },
  'x-pat-chamas': (x, y) => { const u = lx(x), v = 23 - ly(y); const h = 5 + Math.round(Math.abs(Math.sin(u * .9)) * 5 + Math.abs(Math.sin(u * 2.1)) * 2); return v < h ? (v < h - 3 ? 1 : 2) : 0; },
  'x-pat-circuito': (x, y) => { const u = lx(x), v = ly(y); if (v < 8) return 0; if ((v === 12 && u >= 4 && u <= 14) || (u === 14 && v >= 12 && v <= 18) || (v === 18 && u >= 8 && u <= 14) || (u === 8 && v >= 15 && v <= 18)) return 1; return (u === 4 && v === 12) || (u === 8 && v === 15) || (u === 14 && v === 18) ? 2 : 0; },
  'x-pat-tigre': (x, y) => { const u = lx(x), v = ly(y); return v > 6 && ((u + (v >> 1)) % 5 === 0 && hash(u, v, 5) < .9 && (v + u) % 3 !== 1) ? 2 : 0; },
  'x-pat-vaca': (x, y) => { for (const [a, b, r] of [[6, 14, 3], [15, 11, 3.3], [11, 19, 2.6], [18, 18, 2]]) if ((lx(x) - a) ** 2 + (ly(y) - b) ** 2 <= r * r) return 2; return 0; },
  'x-pat-faixas': (x, y) => ly(y) > 5 && (lx(x) % 8 < 3) ? 1 : 0,
  'x-pat-pixel': (x, y) => ly(y) > 5 && hash(lx(x) >> 1, ly(y) >> 1, 11) < .3 ? (hash(lx(x) >> 1, ly(y) >> 1, 12) < .5 ? 1 : 2) : 0,
  'x-pat-gibi': (x, y) => ly(y) > 7 && lx(x) % 3 === 1 && ly(y) % 3 === 1 ? 2 : 0,
  'x-pat-favo': (x, y) => { const u = lx(x), v = ly(y) + ((u >> 2) & 1) * 2; return ly(y) > 6 && (v % 5 === 0 || u % 4 === 0) ? 1 : 0; },
  'x-pat-escamas': (x, y) => { const u = lx(x) + ((ly(y) >> 2) & 1) * 2, v = ly(y) % 4; return ly(y) > 6 && ((u % 4 === 0 && v < 3) || (v === 3 && u % 4 > 0 && u % 4 < 4 && false) || (v === 3 && u % 4 !== 0)) ? 1 : 0; },
  'x-pat-onca': (x, y) => { for (const [a, b] of [[6, 12], [15, 11], [10, 18], [18, 18], [4, 19]]) { const d = Math.hypot(lx(x) - a, ly(y) - b); if (d > 1.1 && d < 2.3) return 2; } return 0; },
  'x-pat-zigzag': (x, y) => ly(y) > 6 && ((ly(y) % 6) === 1 + (Math.abs((lx(x) % 4) - 2) >> 0)) ? 2 : 0,
  'x-pat-losangos': (x, y) => ly(y) > 6 && ((Math.abs((lx(x) % 6) - 3) + Math.abs((ly(y) % 6) - 3)) === 2) ? 1 : 0,
  'x-pat-nuvens': (x, y) => { for (const [a, b] of [[6, 12], [15, 15], [9, 19]]) { const u = lx(x) - a, v = ly(y) - b; if ((v === 0 && u >= 0 && u <= 4) || (v === -1 && u >= 1 && u <= 3) || (v === 1 && u >= 0 && u <= 4)) return 1; } return 0; },
  'x-pat-neve': (x, y) => ly(y) > 6 && hash(lx(x), ly(y), 21) < .09 ? 1 : 0,
  'x-pat-lava': (x, y) => { for (const [a, b, r] of [[6, 16, 2.3], [14, 12, 2.6], [11, 20, 1.8], [18, 18, 1.6]]) if ((lx(x) - a) ** 2 + (ly(y) - b) ** 2 <= r * r) return 1; return 0; },
  'x-pat-grama': (x, y) => { const v = 23 - ly(y), h = 2 + Math.round(hash(lx(x), 0, 2) * 4); return v < h && lx(x) % 2 === 0 ? 2 : 0; },
  'x-pat-constelacao': (x, y) => { const P = [[6, 11], [11, 14], [15, 10], [18, 16], [9, 19]]; if (P.some(([a, b]) => lx(x) === a && ly(y) === b)) return 1; return 0; },
  'x-pat-ondas2': (x, y) => ly(y) > 6 && ((ly(y) + Math.round(Math.sin(lx(x) * .55) * 2)) % 4 === 0) ? 2 : 0,
  'x-pat-listras-v': (x, y) => ly(y) > 5 && lx(x) % 4 < 2 ? 2 : 0,
  'x-pat-patinhas': (x, y) => { for (const [a, b] of [[7, 14], [15, 18]]) { const u = lx(x) - a, v = ly(y) - b; if ((v === 0 && u >= 1 && u <= 2) || (v === 1 && u >= 0 && u <= 3) || (v === 2 && u >= 0 && u <= 3) || (v === -1 && (u === 0 || u === 3))) return 2; } return 0; },
  'x-pat-codigo': (x, y) => ly(y) > 6 && lx(x) % 3 === 1 && ly(y) % 3 === 0 && hash(lx(x), ly(y), 4) > .3 ? 1 : 0,
};

/* ───── corpo ───── */
function paintBody(L, sk, look, mood) {
  const ap = look.appearance || {}, pat = PATS[ap.pattern];
  const h = 24 * .5 + 24 * 1.0;
  for (let y = TOP; y <= BOT; y++) for (let x = 0; x < SZ; x++) if (inBody(x, y)) {
    const u = lx(x), v = ly(y);
    // de cima/esquerda (claro) para baixo/direita (escuro), com um pouco de pontilhado entre os tons
    let s = (u * .5 + v * 1.0) / h * 3.2 + (v > 18 ? (v - 18) * .12 : 0);
    const f = s - Math.floor(s), band = Math.floor(s), dith = (x + y) & 1;
    let b = Math.min(3, Math.max(0, band + (f > .72 && dith ? 1 : f < .22 && dith ? -1 : 0)));
    let col = [sk.c0, sk.c1, sk.c2, sk.c3][b];
    if (pat) { const k = pat(x, y); if (k === 1) col = sk.patA; else if (k === 2) col = sk.patB; }
    L.set(x, y, col);
  }
  // reflexo: um traço curvo de pontos claros no alto à esquerda e um brilho pequeno
  const hi = sk.dark ? mix(sk.hi, sk.c1, .45) : sk.hi;
  for (const [x, y] of [[24, 42], [24, 43], [25, 41], [25, 40], [26, 39], [27, 38], [23, 44], [23, 45]]) if (inBody(x, y) && !edge(x, y)) L.set(x, y, hi);
  L.set(27, 41, mix(hi, '#ffffff', .6));
  // sombra de baixo (barriga) em pontos
  for (let x = 24; x < 40; x++) if (inBody(x, BOT - 1) && !edge(x, BOT - 1) && (x & 1)) L.set(x, BOT - 1, sk.sh);
  if (sk.stars) for (const [x, y, c] of [[26, 44, '#fff3b0'], [37, 41, '#ffffff'], [29, 53, '#ffe9a6'], [39, 50, '#fff3b0'], [23, 51, '#ffffff'], [34, 37, '#ffe9a6'], [41, 55, '#ffffff']]) if (inBody(x, y) && !edge(x, y)) L.set(x, y, c);
  // contorno de 1 pixel na cor do contorno do Pingo
  for (let y = TOP; y <= BOT; y++) for (let x = 0; x < SZ; x++) if (edge(x, y)) L.set(x, y, (x + y * 2) % 7 === 0 ? sk.lineDk : (y > BOT - 3 || x > 38) && inBody(x, y) ? mix(sk.line, sk.c3, .25) : sk.line);
}

/* ───── rosto ───── */
// cada olho é um desenho de pixels para o olho ESQUERDO (a coluna 0 fica em x=26); o direito é o espelho.
// letras: # cor do olho · w branco · r vermelho · p rosa · c ciano · y amarelo · k preto · . nada
const EYE = {
  'olhos-ovais': ['.#', '#w', '##'].map(r => r), // 2×3 com brilho
  'olhos-pontinhos': ['##', '##'],
  'olhos-grandes': ['.##', '#w#', '###', '.##'],
  'olhos-sonolentos': ['###', '#w#'],
  'olhos-gato': ['.#.', '#y#', '#k#', '.#.'],
  'olhos-brilhantes': ['.##', '#ww', '###', '#w#'],
  'olhos-estrela': ['..y..', '.yyy.', 'yyyyy', '.yyy.', '.y.y.'],
  'olhos-coracao': ['.p.p.', 'ppppp', 'ppppp', '.ppp.', '..p..'],
  'x-eyes-x': ['#.#', '.#.', '#.#'],
  'x-eyes-anime': ['.###', '#ww#', '####', '####', '.##.'],
  'x-eyes-piscada': ['.##', '#w#', '###'],
  'x-eyes-espiral': ['.###.', '#...#', '#.#.#', '#..##', '.###.'].map(r => r),
  'x-eyes-robo': ['ccc', 'cwc', 'ccc'],
  'x-eyes-laser': ['rr', 'rw', 'rr'],
  'x-eyes-choro': ['##', '#w', '##', 'c.', 'c.'],
  'x-eyes-bravo': ['#...', '.##.', '.##.'],
  'x-eyes-decidido': ['###', '#w#', '.#.'],
  'x-eyes-pixel': ['##', '##'],
  'x-eyes-cifrao': ['.#.', '###', '.##', '###', '.#.'].map(r => r),
  'x-eyes-gatinho': ['#.', '.#', '#.'],
  'x-eyes-sono': ['###', '...'],
  'x-eyes-luna': ['.##', '#..', '#..', '.##'],
  'x-eyes-vazio': ['.##.', '#..#', '#..#', '.##.'],
};
const EYEPAL = (col) => ({ '#': col, w: '#ffffff', r: '#ff3b4d', p: '#ff5f8f', c: '#37e3d0', y: '#ffd34d', k: '#10142e' });
function drawEyes(L, sk, look, mood, blink, lk) {
  const ap = look.appearance || {}, id = ap.eyes || 'olhos-ovais', col = sk.eye, pal = EYEPAL(col), oy = 48, lxx = lk.x, lyy = lk.y;
  const put = (rows, x0, y0, flip) => rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const ch = r[i]; if (ch === '.') continue; const px = flip ? 63 - (x0 + i) : x0 + i; L.set(px, y0 + j, pal[ch] || col); } });
  const arc = (x0, y0, up, flip) => put(up ? ['.#.', '#.#'] : ['#.#', '.#.'], x0, y0, flip);
  const ex = 26 + lxx, ey = oy + lyy;
  const closed = mood === 'sleep' || look.eyesState === 'closed';
  if (closed) { arc(26, oy + 1, false, false); arc(26, oy + 1, false, true); }
  else if (look.eyesState === 'happy' && (!ap.eyes || ap.eyes === 'olhos-ovais')) { arc(26, oy, true, false); arc(26, oy, true, true); }
  else if (look.eyesState === 'wide') { put(['.##', '#w#', '###', '.##'], ex - 0, ey - 1, false); put(['.##', '#w#', '###', '.##'], ex - 0, ey - 1, true); }
  else if (look.eyesState === 'love') { for (const fl of [false, true]) put(EYE['olhos-coracao'], ex - 2, ey - 1, fl); }
  else if (look.eyesState === 'dizzy') { for (const fl of [false, true]) put(EYE['x-eyes-x'], ex - 1, ey, fl); }
  else {
    const rows = EYE[id] || EYE['olhos-ovais'], w = rows[0].length;
    // piscar: vira uma linha
    if (blink > .5 && !/estrela|coracao|x-eyes-x|robo|laser/.test(id)) { for (const fl of [false, true]) put(['##'.padEnd(Math.max(2, w), '#')], ex - (w > 2 ? 1 : 0), ey + 2, fl); }
    else if (id === 'x-eyes-piscada') { put(rows, ex, ey, false); put(['#.#', '.#.'].reverse(), ex, ey + 1, true); }
    else { const ox = ex - ((w - 2) >> 1); for (const fl of [false, true]) { if (id === 'x-eyes-bravo') put(fl ? ['...#', '.##.', '.##.'].map(r => r) : rows, ox, ey, fl); else put(rows, ox, ey, fl); } }
    if (id === 'x-eyes-laser' && blink <= .5) { L.rect(14, ey + 1, 12, 1, '#ff3b4d'); L.rect(38, ey + 1, 12, 1, '#ff3b4d'); }
    if (mood === 'sad' || mood === 'hungry') { for (const fl of [false, true]) put(['.##', '#..'], ex - 1, ey - 3, fl); }
    if (mood === 'tired') { for (const fl of [false, true]) put(['###'], ex - 1, ey - 1, fl); }
  }
  if (mood === 'dirty') for (const [x, y] of [[24, 52], [39, 51], [30, 55]]) L.set(x, y, '#9a6f4e');
}
const MOUTH = {
  tiny: ['#..#', '.##.'].map(r => r), smile: ['#....#', '.####.'], frown: ['.##.', '#..#'], open: ['.##.', '#kk#', '#rr#', '.##.'], yawn: ['.##.', '#kk#', '#kk#', '#rr#', '.##.'], chew: ['####', '#kk#', '####'], none: [],
  'boca-gato': ['#.#.#', '.#.#.'], 'boca-dentinho': ['#....#', '.####.', '..ww..'].map(r => r), 'boca-sorrisao': ['#......#', '.######.', '..kkkk..', '...kk...'].map(r => r), 'boca-lingua': ['#..#', '.##.', '..p.'],
  'boca-pequena': ['##'], 'x-mouth-vampiro': ['#....#', '.####.', '.w..w.'], 'x-mouth-maroto': ['.....#', '.###.#'].map(r => r), 'x-mouth-gargalhada': ['######', '#wwww#', '#kkkk#', '.#pp#.'],
  'x-mouth-assobio': ['.#.', '#k#', '.#.'], 'x-mouth-bico': ['yyyy', '.yy.'], 'x-mouth-aparelho': ['#....#', '.####.', '.cccc.'].map(r => r), 'x-mouth-w': ['#.#.#', '.#.#.'], 'x-mouth-tubarao': ['######', '#wkwk#', '.#k#k.'].map(r => r), 'x-mouth-ziper': ['#######', '#.#.#.#'],
};
function drawMouth(L, sk, look, mood) {
  const ap = look.appearance || {}, pal = EYEPAL(sk.eye); pal.k = '#2a0f2e'; pal.r = '#ff6f91'; pal.p = '#ff6f91'; pal.w = '#ffffff'; pal.c = '#9aa6c8'; pal.y = '#ffb13b';
  const m = look.mouthState || (mood === 'joy' ? 'smile' : mood === 'sad' || mood === 'hungry' ? 'frown' : mood === 'sleep' ? 'none' : 'tiny');
  let rows = (m === 'smile' || m === 'tiny') && MOUTH[ap.mouth] ? MOUTH[ap.mouth] : MOUTH[m] || MOUTH.tiny;
  if (ap.mouth === 'boca-padrao' || !ap.mouth) rows = MOUTH[m] || MOUTH.tiny;
  const w = rows[0]?.length || 0, x0 = 32 - Math.ceil(w / 2), y0 = mood === 'sleep' ? 52 : 52;
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') L.set(x0 + i, y0 + j, pal[r[i]] || sk.eye); });
}
const CHEEK = {
  'bochecha-sempre': ['pp', 'pp'], 'bochecha-sardas': ['.#.#', '#.#.'], 'bochecha-bigodes': ['###', '...', '###'].map(r => r), 'bochecha-estrelas': ['.y.', 'yyy', '.y.'], 'bochecha-listras': ['p.p', 'p.p'],
  'x-cheek-coracoes': ['p.p', 'ppp', '.p.'], 'x-cheek-sakura': ['.p.', 'ppp', '.p.'], 'x-cheek-tres': ['p.p', '.p.'], 'x-cheek-grandes': ['.pp.', 'pppp', 'pppp', '.pp.'], 'x-cheek-glitter': ['y.w', '.y.', 'w.y'],
  'x-cheek-raios': ['.y', 'yy', 'y.'], 'x-cheek-lua': ['.pp', 'p..', '.pp'], 'x-cheek-gotas': ['.c', 'cc', 'cc'],
};
function drawCheeks(L, sk, look, mood, joy) {
  const id = look.appearance?.cheeks || 'bochecha-auto'; if (id === 'bochecha-nenhuma') return;
  if (id === 'bochecha-auto' && !joy) return;
  const rows = CHEEK[id] || ['pp', 'p.'].map(r => r), pal = { p: sk.pal.cheek || '#ff8fb0', y: '#ffd34d', w: '#ffffff', c: '#6fd0ff', '#': mix(sk.eye, sk.c1, .35) };
  const w = rows[0].length;
  rows.forEach((r, j) => { for (let i = 0; i < w; i++) if (r[i] && r[i] !== '.') { L.set(23 + i, 51 + j, pal[r[i]] || '#ff8fb0'); L.set(63 - (23 + i), 51 + j, pal[r[i]] || '#ff8fb0'); } });
}

/* ───── antenas: o tronco balança de lado (sway -1, 0, 1) e a ponta muda ───── */
const TIP = {
  'ponta-mola': { s: ['.a.', 'a.a', '.a.', 'a.a'], k: 'bead' }, 'ponta-bolinha': { k: 'bead' }, 'ponta-nenhuma': { k: 'none' },
  'ponta-folha': ['.gg', 'ggG', 'Gg.'], 'ponta-estrela': ['..y..', '.yyy.', 'yyyyy', '.yyy.', '.y.y.'], 'ponta-coracao': ['.p.p.', 'ppppp', '.ppp.', '..p..'], 'ponta-flor': ['.p.', 'pyp', '.p.'],
  'ponta-lampada': ['.yy.', 'yYYy', 'yYYy', '.yy.', '.gg.'], 'ponta-wifi': ['.ccc.', 'c...c', '..c..', '.....', '..c..'].map(r => r), 'ponta-raio': ['.yy', 'yy.', '.yy', 'y..'],
  'x-tip-nota': ['.##', '.#.', '.#.', '##.'], 'x-tip-orbe': ['.cc.', 'cwcc', 'cccc', '.cc.'], 'x-tip-cristal': ['..c..', '.cwc.', 'ccccc', '.ccc.', '..c..'], 'x-tip-laco': ['p.p', '.y.', 'p.p'].map(r => r),
  'x-tip-cereja': ['.gg', 'r.g', 'r.r'].map(r => r), 'x-tip-antenaparab': ['w.w', 'www', '.w.'], 'x-tip-bandeira': ['rrrr', 'rrrr', 'rrr.'], 'x-tip-vela': ['.y.', 'yoy', '.w.', '.w.'],
  'x-tip-lua': ['.yy', 'y..', 'y..', '.yy'], 'x-tip-sol': ['y.y.y', '.yyy.', 'yyyyy', '.yyy.', 'y.y.y'], 'x-tip-sino': ['.yy.', 'yyyy', 'yyyy', 'y..y'], 'x-tip-faisca': ['.w.', 'wyw', '.w.'],
  'x-tip-pirulito': ['.pp.', 'pwwp', 'pwwp', '.pp.'], 'x-tip-trevo': ['g.g', '.g.', 'g.g'], 'x-tip-cometa': ['..yy', '.yyy', 'yyy.', 'w...'],
};
const TIPPAL = { g: '#4fe3a8', G: '#2f9a68', y: '#ffd34d', Y: '#ffe9a6', p: '#ff6fa3', r: '#e8505b', c: '#6fd8ff', w: '#ffffff', o: '#ff8a2b', '#': '#a58bff', b: '#ffd34d' };
function drawTip(L, sk, look, sway) {
  const id = look.appearance?.tip || 'ponta-mola'; if (id === 'ponta-nenhuma') return;
  const stemCol = sk.line, tipCol = sk.pal.patA || sk.hi, sx = 32 + sway;
  // tronco: curva de 6 pixels com balanço
  const pts = [[32, TOP - 1], [32, TOP - 2], [32 + (sway > 0 ? 1 : 0), TOP - 3], [32 + sway, TOP - 4], [32 + sway, TOP - 5], [32 + sway * 1, TOP - 6]];
  const spring = id === 'ponta-mola';
  pts.forEach(([x, y], i) => L.set(x, y, spring && i % 2 ? mix(stemCol, '#fff', .3) : stemCol));
  const [tx, ty] = pts[pts.length - 1];
  if (spring || id === 'ponta-bolinha') { L.rect(tx - 1, ty - 2, 3, 3, tipCol); L.set(tx - 1, ty - 2, '#ffffff'); L.set(tx + 1, ty, mix(tipCol, '#000', .25)); return; }
  const rows = TIP[id]; if (!rows) return; const w = rows[0].length;
  rows.forEach((r, j) => { for (let i = 0; i < w; i++) { const ch = r[i]; if (ch === '.') continue; L.set(tx - (w >> 1) + i, ty - rows.length + 1 + j - 1, id === 'x-tip-nota' ? sk.line : (TIPPAL[ch] || stemCol)); } });
}

/* ───── tudo junto: uma imagem pronta do Pingo ───── */
export function buildPingo(look, st = {}, t = 0) {
  const sk = skinRamp(look, t), back = new Layer(), front = new Layer(), mood = st.mood || 'calm';
  drawWear(back, front, look.wear || {}, sk, 'behind');
  paintBody(front, sk, look, mood);
  drawTip(front, sk, look, st.sway || 0);
  const joy = look.cheeks ?? (mood === 'joy' || look.eyesState === 'happy' || look.eyesState === 'love');
  drawCheeks(front, sk, look, mood, joy);
  drawEyes(front, sk, look, mood, st.blink || 0, { x: st.lx || 0, y: st.ly || 0 });
  drawMouth(front, sk, look, mood);
  drawWear(back, front, look.wear || {}, sk, 'front');
  return { back, front, sk };
}
export { inBody, edge, hash, CX, TOP, BOT };

/* ───── auras: partículas de pixel que giram, sobem ou caem em volta do Pingo (desenhadas a cada quadro) ───── */
const SPR = {
  bubble: ['.#.', '#.#', '.#.'], heart: ['#.#', '###', '.#.'], leaf: ['.##', '##.'], plus: ['.#.', '###', '.#.'], dot: ['#'], note: ['.##', '.#.', '##.'], snow: ['#.#', '.#.', '#.#'], flame: ['.#.', '###', '###'],
  bolt: ['.#', '#.', '.#'], petal: ['##', '.#'], sq: ['##', '##'], ghost: ['.##.', '####', '####', '#.#.'], gem: ['.#.', '###', '.#.'], star: ['.#.', '###', '.#.'], ring: ['.##.', '#..#', '.##.'], orb: ['##', '##'], moon: ['.##', '#..', '.##'], spark: ['#.#', '.#.', '#.#'],
};
const plot = (c, k, x, y, col, flip) => { const r = SPR[k]; r.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') { c.fillStyle = col; c.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1); } }); };
const frac = v => v - Math.floor(v);
export function drawAura(c, id, cx, cy, t, sk, front) {
  if (!id || id === 'aura-nenhuma') return;
  const N = 7, line = sk.line, glow = sk.glow || line;
  const each = fn => { for (let i = 0; i < N; i++) { const side = i % 2 === 0; if (side !== !front) continue; fn(i, i / N); } };
  switch (id) {
    case 'aura-bolhas': each((i, p) => { const f = frac(t * .3 + p); plot(c, 'bubble', cx - 14 + Math.sin(t * 1.4 + i * 2.1) * 4 + (i * 9) % 28, cy - 4 - f * 40, '#bfe9ff'); }); break;
    case 'aura-coracoes': each((i, p) => { const f = frac(t * .28 + p); plot(c, 'heart', cx - 13 + Math.sin(t + i * 2) * 3 + (i * 7) % 26, cy - 4 - f * 40, '#ff6f91'); }); break;
    case 'aura-folhas': each((i, p) => { const f = frac(t * .22 + p); plot(c, 'leaf', cx - 15 + Math.sin(t * 1.2 + i) * 4 + (i * 8) % 30, cy - 48 + f * 46, i % 2 ? '#4fe3a8' : '#8bd45a'); }); break;
    case 'aura-estrelas': each((i, p) => { const a = p * 6.28 + t * .5; const on = ((t * 2 + i) | 0) % 2; plot(c, on ? 'plus' : 'dot', cx + Math.cos(a) * 20, cy - 22 + Math.sin(a) * 18, '#ffe36e'); }); break;
    case 'aura-notas': each((i, p) => { const f = frac(t * .3 + p); plot(c, 'note', cx - 14 + Math.sin(t * 1.5 + i * 1.7) * 4 + (i * 9) % 28, cy - 6 - f * 42, i % 2 ? '#a58bff' : '#6fd8ff'); }); break;
    case 'aura-neve': each((i, p) => { const f = frac(t * .2 + p); plot(c, i % 3 ? 'dot' : 'snow', cx - 17 + Math.sin(t + i) * 3 + (i * 11) % 34, cy - 50 + f * 52, '#ffffff'); }); break;
    case 'aura-wifi': if (front) for (let k = 0; k < 3; k++) { const on = ((t * 2) | 0) % 4 > k - 1; if (!on) continue; const r = 5 + k * 4; for (let a = -.9; a <= .9; a += .2) c.fillRect(Math.round(cx + Math.sin(a) * r), Math.round(cy - 36 - Math.cos(a) * r), 1, 1); } break;
    case 'aura-fogo': each((i, p) => { const f = frac(t * 1.4 + p * 3); const col = f < .35 ? '#ffe36e' : f < .7 ? '#ff9a3d' : '#e8505b'; plot(c, 'flame', cx - 14 + (i * 9) % 28, cy - 3 - f * 12, col); }); break;
    case 'x-aura-faiscas': each((i, p) => { if (((t * 6 + i * 3) | 0) % 3) return; plot(c, 'spark', cx - 18 + hash(i, (t * 6) | 0, 1) * 36, cy - 40 + hash(i, (t * 6) | 0, 2) * 40, '#ffe36e'); }); break;
    case 'x-aura-brasa': each((i, p) => { const f = frac(t * .45 + p); c.fillStyle = f < .5 ? '#ff9a3d' : '#e8505b'; c.fillRect(Math.round(cx - 12 + (i * 7) % 24 + Math.sin(t * 2 + i) * 2), Math.round(cy - 4 - f * 40), 1, 1); }); break;
    case 'x-aura-cristais': each((i, p) => { const a = p * 6.28 + t * .6; plot(c, 'gem', cx + Math.cos(a) * 21, cy - 22 + Math.sin(a) * 6 - 8, i % 2 ? '#8be9ff' : '#d6f6ff'); }); break;
    case 'x-aura-raios': each((i, p) => { if (((t * 5 + i * 2) | 0) % 3) return; plot(c, 'bolt', cx - 18 + (i * 11) % 36, cy - 38 + (i * 7) % 22, '#ffe36e'); }); break;
    case 'x-aura-petalas': each((i, p) => { const f = frac(t * .2 + p); plot(c, 'petal', cx - 17 + Math.sin(t * 1.1 + i * 2) * 5 + (i * 9) % 34, cy - 50 + f * 52, i % 2 ? '#ffb0e0' : '#ff8fb8'); }); break;
    case 'x-aura-pixels': each((i, p) => { const k = (t * 3 + i) | 0; plot(c, 'sq', cx - 18 + hash(i, k, 3) * 34, cy - 44 + hash(i, k, 4) * 40, ['#6fd8ff', '#ff6fa3', '#ffe36e', '#4fe3a8'][i % 4]); }); break;
    case 'x-aura-cometas': each((i, p) => { const f = frac(t * .6 + p); const x = cx + 24 - f * 56, y = cy - 50 + f * 26; plot(c, 'dot', x, y, '#ffffff'); c.fillStyle = '#ffe36e'; c.fillRect(Math.round(x) + 1, Math.round(y) - 1, 1, 1); c.fillRect(Math.round(x) + 2, Math.round(y) - 1, 1, 1); }); break;
    case 'x-aura-aneis': if (!front) for (let k = 0; k < 2; k++) { const f = frac(t * .5 + k * .5), rx = 12 + f * 14, ry = 3 + f * 4; c.globalAlpha = 1 - f; c.fillStyle = glow; for (let a = 0; a < 6.28; a += .18) c.fillRect(Math.round(cx + Math.cos(a) * rx), Math.round(cy - 2 + Math.sin(a) * ry), 1, 1); c.globalAlpha = 1; } break;
    case 'x-aura-fantasmas': each((i, p) => { const a = p * 6.28 + t * .7; c.globalAlpha = .75; plot(c, 'ghost', cx + Math.cos(a) * 22 - 2, cy - 24 + Math.sin(a * 1.3) * 12, '#eaf0ff'); c.globalAlpha = 1; }); break;
    case 'x-aura-arcoiris': if (!front) ['#ff5f6d', '#ffb454', '#ffe36e', '#6ff0b8', '#5fb0ff', '#a58bff'].forEach((col, k) => { c.fillStyle = col; for (let a = Math.PI; a <= Math.PI * 2; a += .12) c.fillRect(Math.round(cx + Math.cos(a) * (26 - k * 1.6)), Math.round(cy - 6 + Math.sin(a) * (26 - k * 1.6)), 1, 1); }); break;
    case 'x-aura-luzes': each((i, p) => { if (((t * 2 + i) | 0) % 3 === 0) return; plot(c, 'dot', cx - 18 + hash(i, 5, 1) * 36 + Math.sin(t + i) * 2, cy - 44 + hash(i, 6, 2) * 40 + Math.cos(t * 1.2 + i) * 2, '#fff3a0'); }); break;
    case 'x-aura-orbes': each((i, p) => { const a = p * 6.28 + t * 1.1; plot(c, 'orb', cx + Math.cos(a) * 22, cy - 22 + Math.sin(a) * 8 - 6, ['#6fd8ff', '#ff6fa3', '#ffe36e', '#a58bff'][i % 4]); }); break;
    case 'x-aura-meialua': each((i, p) => { const a = p * 6.28 + t * .5; plot(c, i % 3 ? 'dot' : 'moon', cx + Math.cos(a) * 21, cy - 24 + Math.sin(a) * 14, '#ffe9a6'); }); break;
    default: break;
  }
}

/* ───── imagens prontas (guardadas) e desenho no mapa ───── */
const store = new Map();
function spriteFor(look, st, t) {
  const ap = look.appearance || {}, w = look.wear || {}, animated = look.skin === 'skin-arco' || /arco/.test(ap.outline || '');
  const key = [look.skin, look.custom || '', ap.pattern, ap.outline, ap.eyes, ap.mouth, ap.cheeks, ap.tip, w.head, w.face, w.neck, w.back, w.hand, st.mood || '', st.blink ? 1 : 0, st.sway || 0, st.lx || 0, st.ly || 0, look.eyesState || '', look.mouthState || '', animated ? Math.floor(t * 3) : 0].join('|');
  let s = store.get(key); if (s) { store.delete(key); store.set(key, s); return s; }
  const { back, front, sk } = buildPingo(look, st, t);
  s = { back: back.toCanvas(), front: front.toCanvas(), sk };
  store.set(key, s); if (store.size > 160) store.delete(store.keys().next().value);
  return s;
}
export function pixelPingoSprite(look, st = {}, t = 0) { return spriteFor(look, st, t); }
// (x, y) = pés do Pingo no mundo. st: { f: ±1, moving, phase, mood, blink, t }
export function drawPixelPingo(c, x, y, look, st = {}) {
  const t = st.t || 0, phase = st.phase || 0, moving = !!st.moving;
  const hop = moving ? (Math.sin(phase) > .35 ? 2 : Math.sin(phase) > -.2 ? 1 : 0) : 0, lean = moving ? (Math.cos(phase) > .3 ? 1 : Math.cos(phase) < -.3 ? -1 : 0) : 0;
  const blinkPh = (t * .8 + (st.seed || 0) * 1.7) % 4, blink = blinkPh > 3.82 ? 1 : 0, swayT = Math.sin(t * 2.2 + (st.seed || 0)) * 1.2 + (moving ? lean : 0);
  const sway = swayT > .5 ? 1 : swayT < -.5 ? -1 : 0;
  const sp = spriteFor(look, { mood: st.mood, blink, sway, lx: st.lx || 0, ly: st.ly || 0 }, t);
  x = Math.round(x); y = Math.round(y);
  // sombra no chão (elipse de pixels)
  c.fillStyle = 'rgba(8,10,40,.3)'; c.fillRect(x - 8 + hop, y - 1, 16 - 2 * hop, 2); c.fillRect(x - 6 + hop, y + 1, 12 - 2 * hop, 1); c.fillRect(x - 6 + hop, y - 2, 12 - 2 * hop, 1);
  const dy = y - FEET.y - hop, f = st.f < 0 ? -1 : 1, X = x - 32;
  const aura = look.appearance?.aura;
  drawAura(c, aura, x, y - 14 - hop, t, sp.sk, false);
  c.save();
  if (f < 0) { c.translate(x + 32, 0); c.scale(-1, 1); c.translate(-(x + 32) - 0, 0); }
  const ox = f < 0 ? x + 32 - 64 : X; // origem horizontal já espelhada
  void ox;
  const drawStrip = (cv, y0, y1, shift) => { if (y1 <= y0) return; c.drawImage(cv, 0, y0, 64, y1 - y0, f < 0 ? x - 32 : X, dy + y0, 64, y1 - y0); void shift; };
  c.restore();
  // espelhado de verdade: recorta duas faixas (cabeça e pés) para dar o balanço sem girar
  const put = (cv) => {
    c.save();
    if (f < 0) { c.translate(2 * x, 0); c.scale(-1, 1); }
    c.drawImage(cv, 0, 0, 64, 44, X + lean, dy, 64, 44);
    c.drawImage(cv, 0, 44, 64, 20, X, dy + 44, 64, 20);
    c.restore();
  };
  void drawStrip;
  put(sp.back); put(sp.front);
  drawAura(c, aura, x, y - 14 - hop, t, sp.sk, true);
}
