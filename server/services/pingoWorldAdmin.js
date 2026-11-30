'use strict';
// Painel de adm do Mundo do Pingo: mais de 100 ações (dinheiro, itens, clima, teleporte, zoeira…) com alvo à escolha.
// Só administrador com o autenticador confirmado nas últimas 12 h; cada ação cai na auditoria de segurança.
const crypto = require('node:crypto');
const { hasFreshAdminMfaSession } = require('../utils/adminMfaAssurance');
const { createSecurityAudit } = require('./securityAudit');
const { runAuditedAdminMutation } = require('./adminMutation');

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const pick = l => l[Math.floor(Math.random() * l.length)];
const EMOTES = ['feliz', 'coracao', 'risada', 'sono', 'bravo', 'pensando', 'surpreso', 'ola', 'dancar', 'chorar', 'festa', 'fome'];

const CATS = [
  ['dinheiro', '💰', 'Dinheiro'], ['itens', '🎒', 'Itens'], ['kits', '🧰', 'Kits'], ['ferramentas', '🛠️', 'Ferramentas'], ['habilidades', '📈', 'Habilidades'],
  ['necessidades', '🍖', 'Fome e sede'], ['poderes', '⚡', 'Poderes'], ['movimento', '🏃', 'Movimento'], ['teleporte', '🌀', 'Teleporte'], ['emotes', '😀', 'Emojis'],
  ['mensagens', '💬', 'Mensagens'], ['clima', '🌦️', 'Clima'], ['hora', '🕐', 'Hora do dia'], ['estacao', '📅', 'Estações'], ['recursos', '🌳', 'Mundo e recursos'],
  ['dados', '📋', 'Missões e dados'], ['casa', '🏠', 'Casa'], ['efeitos', '🎆', 'Efeitos de tela'], ['zoeira', '😈', 'Zoeira do WifiCord'], ['sistema', '⚙️', 'Sistema'],
];

