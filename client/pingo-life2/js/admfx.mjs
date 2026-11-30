// Mundo do Pingo — lado de quem RECEBE as ações do painel de adm: efeitos de tela, letreiros e janelas.
// Os efeitos de cor e giro usam só CSS no desenho do mundo (o HUD continua legível); os de partículas
// pedem ajuda ao mundo (X.fxk). Todos terminam sozinhos e "Parar efeitos" encerra na hora.
const CSS = `
.w-cv.afx-espelho { transform: scaleX(-1); }
.w-cv.afx-cabeca { transform: rotate(180deg); }
.w-cv.afx-girar { animation: afx-spin 9s linear infinite; }
.w-cv.afx-inclinar { animation: afx-tilt 3.2s ease-in-out infinite alternate; }
.w-cv.afx-pb { filter: grayscale(1) contrast(1.1); }
.w-cv.afx-sepia { filter: sepia(1) contrast(1.1) brightness(.95); }
.w-cv.afx-negativo { filter: invert(1) hue-rotate(180deg); }
.w-cv.afx-hue { animation: afx-hue 3s linear infinite; }
.w-cv.afx-neon { filter: saturate(3.2) contrast(1.25) brightness(1.05); }
.w-cv.afx-blur { animation: afx-blur 4s ease-in-out infinite; }
.w-cv.afx-tremor { animation: afx-shake .09s linear infinite; }
.w-cv.afx-bebado { animation: afx-drunk 3.4s ease-in-out infinite; }
.w-cv.afx-zoom { transform: scale(1.9); }
.w-cv.afx-escuro { filter: brightness(.22) contrast(1.2); }
.w-cv.afx-pulsar { animation: afx-pulse .7s ease-in-out infinite; }
.w-cv.afx-glitch { animation: afx-glitch .45s steps(2, end) infinite; }
@keyframes afx-spin { to { transform: rotate(360deg); } }
@keyframes afx-tilt { from { transform: rotate(-7deg) scale(1.12); } to { transform: rotate(7deg) scale(1.12); } }
@keyframes afx-hue { to { filter: hue-rotate(360deg) saturate(1.6); } }
@keyframes afx-blur { 0%, 100% { filter: blur(0); } 50% { filter: blur(5px); } }
@keyframes afx-shake { 0% { transform: translate(5px, -4px); } 25% { transform: translate(-6px, 3px); } 50% { transform: translate(4px, 5px); } 75% { transform: translate(-4px, -5px); } 100% { transform: translate(5px, -4px); } }
@keyframes afx-drunk { 0%, 100% { transform: rotate(-2deg) translateX(-14px) scale(1.05); filter: blur(1px); } 50% { transform: rotate(2deg) translateX(14px) scale(1.12); filter: blur(3px); } }
@keyframes afx-pulse { 0%, 100% { transform: scale(1); } 40% { transform: scale(1.07); } }
@keyframes afx-glitch { 0% { transform: translate(3px, 0); filter: hue-rotate(40deg) saturate(2); } 50% { transform: translate(-4px, 1px); filter: hue-rotate(-60deg) contrast(1.4); } 100% { transform: translate(2px, -1px); filter: invert(.15) saturate(2.4); } }
.adm-ban { position: absolute; left: 50%; top: 14%; transform: translateX(-50%); z-index: 70; max-width: min(92vw, 640px); padding: 14px 24px; border-radius: 14px; background: linear-gradient(135deg, #2a1470, #6b1d86); color: #fff; text-align: center; box-shadow: 0 0 0 3px #ff6cc2, 0 12px 40px #000a; pointer-events: none; animation: adm-ban-in .5s cubic-bezier(.2, 1.4, .4, 1) both; }
.adm-ban b { display: block; font: 400 clamp(20px, 4.6vw, 32px) var(--display, system-ui); letter-spacing: .02em; text-wrap: balance; }
.adm-ban span { display: block; margin-top: 4px; font-size: clamp(13px, 2.6vw, 16px); opacity: .92; }
.adm-ban.out { animation: adm-ban-out .5s ease both; }
@keyframes adm-ban-in { from { opacity: 0; transform: translate(-50%, -30px) scale(.8); } }
@keyframes adm-ban-out { to { opacity: 0; transform: translate(-50%, -20px) scale(.95); } }
@media (prefers-reduced-motion: reduce) { .w-cv[class*="afx-"] { animation-duration: 12s; } }
`;

export function createAdmFx(env) {
  const { root, esc, toast, modalOpen, X } = env;
  const cv = root.querySelector('[data-cv]'), timers = new Map();
  if (!document.getElementById('adm-fx-css')) { const s = document.createElement('style'); s.id = 'adm-fx-css'; s.textContent = CSS; document.head.append(s); }
  const CANVAS = new Set(['confete', 'fogos', 'estrela', 'borboletas', 'vagalumes', 'neve', 'petalas', 'raio']);
  const clear = () => { for (const [k, t] of timers) { clearTimeout(t); cv.classList.remove('afx-' + k); } timers.clear(); };
  function fx({ kind, dur }) {
    if (kind === 'parar') { clear(); try { X.fxk('parar'); } catch { /* sem efeito */ } return; }
    if (CANVAS.has(kind)) { try { X.fxk(kind, dur || 10); } catch { /* sem efeito */ } return; }
    if (!/^[a-z]+$/.test(kind || '')) return;
    clearTimeout(timers.get(kind)); cv.classList.add('afx-' + kind);
    timers.set(kind, setTimeout(() => { cv.classList.remove('afx-' + kind); timers.delete(kind); }, Math.max(1, Math.min(120, dur || 10)) * 1000));
  }
  function banner(title, text) {
    root.querySelectorAll('.adm-ban').forEach(b => b.remove());
    const b = document.createElement('div'); b.className = 'adm-ban'; b.setAttribute('role', 'status'); b.innerHTML = `<b>${esc(title || '')}</b>${text ? `<span>${esc(text)}</span>` : ''}`; root.append(b);
    setTimeout(() => b.classList.add('out'), 6200); setTimeout(() => b.remove(), 6800);
  }
  function msg(d) {
    if (d.kind === 'toast') toast(String(d.text || '').slice(0, 140));
    else if (d.kind === 'banner') banner(String(d.title || '').slice(0, 60), String(d.text || '').slice(0, 140));
    else if (d.kind === 'modal') modalOpen(`<h3>${esc(String(d.title || '').slice(0, 60))}</h3><p>${esc(String(d.text || '').slice(0, 400))}</p><div class="w-row"><button class="btn primary" data-close>Ok</button></div>`, 'admmsg');
  }
  return { fx, msg, banner, clear, destroy: clear };
}
