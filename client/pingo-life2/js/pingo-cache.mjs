// Cache do desenho do Pingo para aparelhos fracos.
//
// Com muita personalização (aura, estampa, roupas, brilho...) desenhar o Pingo custa várias camadas
// por quadro, e em celulares isso trava. Aqui o Pingo é desenhado numa imagem pequena algumas vezes
// por segundo (fps do modo) e essa imagem é só colada a cada quadro, já com posição, giro e
// "esticadinha" atuais. O movimento continua suave; só os detalhes animados (aura, brilho, piscar)
// atualizam no ritmo do cache.
//
// Desligado por padrão: o nível máximo de qualidade desenha direto, como sempre. O governador de
// qualidade liga isto quando o aparelho não acompanha.
import { drawPingo } from './art.mjs?v=20261116-life2j';

// Caixa (em unidades do Pingo, escala 1, a partir dos pés) que cobre todos os itens do catálogo.
// Medido com todos os itens: x -92..118, y -152..34.
const BOX = { x0: -130, y0: -165, w: 260, h: 210 };
const MAX_SPRITES = 14;
export const spriteMode = { on: false, fps: 24 };
const store = new Map(); // id -> { cv, sc, key, at, rs, ss, used }

const shadowDesc = typeof CanvasRenderingContext2D !== 'undefined' ? Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'shadowBlur') : null;
function newSprite(rs, ss) {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(BOX.w * rs); cv.height = Math.ceil(BOX.h * rs);
  const sc = cv.getContext('2d');
  const sp = { cv, sc, key: '', at: -1e9, rs, ss, used: 0 };
  // o brilho obedece ao nível de qualidade, como no quarto
  if (shadowDesc?.set) Object.defineProperty(sc, 'shadowBlur', { configurable: true, get() { return shadowDesc.get.call(this); }, set(v) { shadowDesc.set.call(this, v * sp.ss); } });
  return sp;
}
const round = (v, q) => Math.round((v || 0) * q) / q;

// Mesmo contrato do drawPingo(ctx, p), mais um id para guardar a imagem de cada Pingo na cena.
export function drawPingoFast(ctx, p, id = 'main', shadowScale = 1) {
  if (!spriteMode.on) return drawPingo(ctx, p);
  const m = ctx.getTransform ? ctx.getTransform() : null;
  const k = m ? Math.hypot(m.a, m.b) : 1, s = p.s || 1;
  const rs = Math.max(.5, Math.min(2.2, Math.round(k * s * 4) / 4));
  let sp = store.get(id);
  if (!sp || sp.rs !== rs) { sp = newSprite(rs, shadowScale); store.set(id, sp); }
  sp.ss = shadowScale; sp.used = performance.now();
  const ap = p.appearance || {}, wear = p.wear || {};
  // parte que muda de verdade (troca na hora) e parte contínua (espera o próximo ciclo)
  const hard = `${p.skin}|${p.custom}|${p.mood}|${p.eyes}|${p.mouth}|${p.cheeks}|${round(p.blink, 3)}|${shadowScale}|${JSON.stringify(ap)}|${JSON.stringify(wear)}`;
  const soft = `${round(p.antenna, 10)}|${round(p.look?.x, 3)}|${round(p.look?.y, 3)}|${round(p.glow ?? 1, 5)}`;
  const now = performance.now(), key = hard + '#' + soft;
  if (sp.hard !== hard || (sp.key !== key && now - sp.at >= 1000 / spriteMode.fps) || now - sp.at >= 1000 / spriteMode.fps) {
    const sc = sp.sc;
    sc.setTransform(1, 0, 0, 1, 0, 0); sc.clearRect(0, 0, sp.cv.width, sp.cv.height); sc.setTransform(rs, 0, 0, rs, 0, 0);
    drawPingo(sc, { ...p, x: -BOX.x0, y: -BOX.y0, s: 1, sx: 1, sy: 1, rot: 0, t: now / 1000 });
    sp.hard = hard; sp.key = key; sp.at = now;
  }
  ctx.save();
  ctx.translate(p.x, p.y); if (p.rot) ctx.rotate(p.rot);
  ctx.scale(s * (p.sx ?? 1), s * (p.sy ?? 1));
  ctx.drawImage(sp.cv, BOX.x0, BOX.y0, BOX.w, BOX.h);
  ctx.restore();
  if (store.size > MAX_SPRITES) { let old = null; for (const [k2, v] of store) if (k2 !== id && (!old || v.used < old[1].used)) old = [k2, v]; if (old) store.delete(old[0]); }
}
export const clearSprites = () => store.clear();

// A janela (céu, estrelas, nuvens, cidade) muda devagar: nos níveis leves ela é redesenhada só
// poucas vezes por segundo e colada nos outros quadros.
let win = null;
export function drawWindowCached(ctx, x, y, T, t, drawWindow, fps = 4) {
  if (!spriteMode.on) return drawWindow(ctx, x, y, T, t);
  const m = ctx.getTransform(), k = Math.max(.5, Math.min(2, Math.round(Math.hypot(m.a, m.b) * 4) / 4));
  const key = `${k}|${Math.round(T.day * 40)}|${Math.round(T.dusk * 20)}`, now = performance.now();
  if (!win || win.k !== k) { const cv = document.createElement('canvas'); cv.width = Math.ceil(170 * k); cv.height = Math.ceil(190 * k); win = { cv, k, key: '', at: -1e9 }; }
  if (win.key !== key || now - win.at >= 1000 / fps) {
    const c = win.cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, win.cv.width, win.cv.height); c.setTransform(k, 0, 0, k, 0, 0);
    drawWindow(c, 85, 88, T, t); win.key = key; win.at = now;
  }
  ctx.drawImage(win.cv, x - 85, y - 88, 170, 190);
}
