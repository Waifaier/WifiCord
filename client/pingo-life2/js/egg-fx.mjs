// Mundo do Pingo — efeitos da abertura de ovos: raios girando, faíscas, onda de choque, estilhaços e confete.
// Tudo desenhado numa tela atrás do cartão; quanto mais rara a cor, mais raios, faíscas e tremor (EGG_FX).
const hex = c => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})/i.exec(c || ''); return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [255, 227, 110]; };
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

export function startEggFx(card, color, fx, quality = 1) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = document.createElement('canvas'); cv.className = 'w-eggfx'; card.prepend(cv);
  const c = cv.getContext('2d'), col = hex(color), pale = mix(col, [255, 255, 255], .6), dark = mix(col, [10, 10, 40], .5);
  let W = 0, H = 0, dpr = Math.min(2, window.devicePixelRatio || 1), phase = 'idle', lvl = 0, t0 = performance.now(), tPhase = t0, raf = 0, dead = false;
  const parts = []; let ox = .5, oy = .38, flash = 0, ring = null, shk = 0;
  const size = () => { const r = card.getBoundingClientRect(); W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height)); cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; };
  size();
  const rn = (a, b) => a + Math.random() * (b - a), cap = Math.round(fx.sparks * quality);
  const add = p => { if (parts.length < 320) parts.push({ life: 1, age: 0, ...p }); };
  const origin = () => ({ x: ox * W, y: oy * H });
  const burst = (n, speed, kinds) => {
    const o = origin();
    for (let i = 0; i < n; i++) { const a = rn(0, 6.283), v = rn(speed * .25, speed); const k = kinds[i % kinds.length]; add({ x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * .25, g: k === 'conf' ? 160 : 90, life: rn(.9, 1.9), s: k === 'conf' ? rn(3, 6) : rn(1.5, 3.2), k, c: k === 'conf' ? [[255, 90, 95], [255, 227, 110], [111, 240, 184], [95, 176, 255], [199, 139, 255], pale][i % 6] : i % 3 ? pale : col, rot: rn(0, 6.28), vr: rn(-9, 9) }); }
  };
  const rays = (n, a, rot, len) => {
    const o = origin(); if (!n) return; c.save(); c.translate(o.x, o.y); c.rotate(rot);
    for (let i = 0; i < n; i++) { const ang = (i / n) * 6.283, w = (6.283 / n) * .32; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, len, ang - w, ang + w); c.closePath(); const g = c.createRadialGradient(0, 0, 4, 0, 0, len); g.addColorStop(0, rgb(pale, a)); g.addColorStop(.6, rgb(col, a * .45)); g.addColorStop(1, rgb(col, 0)); c.fillStyle = g; c.fill(); }
    c.restore();
  };
  const glow = (r, a) => { const o = origin(), g = c.createRadialGradient(o.x, o.y, 2, o.x, o.y, r); g.addColorStop(0, rgb(pale, a)); g.addColorStop(.4, rgb(col, a * .55)); g.addColorStop(1, rgb(dark, 0)); c.fillStyle = g; c.fillRect(0, 0, W, H); };
  let last = performance.now();
  const frame = now => {
    if (dead) return; raf = requestAnimationFrame(frame); if (!card.isConnected) return stop();
    const dt = Math.min(.05, (now - last) / 1000); last = now; const el = (now - t0) / 1000, ph = (now - tPhase) / 1000;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.globalCompositeOperation = 'lighter';
    const R = Math.max(W, H);
    if (phase === 'shake') { glow(R * (.25 + lvl * .5), .12 + lvl * .4 * fx.glow); rays(fx.rays ? Math.max(4, Math.round(fx.rays * lvl)) : 0, .06 + lvl * .18, el * (.4 + lvl * 1.6), R * .8);
      // faíscas que são sugadas para o ovo
      if (Math.random() < (.15 + lvl * 1.1) * quality && cap) { const o = origin(), a = rn(0, 6.283), d = rn(70, 150); add({ x: o.x + Math.cos(a) * d, y: o.y + Math.sin(a) * d, vx: -Math.cos(a) * d * 1.4, vy: -Math.sin(a) * d * 1.4, g: 0, life: .7, s: rn(1.5, 2.8), k: 'spark', c: pale, rot: 0, vr: 0 }); } }
    else if (phase === 'crack') { glow(R * (.9 - Math.min(.4, ph)), .9 * Math.max(0, 1 - ph * 1.4)); rays(Math.max(6, fx.rays), .5 * Math.max(0, 1 - ph * 1.2), el * 2, R); }
    else if (phase === 'spin') { glow(R * .6, .12 + fx.glow * .12); rays(fx.rays, .06 + fx.glow * .08, el * .35, R * .9);
      if (Math.random() < .3 * quality) add({ x: rn(0, W), y: H + 4, vx: rn(-8, 8), vy: -rn(30, 70), g: 0, life: 1.8, s: rn(1.2, 2.4), k: 'spark', c: Math.random() < .5 ? pale : col, rot: 0, vr: 0 }); }
    else if (phase === 'win') { const k = Math.max(0, 1 - ph / 3.5); glow(R * (.55 + .25 * Math.sin(ph * 3)), .22 + fx.glow * .3 * k); rays(Math.max(8, fx.rays), (.1 + fx.glow * .22) * (.4 + .6 * k), el * .6, R); }
    if (ring) { const a = (now - ring.t) / 700; if (a >= 1) ring = null; else { const o = origin(); c.strokeStyle = rgb(pale, (1 - a) * .9); c.lineWidth = 2 + (1 - a) * 6; c.beginPath(); c.arc(o.x, o.y, a * R * .6, 0, 6.283); c.stroke(); } }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.age += dt; if (p.age >= p.life) { parts.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; const a = 1 - p.age / p.life;
      if (p.k === 'conf') { c.globalCompositeOperation = 'source-over'; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = rgb(p.c, Math.min(1, a * 1.6)); c.fillRect(-p.s, -p.s * .5 * Math.abs(Math.cos(p.rot * 1.3)) - .5, p.s * 2, p.s * Math.abs(Math.cos(p.rot * 1.3)) + 1); c.restore(); c.globalCompositeOperation = 'lighter'; }
      else if (p.k === 'shard') { c.globalCompositeOperation = 'source-over'; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = rgb(mix(col, [255, 255, 255], .3), Math.min(1, a * 2)); c.beginPath(); c.moveTo(-p.s, 0); c.lineTo(p.s, -p.s * .6); c.lineTo(p.s * .4, p.s); c.closePath(); c.fill(); c.restore(); c.globalCompositeOperation = 'lighter'; }
      else { c.fillStyle = rgb(p.c, a); const s = p.s * (.6 + a * .6); c.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), Math.ceil(s), Math.ceil(s)); if (s > 2) { c.fillStyle = rgb(pale, a * .5); c.fillRect(Math.round(p.x - s * 1.5), Math.round(p.y), Math.ceil(s * 3), 1); c.fillRect(Math.round(p.x), Math.round(p.y - s * 1.5), 1, Math.ceil(s * 3)); } }
    }
    c.globalCompositeOperation = 'source-over';
    if (flash > 0) { flash = Math.max(0, flash - dt * 2.4); c.fillStyle = `rgba(255,255,255,${flash * .85})`; c.fillRect(0, 0, W, H); }
    if (shk > 0) { shk = Math.max(0, shk - dt); const m = shk * 14 * Math.min(1, fx.shake / 3 + .3); card.style.transform = `translate(${rn(-m, m).toFixed(1)}px,${rn(-m, m).toFixed(1)}px)`; if (!shk) card.style.transform = ''; }
  };
  const stop = () => { dead = true; cancelAnimationFrame(raf); card.style.transform = ''; cv.remove(); };
  if (!still) raf = requestAnimationFrame(frame);
  return {
    stop, size,
    at(x, y) { ox = x; oy = y; },
    level(v) { lvl = Math.max(0, Math.min(1, v)); },
    phase(p) {
      if (still) return; phase = p; tPhase = performance.now();
      if (p === 'crack') { flash = 1; ring = { t: performance.now() }; shk = fx.shake ? .5 : 0; burst(Math.min(26, 10 + fx.rays), 220, ['shard', 'spark']); }
      if (p === 'spin') { burst(Math.round(cap * .25), 120, ['spark']); }
      if (p === 'win') { ring = { t: performance.now() }; flash = .45 + fx.glow * .3; shk = fx.shake ? .35 + fx.shake * .08 : 0; burst(cap, 260 + fx.shake * 30, ['conf', 'spark', 'spark']); setTimeout(() => { if (!dead) burst(Math.round(cap * .5), 200, ['conf', 'spark']); }, 380); }
    },
  };
}
