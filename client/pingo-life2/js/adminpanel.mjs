// Mundo do Pingo — Painel de administração (só para administradores com o autenticador confirmado).
// Carregado sob demanda: quem não é admin nunca baixa este arquivo. O servidor confere tudo de novo a cada ação.
const CSS = `
.adm { --ink: #080a22; --pan: #12154a; --pan2: #1a1f62; --line: #343a96; --mag: #ff4fa3; --cy: #52e0ff; --lime: #b6ff5e; --warn: #ffcf3d; --bad: #ff5470; --tx: #eef0ff; --mu: #a3a9e6;
  position: absolute; inset: 0; z-index: 60; display: grid; grid-template-rows: auto auto auto 1fr auto; color: var(--tx); font: 400 14px/1.35 ui-rounded, "Segoe UI", system-ui, sans-serif; pointer-events: auto;
  background: radial-gradient(1200px 500px at 85% -10%, #3a1a7a55, transparent 60%), radial-gradient(900px 500px at -10% 110%, #0f5a8a44, transparent 60%), var(--ink); animation: adm-in .22s ease both; }
@keyframes adm-in { from { opacity: 0; transform: scale(.985); } }
.adm * { box-sizing: border-box; }
.adm button, .adm input, .adm select { font: inherit; color: inherit; }
.adm-top { display: flex; align-items: center; gap: 14px; padding: 10px 16px; border-bottom: 2px solid var(--line); background: linear-gradient(180deg, #1b1f66, #12154a); }
.adm-brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
.adm-logo { flex: none; width: 38px; height: 38px; display: grid; place-items: center; font-size: 20px; color: var(--ink); background: linear-gradient(135deg, var(--cy), var(--mag)); clip-path: polygon(25% 0, 100% 0, 100% 75%, 75% 100%, 0 100%, 0 25%); }
.adm-brand b { display: block; font: 400 22px/1 var(--display, system-ui); letter-spacing: .06em; text-transform: uppercase; background: linear-gradient(90deg, var(--cy), var(--mag)); -webkit-background-clip: text; background-clip: text; color: transparent; }
.adm-brand small { display: block; color: var(--mu); font-size: 12px; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.adm-search { flex: 1; min-width: 0; max-width: 460px; margin-left: auto; position: relative; }
.adm-search input { width: 100%; min-height: 40px; padding: 8px 12px 8px 36px; border: 2px solid var(--line); border-radius: 10px; background: var(--ink); outline: none; }
.adm-search input:focus { border-color: var(--cy); box-shadow: 0 0 0 3px #52e0ff33; }
.adm-search::before { content: "⌕"; position: absolute; left: 12px; top: 50%; transform: translateY(-52%); font-size: 20px; color: var(--cy); pointer-events: none; }
.adm-x { flex: none; width: 40px; height: 40px; border: 2px solid var(--line); border-radius: 10px; background: var(--pan2); cursor: pointer; font-size: 18px; }
.adm-x:hover, .adm-x:focus-visible { border-color: var(--bad); background: #4a1a3c; outline: none; }
.adm-target { padding: 10px 16px; display: grid; gap: 8px; border-bottom: 1px solid var(--line); background: #0d1038; }
.adm-trow { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.adm-lab { color: var(--mu); font-size: 12px; text-transform: uppercase; letter-spacing: .1em; margin-right: 4px; }
.adm-chip { min-height: 36px; padding: 6px 14px; border: 2px solid var(--line); border-radius: 999px; background: var(--pan); cursor: pointer; white-space: nowrap; transition: border-color .12s, background .12s; }
.adm-chip:hover { border-color: var(--cy); }
.adm-chip[aria-pressed="true"] { border-color: var(--mag); background: linear-gradient(135deg, #5a1f78, #8a2a74); box-shadow: 0 0 14px #ff4fa355; }
.adm-chip small { color: var(--mu); margin-left: 4px; }
.adm-chip:focus-visible, .adm-card button:focus-visible, .adm-cat:focus-visible, .adm-q:focus-visible { outline: 2px solid var(--cy); outline-offset: 2px; }
.adm-pick { display: grid; gap: 8px; padding: 10px; border: 2px dashed var(--line); border-radius: 12px; background: var(--ink); }
.adm-pick input { width: 100%; min-height: 36px; padding: 6px 10px; border: 2px solid var(--line); border-radius: 8px; background: var(--pan); outline: none; }
.adm-pick input:focus { border-color: var(--cy); }
.adm-pl { display: flex; flex-wrap: wrap; gap: 6px; max-height: 96px; overflow: auto; }
.adm-pl button { min-height: 32px; padding: 4px 12px; border: 2px solid var(--line); border-radius: 8px; background: var(--pan2); cursor: pointer; }
.adm-pl button[aria-pressed="true"] { border-color: var(--lime); background: #234a2a; }
.adm-pl i { display: inline-block; width: 8px; height: 8px; margin-right: 6px; border-radius: 50%; background: #5a6090; }
.adm-pl i.on { background: var(--lime); box-shadow: 0 0 6px var(--lime); }
.adm-qk { display: flex; gap: 6px; overflow-x: auto; padding: 8px 16px; border-bottom: 1px solid var(--line); background: #0b0e30; scrollbar-width: thin; }
.adm-q { flex: none; min-height: 32px; padding: 4px 12px; border: 2px solid var(--line); border-radius: 8px; background: var(--pan); cursor: pointer; white-space: nowrap; font-size: 13px; }
.adm-q:hover { border-color: var(--lime); }
.adm-body { display: grid; grid-template-columns: 196px 1fr; min-height: 0; }
.adm-rail { display: grid; align-content: start; gap: 4px; padding: 10px; overflow: auto; border-right: 2px solid var(--line); background: #0d1038; }
.adm-cat { display: flex; align-items: center; gap: 8px; min-height: 38px; padding: 6px 10px; border: 2px solid transparent; border-radius: 10px; background: none; cursor: pointer; text-align: left; }
.adm-cat:hover { background: var(--pan); }
.adm-cat[aria-current="true"] { border-color: var(--cy); background: linear-gradient(90deg, #1b4d8a66, transparent); }
.adm-cat span.i { flex: none; width: 24px; text-align: center; }
.adm-cat span.n { margin-left: auto; color: var(--mu); font-size: 12px; font-variant-numeric: tabular-nums; }
.adm-main { overflow: auto; padding: 14px 16px 22px; scrollbar-width: thin; }
.adm-h { display: flex; align-items: baseline; gap: 10px; margin: 0 0 12px; font: 400 20px var(--display, system-ui); letter-spacing: .03em; }
.adm-h small { color: var(--mu); font: 400 13px ui-rounded, system-ui, sans-serif; }
.adm-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 12px; align-items: start; }
.adm-card { position: relative; display: grid; gap: 8px; padding: 12px 12px 12px 14px; background: linear-gradient(160deg, var(--pan2), var(--pan)); border: 2px solid var(--line); clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 14px 100%, 0 calc(100% - 14px)); transition: border-color .12s, transform .12s; }
.adm-card:hover { border-color: #6c74e8; transform: translateY(-1px); }
.adm-card.flash-ok { border-color: var(--lime); } .adm-card.flash-bad { border-color: var(--bad); }
.adm-card h4 { margin: 0; font: 400 16px/1.15 var(--display, system-ui); letter-spacing: .02em; text-wrap: balance; }
.adm-card p { margin: 0; color: var(--mu); font-size: 12.5px; }
.adm-tag { justify-self: start; padding: 1px 8px; border-radius: 999px; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; border: 1px solid currentColor; }
.adm-tag.g { color: var(--warn); } .adm-tag.z { color: var(--mag); } .adm-tag.p { color: var(--cy); }
.adm-args { display: grid; gap: 6px; }
.adm-args label { display: grid; gap: 2px; font-size: 12px; color: var(--mu); }
.adm-args input, .adm-args select { width: 100%; min-height: 34px; padding: 4px 8px; border: 2px solid var(--line); border-radius: 8px; background: var(--ink); color: var(--tx); outline: none; }
.adm-args input:focus, .adm-args select:focus { border-color: var(--cy); }
.adm .adm-go { min-height: 38px; border: 0; border-radius: 10px; cursor: pointer; font: 400 15px var(--display, system-ui); letter-spacing: .04em; color: #10122e; background: linear-gradient(135deg, var(--cy), #8affd0); }
.adm .adm-go:hover:not(:disabled) { filter: brightness(1.12); }
.adm .adm-go.sure { background: linear-gradient(135deg, var(--warn), #ff8a4a); }
.adm .adm-go:disabled { background: #2a2f66; color: #7b82c9; cursor: not-allowed; }
.adm-why { margin: -2px 0 0; font-size: 11.5px; color: var(--warn); }
.adm-empty { padding: 40px 10px; text-align: center; color: var(--mu); }
.adm-log { display: grid; gap: 2px; padding: 8px 16px; max-height: 96px; overflow: auto; border-top: 2px solid var(--line); background: #070920; font: 12.5px/1.35 ui-monospace, Consolas, monospace; }
.adm-log div { color: var(--mu); } .adm-log .ok { color: var(--lime); } .adm-log .bad { color: var(--bad); }
.adm-log time { color: #6a71bb; margin-right: 6px; }
@media (max-width: 760px) {
  .adm { grid-template-rows: auto auto auto 1fr auto; }
  .adm-top { padding: 8px 10px; gap: 8px; } .adm-brand small { display: none; } .adm-brand b { font-size: 18px; } .adm-logo { width: 32px; height: 32px; }
  .adm-target, .adm-qk { padding-inline: 10px; } .adm-target { padding-block: 6px; gap: 6px; } .adm-chip { min-height: 32px; padding: 3px 10px; font-size: 13px; } .adm-qk { padding-block: 5px; } .adm-pl { max-height: 64px; }
  .adm-body { grid-template-columns: 1fr; grid-template-rows: auto 1fr; }
  .adm-rail { display: flex; gap: 6px; overflow-x: auto; border-right: 0; border-bottom: 2px solid var(--line); padding: 8px 10px; }
  .adm-cat { flex: none; min-height: 36px; } .adm-cat span.n { display: none; }
  .adm-main { padding: 10px 10px 18px; } .adm-grid { grid-template-columns: 1fr; }
  .adm-log { max-height: 70px; }
}
@media (prefers-reduced-motion: reduce) { .adm, .adm-card { animation: none; transition: none; } }
.w-btn.adm-open { background: linear-gradient(135deg, #5b1f8a, #1d5aa8) !important; box-shadow: 0 0 0 2px #52e0ff77; }
`;
const QUICK = [['clima_limpo', {}, '☀️ Céu limpo'], ['clima_chuva', {}, '🌧️ Chuva'], ['clima_tempestade', {}, '⛈️ Tempestade'], ['hora_meio_dia', {}, '🕛 Meio-dia'], ['hora_noite', {}, '🌙 Noite'], ['hora_auto', {}, '🔄 Hora real'],
  ['bol_dar', { n: 1000 }, '💰 +1000'], ['enc_tudo', {}, '😋 Encher tudo'], ['fx_confete', {}, '🎊 Confete'], ['fx_parar', {}, '🛑 Parar efeitos']];
