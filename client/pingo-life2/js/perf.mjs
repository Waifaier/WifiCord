// Desempenho automático do Pingo Life e do Mundo.
//
// 1) Na primeira visita (e a cada 2 semanas) um teste curto de desenho mede o aparelho e escolhe o nível.
// 2) Enquanto joga, o "governador" vigia os quadros: se o aparelho não acompanha, desce o nível rápido;
//    se sobra folga por bastante tempo, sobe de volta (nunca acima do que o teste permitiu).
// 3) Quem quiser pode fixar o nível à mão (botão de desempenho) e ligar o medidor de FPS.
// Cada nível reduz custo de verdade: resolução do desenho, quadros por segundo, brilhos, partículas e o
// tamanho da área desenhada no Mundo.
const KEY = 'pingo-perf', VER = 2;
export const PROFILES = [
  { name: 'Alta', dpr: 2, px: 1.7e6, fps: 60, fx: 1, shadow: 1, spr: 0, view: 240 },
  { name: 'Média', dpr: 1.5, px: 1.1e6, fps: 60, fx: .7, shadow: .5, spr: 30, view: 240 },
  { name: 'Baixa', dpr: 1, px: .55e6, fps: 30, fx: .4, shadow: 0, spr: 20, view: 208 },
  { name: 'Mínima', dpr: .75, px: .3e6, fps: 24, fx: 0, shadow: 0, spr: 12, view: 176 },
];
const clamp = n => Math.max(0, Math.min(PROFILES.length - 1, n | 0));
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
const write = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* sem storage */ } };

// o aparelho em si: pouco núcleo ou pouca memória já limita o nível mais alto possível
function hardwareFloor() {
  const n = navigator, mem = n.deviceMemory, cores = n.hardwareConcurrency;
  let f = 0;
  if ((mem && mem <= 2) || (cores && cores <= 2)) f = 2; else if ((mem && mem <= 4) || (cores && cores <= 4)) f = 1;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) f = Math.max(f, 1);
  return f;
}

let st = read();
if (!st || st.ver !== VER) st = { ver: VER, mode: 'auto', base: hardwareFloor(), tier: hardwareFloor(), ms: null, at: 0, fps: 0 };
st.mode = st.mode === 'auto' || (st.mode >= 0 && st.mode <= 3) ? st.mode : 'auto';
const listeners = new Set();
const emit = () => { for (const f of listeners) try { f(Perf.tier, Perf.profile); } catch { /* ouvinte com erro não derruba */ } };

// teste de desenho: gradiente grande + círculos com brilho + imagens giradas (o que o jogo mais faz)
export function bench() {
  try {
    const cv = document.createElement('canvas'); cv.width = 960; cv.height = 540; const c = cv.getContext('2d');
    const tile = document.createElement('canvas'); tile.width = tile.height = 128; const tc = tile.getContext('2d'); tc.fillStyle = '#7a8cff'; tc.beginPath(); tc.arc(64, 64, 60, 0, 7); tc.fill();
    const run = () => {
      const g = c.createLinearGradient(0, 0, 0, 540); g.addColorStop(0, '#223'); g.addColorStop(1, '#668'); c.fillStyle = g; c.fillRect(0, 0, 960, 540);
      c.shadowColor = '#fff'; c.shadowBlur = 8; c.fillStyle = '#9cf';
      for (let i = 0; i < 120; i++) { c.beginPath(); c.arc((i * 83) % 960, (i * 47) % 540, 10 + (i % 7), 0, 7); c.fill(); }
      c.shadowBlur = 0;
      for (let i = 0; i < 40; i++) { c.save(); c.translate((i * 101) % 960, (i * 59) % 540); c.rotate(i * .3); c.drawImage(tile, -32, -32, 64, 64); c.restore(); }
    };
    for (let i = 0; i < 3; i++) run(); c.getImageData(0, 0, 1, 1);
    // três rodadas, vale a mais rápida: um pico passageiro (aba carregando) não faz o aparelho parecer fraco
    let best = 1e9; for (let r = 0; r < 3; r++) { const t0 = performance.now(), N = 5; for (let i = 0; i < N; i++) run(); c.getImageData(0, 0, 1, 1); best = Math.min(best, (performance.now() - t0) / N); }
    return best;
  } catch { return null; }
}
function classify(ms) { return ms == null ? 1 : ms < 5 ? 0 : ms < 11 ? 1 : ms < 24 ? 2 : 3; }
export function retest() {
  const ms = bench(); st.ms = ms == null ? null : Math.round(ms * 10) / 10; st.at = Date.now();
  st.base = Math.max(hardwareFloor(), classify(ms)); st.tier = st.base;
  write(); emit(); return st.ms;
}
// teste automático: depois que a página assentou, sem atrapalhar a abertura
if (!st.at || Date.now() - st.at > 12096e5) setTimeout(() => { if (!document.hidden) retest(); else addEventListener('visibilitychange', function f() { if (!document.hidden) { removeEventListener('visibilitychange', f); retest(); } }); }, 1200);