function create(c) {
  const { db, W, io, ns, User, clock, world, channels, ready, lakes, lakeSnap, loadProf, saveProf, give, inv, profOut, dailyState, notifyUser, nameOf, collider, spawnOf, setHouseLevel, eventAdd, day, ITEM_MAX } = c;
  const audit = createSecurityAudit(db);
  const ov = { weather: null, storm: false, season: null, hour: null }, timers = {}, speeds = new Map(), frozen = new Map(), limiter = new Map();
  const nowMs = () => clock();
  let zoeira = null; const zoeiraCmds = () => (zoeira ||= require('./commands/zoeira'));

  /* ───── estado do mundo (clima, hora, estação) ───── */
  const snapshot = () => ({ weather: ov.weather, storm: ov.storm, season: ov.season, hour: ov.hour });
  const broadcast = () => ns.emit('adm:world', snapshot());
  function setOv(key, val, mins) {
    ov[key] = val; if (key === 'weather' && val !== 'chuva') ov.storm = false;
    clearTimeout(timers[key]); delete timers[key];
    if (val != null && mins > 0) timers[key] = setTimeout(() => { ov[key] = null; if (key === 'weather') ov.storm = false; broadcast(); }, mins * 60000).unref?.();
    broadcast();
  }

  /* ───── jogadores ───── */
  const sockOf = uid => { for (const s of ns.sockets.values()) if (s.userId === uid) return s; return null; };
  const posOf = uid => { for (const ch of channels.values()) { const p = ch.get(uid); if (p) return p; } return null; };
  const worldIds = () => [...new Set([...ns.sockets.values()].map(s => s.userId))];
  const platformIds = () => { const ids = new Set(), rooms = io?.sockets?.adapter?.rooms; if (rooms) for (const k of rooms.keys()) if (typeof k === 'string' && k.startsWith('user:')) { const id = Number(k.slice(5)); if (id > 0) ids.add(id); } return [...ids]; };
  const allIds = () => db.prepare('SELECT id FROM users WHERE is_deleted = 0').all().map(r => r.id);
  const sync = uid => notifyUser(uid, 'adm:sync', { inv: inv(uid), prof: profOut(uid), daily: dailyState(uid) });
  const edit = (uid, fn) => { const p = loadProf(uid); fn(p); saveProf(uid, p); };
  const say = (uid, d) => notifyUser(uid, 'adm:msg', d);
  const teleport = (uid, x, y) => {
    const P = posOf(uid), s = sockOf(uid); if (!P || !s) return false;
    if (P.fish) { clearTimeout(P.fish.timer); P.fish = null; s.to(P.ch).emit('p:fish', { id: uid, state: 'end' }); s.emit('fish', { state: 'cancel', note: 'Você foi levado para outro lugar.' }); }
    P.race = null; P.x = x; P.y = y; P.cr = 12; P.seen = nowMs(); P.at = nowMs();
    s.emit('fix', { x, y }); s.to(P.ch).emit('p', { id: uid, x: Math.round(x), y: Math.round(y), f: P.f }); return true;
  };
  const freeSpot = (tx, ty) => { // procura um lugar livre em espiral em volta do tile
    const col = collider();
    for (let r = 0; r < 40; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = (tx + dx + .5) * W.TS, y = (ty + dy + .5) * W.TS; if (tx + dx > 1 && ty + dy > 1 && tx + dx < W.MW - 2 && ty + dy < W.MH - 2 && !col(x, y) && !col(x + 6, y) && !col(x - 6, y)) return { x, y }; }
    return { x: 66 * W.TS, y: 60 * W.TS };
  };
  const randomSpot = () => { for (let i = 0; i < 300; i++) { const tx = 4 + Math.floor(Math.random() * (W.MW - 8)), ty = 4 + Math.floor(Math.random() * (W.MH - 8)), x = (tx + .5) * W.TS, y = (ty + .5) * W.TS; if (!collider()(x, y)) return { x, y }; } return freeSpot(66, 60); };
  const regionSpot = r => { const o = W.regOrigin(r); return freeSpot(o.x + Math.floor(W.RW / 2), o.y + Math.floor(W.RH / 2)); };

  /* ───── catálogo de ações ───── */
  const ACTIONS = [];
  const arg = {
    int: (id, label, min, max, def) => ({ id, label, type: 'int', min, max, def }),
    text: (id, label, max = 140, def = '', req = false) => ({ id, label, type: 'text', max, def, req }),
    choice: (id, label, options, def) => ({ id, label, type: 'choice', options, def: def ?? options[0][0] }),
  };
  const ITEM_OPTS = Object.entries(W.ITEMS).map(([k, v]) => [k, v[0]]), TOOL_OPTS = Object.entries(W.TOOLS).map(([k, v]) => [k, v.name]), SKILL_OPTS = Object.entries(W.SKILLS), REG_OPTS = W.REGIONS.map((r, i) => [String(i), r.name]);
  const add = (id, cat, icon, title, desc, scope, args, run, extra = {}) => ACTIONS.push({ id, cat, icon, title, desc, scope, args, run, ...extra });
  const P = (id, cat, icon, title, desc, args, run, extra) => add(id, cat, icon, title, desc, 'p', args, run, extra);
  const G = (id, cat, icon, title, desc, args, run) => add(id, cat, icon, title, desc, 'g', args, run);
  const N = arg.int('n', 'Quantidade', 1, 100000, 500), QTY = arg.int('n', 'Quantidade de cada', 1, 999, 20), SECS = arg.int('s', 'Segundos', 1, 3600, 60), MINS = arg.int('m', 'Minutos (0 = até desligar)', 0, 720, 30);
  const giveAll = (uid, list, n) => give(uid, Object.fromEntries(list.filter(k => W.ITEMS[k]).map(k => [k, n])));
  const setQty = (uid, item, n) => db.prepare('INSERT INTO pingo_world_inv(user_id,item,qty) VALUES(?,?,?) ON CONFLICT(user_id,item) DO UPDATE SET qty=excluded.qty').run(uid, item, n);

  // Dinheiro
  P('bol_dar', 'dinheiro', '💰', 'Dar Bolotas', 'Soma Bolotas ao bolso.', [N], (t, a) => edit(t, p => { p.bolotas += a.n; }), { db: true });
  P('bol_tirar', 'dinheiro', '💸', 'Tirar Bolotas', 'Remove Bolotas (nunca fica negativo).', [N], (t, a) => edit(t, p => { p.bolotas = Math.max(0, p.bolotas - a.n); }), { db: true });
  P('bol_set', 'dinheiro', '🎯', 'Definir Bolotas', 'Deixa o saldo exatamente neste valor.', [arg.int('n', 'Novo saldo', 0, 999999, 1000)], (t, a) => edit(t, p => { p.bolotas = a.n; }), { db: true });
  P('bol_dobrar', 'dinheiro', '✌️', 'Dobrar Bolotas', 'Multiplica o saldo por 2.', [], t => edit(t, p => { p.bolotas *= 2; }), { db: true });
  P('bol_imposto', 'dinheiro', '🏛️', 'Imposto do Pingo', 'Cobra uma porcentagem do saldo.', [arg.int('n', 'Porcentagem', 1, 100, 10)], (t, a) => edit(t, p => { p.bolotas = Math.floor(p.bolotas * (1 - a.n / 100)); }), { db: true });
  P('bol_chuva', 'dinheiro', '🌧️', 'Sorteio de Bolotas', 'Cada alvo ganha um valor sorteado entre o mínimo e o máximo.', [arg.int('min', 'Mínimo', 1, 100000, 50), arg.int('max', 'Máximo', 1, 100000, 500)], (t, a) => edit(t, p => { p.bolotas += a.min + Math.floor(Math.random() * (Math.max(a.min, a.max) - a.min + 1)); }), { db: true });
  P('bol_zerar', 'dinheiro', '🕳️', 'Falência', 'Zera as Bolotas.', [], t => edit(t, p => { p.bolotas = 0; }), { db: true });
  // Itens
  P('item_dar', 'itens', '🎁', 'Dar item', 'Escolha o item e a quantidade.', [arg.choice('item', 'Item', ITEM_OPTS), QTY], (t, a) => give(t, { [a.item]: a.n }), { db: true });
  P('item_tirar', 'itens', '🗑️', 'Tirar item', 'Remove uma quantidade de um item.', [arg.choice('item', 'Item', ITEM_OPTS), QTY], (t, a) => db.prepare('UPDATE pingo_world_inv SET qty=MAX(0,qty-?) WHERE user_id=? AND item=?').run(a.n, t, a.item), { db: true });
  P('item_set', 'itens', '🎚️', 'Definir quantidade', 'Deixa o item exatamente nesta quantidade.', [arg.choice('item', 'Item', ITEM_OPTS), arg.int('n', 'Quantidade', 0, ITEM_MAX, 99)], (t, a) => setQty(t, a.item, a.n), { db: true });
  P('item_max', 'itens', '📦', 'Encher um item', 'Deixa o item no máximo (999).', [arg.choice('item', 'Item', ITEM_OPTS)], (t, a) => setQty(t, a.item, ITEM_MAX), { db: true });
  P('item_sorteio', 'itens', '🎲', 'Itens sorteados', 'Dá itens aleatórios de qualquer tipo.', [arg.int('k', 'Quantos tipos', 1, 20, 6), QTY], (t, a) => { const keys = Object.keys(W.ITEMS).filter(k => k !== 'garrafa'); for (let i = 0; i < a.k; i++) give(t, { [pick(keys)]: a.n }); }, { db: true });
  P('mochila_limpar', 'itens', '🧹', 'Esvaziar mochila', 'Apaga todos os itens.', [], t => db.prepare('DELETE FROM pingo_world_inv WHERE user_id=?').run(t), { db: true });
  // Kits
  const BASIC = ['lenha', 'pedra', 'tabua', 'corda', 'tijolo', 'barraferro', 'tocha'], FOODS = [...Object.keys(W.FOODS), 'pao', 'omelete', 'torta', 'sopa', 'suco', 'cha', 'geleia', 'peixeassado'], MINE = ['ferro', 'cobre', 'carvao', 'ambar', 'cristal', 'gelo', 'pedra'];
  const RARE = ['estrela', 'perola', 'cristal', 'ambar', 'peixecristal', 'peixedourado', 'mel'], NAT = ['flor', 'fruta', 'cogumelo', 'concha', 'coco', 'cacto', 'osso', 'pinha', 'bagaazul', 'junco', 'lirio', 'lodo', 'ovo', 'maca', 'trigo', 'semente', 'tora', 'mel'];
  P('kit_construtor', 'kits', '🧱', 'Kit de construtor', 'Lenha, pedra, tábua, corda, tijolo, barra de ferro e tocha.', [QTY], (t, a) => giveAll(t, BASIC, a.n), { db: true });
  P('kit_comida', 'kits', '🍲', 'Kit de comida', 'Todas as comidas e frutas.', [QTY], (t, a) => giveAll(t, FOODS, a.n), { db: true });
  P('kit_peixes', 'kits', '🐟', 'Kit de pescador', 'Um pouco de cada peixe do livro.', [QTY], (t, a) => giveAll(t, W.FISH_LIST, a.n), { db: true });
  P('kit_minerios', 'kits', '⛏️', 'Kit de minerador', 'Ferro, cobre, carvão, âmbar, cristal e gelo.', [QTY], (t, a) => giveAll(t, MINE, a.n), { db: true });
  P('kit_raros', 'kits', '💎', 'Kit de raridades', 'Estrela, pérola, cristal, âmbar, peixes raros e mel.', [arg.int('n', 'Quantidade de cada', 1, 999, 5)], (t, a) => giveAll(t, RARE, a.n), { db: true });
  P('kit_natureza', 'kits', '🌿', 'Kit de natureza', 'Tudo o que se colhe nos arbustos e árvores.', [QTY], (t, a) => giveAll(t, NAT, a.n), { db: true });
  P('kit_tudo', 'kits', '🌈', 'Um de tudo (ou mais)', 'Todos os itens do jogo.', [arg.int('n', 'Quantidade de cada', 1, 999, 10)], (t, a) => giveAll(t, Object.keys(W.ITEMS), a.n), { db: true });
  P('kit_inicial', 'kits', '🐣', 'Kit de recém-chegado', 'Frutinhas, pão, madeira, pedra e 200 Bolotas.', [], t => { giveAll(t, ['fruta', 'pao', 'lenha', 'pedra', 'suco'], 10); edit(t, p => { p.bolotas += 200; }); }, { db: true });
  // Ferramentas
  P('ferr_max', 'ferramentas', '🔱', 'Ferramentas no máximo', 'Todas as ferramentas viram Cristal.', [], t => edit(t, p => { for (const k of Object.keys(W.TOOLS)) p.tools[k] = 4; }), { db: true });
  P('ferr_tier', 'ferramentas', '🔧', 'Todas as ferramentas no nível…', '1 Madeira · 2 Pedra · 3 Ferro · 4 Cristal.', [arg.int('n', 'Nível (1 a 4)', 1, 4, 3)], (t, a) => edit(t, p => { for (const k of Object.keys(W.TOOLS)) p.tools[k] = a.n; }), { db: true });
  P('ferr_uma', 'ferramentas', '🪓', 'Uma ferramenta no nível…', 'Escolha qual e o nível.', [arg.choice('tool', 'Ferramenta', TOOL_OPTS), arg.int('n', 'Nível (1 a 4)', 1, 4, 4)], (t, a) => edit(t, p => { p.tools[a.tool] = a.n; }), { db: true });
  P('ferr_reset', 'ferramentas', '🪵', 'Voltar às ferramentas de madeira', 'Rebaixa tudo para o nível 1.', [], t => edit(t, p => { for (const k of Object.keys(W.TOOLS)) p.tools[k] = 1; }), { db: true });
  // Habilidades
  P('skill_xp', 'habilidades', '📚', 'Dar XP de habilidade', 'Soma XP em uma habilidade (nível 10 = 1200 XP).', [arg.choice('skill', 'Habilidade', SKILL_OPTS), arg.int('n', 'XP', 1, 5000, 300)], (t, a) => edit(t, p => { p.skills[a.skill] = (p.skills[a.skill] || 0) + a.n; }), { db: true });
  P('skill_nivel', 'habilidades', '🎓', 'Habilidade no nível…', 'Define o nível exato de uma habilidade.', [arg.choice('skill', 'Habilidade', SKILL_OPTS), arg.int('n', 'Nível (0 a 10)', 0, 10, 10)], (t, a) => edit(t, p => { p.skills[a.skill] = a.n * a.n * 12; }), { db: true });
  P('skill_max', 'habilidades', '🏆', 'Todas as habilidades no 10', 'Mestre em tudo.', [], t => edit(t, p => { for (const k of Object.keys(W.SKILLS)) p.skills[k] = 1200; }), { db: true });
  P('skill_reset', 'habilidades', '♻️', 'Zerar habilidades', 'Todas voltam ao nível 0.', [], t => edit(t, p => { p.skills = {}; }), { db: true });
  // Fome e sede
  P('enc_tudo', 'necessidades', '😋', 'Encher fome e sede', 'Os dois a 100%.', [], t => edit(t, p => { p.hunger = 100; p.thirst = 100; }), { db: true });
  P('fome_zero', 'necessidades', '🥴', 'Zerar a fome', 'Barriga roncando (e o Pingo anda mais devagar).', [], t => edit(t, p => { p.hunger = 0; }), { db: true });
  P('sede_zero', 'necessidades', '🏜️', 'Zerar a sede', 'Boca seca.', [], t => edit(t, p => { p.thirst = 0; }), { db: true });
  P('fome_set', 'necessidades', '🍞', 'Definir fome', 'Escolha de 0 a 100.', [arg.int('n', 'Fome (%)', 0, 100, 50)], (t, a) => edit(t, p => { p.hunger = a.n; }), { db: true });
  P('sede_set', 'necessidades', '🥤', 'Definir sede', 'Escolha de 0 a 100.', [arg.int('n', 'Sede (%)', 0, 100, 50)], (t, a) => edit(t, p => { p.thirst = a.n; }), { db: true });
  // Poderes
  const buff = (k, s) => (t, a) => edit(t, p => { p.buffs[k] = nowMs() + (a?.s ?? s) * 1000; });
  P('buff_veloz', 'poderes', '👟', 'Pés leves', 'Anda 25% mais rápido.', [arg.int('s', 'Segundos', 10, 7200, 600)], buff('veloz', 600), { db: true });
  P('buff_sorte', 'poderes', '🍀', 'Sorte', 'Mais chance de coleta extra.', [arg.int('s', 'Segundos', 10, 7200, 600)], buff('sorte', 600), { db: true });
  P('buff_todos', 'poderes', '✨', 'Todos os efeitos', 'Pés leves e Sorte juntos.', [arg.int('s', 'Segundos', 10, 7200, 900)], (t, a) => edit(t, p => { for (const k of Object.keys(W.BUFFS)) p.buffs[k] = nowMs() + a.s * 1000; }), { db: true });
  P('buff_limpar', 'poderes', '🧼', 'Remover efeitos', 'Tira todos os efeitos de comida.', [], t => edit(t, p => { p.buffs = {}; }), { db: true });
  // Movimento
  P('vel_mult', 'movimento', '💨', 'Velocidade', 'Multiplica a velocidade de caminhada por um tempo.', [arg.choice('mul', 'Velocidade', [['0.3', 'Lesma (0,3×)'], ['0.6', 'Devagar (0,6×)'], ['1.5', 'Rápido (1,5×)'], ['2', 'Muito rápido (2×)'], ['3', 'Foguete (3×)']], '2'), SECS], (t, a) => { speeds.set(t, { mul: Number(a.mul), until: nowMs() + a.s * 1000 }); const P0 = posOf(t); if (P0) P0.mulAt = 0; notifyUser(t, 'adm:speed', { mul: Number(a.mul), until: nowMs() + a.s * 1000 }); });
  P('vel_normal', 'movimento', '🚶', 'Velocidade normal', 'Cancela qualquer velocidade especial.', [], t => { speeds.delete(t); const P0 = posOf(t); if (P0) P0.mulAt = 0; notifyUser(t, 'adm:speed', { mul: 1, until: 0 }); });
  P('congelar', 'movimento', '🧊', 'Congelar', 'A pessoa não consegue andar por um tempo.', [arg.int('s', 'Segundos', 1, 600, 15)], (t, a) => { frozen.set(t, nowMs() + a.s * 1000); notifyUser(t, 'adm:freeze', { until: nowMs() + a.s * 1000 }); });
  P('descongelar', 'movimento', '🔥', 'Descongelar', 'Solta quem está congelado.', [], t => { frozen.delete(t); notifyUser(t, 'adm:freeze', { until: 0 }); });
  // Teleporte
  P('tp_praca', 'teleporte', '⛲', 'Teleportar para a praça', 'Leva para a fonte da Vila Pingo.', [], t => teleport(t, 66 * W.TS, 60 * W.TS));
  P('tp_regiao', 'teleporte', '🗺️', 'Teleportar para uma região', 'Escolha a região do mapa.', [arg.choice('r', 'Região', REG_OPTS)], (t, a) => { const s = regionSpot(Number(a.r)); teleport(t, s.x, s.y); });
  P('tp_casa', 'teleporte', '🏡', 'Levar para a própria casa', 'Para a porta da Casa Pingo (ou praça se não tiver).', [], t => { const s = spawnOf(t); teleport(t, s.x, s.y); });
  P('tp_aleatorio', 'teleporte', '🎰', 'Teleporte aleatório', 'Um lugar qualquer do mundo.', [], t => { const s = randomSpot(); teleport(t, s.x, s.y); });
  P('tp_puxar', 'teleporte', '🧲', 'Puxar para mim', 'Traz os alvos até a sua posição.', [], (t, a, ctx) => { const me = posOf(ctx.admin); if (!me) throw fail('Entre no mundo para puxar gente.'); if (t !== ctx.admin) { const s = freeSpot(Math.floor(me.x / W.TS), Math.floor(me.y / W.TS)); teleport(t, s.x, s.y); } });
  P('tp_ir', 'teleporte', '🚀', 'Ir até a pessoa', 'Leva VOCÊ até o alvo (um só).', [], (t, a, ctx) => { const o = posOf(t); if (!o) throw fail('Essa pessoa não está no mundo.'); const s = freeSpot(Math.floor(o.x / W.TS), Math.floor(o.y / W.TS)); teleport(ctx.admin, s.x, s.y); }, { single: true });
  P('tp_trocar', 'teleporte', '🔀', 'Trocar de lugar comigo', 'Você e o alvo trocam de posição.', [], (t, a, ctx) => { const o = posOf(t), me = posOf(ctx.admin); if (!o || !me) throw fail('Os dois precisam estar no mundo.'); const [ox, oy, mx, my] = [o.x, o.y, me.x, me.y]; teleport(t, mx, my); teleport(ctx.admin, ox, oy); }, { single: true });
  P('tp_xy', 'teleporte', '📍', 'Teleportar para coordenadas', 'Em tiles (o mundo tem 384 × 384).', [arg.int('x', 'Tile X', 2, W.MW - 3, 66), arg.int('y', 'Tile Y', 2, W.MH - 3, 60)], (t, a) => { const s = freeSpot(a.x, a.y); teleport(t, s.x, s.y); });
  G('tp_embaralhar', 'teleporte', '🌪️', 'Embaralhar todo mundo', 'Cada jogador do mundo vai parar em um lugar aleatório.', [], () => { for (const id of worldIds()) { const s = randomSpot(); teleport(id, s.x, s.y); } });
  G('tp_reunir', 'teleporte', '🎪', 'Reunir todos na praça', 'Todo mundo vai para a fonte.', [], () => { for (const id of worldIds()) { const s = freeSpot(66 + Math.floor(Math.random() * 7 - 3), 60 + Math.floor(Math.random() * 7 - 3)); teleport(id, s.x, s.y); } });
  // Emojis
  P('emote_um', 'emotes', '😀', 'Forçar um emoji', 'O Pingo faz a carinha escolhida.', [arg.choice('k', 'Emoji', EMOTES.map(e => [e, e]), 'dancar')], (t, a) => { const P0 = posOf(t); if (P0) ns.to(P0.ch).emit('p:emote', { id: t, kind: a.k }); });
  P('emote_festa', 'emotes', '🕺', 'Dança sem parar', 'Repete o emoji por um tempo.', [arg.choice('k', 'Emoji', EMOTES.map(e => [e, e]), 'dancar'), arg.int('s', 'Segundos', 2, 60, 12)], (t, a) => { const P0 = posOf(t); if (!P0) return; let n = 0; const iv = setInterval(() => { if (++n > a.s / 2 || !posOf(t)) return clearInterval(iv); ns.to(P0.ch).emit('p:emote', { id: t, kind: a.k }); }, 2000); iv.unref?.(); ns.to(P0.ch).emit('p:emote', { id: t, kind: a.k }); });
  // Mensagens
  P('msg_toast', 'mensagens', '💬', 'Aviso rápido', 'Uma mensagem pequena na parte de baixo da tela.', [arg.text('text', 'Mensagem', 120, 'Oi! Tudo bem?', true)], (t, a) => say(t, { kind: 'toast', text: a.text }), { db: false });
  P('msg_banner', 'mensagens', '🪧', 'Letreiro grande', 'Um letreiro no alto da tela.', [arg.text('title', 'Título', 40, 'Atenção!', true), arg.text('text', 'Texto', 100, '')], (t, a) => say(t, { kind: 'banner', title: a.title, text: a.text }));
  P('msg_janela', 'mensagens', '📢', 'Janela com recado', 'Uma janela que a pessoa precisa fechar.', [arg.text('title', 'Título', 40, 'Recado do adm', true), arg.text('text', 'Texto', 300, '', true)], (t, a) => say(t, { kind: 'modal', title: a.title, text: a.text }));
  G('anuncio', 'mensagens', '📣', 'Anúncio para o mundo todo', 'Letreiro para todos que estão no Mundo do Pingo.', [arg.text('title', 'Título', 40, 'Aviso do Pingo', true), arg.text('text', 'Texto', 100, '')], (_t, a) => ns.emit('adm:msg', { kind: 'banner', title: a.title, text: a.text }));
  P('garrafa', 'mensagens', '🍾', 'Garrafa do adm', 'Uma garrafa com recado aparece no Correio.', [arg.text('text', 'Recado', 140, 'Uma garrafa chegou do além.', true)], (t, a) => { db.prepare('INSERT INTO pingo_world_bottle(author,text,region,at,found_by,found_at) VALUES(NULL,?,0,?,?,?)').run(a.text, nowMs(), t, nowMs()); say(t, { kind: 'toast', text: 'Uma garrafa apareceu no seu Correio!' }); });
  // Clima, hora e estações (globais)
  const weather = (id, icon, title, w, storm = false) => G(id, 'clima', icon, title, storm ? 'Chuva forte com raios e trovões.' : `Muda o tempo do mundo todo para "${title.toLowerCase()}".`, [MINS], (_t, a) => { setOv('weather', w, a.m); ov.storm = storm; broadcast(); });
  weather('clima_limpo', '☀️', 'Céu limpo', 'limpo'); weather('clima_nublado', '☁️', 'Nublado', 'nublado'); weather('clima_chuva', '🌧️', 'Chuva', 'chuva'); weather('clima_neblina', '🌫️', 'Neblina', 'neblina'); weather('clima_tempestade', '⛈️', 'Tempestade', 'chuva', true);
  G('clima_auto', 'clima', '🔄', 'Clima automático', 'Volta ao clima normal do mundo.', [], () => setOv('weather', null, 0));
  const hour = (id, icon, title, h) => G(id, 'hora', icon, title, `Fixa a hora do mundo em ${title.toLowerCase()}.`, [MINS], (_t, a) => setOv('hour', h, a.m));
  hour('hora_madrugada', '🌃', 'Madrugada (3h)', 3); hour('hora_amanhecer', '🌅', 'Amanhecer (6h)', 6); hour('hora_manha', '🌞', 'Manhã (9h)', 9); hour('hora_meio_dia', '🕛', 'Meio-dia (12h)', 12); hour('hora_tarde', '🌤️', 'Tarde (15h)', 15); hour('hora_entardecer', '🌇', 'Entardecer (18h)', 18.2); hour('hora_noite', '🌙', 'Noite (21h)', 21); hour('hora_meia_noite', '🕛', 'Meia-noite (0h)', 0);
  G('hora_custom', 'hora', '⏰', 'Escolher a hora', 'Qualquer hora de 0 a 24.', [arg.int('h', 'Hora', 0, 24, 12), MINS], (_t, a) => setOv('hour', a.h, a.m));
  G('hora_auto', 'hora', '🔄', 'Hora automática', 'Volta a seguir o relógio real.', [], () => setOv('hour', null, 0));
  const season = (id, icon, title, k) => G(id, 'estacao', icon, title, `O mundo vira ${title.toLowerCase()} (visual e peixes da estação).`, [MINS], (_t, a) => setOv('season', k, a.m));
  season('est_verao', '🏖️', 'Verão', 'verao'); season('est_outono', '🍂', 'Outono', 'outono'); season('est_inverno', '⛄', 'Inverno', 'inverno'); season('est_primavera', '🌸', 'Primavera', 'primavera');
  G('est_auto', 'estacao', '🔄', 'Estação automática', 'Volta à estação real.', [], () => setOv('season', null, 0));
  // Recursos do mundo
  G('respawn', 'recursos', '🌲', 'Renascer todos os recursos', 'Árvores, pedras, plantas e minérios voltam na hora.', [], () => { ready.clear(); ns.emit('adm:respawn', {}); });
  G('lagos_encher', 'recursos', '🎣', 'Encher todos os pesqueiros', 'Todos os pesqueiros ficam cheios.', [], () => { lakes.clear(); db.prepare('DELETE FROM pingo_world_lake').run(); ns.emit('adm:lakes', lakeSnap()); });
  G('lagos_esvaziar', 'recursos', '🪣', 'Esvaziar todos os pesqueiros', 'Os peixes demoram muito mais para morder.', [], () => { const now = nowMs(), seen = new Set(); for (const n of world.nodesIn(0, 0, W.MW, W.MH, [])) if (n.type === 'pesca') { const cell = W.lakeCell(n.x, n.y); if (seen.has(cell)) continue; seen.add(cell); lakes.set(cell, { s: 0, t: now }); db.prepare('INSERT INTO pingo_world_lake(cell,stock,t) VALUES(?,?,?) ON CONFLICT(cell) DO UPDATE SET stock=excluded.stock, t=excluded.t').run(cell, 0, now); } ns.emit('adm:lakes', lakeSnap()); });
  G('chuva_bolotas', 'recursos', '🪙', 'Chuva de Bolotas para o mundo', 'Todo mundo que está no mundo ganha Bolotas.', [N], (_t, a) => { for (const id of worldIds()) { edit(id, p => { p.bolotas += a.n; }); sync(id); say(id, { kind: 'toast', text: `Choveu Bolotas! +${a.n}` }); } });
  G('chuva_item', 'recursos', '🎁', 'Presente para o mundo', 'Todo mundo no mundo ganha um item.', [arg.choice('item', 'Item', ITEM_OPTS), QTY], (_t, a) => { for (const id of worldIds()) { give(id, { [a.item]: a.n }); sync(id); say(id, { kind: 'toast', text: `Presente do adm: ${a.n} ${W.ITEMS[a.item][0]}` }); } });
  // Missões e dados
  P('baus_reset', 'dados', '🧰', 'Reabrir os baús do dia', 'Os baús voltam a poder ser abertos hoje.', [], t => db.prepare("DELETE FROM pingo_world_daily WHERE user_id=? AND key LIKE 'chest:%'").run(t), { db: true });
  P('pedidos_reset', 'dados', '📮', 'Refazer os pedidos dos moradores', 'Os pedidos dos NPCs voltam.', [], t => db.prepare("DELETE FROM pingo_world_daily WHERE user_id=? AND key LIKE 'order:%'").run(t), { db: true });
  P('corrida_reset', 'dados', '🏁', 'Liberar prêmio da corrida', 'Pode ganhar a recompensa diária da corrida de novo.', [], t => db.prepare("DELETE FROM pingo_world_daily WHERE user_id=? AND key='race'").run(t), { db: true });
  P('missoes_reset', 'dados', '📜', 'Refazer missões do dia', 'Zera o progresso das missões de hoje.', [], t => db.prepare('DELETE FROM pingo_world_quest WHERE user_id=? AND day=?').run(t, day()), { db: true });
  P('missoes_completar', 'dados', '✅', 'Completar missões do dia', 'Deixa as três missões prontas para receber.', [], t => { for (const q of W.questsOf(day())) db.prepare('INSERT INTO pingo_world_quest(user_id,day,id,n) VALUES(?,?,?,?) ON CONFLICT(user_id,day,id) DO UPDATE SET n=excluded.n').run(t, day(), q.id, q.goal); notifyUser(t, 'quest:ready', { n: 3 }); }, { db: true });
  P('evento_pontos', 'dados', '🎪', 'Pontos no evento da semana', 'Soma pontos no evento atual.', [arg.int('n', 'Pontos', 1, 5000, 100)], (t, a) => eventAdd(t, a.n), { db: true });
  P('recorde_apagar', 'dados', '🗑️', 'Apagar recorde da corrida', 'Remove o tempo da pessoa do placar.', [], t => db.prepare("DELETE FROM pingo_world_best WHERE user_id=? AND key='corrida'").run(t), { db: true });
  P('dex_liberar', 'dados', '📖', 'Liberar o livro de peixes', 'Marca todos os peixes como já pescados.', [], t => { for (const k of W.FISH_LIST) db.prepare('INSERT INTO pingo_world_dex(user_id,item,n) VALUES(?,?,1) ON CONFLICT(user_id,item) DO UPDATE SET n=MAX(n,1)').run(t, k); }, { db: true });
  P('dex_limpar', 'dados', '📕', 'Apagar o livro de peixes', 'Zera as descobertas de peixes.', [], t => db.prepare('DELETE FROM pingo_world_dex WHERE user_id=?').run(t), { db: true });
  P('perfil_reset', 'dados', '☢️', 'Resetar o perfil do Mundo', 'Bolotas, ferramentas, habilidades, efeitos e mochila voltam ao começo.', [], t => { db.prepare('DELETE FROM pingo_world_inv WHERE user_id=?').run(t); edit(t, p => { p.bolotas = 0; p.hunger = 100; p.thirst = 100; p.tools = { ...W.STARTER_TOOLS }; p.skills = {}; p.buffs = {}; }); }, { db: true });
  // Casa
  P('casa_nivel', 'casa', '🏰', 'Nível da casa', '1 Casinha até 24 Lenda Pingo (a pessoa precisa ter casa).', [arg.int('n', 'Nível (1 a 24)', 1, W.LV_MAX, 5)], (t, a) => setHouseLevel(t, a.n));
  // Efeitos de tela (rodam no navegador da pessoa, no mundo)
  const FX = [
    ['fx_confete', '🎊', 'Confete', 'Chuva de confete colorido.', 12], ['fx_fogos', '🎆', 'Fogos de artifício', 'Fogos estourando em volta do Pingo.', 10], ['fx_estrela', '🌠', 'Estrela cadente', 'Uma estrela cadente com pedido.', 6],
    ['fx_borboletas', '🦋', 'Enxame de borboletas', 'Borboletas aparecem por perto.', 14], ['fx_vagalumes', '✨', 'Vaga-lumes de dia', 'Vaga-lumes brilham mesmo de dia.', 20], ['fx_petalas', '🌸', 'Chuva de pétalas', 'Pétalas caem do céu.', 10],
    ['fx_neve', '❄️', 'Nevasca', 'A tela enche de neve.', 14], ['fx_raio', '⚡', 'Relâmpago', 'Um relâmpago e um trovão.', 3], ['fx_espelho', '🪞', 'Mundo espelhado', 'A tela inverte da esquerda para a direita.', 20],
    ['fx_cabeca', '🙃', 'De cabeça para baixo', 'O mundo vira de ponta-cabeça.', 15], ['fx_girar', '🌀', 'Mundo girando', 'A tela gira devagar.', 15], ['fx_inclinar', '📐', 'Mundo torto', 'A tela fica inclinada e balançando.', 18],
    ['fx_pb', '🎞️', 'Preto e branco', 'A cor escorre da tela.', 20], ['fx_sepia', '📷', 'Foto antiga', 'Tudo em sépia.', 20], ['fx_negativo', '🌗', 'Negativo', 'As cores invertem.', 15], ['fx_hue', '🌈', 'Cores malucas', 'As cores giram de matiz sem parar.', 15],
    ['fx_neon', '🔆', 'Neon', 'Cores explodindo de saturação.', 20], ['fx_blur', '🌫️', 'Visão embaçada', 'A tela vai ficando borrada.', 12], ['fx_tremor', '🌋', 'Terremoto', 'A tela treme forte.', 8], ['fx_bebado', '🥴', 'Tela bêbada', 'Balanço, embaçado e zoom.', 16],
    ['fx_zoom', '🔍', 'Zoom enorme', 'A tela fica bem ampliada.', 15], ['fx_escuro', '🌑', 'Apagão', 'Quase tudo fica escuro.', 15], ['fx_pulsar', '💓', 'Coração batendo', 'A tela pulsa no ritmo.', 12], ['fx_glitch', '📡', 'Glitch', 'A tela falha e treme em cores.', 8],
  ];
  for (const [id, icon, title, desc, dur] of FX) P(id, 'efeitos', icon, title, desc, [], t => notifyUser(t, 'adm:fx', { kind: id.slice(3), dur, nonce: crypto.randomUUID() }));
  P('fx_parar', 'efeitos', '🛑', 'Parar todos os efeitos', 'Encerra na hora qualquer efeito de tela.', [], t => notifyUser(t, 'adm:fx', { kind: 'parar', dur: 0, nonce: crypto.randomUUID() }));
  // Sistema
  P('kick', 'sistema', '🚪', 'Tirar do mundo', 'Desconecta a pessoa do Mundo do Pingo (ela pode voltar).', [arg.text('text', 'Motivo', 80, 'Você foi tirado do mundo por um administrador.')], (t, a) => { const s = sockOf(t); if (s) { s.emit('kicked', { reason: a.text || 'Você foi tirado do mundo por um administrador.' }); s.disconnect(true); } }, { single: false });
  P('sincronizar', 'sistema', '🔁', 'Sincronizar a tela', 'Reenvia mochila, Bolotas e perfil para a tela da pessoa.', [], () => {});
  G('limpar_ajustes', 'sistema', '🧽', 'Limpar ajustes de mundo', 'Tira clima, hora e estação forçados de uma vez.', [], () => { for (const k of ['weather', 'hour', 'season']) { clearTimeout(timers[k]); ov[k] = null; } ov.storm = false; broadcast(); });
  G('descongelar_todos', 'sistema', '☀️', 'Descongelar e normalizar todos', 'Solta todo mundo e tira velocidades especiais.', [], () => { for (const id of [...frozen.keys()]) notifyUser(id, 'adm:freeze', { until: 0 }); for (const id of [...speeds.keys()]) notifyUser(id, 'adm:speed', { mul: 1, until: 0 }); frozen.clear(); speeds.clear(); });

  // Zoeira do WifiCord (mesmas pegadinhas do menu de comandos: rodam na tela da pessoa, no site todo)
  const PRANKS = Object.values(zoeiraCmds()).filter(d => d.prank);
  for (const d of PRANKS) {
    const extras = (d.args || []).filter(a => a.id !== 'user').map(a => a.type === 'integer' ? { ...arg.int(a.id, a.label, a.min ?? 0, a.max ?? 100, a.required ? (a.min ?? 50) : ''), opt: !a.required } : a.type === 'choice' ? arg.choice(a.id, a.label, a.options.map(o => [o, o]), a.options[0]) : { ...arg.text(a.id, a.label, a.maxLength || 140, '', !!a.required), req: !!a.required });
    for (const e of extras) if (e.type === 'choice') e.options = [['', '(aleatório)'], ...e.options], e.def = '';
    add('z_' + d.name, 'zoeira', '', d.title, d.description, 'z', extras, (t, a) => {
      let opt = null; if (extras.length === 1) opt = a[extras[0].id] === '' ? null : a[extras[0].id]; else if (extras.length > 1) { opt = {}; for (const x of extras) if (a[x.id] !== '' && a[x.id] != null) opt[x.id] = a[x.id]; }
      io?.to('user:' + t).emit('prank:run', { effect: d.name, duration: d.duration, opt, nonce: crypto.randomUUID() });
    }, { prank: d.name });
  }
  add('z_parar', 'zoeira', '🛑', '🛑 Parar zoeira', 'Encerra na hora qualquer zoeira rodando na tela da pessoa.', 'z', [], t => { io?.to('user:' + t).emit('prank:stop', {}); notifyUser(t, 'adm:fx', { kind: 'parar', dur: 0, nonce: crypto.randomUUID() }); });

  const BY_ID = new Map(ACTIONS.map(a => [a.id, a]));
  const catalog = () => ({ cats: CATS.map(([id, icon, name]) => ({ id, icon, name, n: ACTIONS.filter(a => a.cat === id).length })), actions: ACTIONS.map(a => ({ id: a.id, cat: a.cat, icon: a.icon, title: a.title, desc: a.desc, scope: a.scope, db: !!a.db, single: !!a.single, args: a.args })), total: ACTIONS.length });

  /* ───── execução ───── */
  const cleanArgs = (def, raw) => {
    const out = {};
    for (const a of def.args) {
      let v = raw?.[a.id]; if (v == null || v === '') v = a.def;
      if (a.type === 'int' && a.opt && (v === '' || v == null)) { out[a.id] = ''; continue; }
      if (a.type === 'int') { v = Math.trunc(Number(v)); if (!Number.isFinite(v)) v = Number(a.def) || 0; v = clamp(v, a.min ?? -1e9, a.max ?? 1e9); }
      else if (a.type === 'choice') { v = String(v ?? ''); if (!a.options.some(o => o[0] === v)) v = a.options[0][0]; }
      else { v = String(v ?? '').trim().slice(0, a.max || 140); if (a.req && !v) throw fail('Falta preencher: ' + a.label + '.'); }
      out[a.id] = v;
    }
    return out;
  };
  const gate = (socket, uid) => {
    const u = User.findById(uid); if (!u || u.role !== 'admin') return 'Só administradores da plataforma podem usar o painel.';
    const s = socket.request.session;
    if (!hasFreshAdminMfaSession({ verified: s?.mfaVerified === true, authenticatedAt: Number(s?.authenticatedAt || 0) })) return 'Confirme o autenticador de novo (Painel de administração → Comandos) para usar o painel.';
    return null;
  };
  const tooFast = uid => { const now = Date.now(), l = (limiter.get(uid) || []).filter(t => now - t < 60000); if (l.length >= 120) return true; l.push(now); limiter.set(uid, l); return false; };
  function resolveTargets(def, tg, admin) {
    if (def.scope === 'g') return [];
    const kind = tg?.kind || 'me';
    let ids;
    if (kind === 'me') ids = [admin];
    else if (kind === 'user') { const id = Number(tg.id); if (!Number.isSafeInteger(id) || !User.findById(id)) throw fail('Escolha uma pessoa válida.'); ids = [id]; }
    else if (kind === 'world') ids = worldIds();
    else if (kind === 'platform') { if (def.scope !== 'z') throw fail('Esta ação só vale para quem está no mundo.'); ids = platformIds(); }
    else if (kind === 'everyone') { if (!def.db) throw fail('Esta ação não vale para todas as contas.'); ids = allIds(); }
    else throw fail('Alvo inválido.');
    if (def.single && ids.length !== 1) throw fail('Esta ação precisa de uma pessoa só.');
    if (!ids.length) throw fail('Ninguém para receber a ação agora.');
    if (def.scope === 'p' && !def.db && kind !== 'me') ids = ids.filter(id => sockOf(id) || kind === 'user');
    return ids;
  }
  function run(socket, uid, d) {
    const err = gate(socket, uid); if (err) throw fail(err, 403);
    const def = BY_ID.get(String(d?.id)); if (!def) throw fail('Ação desconhecida.');
    if (tooFast(uid)) throw fail('Calma: no máximo 120 ações por minuto.');
    const args = cleanArgs(def, d?.args), targets = resolveTargets(def, d?.target, uid), kind = d?.target?.kind || 'me';
    try {
      runAuditedAdminMutation({ db, User, audit, actorId: uid, targetId: targets.length === 1 ? targets[0] : null, action: def.prank ? 'prank' : 'pingo_world_' + def.id.replace(/[^a-z0-9_]/g, '_').slice(0, 60), payload: { effect: def.prank || def.id, scope: kind, targets: targets.length, args: def.prank ? undefined : args }, mutate: () => null });
    } catch (e) { throw fail(e.message || 'Não foi possível registrar a ação.', e.status || 500); }
    let n = 0; const errors = [];
    if (def.scope === 'g') { def.run(null, args, { admin: uid }); n = 1; }
    else for (const t of targets) { try { def.run(t, args, { admin: uid }); if (def.scope === 'p') sync(t); n++; } catch (e) { errors.push(e.message); } }
    if (!n && errors.length) throw fail(errors[0]);
    const who = def.scope === 'g' ? 'o mundo todo' : kind === 'me' ? 'você' : targets.length === 1 ? nameOf(targets[0]) : `${n} pessoas`;
    return { ok: true, msg: `${(def.icon ? def.icon + ' ' : '') + def.title} → ${who}.` + (errors.length ? ` (${errors.length} falharam: ${errors[0]})` : ''), n };
  }

  /* ───── tomadas do socket ───── */
  function bind(socket) {
    const uid = socket.userId, safe = (ack, d) => { if (typeof ack === 'function') ack(d); };
    const guard = (ev, fn) => socket.on(ev, (d, ack) => { try { const e = gate(socket, uid); if (e) return safe(ack, { error: e }); safe(ack, { ok: true, ...fn(d) }); } catch (e) { safe(ack, { error: e.message || 'Erro.' }); } });
    guard('adm:catalog', () => catalog());
    guard('adm:players', d => {
      const q = String(d?.q || '').trim().toLowerCase().slice(0, 40), inWorld = new Set(worldIds());
      const online = new Set(platformIds()), list = new Map();
      for (const id of inWorld) list.set(id, { id, name: nameOf(id), world: true, online: true });
      if (q) for (const r of db.prepare('SELECT id, username, display_name FROM users WHERE is_deleted = 0 AND (lower(username) LIKE ? OR lower(display_name) LIKE ?) ORDER BY username LIMIT 30').all('%' + q + '%', '%' + q + '%')) if (!list.has(r.id)) list.set(r.id, { id: r.id, name: r.display_name || r.username, world: inWorld.has(r.id), online: online.has(r.id) });
      return { players: [...list.values()].filter(p => !q || String(p.name).toLowerCase().includes(q) || true).slice(0, 60), world: inWorld.size, online: online.size };
    });
    socket.on('adm:run', (d, ack) => { try { safe(ack, run(socket, uid, d)); } catch (e) { safe(ack, { error: e.message || 'Erro.' }); } });
  }
  const frozenNow = uid => { const t = frozen.get(uid); if (!t) return false; if (t <= nowMs()) { frozen.delete(uid); return false; } return true; };
  const speedMul = uid => { const s = speeds.get(uid); if (!s) return 1; if (s.until <= nowMs()) { speeds.delete(uid); return 1; } return s.mul; };
  return { bind, snapshot, frozen: frozenNow, speedMul, isAdmin: uid => User.findById(uid)?.role === 'admin', weather: () => ov.weather, season: () => ov.season, total: ACTIONS.length };
}
module.exports = { create };