const DANGER = new Set(['bol_zerar', 'mochila_limpar', 'perfil_reset', 'kick', 'dex_limpar', 'ferr_reset', 'skill_reset', 'bol_imposto', 'lagos_esvaziar']);
const TARGETS = [['me', 'Eu mesmo'], ['user', 'Uma pessoa'], ['world', 'Todos no mundo'], ['platform', 'Todos online no WifiCord'], ['everyone', 'Todas as contas']];

export function createAdminPanel(env) {
  const { root, esc, toast, socket } = env;
  let el = null, cat = null, catalog = null, q = '', target = { kind: 'me', id: null, name: '' }, players = [], counts = { world: 0, online: 0 }, pq = '', log = [], dead = false, pTimer = 0;
  const vals = new Map(); // ação -> {arg: valor}
  if (!document.getElementById('adm-css')) { const s = document.createElement('style'); s.id = 'adm-css'; s.textContent = CSS; document.head.append(s); }

  const call = (ev, data, ms = 20000) => new Promise((res, rej) => {
    const s = socket(); if (!s) return rej(new Error('Sem conexão com o mundo.'));
    s.timeout(ms).emit(ev, data, (err, v) => (err ? rej(new Error('O servidor não respondeu.')) : v?.error ? rej(new Error(v.error)) : res(v)));
  });
  const stamp = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const note = (ok, text) => { log.unshift({ ok, text, at: stamp() }); log.length = Math.min(log.length, 30); paintLog(); };
  const byId = id => catalog?.actions.find(a => a.id === id);
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  /* ───── alvo ───── */
  function why(a) {
    if (a.scope === 'g') return '';
    const k = target.kind;
    if (k === 'user' && !target.id) return 'Escolha uma pessoa acima.';
    if (a.single && k !== 'me' && k !== 'user') return 'Esta ação vale só para uma pessoa.';
    if (k === 'platform' && a.scope !== 'z') return 'Só as zoeiras valem para todos os online.';
    if (k === 'everyone' && !a.db) return 'Esta ação não vale para todas as contas.';
    return '';
  }
  const targetName = () => ({ me: 'você', user: target.name || '—', world: 'todos no mundo', platform: 'todos online', everyone: 'todas as contas' })[target.kind];

  /* ───── desenho ───── */
  function shell() {
    el = document.createElement('div'); el.className = 'adm'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Painel de administração');
    el.innerHTML = `<header class="adm-top"><div class="adm-brand"><span class="adm-logo" aria-hidden="true">⚡</span><div><b>Painel ADM</b><small data-sub>Mundo do Pingo</small></div></div>
      <div class="adm-search"><input id="adm-q" type="search" placeholder="Buscar entre as ações (clima, dar, teleporte…)" autocomplete="off" aria-label="Buscar ação"></div>
      <button class="adm-x" data-adm="close" aria-label="Fechar painel" title="Fechar (Esc)">✕</button></header>
      <section class="adm-target" data-target aria-label="Quem recebe a ação"></section>
      <nav class="adm-qk" data-qk aria-label="Atalhos"></nav>
      <div class="adm-body"><nav class="adm-rail" data-rail aria-label="Categorias"></nav><main class="adm-main" data-main></main></div>
      <footer class="adm-log" data-log aria-live="polite"></footer>`;
    root.append(el);
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest('.adm-card') && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.closest('.adm-card').querySelector('.adm-go')?.click(); } });
  }
  function paintTarget() {
    const t = el.querySelector('[data-target]'), sel = k => (target.kind === k ? 'true' : 'false'), cnt = { world: counts.world, platform: counts.online };
    t.innerHTML = `<div class="adm-trow"><span class="adm-lab">Alvo</span>${TARGETS.map(([k, n]) => `<button class="adm-chip" data-adm="t" data-k="${k}" aria-pressed="${sel(k)}">${esc(n)}${cnt[k] != null ? `<small>${cnt[k]}</small>` : ''}${k === 'user' && target.kind === 'user' && target.id ? `<small>· ${esc(target.name)}</small>` : ''}</button>`).join('')}</div>
      ${target.kind === 'user' ? `<div class="adm-pick"><input id="adm-pq" type="search" value="${esc(pq)}" placeholder="Procurar pessoa pelo nome ou @usuário…" autocomplete="off" aria-label="Procurar pessoa"><div class="adm-pl">${players.length ? players.map(p => `<button data-adm="pick" data-id="${p.id}" data-name="${esc(p.name)}" aria-pressed="${target.id === p.id}"><i class="${p.world ? 'on' : ''}"></i>${esc(p.name)}</button>`).join('') : '<span class="adm-lab">Ninguém encontrado.</span>'}</div><span class="adm-lab">● verde = está no Mundo do Pingo agora</span></div>` : ''}`;
  }
  function paintQuick() { el.querySelector('[data-qk]').innerHTML = `<span class="adm-lab" style="align-self:center">Atalhos</span>` + QUICK.map(([id, a, n], i) => `<button class="adm-q" data-adm="quick" data-i="${i}" title="${esc(byId(id)?.desc || '')}">${esc(n)}</button>`).join(''); }
  function paintRail() {
    el.querySelector('[data-rail]').innerHTML = catalog.cats.map(c => `<button class="adm-cat" data-adm="cat" data-id="${c.id}" aria-current="${!q && cat === c.id}"><span class="i" aria-hidden="true">${c.icon}</span>${esc(c.name)}<span class="n">${c.n}</span></button>`).join('');
  }
  function card(a) {
    const v = vals.get(a.id) || {}, why0 = why(a);
    const args = a.args.map(g => {
      const val = v[g.id] ?? g.def ?? '';
      if (g.type === 'choice') return `<label>${esc(g.label)}<select data-arg="${g.id}">${g.options.map(([k, n]) => `<option value="${esc(k)}" ${String(val) === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
      if (g.type === 'int') return `<label>${esc(g.label)}<input type="number" inputmode="numeric" data-arg="${g.id}" min="${g.min}" max="${g.max}" value="${esc(val)}" ${g.opt ? 'placeholder="(padrão)"' : ''}></label>`;
      return `<label>${esc(g.label)}<input type="text" data-arg="${g.id}" maxlength="${g.max}" value="${esc(val)}" ${g.req ? 'required' : ''}></label>`;
    }).join('');
    return `<article class="adm-card" data-card="${a.id}"><span class="adm-tag ${a.scope}">${a.scope === 'g' ? 'mundo todo' : a.scope === 'z' ? 'zoeira' : 'jogador'}</span><h4>${a.icon ? esc(a.icon) + ' ' : ''}${esc(a.title)}</h4><p>${esc(a.desc)}</p>${args ? `<div class="adm-args">${args}</div>` : ''}
      <button class="adm-go" data-adm="run" data-id="${a.id}" ${why0 ? 'disabled' : ''}>Executar${a.scope === 'g' ? '' : ' → ' + esc(targetName())}</button>${why0 ? `<p class="adm-why">${esc(why0)}</p>` : ''}</article>`;
  }
  function paintMain() {
    const main = el.querySelector('[data-main]'), nq = norm(q);
    let list, title;
    if (nq) { list = catalog.actions.filter(a => norm(a.title + ' ' + a.desc + ' ' + a.id).includes(nq)); title = `Resultados para “${esc(q)}”`; }
    else { const c = catalog.cats.find(x => x.id === cat); list = catalog.actions.filter(a => a.cat === cat); title = `${c.icon} ${esc(c.name)}`; }
    main.innerHTML = `<h3 class="adm-h">${title}<small>${list.length} ${list.length === 1 ? 'ação' : 'ações'}</small></h3>` + (list.length ? `<div class="adm-grid">${list.map(card).join('')}</div>` : '<div class="adm-empty">Nenhuma ação com esse nome. Tente outra palavra.</div>');
    el.querySelector('[data-sub]').textContent = `Mundo do Pingo · ${catalog.total} ações · alvo: ${targetName()}`;
  }
  function paintLog() { if (el) el.querySelector('[data-log]').innerHTML = log.length ? log.map(l => `<div class="${l.ok ? 'ok' : 'bad'}"><time>${l.at}</time>${l.ok ? '✔' : '✖'} ${esc(l.text)}</div>`).join('') : '<div>As respostas do servidor aparecem aqui. Cada ação fica registrada na auditoria.</div>'; }
  const paintAll = () => { paintTarget(); paintQuick(); paintRail(); paintMain(); paintLog(); };

  /* ───── interação ───── */
  function readArgs(card, a) {
    const out = {}; for (const inp of card.querySelectorAll('[data-arg]')) out[inp.dataset.arg] = inp.value;
    vals.set(a.id, out); return out;
  }
  async function run(id, argsOverride, btn, cardEl) {
    const a = byId(id); if (!a) return;
    const w = why(a); if (w) return note(false, w);
    const args = argsOverride || (cardEl ? readArgs(cardEl, a) : {});
    const hard = DANGER.has(id) || target.kind === 'everyone' || (target.kind === 'platform' && a.scope === 'z' && false);
    if (hard && btn && !btn.classList.contains('sure')) { const old = btn.textContent; btn.classList.add('sure'); btn.textContent = 'Clique de novo para confirmar'; setTimeout(() => { if (btn.isConnected) { btn.classList.remove('sure'); btn.textContent = old; } }, 3500); return; }
    if (btn) btn.disabled = true;
    try {
      const r = await call('adm:run', { id, target: { kind: target.kind, id: target.id }, args }, 30000);
      note(true, r.msg || 'Feito.'); cardEl?.classList.add('flash-ok'); setTimeout(() => cardEl?.classList.remove('flash-ok'), 700);
    } catch (e) { note(false, `${a.title}: ${e.message}`); cardEl?.classList.add('flash-bad'); setTimeout(() => cardEl?.classList.remove('flash-bad'), 900); }
    finally { if (btn?.isConnected) { btn.disabled = !!why(a); btn.classList.remove('sure'); } paintBtns(); }
  }
  const paintBtns = () => { for (const c of el?.querySelectorAll('[data-card]') || []) { const a = byId(c.dataset.card), b = c.querySelector('.adm-go'); if (a && b && !b.classList.contains('sure')) { b.disabled = !!why(a); b.textContent = 'Executar' + (a.scope === 'g' ? '' : ' → ' + targetName()); } } };
  async function loadPlayers(query = '') {
    try { const r = await call('adm:players', { q: query }); players = r.players; counts = { world: r.world, online: r.online }; if (el) { const typing = document.activeElement?.id === 'adm-pq'; if (typing) { el.querySelector('.adm-pl').innerHTML = players.length ? players.map(p => `<button data-adm="pick" data-id="${p.id}" data-name="${esc(p.name)}" aria-pressed="${target.id === p.id}"><i class="${p.world ? 'on' : ''}"></i>${esc(p.name)}</button>`).join('') : '<span class="adm-lab">Ninguém encontrado.</span>'; } else paintTarget(); } } catch (e) { note(false, e.message); }
  }
  function onClick(e) {
    const b = e.target.closest('[data-adm]'); if (!b) return; const k = b.dataset.adm;
    if (k === 'close') return close();
    if (k === 't') { target = { kind: b.dataset.k, id: b.dataset.k === 'user' ? target.id : null, name: b.dataset.k === 'user' ? target.name : '' }; if (target.kind === 'user') { pq = ''; loadPlayers(''); } paintTarget(); paintMain(); return; }
    if (k === 'pick') { target = { kind: 'user', id: Number(b.dataset.id), name: b.dataset.name }; paintTarget(); paintMain(); return; }
    if (k === 'cat') { cat = b.dataset.id; q = ''; el.querySelector('#adm-q').value = ''; paintRail(); paintMain(); el.querySelector('[data-main]').scrollTop = 0; return; }
    if (k === 'quick') { const [id, a] = QUICK[Number(b.dataset.i)]; return run(id, a, null, null); }
    if (k === 'run') { const c = b.closest('[data-card]'); return run(b.dataset.id, null, b, c); }
  }
  function onInput(e) {
    if (e.target.id === 'adm-q') { q = e.target.value; paintRail(); paintMain(); }
    else if (e.target.id === 'adm-pq') { pq = e.target.value; clearTimeout(pTimer); pTimer = setTimeout(() => loadPlayers(pq.trim()), 260); }
    else if (e.target.dataset?.arg) { const c = e.target.closest('[data-card]'), a = c && byId(c.dataset.card); if (a) readArgs(c, a); }
  }

  /* ───── abrir e fechar ───── */
  async function open() {
    if (dead || el) return;
    shell(); el.querySelector('[data-main]').innerHTML = '<div class="adm-empty">Carregando as ações…</div>'; paintLog();
    try {
      if (!catalog) catalog = await call('adm:catalog', {}); cat ||= catalog.cats[0].id;
      paintAll(); loadPlayers('');
    } catch (e) { el.querySelector('[data-main]').innerHTML = `<div class="adm-empty"><p>${esc(e.message)}</p><button class="adm-go" style="padding:8px 18px" data-adm="close">Fechar</button></div>`; }
  }
  function close() { clearTimeout(pTimer); el?.remove(); el = null; }
  const toggle = () => (el ? close() : open());
  // o mundo escuta o teclado na janela; enquanto o painel está aberto, nenhuma tecla chega até ele (Esc fecha só o painel)
  const onKey = e => {
    if (dead) return;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '');
    if (e.key === 'F2' || (e.key === '`' && !typing)) { e.preventDefault(); e.stopPropagation(); return toggle(); }
    if (!el) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return close(); }
    e.stopPropagation();
  };
  addEventListener('keydown', onKey, true); addEventListener('keyup', e => { if (el) e.stopPropagation(); }, true);
  // botão no menu lateral do mundo
  const side = root.querySelector('.w-side');
  if (side && !side.querySelector('.adm-open')) { const b = document.createElement('button'); b.className = 'w-btn adm-open'; b.dataset.admOpen = '1'; b.title = 'Painel de administração (F2)'; b.textContent = '⚡ ADM'; b.addEventListener('click', e => { e.stopPropagation(); toggle(); }); side.prepend(b); }
  return { open, close, toggle, get isOpen() { return !!el; }, destroy() { dead = true; close(); removeEventListener('keydown', onKey, true); root.querySelector('.adm-open')?.remove(); } };
}