// governador: gap = tempo real entre dois quadros desenhados, iv = o que o nível pede
const g = { ema: 0, n: 0, iv: 0, ok: 0 };
const resetGov = () => { g.ema = 0; g.n = 0; g.ok = 0; };
const meter = { on: false, el: null, frames: 0, t0: 0, last: 0, label: '' };
export const Perf = {
  get mode() { return st.mode; },
  get tier() { return st.mode === 'auto' ? clamp(st.tier) : clamp(st.mode); },
  get profile() { return PROFILES[this.tier]; },
  get base() { return st.base; }, get ms() { return st.ms; },
  on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  setMode(m) { st.mode = m === 'auto' ? 'auto' : clamp(Number(m)); if (st.mode === 'auto') st.tier = Math.max(st.base, st.tier); write(); resetGov(); emit(); },
  retest,
  // chamar uma vez por quadro desenhado. now = timestamp do requestAnimationFrame
  tick(now, iv) {
    if (meter.on) meterTick(now);
    if (st.mode !== 'auto') return;
    if (document.hidden) { g.n = 0; g.last = 0; return; }
    const gap = g.last ? now - g.last : 0; g.last = now;
    if (!gap || gap > 400 || g.iv !== iv) { g.iv = iv; g.n = 0; return; }   // pausa, troca de aba ou mudança de nível: não conta
    g.ema = g.n ? g.ema * .85 + gap * .15 : gap; g.n++;
    if (g.n > 36 && g.ema > iv * 1.3 && st.tier < PROFILES.length - 1) { this._set(st.tier + (g.ema > iv * 2.2 ? 2 : 1)); return; }
    // folga: só sobe depois de 25 s seguidos sem problema e nunca passa do que o teste permitiu
    if (st.tier > st.base && g.ema < iv * 1.06) { g.ok += gap; if (g.ok > 25000) this._set(st.tier - 1); } else g.ok = 0;
  },
  _set(n) { n = clamp(n); if (n === st.tier) return; st.tier = n; write(); resetGov(); emit(); },
  // legenda do medidor (cada tela diz o que está desenhando)
  setLabel(s) { meter.label = s; },
  showFps(on) { meter.on = !!on; try { localStorage.setItem('pingo-fps', on ? '1' : '0'); } catch { /* sem storage */ } if (!on && meter.el) { meter.el.remove(); meter.el = null; } },
  get fpsOn() { return meter.on; },
  summary() { return `${PROFILES[this.tier].name}${st.mode === 'auto' ? ' (auto)' : ''}${st.ms != null ? ` · teste ${st.ms} ms` : ''} · núcleos ${navigator.hardwareConcurrency || '?'} · mem ${navigator.deviceMemory || '?'}GB`; },
};
try { meter.on = localStorage.getItem('pingo-fps') === '1'; } catch { /* sem storage */ }
function meterTick(now) {
  if (!meter.el) { const e = meter.el = document.createElement('div'); e.className = 'pf-fps'; e.setAttribute('aria-hidden', 'true'); document.body.append(e); meter.t0 = now; meter.frames = 0; css(); }
  meter.frames++;
  if (now - meter.t0 >= 500) { const f = meter.frames * 1000 / (now - meter.t0); meter.el.textContent = `${Math.round(f)} fps · ${PROFILES[Perf.tier].name}${st.mode === 'auto' ? ' auto' : ''}${meter.label ? ' · ' + meter.label : ''}`; meter.t0 = now; meter.frames = 0; }
}

/* ───── menu de desempenho ───── */
let cssDone = false;
function css() {
  if (cssDone) return; cssDone = true;
  const s = document.createElement('style'); s.textContent = `
.pf-fps{position:fixed;left:8px;bottom:8px;z-index:99999;background:rgba(10,12,32,.85);color:#9fffd0;font:700 12px/1 ui-monospace,Consolas,monospace;padding:5px 8px;border-radius:4px;pointer-events:none;letter-spacing:.02em}
.pf-back{position:fixed;inset:0;z-index:99998;background:rgba(5,6,20,.6);display:grid;place-items:center;padding:16px}
.pf-card{width:min(360px,100%);background:#171a45;color:#e9ecff;border:2px solid #3a3f88;border-radius:12px;padding:16px;font:600 14px/1.35 system-ui,Segoe UI,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.5)}
.pf-card h3{margin:0 0 4px;font-size:17px}.pf-card small{display:block;color:#a9b0e8;font-weight:600;margin-bottom:10px}
.pf-opt{display:flex;gap:10px;align-items:flex-start;padding:8px 10px;border-radius:8px;cursor:pointer;border:2px solid transparent}
.pf-opt:hover{background:#20245a}.pf-opt.on{border-color:#2fe3d0;background:#1d2766}
.pf-opt b{display:block}.pf-opt span{color:#a9b0e8;font-size:12px;font-weight:600}
.pf-opt input{margin-top:3px;accent-color:#2fe3d0}
.pf-row{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
.pf-b{flex:1;min-width:110px;background:#2a3180;color:#fff;border:0;border-radius:8px;padding:10px;font:700 13px system-ui;cursor:pointer}.pf-b:hover{background:#3640a8}.pf-b.pri{background:#17c8b4;color:#06122a}
.pf-b:focus-visible,.pf-opt:focus-within{outline:3px solid #fff;outline-offset:2px}`;
  document.head.append(s);
}
const DESC = ['Tudo ligado: brilhos, partículas e 60 quadros.', 'Menos brilho, ainda 60 quadros.', 'Imagem mais leve e 30 quadros: bom para PCs simples.', 'O mais leve possível: celulares e PCs bem fracos.'];
export function openMenu() {
  css(); if (document.querySelector('.pf-back')) return;
  const back = document.createElement('div'); back.className = 'pf-back';
  const render = () => {
    const m = st.mode;
    back.innerHTML = `<div class="pf-card" role="dialog" aria-label="Desempenho"><h3>Desempenho</h3><small>${Perf.summary()}</small>
      <label class="pf-opt ${m === 'auto' ? 'on' : ''}"><input type="radio" name="pf" value="auto" ${m === 'auto' ? 'checked' : ''}><div><b>Automático (recomendado)</b><span>Mede o seu aparelho e ajusta sozinho enquanto você joga.</span></div></label>
      ${PROFILES.map((p, i) => `<label class="pf-opt ${m === i ? 'on' : ''}"><input type="radio" name="pf" value="${i}" ${m === i ? 'checked' : ''}><div><b>${p.name}</b><span>${DESC[i]}</span></div></label>`).join('')}
      <label class="pf-opt ${meter.on ? 'on' : ''}"><input type="checkbox" data-fps ${meter.on ? 'checked' : ''}><div><b>Mostrar FPS na tela</b><span>Útil para me mandar os números do seu PC.</span></div></label>
      <div class="pf-row"><button class="pf-b" data-test type="button">Refazer teste</button><button class="pf-b pri" data-ok type="button">Fechar</button></div></div>`;
  };
  render();
  back.addEventListener('change', e => { const t = e.target; if (t.name === 'pf') Perf.setMode(t.value === 'auto' ? 'auto' : Number(t.value)); else if (t.matches('[data-fps]')) Perf.showFps(t.checked); render(); });
  back.addEventListener('click', e => { if (e.target === back || e.target.closest('[data-ok]')) { back.remove(); removeEventListener('keydown', esc, true); } else if (e.target.closest('[data-test]')) { const b = e.target.closest('[data-test]'); b.textContent = 'Medindo…'; setTimeout(() => { retest(); render(); }, 50); } });
  const esc = e => { if (e.key === 'Escape') { back.remove(); removeEventListener('keydown', esc, true); e.stopPropagation(); } };
  addEventListener('keydown', esc, true);
  document.body.append(back); back.querySelector('input:checked')?.focus();
}
// ícone de medidor em pixel (para botões)
export const GAUGE_SVG = '<svg viewBox="0 0 16 16" width="20" height="20" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M5 3h6v1h2v1h1v2h1v5h-2V8h-1V6h-1V5H9v1H8v3h1v2H7V9H6V6H5V5H4v1H3v2H2v3H0V7h1V5h1V4h2V3z"/></svg>';
