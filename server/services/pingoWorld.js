'use strict';
// Mundo do Pingo — o lado de fora da Casa Pingo: mapa online, recursos, desafios do dia, corrida,
// pesca e a fachada/evolução das casas. O servidor decide tudo (posição válida, distância até o
// recurso, uma vez por dia, ingredientes dos pedidos, ferramentas, fome e sede, receitas e preços). Nada aqui mexe nas moedas do Pingo Life: o Mundo tem a sua própria moeda, as Bolotas.
const path = require('node:path');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');

const SHARED = path.join(__dirname, '..', '..', 'client', 'pingo-life2', 'shared');
let worldP = null;
let cityP = null;
const loadCity = () => (cityP ||= import(pathToFileURL(path.join(SHARED, 'city.mjs')).href));
// carrega o mundo e instala por cima a Cidade Aurora grande (ovos raros, veículos, empregos, terrenos, decorações)
let xP = null;
const loadX = () => (xP ||= import(pathToFileURL(path.join(SHARED, 'world-x.mjs')).href));
// carrega o mundo e instala por cima a Cidade Aurora grande e o lote 7 (mar, ilhas, cavernas, interiores, chefões)
const loadWorld = () => (worldP ||= (async () => { const Wm = await import(pathToFileURL(path.join(SHARED, 'world.mjs')).href), Cm = await loadCity(), X = await loadX(); Cm.installCity(Wm); X.installExpansion(Wm, Cm); return Wm; })());

const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const VISIT = ['todos', 'amigos', 'ninguem'];
const CHANNEL_MAX = 40, ITEM_MAX = 999;

async function createPingoWorld(db, house, areFriends, clock = Date.now) {
  const W = await loadWorld(), Cmod = await loadCity(), X = await loadX(), world = W.buildWorld();
  for (let i = 1; i < W.NREG; i++) world.ensure(i); // o servidor monta o mundo todo uma vez (cada navegador só monta o que está perto)
  db.exec(`
    CREATE TABLE IF NOT EXISTS pingo_world_inv(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, item TEXT NOT NULL, qty INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id, item));
    CREATE TABLE IF NOT EXISTS pingo_world_daily(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, key TEXT NOT NULL, day INTEGER NOT NULL, PRIMARY KEY(user_id, key));
    CREATE TABLE IF NOT EXISTS pingo_world_best(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, key TEXT NOT NULL, ms INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(user_id, key));
    CREATE TABLE IF NOT EXISTS pingo_world_pos(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, x REAL NOT NULL, y REAL NOT NULL);
    CREATE TABLE IF NOT EXISTS pingo_world_prof(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, bolotas INTEGER NOT NULL DEFAULT 0, hunger REAL NOT NULL DEFAULT 100, thirst REAL NOT NULL DEFAULT 100, t INTEGER NOT NULL DEFAULT 0, tools TEXT NOT NULL DEFAULT '{}', skills TEXT NOT NULL DEFAULT '{}', buffs TEXT NOT NULL DEFAULT '{}');
    CREATE TABLE IF NOT EXISTS pingo_world_coll(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, key TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id, key));
    CREATE TABLE IF NOT EXISTS pingo_world_farm(bed INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, crop TEXT NOT NULL, planted INTEGER NOT NULL, prog REAL NOT NULL DEFAULT 0, t INTEGER NOT NULL, wet INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS pingo_world_pet(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, pet TEXT NOT NULL, var INTEGER NOT NULL DEFAULT 0, n INTEGER NOT NULL DEFAULT 0, eq INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id, pet, var));
    CREATE TABLE IF NOT EXISTS pingo_world_claim(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL, at INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS pingo_world_dex(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, item TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id, item));
    CREATE TABLE IF NOT EXISTS pingo_house_wall(id INTEGER PRIMARY KEY AUTOINCREMENT, house_id INTEGER NOT NULL REFERENCES pingo_house(id) ON DELETE CASCADE, author INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL, gift TEXT, claimed INTEGER NOT NULL DEFAULT 0, seen INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS pingo_house_wall_h ON pingo_house_wall(house_id, at);
    CREATE TABLE IF NOT EXISTS pingo_house_visit(house_id INTEGER NOT NULL REFERENCES pingo_house(id) ON DELETE CASCADE, visitor INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, at INTEGER NOT NULL, PRIMARY KEY(house_id, visitor));
    CREATE TABLE IF NOT EXISTS pingo_world_quest(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, day INTEGER NOT NULL, id TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, claimed INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id, day, id));
    CREATE TABLE IF NOT EXISTS pingo_world_event(week INTEGER NOT NULL, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, pts INTEGER NOT NULL DEFAULT 0, claimed INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(week, user_id));
    CREATE TABLE IF NOT EXISTS pingo_world_lake(cell TEXT PRIMARY KEY, stock REAL NOT NULL, t INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS pingo_world_bottle(id INTEGER PRIMARY KEY AUTOINCREMENT, author INTEGER REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL, region INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL, found_by INTEGER REFERENCES users(id) ON DELETE CASCADE, found_at INTEGER, hidden INTEGER NOT NULL DEFAULT 0, reply TEXT, reply_at INTEGER, reply_seen INTEGER NOT NULL DEFAULT 1, reported INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS pingo_world_bottle_free ON pingo_world_bottle(found_by, author);
    CREATE TABLE IF NOT EXISTS pingo_world_portal(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, x REAL NOT NULL, y REAL NOT NULL, name TEXT NOT NULL, at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS pingo_house_ext(house_id INTEGER PRIMARY KEY REFERENCES pingo_house(id) ON DELETE CASCADE, plot INTEGER, level INTEGER NOT NULL DEFAULT 1, facade TEXT NOT NULL DEFAULT '{}', visit TEXT NOT NULL DEFAULT 'amigos');
  `);
  const day = () => W.dayIndex(clock());
  const api = { world, W, onHouses: () => {}, rnd: Math.random };

  /* ───── casas no mapa ───── */
  function ext(hid) {
    let r = db.prepare('SELECT * FROM pingo_house_ext WHERE house_id=?').get(hid);
    if (!r) { db.prepare('INSERT OR IGNORE INTO pingo_house_ext(house_id, plot, level, facade, visit) VALUES(?,?,1,?,?)').run(hid, null, JSON.stringify(W.DEFAULT_FACADE), 'amigos'); r = db.prepare('SELECT * FROM pingo_house_ext WHERE house_id=?').get(hid); }
    if (r.plot == null) {
      const used = new Set(db.prepare('SELECT plot FROM pingo_house_ext WHERE plot IS NOT NULL').all().map(x => x.plot));
      for (let i = 0; i < W.PLOTS.length; i++) if (!used.has(i)) { db.prepare('UPDATE pingo_house_ext SET plot=? WHERE house_id=?').run(i, hid); r.plot = i; break; }
    }
    return r;
  }
  const info = hid => {
    const h = house.houseRow(hid); if (!h) return null; const e = ext(hid), level = clamp(e.level, 1, W.LV_MAX);
    let f = {}; try { f = JSON.parse(e.facade); } catch { /* usa o padrão */ }
    return { id: hid, plot: e.plot, level, facade: W.cleanFacade(f, level), name: h.name, owner: house.nameOf(h.owner_id), ownerId: h.owner_id, visit: e.visit, members: house.memberIds(hid).length };
  };
  const allHouses = () => db.prepare('SELECT id FROM pingo_house ORDER BY id').all().map(r => info(r.id)).filter(h => h && h.plot != null);
  let doorCache = null;
  const changedHouses = () => { colliderKey = ''; doorCache = null; try { api.onHouses(allHouses()); } catch { /* sem tempo real */ } };
  const ownHouse = user => { const m = house.membership(user); return m ? m.house_id : null; };
  const ownerOnly = user => { const m = house.membership(user); if (!m) throw fail('Você ainda não tem uma Casa Pingo.', 404); const h = house.houseRow(m.house_id); if (h.owner_id !== user) throw fail('Só o dono da casa pode mudar isso.', 403); return m.house_id; };

  /* ───── inventário ───── */
  const inv = user => Object.fromEntries(db.prepare('SELECT item, qty FROM pingo_world_inv WHERE user_id=? AND qty>0').all(user).map(r => [r.item, r.qty]));
  const give = (user, items) => { for (const [k, n] of Object.entries(items)) { if (!W.ITEMS[k] || !(n > 0)) continue; db.prepare('INSERT INTO pingo_world_inv(user_id,item,qty) VALUES(?,?,?) ON CONFLICT(user_id,item) DO UPDATE SET qty=MIN(?, qty+?)').run(user, k, Math.min(ITEM_MAX, n), ITEM_MAX, n); } };
  // custo com grupo: '@peixe' = qualquer peixe (usa primeiro os mais baratos)
  const fishCheap = [...W.FISH_LIST, 'peixe'].sort((x, y) => (W.PRICE[x] || 0) - (W.PRICE[y] || 0));
  const flat = (user, cost) => {
    const have = inv(user), out = {};
    for (const [k, n] of Object.entries(cost)) {
      if (k !== '@peixe') { out[k] = (out[k] || 0) + n; continue; }
      let left = n; for (const f of fishCheap) { const q = Math.min(left, have[f] || 0); if (q > 0) { out[f] = (out[f] || 0) + q; left -= q; } }
      if (left > 0) out['@peixe'] = left;
    }
    return out;
  };
  const missing = (user, cost) => { const have = inv(user); return Object.entries(flat(user, cost)).filter(([k, n]) => k === '@peixe' || (have[k] || 0) < n).map(([k, n]) => (k === '@peixe' ? `${n} ${n > 1 ? 'peixes' : 'peixe'}` : `${n - (have[k] || 0)} de ${W.ITEMS[k][0].toLowerCase()}`)); };
  const take = (user, cost) => {
    const miss = missing(user, cost); if (miss.length) throw fail('Faltam ' + miss.join(', ') + '.');
    for (const [k, n] of Object.entries(flat(user, cost))) db.prepare('UPDATE pingo_world_inv SET qty=qty-? WHERE user_id=? AND item=?').run(n, user, k);
  };
  const coll = user => Object.fromEntries(db.prepare('SELECT key, n FROM pingo_world_coll WHERE user_id=? AND n>0').all(user).map(r => [r.key, r.n]));
  const addColl = (user, key, n = 1) => db.prepare('INSERT INTO pingo_world_coll(user_id,key,n) VALUES(?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET n=n+excluded.n').run(user, key, n);
  const attrOf = user => { const c = coll(user); return { spd: Math.min(5, c['attr:vento'] || 0), sorte: Math.min(5, c['attr:sorte'] || 0) }; };
  const farmOut = r => ({ bed: r.bed, uid: r.user_id, name: house.nameOf(r.user_id), crop: r.crop, planted: r.planted, prog: r.prog, t: r.t, wet: r.wet });
  const farmRow = bed => db.prepare('SELECT * FROM pingo_world_farm WHERE bed=?').get(bed);
  // pets agora são um inventário próprio (cada tipo e variante com quantidade e quantos estão equipados). Migra os antigos da Coleção uma única vez.
  try { db.prepare("INSERT INTO pingo_world_pet(user_id,pet,var,n,eq) SELECT user_id, substr(key,5), 0, n, 0 FROM pingo_world_coll WHERE key LIKE 'pet:%' AND n>0 ON CONFLICT(user_id,pet,var) DO UPDATE SET n=n+excluded.n").run(); db.prepare("DELETE FROM pingo_world_coll WHERE key LIKE 'pet:%'").run(); } catch (e) { console.warn('[pingoWorld] migração de pets:', e.message); }
  const petsOf = user => Object.fromEntries(db.prepare('SELECT pet, var, n, eq FROM pingo_world_pet WHERE user_id=? AND n>0').all(user).map(r => [W.petKey(r.pet, r.var), { n: r.n, eq: Math.min(r.eq, r.n) }]));
  const addPet = (user, pet, v = 0, n = 1) => db.prepare('INSERT INTO pingo_world_pet(user_id,pet,var,n,eq) VALUES(?,?,?,?,0) ON CONFLICT(user_id,pet,var) DO UPDATE SET n=n+excluded.n').run(user, pet, v, n);
  const eqKeys = user => { const o = []; for (const [k, r] of Object.entries(petsOf(user))) for (let i = 0; i < r.eq; i++) o.push(k); return o.slice(0, W.PET_SLOTS); };
  const petB = user => W.petBonuses(eqKeys(user));
  const dexOf = user => Object.fromEntries(db.prepare('SELECT item, n FROM pingo_world_dex WHERE user_id=? AND n>0').all(user).map(r => [r.item, r.n]));
  const tx = fn => db.transaction(fn)();
  const doneToday = (user, key) => db.prepare('SELECT day FROM pingo_world_daily WHERE user_id=? AND key=?').get(user, key)?.day === day();
  const markToday = (user, key) => db.prepare('INSERT INTO pingo_world_daily(user_id,key,day) VALUES(?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET day=excluded.day').run(user, key, day());
  const dailyState = user => ({ chests: W.CHESTS.filter(c => doneToday(user, 'chest:' + c.id)).map(c => c.id), orders: W.NPCS.filter(n => doneToday(user, 'order:' + n.id)).map(n => n.id) });

  /* ───── perfil do Mundo: Bolotas, fome, sede, ferramentas, habilidades, efeitos ───── */
  const online = new Set(), BOL_MAX = 999999;

  /* ───── D1: garrafas com recado ───── */
  const bottleOut = r => ({ id: r.id, text: r.text, from: r.author ? house.nameOf(r.author) : 'Alguém do mar', sys: !r.author, at: r.found_at || r.at, reply: r.reply || null });
  const bottleThrows = user => db.prepare('SELECT COUNT(*) n FROM pingo_world_bottle WHERE author=? AND at>?').get(user, clock() - 864e5).n;
  const bottleLists = user => {
    const found = db.prepare('SELECT * FROM pingo_world_bottle WHERE found_by=? AND hidden=0 ORDER BY found_at DESC, id DESC LIMIT 30').all(user).map(bottleOut);
    const mine = db.prepare('SELECT * FROM pingo_world_bottle WHERE author=? ORDER BY at DESC, id DESC LIMIT 20').all(user).map(r => ({ id: r.id, text: r.text, at: r.at, found: !!r.found_by, reply: r.reply || null, unseen: !!r.reply && !r.reply_seen }));
    return { found, mine, unseen: mine.filter(m => m.unseen).length, left: Math.max(0, W.BOTTLE.DAILY - bottleThrows(user)) };
  };
  // ao pescar com sucesso, às vezes vem uma garrafa junto: de outro jogador, ou do mar se não houver
  const rollBottle = (user, region) => {
    if (api.rnd() >= W.BOTTLE.CHANCE) return null;
    const t = clock(), row = db.prepare('SELECT * FROM pingo_world_bottle WHERE found_by IS NULL AND author IS NOT NULL AND author!=? AND hidden=0 AND reported=0 ORDER BY RANDOM() LIMIT 1').get(user);
    if (row) { db.prepare('UPDATE pingo_world_bottle SET found_by=?, found_at=? WHERE id=? AND found_by IS NULL').run(user, t, row.id); return bottleOut({ ...row, found_at: t }); }
    const text = W.SEA_BOTTLES[Math.floor(api.rnd() * W.SEA_BOTTLES.length)], id = db.prepare('INSERT INTO pingo_world_bottle(author,text,region,at,found_by,found_at) VALUES(NULL,?,?,?,?,?)').run(text, region, t, user, t).lastInsertRowid;
    return bottleOut({ id: Number(id), author: null, text, at: t, found_at: t });
  };
  const json = (txt, dflt) => { try { const v = JSON.parse(txt); return v && typeof v === 'object' ? v : dflt; } catch { return dflt; } };
  // lê o perfil já com a fome/sede gastas até agora (sem gravar). Quem está fora do Mundo só gasta um pouco (no máx. 15 min).
  const loadProf = user => {
    let r = db.prepare('SELECT * FROM pingo_world_prof WHERE user_id=?').get(user);
    if (!r) { db.prepare('INSERT OR IGNORE INTO pingo_world_prof(user_id, t) VALUES(?,?)').run(user, clock()); r = db.prepare('SELECT * FROM pingo_world_prof WHERE user_id=?').get(user); }
    const now = clock(), dt = Math.max(0, (now - (r.t || now)) / 1000), sec = online.has(user) ? dt : Math.min(dt, 900);
    const buffs = {}; for (const [k, until] of Object.entries(json(r.buffs, {}))) if (W.BUFFS[k] && until > now) buffs[k] = until;
    const tools = { ...W.STARTER_TOOLS }; for (const [k, v] of Object.entries(json(r.tools, {}))) if (W.TOOLS[k]) tools[k] = clamp(Math.floor(v) || 1, 1, 5);
    const skills = {}; for (const [k, v] of Object.entries(json(r.skills, {}))) if (W.SKILLS[k]) skills[k] = Math.max(0, Math.floor(v) || 0);
    return { bolotas: r.bolotas, hunger: clamp(r.hunger - sec * W.NEED_RATE.hunger * (1 - petB(user).fome), 0, 100), thirst: clamp(r.thirst - sec * W.NEED_RATE.thirst * (1 - petB(user).sede), 0, 100), tools, skills, buffs };
  };
  const saveProf = (user, p) => db.prepare('UPDATE pingo_world_prof SET bolotas=?, hunger=?, thirst=?, t=?, tools=?, skills=?, buffs=? WHERE user_id=?')
    .run(clamp(Math.floor(p.bolotas), 0, BOL_MAX), p.hunger, p.thirst, clock(), JSON.stringify(p.tools), JSON.stringify(p.skills), JSON.stringify(p.buffs), user);
  const profOut = user => { const p = loadProf(user), now = clock(); return { bolotas: p.bolotas, hunger: Math.round(p.hunger * 10) / 10, thirst: Math.round(p.thirst * 10) / 10, tools: p.tools, skills: p.skills, dex: dexOf(user), coll: coll(user), pets: petsOf(user), hp: (h => ({ now: Math.round(h.hp), max: h.max, ago: Math.max(0, clock() - h.hurt) }))(hpGet(user)), pb: petB(user), spd: 1 + .02 * attrOf(user).spd + petB(user).vel, buffs: Object.fromEntries(Object.entries(p.buffs).map(([k, t]) => [k, Math.ceil((t - now) / 1000)])) }; };
  const speedMul = p => (p.hunger <= 0 || p.thirst <= 0 ? .8 : 1) * (p.buffs.veloz ? 1.25 : 1);
  // dá XP numa habilidade e avisa se subiu de nível
  const addXp = (p, skill, xp) => { const before = W.skillLevel(p.skills[skill] || 0); p.skills[skill] = (p.skills[skill] || 0) + xp; const after = W.skillLevel(p.skills[skill]); return after > before ? { skill, level: after } : null; };
  const addBolotas = (user, n) => { const p = loadProf(user); p.bolotas += n; saveProf(user, p); };
  // vida: regenera sozinha depois de alguns segundos sem apanhar (calculada na hora de ler)
  db.exec('CREATE TABLE IF NOT EXISTS pingo_world_hp(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, hp REAL NOT NULL, t INTEGER NOT NULL, hurt INTEGER NOT NULL DEFAULT 0)');
  const hpMaxOf = user => W.maxHp(W.skillLevel(loadProf(user).skills.combate || 0));
  const hpGet = user => {
    const now = clock(), mx = hpMaxOf(user), r = db.prepare('SELECT hp,t,hurt FROM pingo_world_hp WHERE user_id=?').get(user); if (!r) return { hp: mx, max: mx, hurt: 0 };
    let hp = r.hp; const from = Math.max(r.t, r.hurt + W.COMBAT.regenAfter); if (now > from) hp += (now - from) / 1000 * W.COMBAT.regenPS;
    return { hp: clamp(hp, 0, mx), max: mx, hurt: r.hurt };
  };
  const hpSave = (user, hp, hurt) => db.prepare('INSERT INTO pingo_world_hp(user_id,hp,t,hurt) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET hp=excluded.hp, t=excluded.t, hurt=excluded.hurt').run(user, Math.round(hp * 10) / 10, clock(), hurt);

  /* ───── D4: missões do dia e evento da semana ───── */
  const questRows = user => { const d = day(), have = new Map(db.prepare('SELECT id, n, claimed FROM pingo_world_quest WHERE user_id=? AND day=?').all(user, d).map(r => [r.id, r])); return W.questsOf(d).map(q => ({ ...q, n: Math.min(q.goal, have.get(q.id)?.n || 0), claimed: !!have.get(q.id)?.claimed })); };
  const questOut = user => { const qs = questRows(user), bonus = !!db.prepare('SELECT claimed FROM pingo_world_quest WHERE user_id=? AND day=? AND id=?').get(user, day(), '_bonus')?.claimed; return { quests: qs.map(q => ({ id: q.id, text: q.text, goal: q.goal, n: q.n, claimed: q.claimed, bol: q.bol, item: q.item || null })), bonus: { claimed: bonus, ready: qs.every(q => q.claimed) && !bonus, ...W.QUEST_BONUS }, ready: qs.filter(q => q.n >= q.goal && !q.claimed).length + (qs.every(q => q.claimed) && !bonus ? 1 : 0) }; };
  const questBump = (user, evName, n = 1) => {
    const done = [], d = day();
    for (const q of W.questsOf(d)) if (q.ev === evName) {
      const r = db.prepare('SELECT n FROM pingo_world_quest WHERE user_id=? AND day=? AND id=?').get(user, d, q.id), before = r?.n || 0, after = Math.min(q.goal, before + n);
      if (after === before) continue; db.prepare('INSERT INTO pingo_world_quest(user_id,day,id,n) VALUES(?,?,?,?) ON CONFLICT(user_id,day,id) DO UPDATE SET n=excluded.n').run(user, d, q.id, after);
      if (before < q.goal && after >= q.goal) done.push(q.id);
    }
    return done;
  };
  const weekRank = w => db.prepare('SELECT user_id, pts, claimed FROM pingo_world_event WHERE week=? AND pts>0 ORDER BY pts DESC, user_id ASC').all(w);
  const eventAdd = (user, pts) => { const w = W.weekIdx(clock()); db.prepare('INSERT INTO pingo_world_event(week,user_id,pts) VALUES(?,?,?) ON CONFLICT(week,user_id) DO UPDATE SET pts=pts+excluded.pts').run(w, user, pts); };
  const rewardFor = (w, user) => {
    const rank = weekRank(w), i = rank.findIndex(r => r.user_id === user); if (i < 0 || rank[i].pts < W.EVENT_REWARD.min) return null;
    const total = rank.reduce((a, r) => a + r.pts, 0), out = { bol: W.EVENT_REWARD.part.bol, items: {}, pos: i + 1, pts: rank[i].pts, claimed: !!rank[i].claimed, community: total >= W.EVENT_REWARD.goal };
    if (i < W.EVENT_REWARD.top.length) { const t = W.EVENT_REWARD.top[i]; out.bol += t.bol; for (const [k, n] of Object.entries(t.item || {})) out.items[k] = (out.items[k] || 0) + n; }
    if (out.community) for (const [k, n] of Object.entries(W.EVENT_REWARD.goalItem)) out.items[k] = (out.items[k] || 0) + n;
    return out;
  };
  const eventOut = user => {
    const t = clock(), w = W.weekIdx(t), ev = W.eventOf(w), rank = weekRank(w), mine = rank.find(r => r.user_id === user), total = rank.reduce((a, r) => a + r.pts, 0), pw = w - 1, pr = rewardFor(pw, user);
    return { week: w, id: ev.id, name: ev.name, how: ev.how, endsAt: W.weekEnd(w), mine: mine?.pts || 0, pos: mine ? rank.indexOf(mine) + 1 : null, top: rank.slice(0, 5).map((r, i) => ({ pos: i + 1, name: house.nameOf(r.user_id), pts: r.pts })), community: { pts: total, goal: W.EVENT_REWARD.goal }, min: W.EVENT_REWARD.min,
      prev: pr ? { name: W.eventOf(pw).name, pts: pr.pts, pos: pr.pos, bol: pr.bol, items: pr.items, claimed: pr.claimed } : null };
  };

  /* ───── REST ───── */
  const houseState = user => { const hid = ownHouse(user); return { house: hid ? info(hid) : null, inv: inv(user), daily: dailyState(user), prof: profOut(user), levels: W.LEVELS.map(l => l && { cap: l.cap, cost: l.cost }) }; };
  api.state = async user => houseState(user);
  api.upgrade = async user => {
    const hid = ownerOnly(user), h = info(hid); if (h.level >= W.LV_MAX) throw fail('Sua casa já está no tamanho máximo.');
    tx(() => { take(user, W.LEVELS[h.level + 1].cost); db.prepare('UPDATE pingo_house_ext SET level=? WHERE house_id=?').run(h.level + 1, hid); });
    house.diary(hid, 'casa', `${house.nameOf(user)} evoluiu a casa para ${W.LEVEL_NAME[h.level + 1]}!`); house.onChange(hid, 'decor'); changedHouses(); return houseState(user);
  };
  api.facade = async (user, raw) => {
    const hid = ownerOnly(user), h = info(hid), f = W.cleanFacade(raw, h.level), cost = {};
    for (const d of f.deco) if (!h.facade.deco.includes(d)) for (const [k, n] of Object.entries(W.DECOS[d].cost)) cost[k] = (cost[k] || 0) + n;
    if (f.pool && f.pool !== h.facade.pool) for (const [k, n] of Object.entries(W.POOLS[f.pool].cost)) cost[k] = (cost[k] || 0) + n;
    tx(() => { take(user, cost); db.prepare('UPDATE pingo_house_ext SET facade=? WHERE house_id=?').run(JSON.stringify(f), hid); });
    changedHouses(); return houseState(user);
  };
  api.setVisit = async (user, v) => { const hid = ownerOnly(user); if (!VISIT.includes(v)) throw fail('Opção inválida.'); db.prepare('UPDATE pingo_house_ext SET visit=? WHERE house_id=?').run(v, hid); changedHouses(); return houseState(user); };
  api.board = async () => db.prepare('SELECT user_id, ms FROM pingo_world_best WHERE key=? ORDER BY ms LIMIT 10').all('corrida').map((r, i) => ({ pos: i + 1, name: house.nameOf(r.user_id), ms: r.ms }));
  api.capOf = hid => { const e = db.prepare('SELECT level FROM pingo_house_ext WHERE house_id=?').get(hid); return W.LEVELS[clamp(e?.level || 1, 1, W.LV_MAX)].cap; };
  api.extOf = hid => { const i = info(hid); return i && { level: i.level, plot: i.plot, visit: i.visit, facade: i.facade }; };
  api.canVisit = (visitor, hid) => {
    const m = house.membership(visitor); if (m?.house_id === hid) return true;
    const e = db.prepare('SELECT visit FROM pingo_house_ext WHERE house_id=?').get(hid); if (!house.houseRow(hid)) return false;
    const v = e?.visit || 'amigos'; if (v === 'todos') return true; if (v === 'ninguem') return false;
    return house.memberIds(hid).some(u => { try { return !!areFriends(visitor, u); } catch { return false; } });
  };
  house.capOf = api.capOf; house.extOf = api.extOf; house.canVisit = api.canVisit;

  /* ───── tempo real ───── */
  let colliderKey = '', collider = null;
  const colliderNow = () => { if (!collider || colliderKey === '') { collider = W.makeCollider(world, allHouses()); colliderKey = 'ok'; } return collider; };
  const ready = new Map(); // nodeId -> quando volta (ms)
  const nodeReady = id => (ready.get(id) || 0) <= clock();
  api.mount = io => {
    const User = require('../models/User');
    const ns = io.of('/pingo-mundo'), channels = new Map();
    /* ───── D3: pesqueiros ───── */
    const lakes = new Map(db.prepare('SELECT cell, stock, t FROM pingo_world_lake').all().map(r => [r.cell, { s: r.stock, t: r.t }]));
    const lakeStock = (cell, now = clock()) => { const l = lakes.get(cell); return l ? W.lakeNow(l.s, l.t, now) : W.LAKE.MAX; };
    const lakeOut = (cell, now = clock()) => ({ c: cell, s: Math.round(lakeStock(cell, now) * 10) / 10, t: now });
    const lakeHit = (cell, cost) => {
      const now = clock(), s = Math.max(0, lakeStock(cell, now) - cost); lakes.set(cell, { s, t: now });
      db.prepare('INSERT INTO pingo_world_lake(cell,stock,t) VALUES(?,?,?) ON CONFLICT(cell) DO UPDATE SET stock=excluded.stock, t=excluded.t').run(cell, s, now);
      const o = lakeOut(cell, now); ns.emit('lake', o); return o;
    };
    const lakeSnap = () => { const now = clock(), out = {}; for (const [c, l] of lakes) { const s = W.lakeNow(l.s, l.t, now); if (s < W.LAKE.MAX - .5) out[c] = [Math.round(s * 10) / 10, now]; } return out; };
    /* ───── D2: casa social (mural, presentes, visitas) ───── */
    const doors = () => doorCache ||= allHouses().map(h => ({ id: h.id, ...W.doorStand(h.plot, h.level) }));
    const wallOut = r => ({ id: r.id, from: house.nameOf(r.author), text: r.text, gift: r.gift || null, claimed: !!r.claimed, at: r.at, seen: !!r.seen });
    const notifyUser = (user, ev, data) => { for (const s of ns.sockets.values()) if (s.userId === user) s.emit(ev, data); };
    /* o que os outros jogadores veem de você: pets equipados, rastro, lanterna, fogueira e ações */
    const fires = new Map(), TRAIL_OK = new Set(['', 'flores', 'estrelas', 'coracoes', 'arcoiris', 'brasas', 'notas']), FIRE_MS = 240000;
    const stOut = P => ({ id: P.id, pets: eqKeys(P.id), trail: P.st?.trail || '', lantern: P.st?.lantern ?? 1 });
    const pushSt = uid => { for (const ch of channels.values()) { const P = ch.get(uid); if (P) ns.to(P.ch).emit('p:st', stOut(P)); } };
    const fireList = chName => { const now = clock(), o = []; for (const [u, f] of fires) { if (f.until <= now) { fires.delete(u); continue; } if (f.ch === chName) o.push({ id: u, x: f.x, y: f.y, left: Math.round((f.until - now) / 1000) }); } return o; };
    /* ───── bichos: quem está escondido (alimentado, enxotado) e a espera da galinha ───── */
    const trips = new Map(), shopAt = id => { const q = world.props.find(x => x.shop === id); return q ? { x: (q.x + 2) * W.TS, y: (q.y + 1.5) * W.TS } : null; };
    const jobState = uid => { const t = trips.get(uid), live = t && t.until > clock() ? t : null; return { jobs: W.jobsFor(day()).map(j => ({ ...j, done: doneToday(uid, 'job:' + j.id) })), career: W.careerOf(coll(uid)['job:done'] || 0), active: live ? { id: live.id, from: live.from, to: live.to, until: live.until, picked: live.picked } : null, now: clock() }; };
    const aniHide = new Map(), aniCool = new Map();
    const aniHidden = () => { const t = clock(); return [...aniHide].filter(([, u]) => u > t); };
    const aniGo = (id, secs) => { const until = clock() + secs * 1000; aniHide.set(id, until); ns.emit('ani:hide', { id, until }); };
    /* ───── troca de pets e ovos entre jogadores ───── */
    const trades = new Map(), tradeOf = new Map(); let tradeSeq = 1;
    const findP = user => { for (const ch of channels.values()) { const p = ch.get(user); if (p) return p; } return null; };
    const emptyOffer = () => ({ pets: {}, eggs: {} });
    const tradeView = (T, user) => { const me = T.a.uid === user ? T.a : T.b, he = me === T.a ? T.b : T.a; return { id: T.id, state: T.state, rev: T.rev, lockAt: T.lockAt || 0, now: clock(), with: { uid: he.uid, name: house.nameOf(he.uid) }, mine: { offer: me.offer, ok: me.ok }, theirs: { offer: he.offer, ok: he.ok } }; };
    const tradePush = T => { notifyUser(T.a.uid, 'trade', tradeView(T, T.a.uid)); notifyUser(T.b.uid, 'trade', tradeView(T, T.b.uid)); };
    const tradeEnd = (T, reason, extra = {}) => { clearTimeout(T.timer); clearTimeout(T.exp); trades.delete(T.id); if (tradeOf.get(T.a.uid) === T) tradeOf.delete(T.a.uid); if (tradeOf.get(T.b.uid) === T) tradeOf.delete(T.b.uid); for (const u of [T.a.uid, T.b.uid]) notifyUser(u, 'trade:end', { id: T.id, reason, with: house.nameOf(u === T.a.uid ? T.b.uid : T.a.uid), ...extra, ...(reason === 'done' ? { gave: (u === T.a.uid ? T.a : T.b).offer, got: (u === T.a.uid ? T.b : T.a).offer } : {}), prof: profOut(u), inv: inv(u) }); if (reason === 'done') pushSt(u); };
    const tradeAbort = (user, reason = 'cancel') => { const T = tradeOf.get(user); if (T) tradeEnd(T, reason); };
    const cleanOffer = (user, raw) => {
      const o = emptyOffer(), pets = petsOf(user), have = inv(user); let stacks = 0;
      for (const [k, n0] of Object.entries(raw?.pets || {})) { const n = Math.floor(n0); if (!(n > 0) || !W.parsePetKey(k)) continue; if (n > (pets[k]?.n || 0)) throw fail('Você não tem tantos pets assim.'); o.pets[k] = n; stacks++; }
      for (const [r, n0] of Object.entries(raw?.eggs || {})) { const n = Math.floor(n0); if (!(n > 0) || !W.EGG.rar.some(x => x.id === r)) continue; if (n > (have['ovo_' + r] || 0)) throw fail('Você não tem tantos ovos assim.'); o.eggs[r] = n; stacks++; }
      if (stacks > W.TRADE.maxStacks) throw fail(`No máximo ${W.TRADE.maxStacks} tipos por troca.`);
      return o;
    };
    const tradeRun = T => {
      if (!trades.has(T.id) || T.state !== 'lock' || !T.a.ok || !T.b.ok) return;
      try {
        tx(() => {
          cleanOffer(T.a.uid, T.a.offer); cleanOffer(T.b.uid, T.b.offer);
          for (const [from, to] of [[T.a, T.b], [T.b, T.a]]) {
            for (const [k, n] of Object.entries(from.offer.pets)) { const p = W.parsePetKey(k); db.prepare('UPDATE pingo_world_pet SET n=n-?, eq=MAX(0, MIN(eq, n-?)) WHERE user_id=? AND pet=? AND var=?').run(n, n, from.uid, p.id, p.v); addPet(to.uid, p.id, p.v, n); }
            const eggs = Object.fromEntries(Object.entries(from.offer.eggs).map(([r, n]) => ['ovo_' + r, n])); if (Object.keys(eggs).length) { take(from.uid, eggs); give(to.uid, eggs); }
          }
        });
      } catch (e) { return tradeEnd(T, 'erro', { msg: e.message }); }
      tradeEnd(T, 'done');
    };
    const wallMine = hid => {
      const rows = db.prepare('SELECT * FROM pingo_house_wall WHERE house_id=? AND hidden=0 ORDER BY at DESC, id DESC LIMIT 30').all(hid);
      const visits = db.prepare('SELECT visitor, at FROM pingo_house_visit WHERE house_id=? ORDER BY at DESC LIMIT 12').all(hid).map(v => ({ name: house.nameOf(v.visitor), at: v.at }));
      return { mine: true, house: hid, posts: rows.map(wallOut), visits, unseen: rows.filter(r => !r.seen).length, gifts: rows.filter(r => r.gift && !r.claimed).length };
    };
    const wallUnseen = hid => db.prepare('SELECT COUNT(*) n FROM pingo_house_wall WHERE house_id=? AND hidden=0 AND seen=0').get(hid).n;
    const recordVisit = (hid, user, t) => db.prepare('INSERT INTO pingo_house_visit(house_id,visitor,at) VALUES(?,?,?) ON CONFLICT(house_id,visitor) DO UPDATE SET at=excluded.at WHERE excluded.at-at>600000').run(hid, user, t);
    api.lakeSet = (cell, s) => { lakes.set(cell, { s, t: clock() }); };
    /* painel de adm: clima/hora/estação forçados, ações em massa (pingoWorldAdmin.js) */
    const spawnOf = u => { const hid = ownHouse(u), i = hid ? info(hid) : null; return i?.plot != null ? W.doorStand(i.plot, i.level) : { x: 66 * W.TS, y: 60 * W.TS }; };
    const setHouseLevel = (u, n) => { const hid = ownHouse(u); if (!hid) throw fail('Essa pessoa não tem Casa Pingo.'); ext(hid); db.prepare('UPDATE pingo_house_ext SET level=? WHERE house_id=?').run(n, hid); try { house.onChange(hid, 'decor'); } catch { /* sem tempo real */ } changedHouses(); };
    const adm = require('./pingoWorldAdmin').create({ db, W, io, ns, User, clock, world, channels, ready, lakes, lakeSnap, loadProf, saveProf, give, inv, profOut, dailyState, notifyUser, nameOf: u => house.nameOf(u), collider: colliderNow, spawnOf, setHouseLevel, eventAdd, day, ITEM_MAX });
    const fishCtx = cell => ({ stock: lakeStock(cell), weather: adm.weather() || W.weatherAt(clock()), season: adm.season() || W.seasonOf(clock()) });
    api.onHouses = list => ns.emit('houses', list);
    const city = require('./pingoCity').createCity({ db, W, C: Cmod, house, inv, give, take, loadProf, saveProf, tx, clock, fail, petB, attrOf, addColl, coll, rnd: () => api.rnd(), ns });
    const pick = () => { for (const [name, ch] of channels) if (ch.size < CHANNEL_MAX) return name; const n = 'm' + (channels.size + 1); channels.set(n, new Map()); return n; };
    ns.use((socket, next) => {
      const id = socket.request.session?.userId, user = id && User.findById(id);
      if (!user || User.isBanned(user)) return next(new Error('Não autenticado.'));
      socket.userId = Number(id); next();
    });
    ns.on('connection', async socket => {
      const uid = socket.userId, t0 = clock(), buckets = {};
      const rate = (k, max) => { const t = clock(), b = buckets[k] ||= { at: t, n: 0 }; if (t - b.at > 1000) { b.at = t; b.n = 0; } return ++b.n <= max; };
      const safe = (ack, d) => { if (typeof ack === 'function') ack(d); };
      // um mesmo usuário só tem uma figura no mundo: a conexão nova assume e a antiga sai
      for (const s of ns.sockets.values()) if (s !== socket && s.userId === uid) { s.emit('kicked', { reason: 'Você entrou em outro lugar.' }); s.disconnect(true); }
      let look = { room: {}, pet: null }; try { look = await house.petOf(uid, await house.content()); } catch { /* sem visual */ }
      if (socket.disconnected) return;
      const chName = pick(), ch = channels.get(chName); socket.join(chName);
      const hid = ownHouse(uid), mine = hid ? info(hid) : null;
      const last = db.prepare('SELECT x,y FROM pingo_world_pos WHERE user_id=?').get(uid), spawn = mine?.plot != null ? W.doorStand(mine.plot, mine.level) : { x: 66 * W.TS, y: 60 * W.TS };
      { const p0 = loadProf(uid); saveProf(uid, p0); online.add(uid); }
      const col = colliderNow();
      let sx = last?.x ?? spawn.x, sy = last?.y ?? spawn.y; if (col(sx, sy, city.boatSea(city.equipped(uid)))) { sx = spawn.x; sy = spawn.y; }
      const P = { id: uid, veh: city.equipped(uid), x: sx, y: sy, f: 1, at: t0, name: house.nameOf(uid), look: { room: look.room, pet: look.pet }, race: null, fish: null, ch: chName, st: { trail: '', lantern: 1 } };
      ch.set(uid, P);
      const pub = p => ({ veh: p.veh || '', id: p.id, x: Math.round(p.x), y: Math.round(p.y), f: p.f, name: p.name, look: p.look, pets: eqKeys(p.id), trail: p.st?.trail || '', lantern: p.st?.lantern ?? 1 });
      socket.emit('hello', { you: uid, now: clock(), channel: chName, me: pub(P), players: [...ch.values()].filter(p => p.id !== uid).map(pub), depleted: [...ready].filter(([, t]) => t > clock()).map(([id, t]) => ({ id, readyAt: t })), houses: allHouses(), portals: db.prepare('SELECT * FROM pingo_world_portal').all().map(r => ({ id: r.id, uid: r.user_id, x: r.x, y: r.y, name: r.name })), fires: fireList(chName), lakes: lakeSnap(), weather: adm.weather() || W.weatherAt(clock()), admin: adm.isAdmin(uid), over: adm.snapshot(), state: houseState(uid), best: db.prepare('SELECT ms FROM pingo_world_best WHERE user_id=? AND key=?').get(uid, 'corrida')?.ms ?? null });
      socket.to(chName).emit('p:join', pub(P));
      try { const u = bottleLists(uid).unseen; if (u) socket.emit('bottle:reply', { n: u }); } catch { /* sem correio */ }
      try { const own = ownHouse(uid), u = own ? wallUnseen(own) : 0; if (u) socket.emit('wall:new', { n: u }); } catch { /* sem mural */ }
      try { const o = questOut(uid); if (o.ready) socket.emit('quest:ready', { n: o.ready }); } catch { /* sem missões */ }

      socket.on('pos', d => {
        if (!rate('pos', 16)) return;
        const x = num(d?.x), y = num(d?.y); if (x == null || y == null) return;
        // Crédito de distância: cresce com o tempo REAL desde o pacote anterior (a 1,3× da velocidade de caminhada) e guarda no
        // máximo ~1 s. Assim a rede que atrasa ou junta pacotes não vira "teletransporte"; a velocidade média continua limitada.
        const t = clock(), seen = P.seen ?? P.at; P.seen = t;
        if (adm.frozen(uid)) return socket.emit('fix', { x: P.x, y: P.y });
        if (!P.mulAt || t - P.mulAt > 4000) { P.mulAt = t; P.mul = speedMul(loadProf(uid)) * adm.speedMul(uid) * (1 + .02 * attrOf(uid).spd + petB(uid).vel) * city.speedMul(P.veh); }
        P.cr = Math.min(W.SPEED * 1.3 * P.mul + 8, (P.cr ?? 12) + W.SPEED * 1.3 * P.mul * clamp((t - seen) / 1000, 0, 2));
        const dist = Math.hypot(x - P.x, y - P.y);
        if (dist > P.cr + 2 || colliderNow()(x, y, city.boatSea(P.veh))) return socket.emit('fix', { x: P.x, y: P.y });
        P.cr = Math.max(0, P.cr - dist);
        P.x = x; P.y = y; P.f = d.f === -1 ? -1 : 1; P.at = t;
        socket.volatile.to(chName).emit('p', { id: uid, x: Math.round(x), y: Math.round(y), f: P.f });
        if (P.fish && Math.hypot(x - P.fish.x, y - P.fish.y) > 40) cancelFish('Você saiu de perto da água.');
        if (t - (P.vchk || 0) > 1500) { P.vchk = t; try { const own = ownHouse(uid); for (const dr of doors()) if (dr.id !== own && Math.hypot(x - dr.x, y - dr.y) <= 40) { recordVisit(dr.id, uid, t); break; } } catch { /* sem pegadas */ } }
        if (P.race) {
          if (t - P.race.t0 > 300000) { P.race = null; return socket.emit('race', { state: 'timeout' }); }
          const cp = world.race.cps[P.race.next];
          if (cp && Math.hypot(x - (cp.x + .5) * W.TS, y - (cp.y + .5) * W.TS) <= 30) {
            P.race.next++;
            if (P.race.next >= world.race.cps.length) {
              const ms = t - P.race.t0; P.race = null;
              if (ms < world.race.minMs) return socket.emit('race', { state: 'fail', note: 'Rápido demais para ser verdade! Tente de novo.' });
              const old = db.prepare('SELECT ms FROM pingo_world_best WHERE user_id=? AND key=?').get(uid, 'corrida'), isBest = !old || ms < old.ms;
              if (isBest) db.prepare('INSERT INTO pingo_world_best(user_id,key,ms,at) VALUES(?,?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET ms=excluded.ms, at=excluded.at').run(uid, 'corrida', ms, t);
              let got = {}; if (!doneToday(uid, 'race')) { got = { cristal: 1, fruta: 2 }; tx(() => { give(uid, got); addBolotas(uid, 30); markToday(uid, 'race'); }); }
              socket.emit('race', { state: 'done', ms, best: isBest, got, bol: Object.keys(got).length ? 30 : 0, inv: inv(uid), prof: profOut(uid) });
            } else socket.emit('race', { state: 'cp', next: P.race.next, of: world.race.cps.length });
          }
        }
      });
      adm.bind(socket);
      const near = (tx, ty, r = W.REACH + 10) => Math.hypot(P.x - (tx + .5) * W.TS, P.y - (ty + .5) * W.TS) <= r;
      socket.on('emote', (d, ack) => { if (!rate('emote', 4)) return; const k = String(d?.kind || ''); if (!['feliz', 'coracao', 'risada', 'sono', 'bravo', 'pensando', 'surpreso', 'ola', 'dancar', 'chorar', 'festa', 'fome'].includes(k)) return; ns.to(chName).emit('p:emote', { id: uid, kind: k }); safe(ack, { ok: true }); });
      const reset = () => { P.mulAt = 0; };
      let brk = { id: -1, n: 0, t: 0 };
      socket.on('gather', (d, ack) => {
        if (!rate('gather', 6)) return safe(ack, { error: 'Calma, devagar!' });
        const n = world.node(d?.id); if (!n || n.type === 'pesca') return safe(ack, { error: 'Isso não dá para coletar.' });
        if (!near(n.x, n.y)) return safe(ack, { error: 'Chegue mais perto.' });
        if (!nodeReady(n.id)) return safe(ack, { error: 'Ainda está crescendo de novo.' });
        const def = W.NODE[n.type], p = loadProf(uid), skill = W.skillOfNode(n.type), lvl = W.skillLevel(p.skills[skill] || 0);
        let tier = 0;
        if (def.tool) { tier = p.tools[def.tool[0]] || 1; if (tier < def.tool[1]) return safe(ack, { error: `Precisa de ${W.TOOLS[def.tool[0]].name} de ${W.TIER_NAME[def.tool[1]]}.`, need: { tool: def.tool[0], tier: def.tool[1] } }); }
        // quebrar aos golpes: precisa da ferramenta certa selecionada na barra; cada pedido é um golpe
        let hitsN = 1; { const reqT = W.toolForNode(n.type);
          if (W.HITS[n.type] > 1 && reqT) { if (String(d?.tool || '') !== reqT) return safe(ack, { error: `Selecione ${W.TOOLS[reqT].name} na barra de itens e bata de novo.`, need: { tool: reqT } }); hitsN = W.hitsNeeded(n.type, p.tools[reqT] || 1); } }
        if (hitsN > 1) { const nh = clock(); if (brk.id !== n.id || nh - brk.t > 5000) brk = { id: n.id, n: 0, t: nh }; brk.n++; brk.t = nh; if (brk.n < hitsN) return safe(ack, { ok: true, partial: true, hit: brk.n, need: hitsN }); brk = { id: -1, n: 0, t: 0 }; }
        // quantidade base + chances de render mais: nível da habilidade (3% por nível), ferramenta melhor que o mínimo (15% por grau) e o efeito Sorte (25%)
        let q = def.n[0] + Math.floor(Math.random() * (def.n[1] - def.n[0] + 1)), extra = 0;
        if (Math.random() < lvl * .03) extra++;
        if (def.tool && tier > def.tool[1] && Math.random() < (tier - def.tool[1]) * .15) extra++;
        if (p.buffs.sorte && Math.random() < .25) extra++;
        const pb = petB(uid); if (Math.random() < attrOf(uid).sorte * .04 + pb.sorte) extra++;
        { const sk = W.skillOfNode(n.type), k = sk === 'lenhador' ? 'lenha' : sk === 'mineracao' ? 'mina' : W.NODE[n.type].solid === false ? 'coleta' : null; if (k && Math.random() < pb[k]) extra++; }
        q += extra; const got = { [def.item]: q };
        const up = addXp(p, skill, Math.round((2 + q) * (1 + pb.xp)));
        tx(() => { give(uid, got); saveProf(uid, p); });
        let egg = null; if (n.type === 'arbusto' && api.rnd() < W.EGG.find + pb.ovo) { egg = W.eggFind(api.rnd); give(uid, { ['ovo_' + egg]: 1 }); }
        const at = clock() + def.re * 1000; ready.set(n.id, at); ns.emit('node', { id: n.id, readyAt: at });
        safe(ack, { ok: true, got, extra, egg, up, inv: inv(uid), prof: profOut(uid) });
      });
      // fazenda comunitária: todo mundo vê os canteiros; cada pessoa tem até 6 plantações
      const bedNear = i => { const b = W.BEDS[i]; return b && Math.hypot(P.x - (b.x + 1) * W.TS, P.y - (b.y + 1) * W.TS) <= 40 ? b : null; };
      const farmGone = bed => ns.emit('farm', { bed, gone: true });
      socket.on('farm:list', (d, ack) => safe(ack, { ok: true, beds: db.prepare('SELECT * FROM pingo_world_farm').all().map(farmOut) }));
      socket.on('farm:plant', (d, ack) => {
        if (!rate('farm', 3)) return safe(ack, { error: 'Calma, devagar!' });
        const i = Math.floor(d?.bed), cr = W.CROPS[String(d?.crop || '')]; if (!bedNear(i)) return safe(ack, { error: 'Chegue mais perto do canteiro.' }); if (!cr) return safe(ack, { error: 'Essa planta não existe.' });
        const p = loadProf(uid), now = clock(); if (W.skillLevel(p.skills.fazenda || 0) < cr.lvl) return safe(ack, { error: `Precisa de Fazenda nível ${cr.lvl}.` });
        const cur = farmRow(i); if (cur && !W.farmInfo(cur, now).dead) return safe(ack, { error: 'Esse canteiro já está ocupado.' });
        const mine = db.prepare('SELECT * FROM pingo_world_farm WHERE user_id=?').all(uid).filter(r => r.bed !== i && !W.farmInfo(r, now).dead).length; if (mine >= W.FARM.maxBeds) return safe(ack, { error: `Você já tem ${W.FARM.maxBeds} plantações. Colha alguma antes.` });
        try { tx(() => { take(uid, { semente: cr.seed }); db.prepare('INSERT OR REPLACE INTO pingo_world_farm(bed,user_id,crop,planted,prog,t,wet) VALUES(?,?,?,?,0,?,0)').run(i, uid, d.crop, now, now); }); } catch (e) { return safe(ack, { error: e.message }); }
        const row = farmRow(i); ns.emit('farm', farmOut(row)); safe(ack, { ok: true, inv: inv(uid), prof: profOut(uid) });
      });
      socket.on('farm:water', (d, ack) => {
        if (!rate('farm', 3)) return safe(ack, { error: 'Calma, devagar!' });
        const i = Math.floor(d?.bed); if (!bedNear(i)) return safe(ack, { error: 'Chegue mais perto do canteiro.' });
        const r = farmRow(i), now = clock(); if (!r) return safe(ack, { error: 'Não tem nada plantado aqui.' }); const fi = W.farmInfo(r, now);
        if (fi.dead) return safe(ack, { error: 'Essa planta murchou. Limpe o canteiro.' }); if (fi.ripe) return safe(ack, { error: 'Já está pronta, é só colher!' });
        const tier = loadProf(uid).tools.regador || 1, add = W.FARM.wet * 1000 * (1 + .25 * (tier - 1));
        const ok = db.prepare("UPDATE pingo_world_coll SET n=n-1 WHERE user_id=? AND key='farm:agua' AND n>0").run(uid).changes; if (!ok) return safe(ack, { error: 'Regador vazio. Encha na água (lago, rio ou mar).' });
        db.prepare('UPDATE pingo_world_farm SET prog=?, t=?, wet=? WHERE bed=?').run(fi.prog, now, Math.min(Math.max(now, r.wet) + add, now + 2 * add), i);
        ns.emit('farm', farmOut(farmRow(i))); safe(ack, { ok: true, prof: profOut(uid) });
      });
      socket.on('farm:harvest', (d, ack) => {
        if (!rate('farm', 3)) return safe(ack, { error: 'Calma, devagar!' });
        const i = Math.floor(d?.bed); if (!bedNear(i)) return safe(ack, { error: 'Chegue mais perto do canteiro.' });
        const r = farmRow(i), now = clock(); if (!r || r.user_id !== uid) return safe(ack, { error: 'Essa plantação não é sua.' }); const fi = W.farmInfo(r, now), cr = W.CROPS[r.crop];
        if (fi.dead) return safe(ack, { error: 'Essa planta murchou. Limpe o canteiro.' }); if (!fi.ripe) return safe(ack, { error: 'Ainda não está pronta.' });
        const p = loadProf(uid); let q = cr.y[0] + Math.floor(Math.random() * (cr.y[1] - cr.y[0] + 1)), extra = 0; if (Math.random() < W.skillLevel(p.skills.fazenda || 0) * .03 + attrOf(uid).sorte * .04 + petB(uid).fazenda) { q++; extra = 1; }
        const up = addXp(p, 'fazenda', Math.round((cr.xp + q) * (1 + petB(uid).xp))), got = { [cr.item]: q };
        tx(() => { give(uid, got); saveProf(uid, p); db.prepare('DELETE FROM pingo_world_farm WHERE bed=?').run(i); }); farmGone(i); safe(ack, { ok: true, got, extra, up, inv: inv(uid), prof: profOut(uid) });
      });
      socket.on('farm:clear', (d, ack) => {
        const i = Math.floor(d?.bed); if (!bedNear(i)) return safe(ack, { error: 'Chegue mais perto do canteiro.' });
        const r = farmRow(i); if (!r) return safe(ack, { ok: true }); if (r.user_id !== uid && !W.farmInfo(r, clock()).dead) return safe(ack, { error: 'Essa plantação não é sua.' });
        db.prepare('DELETE FROM pingo_world_farm WHERE bed=?').run(i); farmGone(i); safe(ack, { ok: true });
      });
      socket.emit('ani:sync', aniHidden());
      // Mural de Empregos da Cidade Aurora: entregar itens, ou pegar uma encomenda e levar a pé até outra loja
      const nearShop = (id, r = 96) => { const sp = shopAt(id); return !!sp && Math.hypot(P.x - sp.x, P.y - sp.y) <= r; };
      const payJob = (j, extra = {}) => { const c = W.careerOf(coll(uid)['job:done'] || 0), pay = Math.round(j.pay * c.mul * (1 + petB(uid).salario)); addBolotas(uid, pay); markToday(uid, 'job:' + j.id); addColl(uid, 'job:done'); const c2 = W.careerOf(coll(uid)['job:done'] || 0); return { ok: true, pay, promoted: c2.lv > c.lv ? c2.name : null, inv: inv(uid), prof: profOut(uid), ...extra, state: jobState(uid) }; };
      const jobOf = id => W.jobsFor(day()).find(j => j.id === id);
      socket.on('job:list', (d, ack) => { if (!rate('jobl', 3)) return safe(ack, { error: 'Calma!' }); safe(ack, jobState(uid)); });
      socket.on('job:do', (d, ack) => {
        if (!rate('job', 3)) return safe(ack, { error: 'Calma!' }); const j = jobOf(String(d?.id || '')); if (!j || j.trip) return safe(ack, { error: 'Essa vaga não existe hoje.' });
        if (doneToday(uid, 'job:' + j.id)) return safe(ack, { error: 'Você já fez essa vaga hoje.' }); if (!nearShop(j.at)) return safe(ack, { error: `Vá até ${W.SHOPS[j.at].name} para entregar.` });
        let out; try { tx(() => { take(uid, j.need); out = payJob(j); }); } catch (e) { return safe(ack, { error: e.message }); } safe(ack, out);
      });
      socket.on('job:take', (d, ack) => {
        if (!rate('job', 3)) return safe(ack, { error: 'Calma!' }); const j = jobOf(String(d?.id || '')); if (!j || !j.trip) return safe(ack, { error: 'Essa entrega não existe hoje.' });
        if (doneToday(uid, 'job:' + j.id)) return safe(ack, { error: 'Você já fez essa entrega hoje.' }); const t0 = trips.get(uid); if (t0 && t0.until > clock()) return safe(ack, { error: 'Termine a entrega que você já pegou.' });
        if (!nearShop(j.trip[0])) return safe(ack, { error: `Vá até ${W.SHOPS[j.trip[0]].name} para pegar a encomenda.` });
        trips.set(uid, { id: j.id, from: j.trip[0], to: j.trip[1], until: clock() + W.JOB_TRIP_MS, picked: clock() }); safe(ack, { ok: true, state: jobState(uid) });
      });
      socket.on('job:deliver', (d, ack) => {
        if (!rate('job', 3)) return safe(ack, { error: 'Calma!' }); const t = trips.get(uid); if (!t || t.until <= clock()) { trips.delete(uid); return safe(ack, { error: 'Você não está com nenhuma encomenda.' }); }
        const j = jobOf(t.id); if (!j) { trips.delete(uid); return safe(ack, { error: 'Essa entrega não vale mais.' }); } if (!nearShop(t.to)) return safe(ack, { error: `Leve até ${W.SHOPS[t.to].name}.` });
        if (clock() - t.picked < 8000) return safe(ack, { error: 'Calma! A entrega foi rápida demais. Dê uma volta antes de entregar.' });
        let out; tx(() => { out = payJob(j); }); trips.delete(uid); out.state = jobState(uid); safe(ack, out);
      });
      socket.on('job:abandon', (d, ack) => { trips.delete(uid); safe(ack, { ok: true, state: jobState(uid) }); });
      // bichos: domar com comida, enxotar os bravos, pegar ovo da galinha
      socket.on('animal:act', (d, ack) => {
        if (!rate('ani', 2)) return safe(ack, { error: 'Calma!' });
        const a = W.ANI_SPAWNS[Math.floor(d?.id)], now = clock(); if (!a) return safe(ack, { error: 'Esse bichinho não está aqui.' });
        const def = W.ANI[a.sp]; if ((aniHide.get(a.id) || 0) > now) return safe(ack, { error: `${def.name} foi embora por um tempo.` });
        if (!W.aniAwake(a, W.npcHour(now, adm.snapshot().hour))) return safe(ack, { error: `${def.name} não está por perto agora.` });
        const pos = W.aniPos(a, now), dist = Math.hypot(P.x - pos.x * W.TS, P.y - pos.y * W.TS), home = Math.hypot(P.x - (a.hx + .5) * W.TS, P.y - (a.hy + .5) * W.TS);
        if (def.kind === 'hos' ? home > (a.rx + a.ry + 7) * W.TS : dist > W.ANI_ACT.reach) return safe(ack, { error: 'Chegue mais perto.' });
        if (def.kind === 'dom') {
          let ok = false;
          try { tx(() => { take(uid, { [def.food]: 1 }); ok = api.rnd() < Math.min(.98, def.chance + petB(uid).domar); if (ok) addPet(uid, def.pet); }); } catch (e) { return safe(ack, { error: `Você precisa de ${W.ITEMS[def.food][0]} para fazer amizade com ${def.name}.` }); }
          aniGo(a.id, ok ? W.ANI_ACT.hideOk * 4 : W.ANI_ACT.hideFail); return safe(ack, { ok: true, tamed: ok, pet: ok ? def.pet : null, inv: inv(uid), prof: profOut(uid) });
        }
        if (def.kind === 'hos') return safe(ack, { error: `${def.name} está bravo! Selecione a Espada (slot 1) e ataque com R.` });
        if (def.kind === 'farm') {
          const key = uid + ':' + a.id, until = aniCool.get(key) || 0; if (until > now) return safe(ack, { error: `Ela já botou ovo. Volte em ${Math.ceil((until - now) / 60000)} min.` });
          if (aniCool.size > 5000) for (const [k, u] of aniCool) if (u < now) aniCool.delete(k);
          aniCool.set(key, now + def.cool * 1000); give(uid, { [def.give]: def.n }); return safe(ack, { ok: true, got: { [def.give]: def.n }, inv: inv(uid), prof: profOut(uid) });
        }
        safe(ack, { error: 'Só dá para observar este bichinho.' });
      });

      /* ───── combate ───── */
      const foeHp = new Map(); // id do bicho → { hp, at, by: Map(uid → dano) }
      const foeCheck = id => {
        const a = W.ANI_SPAWNS[Math.floor(id)], now = clock(); if (!a) return { error: 'Esse bicho não está aqui.' };
        const def = W.ANI[a.sp], F = W.FOE[a.sp]; if (!F || def.kind !== 'hos') return { error: 'Esse bichinho é manso.' };
        if ((aniHide.get(a.id) || 0) > now) return { error: `${def.name} já foi derrotado.` };
        if (!W.aniAwake(a, W.npcHour(now, adm.snapshot().hour))) return { error: `${def.name} não está por perto agora.` };
        if (Math.hypot(P.x - (a.hx + .5) * W.TS, P.y - (a.hy + .5) * W.TS) > (a.rx + a.ry + 10) * W.TS) return { error: 'Chegue mais perto.' };
        return { a, def, F, now };
      };
      const respawnMe = () => { const h = hpGet(uid), sp = spawnOf(uid), p = loadProf(uid), loss = Math.min(W.COMBAT.deathCap, Math.floor(p.bolotas * W.COMBAT.deathLoss)); p.bolotas -= loss; saveProf(uid, p); hpSave(uid, Math.ceil(h.max / 2), 0); P.x = sp.x; P.y = sp.y; P.cr = 9999; P.mulAt = 0; socket.to(chName).emit('p', { id: uid, x: Math.round(sp.x), y: Math.round(sp.y), f: 1 }); return { x: sp.x, y: sp.y, loss }; };
      // dano num bicho (golpe normal ou poder): quem dá o último golpe leva os itens
      const applyHit = (a, def, F, now, dmg, crit) => {
        const pb = petB(uid);
        let s = foeHp.get(a.id); if (!s || now - s.at > (F.boss ? 90000 : 14000)) { s = { hp: F.hp, at: now, by: new Map() }; foeHp.set(a.id, s); }
        s.hp -= dmg; s.at = now; s.by.set(uid, (s.by.get(uid) || 0) + dmg);
        if (s.hp > 0) { ns.emit('foe:hp', { id: a.id, hp: s.hp, max: F.hp }); return { ok: true, dmg, crit, hp: s.hp, max: F.hp }; }
        // derrotado: quem bateu recebe XP; quem deu o último golpe leva os itens e as Bolotas
        foeHp.delete(a.id); aniGo(a.id, F.re); ns.emit('foe:dead', { id: a.id });
        const got = {}; if (def.drop) got[def.drop] = (def.n || 1) + (api.rnd() < (pb.cacada || 0) ? 1 : 0);
        for (const [it, ch, lo, hi] of F.drops) if (api.rnd() < Math.min(1, ch * (1 + (pb.cacada || 0)))) got[it] = (got[it] || 0) + lo + Math.floor(api.rnd() * (hi - lo + 1));
        let up = null; const bol = F.bol;
        tx(() => { give(uid, got); addBolotas(uid, bol); });
        const total = [...s.by.values()].reduce((x, y) => x + y, 0);
        for (const [u, dm] of s.by) { if (dm < F.hp * .12 && u !== uid) continue; const pp = loadProf(u), xp = Math.max(2, Math.round(F.xp * (dm / total) * (u === uid ? 1.3 : 1) + 1)), upx = addXp(pp, 'combate', xp); saveProf(u, pp); if (u === uid) up = upx; else notifyUser(u, 'foe:reward', { name: def.name, xp, up: upx, prof: profOut(u), inv: inv(u) }); }
        return { ok: true, dmg, crit, dead: true, got, bol, up, name: def.name, inv: inv(uid), prof: profOut(uid) };
      
      };
      socket.on('foe:hit', (d, ack) => {
        if (!rate('foe', 5)) return safe(ack, { error: 'Calma!' });
        const c = foeCheck(d?.id); if (c.error) return safe(ack, { error: c.error }); const { a, def, F, now } = c;
        const wid = String(d?.weapon || ''), wp = X.WEAPONS[wid] && (inv(uid)[X.weaponItem(wid)] || 0) > 0 ? X.WEAPONS[wid] : null; // arma do arsenal (lote 8)
        if (now - (P.hitAt || 0) < (wp ? wp.cd : W.COMBAT.cd) * .8) return safe(ack, { ok: true, slow: true }); P.hitAt = now;
        const p = loadProf(uid), tool = String(d?.tool || ''), tier = p.tools[tool] || 1, lvl = W.skillLevel(p.skills.combate || 0), pb = petB(uid);
        let dmg = (wp ? wp.dmg : W.weaponDmg(W.WEAPON[tool] ? tool : '', tier)) * (1 + .04 * lvl) * (1 + (pb.cacada || 0) * .5), crit = api.rnd() < .12; if (crit) dmg *= 1.6; dmg = Math.max(1, Math.round(dmg));
        safe(ack, applyHit(a, def, F, now, dmg, crit));
      });
      // poder especial da arma (tecla I): acerta vários bichos de uma vez, com recarga
      socket.on('foe:power', (d, ack) => {
        if (!rate('power', 2)) return safe(ack, { error: 'Calma!' });
        const wid = String(d?.weapon || ''), wp = X.WEAPONS[wid]; if (!wp || !wp.power || !((inv(uid)[X.weaponItem(wid)] || 0) > 0)) return safe(ack, { error: 'Essa arma não tem poder.' });
        const pw = X.POWERS[wp.power], now = clock(); P.pw ||= {}; if (now - (P.pw[wid] || 0) < pw.cd * .9) return safe(ack, { error: 'O poder ainda está recarregando.' }); P.pw[wid] = now;
        const lvl = W.skillLevel(loadProf(uid).skills.combate || 0), out = [];
        for (const id of (Array.isArray(d?.ids) ? d.ids : []).slice(0, pw.max)) { const c = foeCheck(id); if (c.error) continue; const dmg = Math.max(1, Math.round(wp.dmg * pw.mul * (1 + .04 * lvl))); out.push({ id: c.a.id, ...applyHit(c.a, c.def, c.F, now, dmg, false) }); }
        const dead = out.filter(o => o.dead); safe(ack, { ok: true, hits: out.map(o => ({ id: o.id, dmg: o.dmg, dead: !!o.dead, hp: o.hp, max: o.max, name: o.name, got: o.got, bol: o.bol })), inv: inv(uid), prof: profOut(uid), kills: dead.length });
      });
      socket.on('foe:touch', (d, ack) => {
        if (!rate('touch', 4)) return safe(ack, { error: 'Calma!' });
        const c = foeCheck(d?.id); if (c.error) return safe(ack, { error: c.error }); const { def, F, now } = c;
        if (now - (P.touchAt || 0) < W.COMBAT.touchCd * .8) return safe(ack, { ok: true, slow: true }); P.touchAt = now;
        const h = hpGet(uid), p = loadProf(uid), lvl = W.skillLevel(p.skills.combate || 0), pb = petB(uid);
        const dmg = Math.max(1, Math.round(F.atk * (F.boss && d?.sp ? 1.7 : 1) * (.85 + api.rnd() * .3) * (1 - Math.min(.5, lvl * .02)) * (1 - Math.min(.35, (pb.escudo || 0)))));
        const left = h.hp - dmg;
        if (left > 0) { hpSave(uid, left, now); return safe(ack, { ok: true, dmg, prof: profOut(uid) }); }
        const r = respawnMe(); safe(ack, { ok: true, dmg, dead: true, by: def.name, x: r.x, y: r.y, loss: r.loss, prof: profOut(uid) });
      });
      // inventário de pets: equipar, tirar e fundir
      socket.on('pet:equip', (d, ack) => {
        if (!rate('pet', 4)) return safe(ack, { error: 'Calma!' }); const k = String(d?.key || ''), p = W.parsePetKey(k); if (!p) return safe(ack, { error: 'Pet inválido.' });
        const mine = petsOf(uid), cur = Object.values(mine).reduce((a, r) => a + r.eq, 0); if (!mine[k] || mine[k].eq >= mine[k].n) return safe(ack, { error: 'Você não tem mais deste pet para equipar.' }); if (cur >= W.PET_SLOTS) return safe(ack, { error: `Só dá para equipar ${W.PET_SLOTS} pets. Tire um antes.` });
        db.prepare('UPDATE pingo_world_pet SET eq=eq+1 WHERE user_id=? AND pet=? AND var=?').run(uid, p.id, p.v); P.mulAt = 0; safe(ack, { ok: true, prof: profOut(uid) });
      });
      socket.on('pet:unequip', (d, ack) => { if (!rate('pet', 4)) return safe(ack, { error: 'Calma!' }); const p = W.parsePetKey(String(d?.key || '')); if (!p) return safe(ack, { error: 'Pet inválido.' }); db.prepare('UPDATE pingo_world_pet SET eq=MAX(0,eq-1) WHERE user_id=? AND pet=? AND var=?').run(uid, p.id, p.v); P.mulAt = 0; safe(ack, { ok: true, prof: profOut(uid) }); });
      socket.on('pet:fuse', (d, ack) => {
        if (!rate('pet', 4)) return safe(ack, { error: 'Calma!' }); const k = String(d?.key || ''), p = W.parsePetKey(k); if (!p || p.v >= 2) return safe(ack, { error: 'Esse pet não pode ser fundido.' });
        if (tradeOf.has(uid)) return safe(ack, { error: 'Termine a troca antes de fundir.' });
        const mine = petsOf(uid); if ((mine[k]?.n || 0) < W.PET_FUSE) return safe(ack, { error: `Precisa de ${W.PET_FUSE} iguais.` });
        tx(() => { db.prepare('UPDATE pingo_world_pet SET n=n-?, eq=MAX(0, MIN(eq, n-?)) WHERE user_id=? AND pet=? AND var=?').run(W.PET_FUSE, W.PET_FUSE, uid, p.id, p.v); addPet(uid, p.id, p.v + 1, 1); });
        P.mulAt = 0; safe(ack, { ok: true, made: W.petKey(p.id, p.v + 1), prof: profOut(uid) });
      });
      // troca: convite, oferta dos dois lados, "pronto" dos dois e 3 segundos para desistir
      socket.on('trade:invite', (d, ack) => {
        if (!rate('trade', 2)) return safe(ack, { error: 'Calma!' }); const to = Math.floor(d?.to); if (!to || to === uid) return safe(ack, { error: 'Escolha outra pessoa.' });
        if (tradeOf.has(uid)) return safe(ack, { error: 'Você já está numa troca.' }); if (tradeOf.has(to)) return safe(ack, { error: 'Essa pessoa já está numa troca.' });
        const q = findP(to); if (!q) return safe(ack, { error: 'Essa pessoa não está no Mundo.' }); if (Math.hypot(P.x - q.x, P.y - q.y) > W.TRADE.range) return safe(ack, { error: 'Chegue mais perto dela para trocar.' });
        const T = { id: tradeSeq++, state: 'invite', rev: 0, lockAt: 0, a: { uid, offer: emptyOffer(), ok: false }, b: { uid: to, offer: emptyOffer(), ok: false } };
        trades.set(T.id, T); tradeOf.set(uid, T); tradeOf.set(to, T); T.exp = setTimeout(() => { if (T.state === 'invite') tradeEnd(T, 'expirou'); }, 30000);
        notifyUser(to, 'trade:invite', { id: T.id, from: house.nameOf(uid), fromUid: uid }); safe(ack, { ok: true, id: T.id });
      });
      const myTrade = d => { const T = trades.get(Math.floor(d?.id)); return T && (T.a.uid === uid || T.b.uid === uid) ? T : null; };
      socket.on('trade:accept', (d, ack) => { const T = myTrade(d); if (!T || T.state !== 'invite' || T.b.uid !== uid) return safe(ack, { error: 'Esse convite já passou.' }); clearTimeout(T.exp); T.state = 'open'; tradePush(T); safe(ack, { ok: true }); });
      socket.on('trade:cancel', (d, ack) => { const T = myTrade(d); if (T) tradeEnd(T, T.state === 'invite' && T.b.uid === uid ? 'recusou' : 'cancel'); safe(ack, { ok: true }); });
      socket.on('trade:offer', (d, ack) => {
        if (!rate('tradeo', 8)) return safe(ack, { error: 'Calma!' }); const T = myTrade(d); if (!T || (T.state !== 'open' && T.state !== 'lock')) return safe(ack, { error: 'A troca não está aberta.' });
        let o; try { o = cleanOffer(uid, d.offer); } catch (e) { return safe(ack, { error: e.message }); }
        const me = T.a.uid === uid ? T.a : T.b; me.offer = o; T.a.ok = T.b.ok = false; T.state = 'open'; T.lockAt = 0; T.rev++; clearTimeout(T.timer); tradePush(T); safe(ack, { ok: true });
      });
      socket.on('trade:ready', (d, ack) => {
        const T = myTrade(d); if (!T || (T.state !== 'open' && T.state !== 'lock')) return safe(ack, { error: 'A troca não está aberta.' });
        const me = T.a.uid === uid ? T.a : T.b; me.ok = !!d.ok; T.rev++; clearTimeout(T.timer);
        if (T.a.ok && T.b.ok) { T.state = 'lock'; T.lockAt = clock() + W.TRADE.lockMs; const rev = T.rev; T.timer = setTimeout(() => { if (T.rev === rev) tradeRun(T); }, W.TRADE.lockMs + 60); } else { T.state = 'open'; T.lockAt = 0; }
        tradePush(T); safe(ack, { ok: true });
      });
      // abrir um ovo: o servidor sorteia, entrega o prêmio e manda a faixa da roleta
      socket.on('egg:open', (d, ack) => {
        if (!rate('egg', 1)) return safe(ack, { error: 'Calma, um ovo de cada vez!' });
        const r = String(d?.r || ''); if (!W.EGG.rar.some(x => x.id === r)) return safe(ack, { error: 'Esse ovo não existe.' });
        let pz;
        try {
          tx(() => {
            take(uid, { ['ovo_' + r]: 1 }); pz = W.eggRoll(api.rnd, r);
            if (pz.k === 'item') give(uid, { [pz.id]: pz.n });
            else if (pz.k === 'bol') { const p = loadProf(uid); p.bolotas += pz.n; saveProf(uid, p); }
            else if (pz.k === 'wfna') { db.prepare('INSERT INTO pingo_world_claim(user_id,kind,at) VALUES(?,?,?)').run(uid, 'wfna-1mes', clock()); addColl(uid, 'claim:wfna'); console.warn('[pingoWorld] PRÊMIO WFNA 1 mês sorteado para o usuário', uid); }
            else if (pz.k === 'pet') addPet(uid, pz.id);
            else addColl(uid, pz.k + ':' + pz.id);
          });
        } catch (e) { return safe(ack, { error: e.message }); }
        safe(ack, { ok: true, prize: W.prizeView(pz, r), strip: W.eggStrip(api.rnd, r, pz), win: 34, inv: inv(uid), prof: profOut(uid) });
      });
      // beber água de graça (perto de lago, mar ou rio)
      socket.on('drink', (d, ack) => {
        if (!rate('drink', 2)) return safe(ack, { error: 'Calma!' });
        const tx0 = Math.floor(P.x / W.TS), ty0 = Math.floor(P.y / W.TS); let water = false;
        for (let j = -1; j <= 1 && !water; j++) for (let i = -1; i <= 1; i++) { const x = tx0 + i, y = ty0 + j; if (x >= 0 && y >= 0 && x < W.MW && y < W.MH && world.gen[W.regionIdx(x, y)] && world.g[y * W.MW + x] === W.T.W) { water = true; break; } }
        if (!water) return safe(ack, { error: 'Chegue perto da água para beber.' });
        const p = loadProf(uid), have = coll(uid)['farm:agua'] || 0, cap = W.FARM.canBase + 2 * (p.tools.regador || 1), need = cap - have;
        if (p.thirst >= 98 && need <= 0) return safe(ack, { error: 'Você não está com sede e o regador está cheio.' });
        if (need > 0) addColl(uid, 'farm:agua', need);
        if (p.thirst < 98) { p.thirst = Math.min(100, p.thirst + 35); saveProf(uid, p); reset(); }
        safe(ack, { ok: true, prof: profOut(uid), filled: need > 0 ? need : 0, drank: p.thirst < 98 || false });
      });
      // comer ou beber um item da mochila
      socket.on('eat', (d, ack) => {
        if (!rate('eat', 3)) return safe(ack, { error: 'Calma!' });
        const k = String(d?.item || ''), f = W.FOODS[k]; if (!f) return safe(ack, { error: 'Isso não dá para comer.' });
        const p = loadProf(uid), hh = hpGet(uid), heal = W.healOf(f); if (p.hunger >= 98 && p.thirst >= 98 && !f.buff && !(heal > 0 && hh.hp < hh.max - 1)) return safe(ack, { error: 'Você está satisfeito.' });
        try { tx(() => { take(uid, { [k]: 1 }); p.hunger = Math.min(100, p.hunger + f.h); p.thirst = Math.min(100, p.thirst + f.t); if (f.buff) p.buffs[f.buff[0]] = clock() + f.buff[1] * 1000; saveProf(uid, p); if (heal > 0 && hh.hp < hh.max) hpSave(uid, Math.min(hh.max, hh.hp + heal), hh.hurt); }); } catch (e) { return safe(ack, { error: e.message }); }
        reset(); safe(ack, { ok: true, inv: inv(uid), prof: profOut(uid), buff: f.buff ? f.buff[0] : null });
      });
      // perto de um prop (bancada, fogão, barraca)?
      const nearProp = (pred, pad = 2.2) => world.props.find(q => pred(q) && P.x >= (q.x - pad) * W.TS && P.x <= (q.x + q.w + pad) * W.TS && P.y >= (q.y - pad) * W.TS && P.y <= (q.y + q.h + pad) * W.TS);
      city.bind(socket, { uid, P, rate, safe, chName, world, profOut }); // Cidade Aurora: empregos, terrenos, veículos, carrinho de venda
      /* ───── lote 7: passagens (cavernas, interiores), portais e regiões descobertas ───── */
      const portalsOf = u => db.prepare('SELECT id, x, y, name FROM pingo_world_portal WHERE user_id=? ORDER BY id').all(u);
      const portalOut = r => ({ id: r.id, uid: r.user_id, x: r.x, y: r.y, name: r.name });
      const teleport = (x, y) => { P.x = x; P.y = y; P.cr = 0; P.mulAt = 0; P.seen = clock(); if (P.fish) cancelFish('Você foi para outro lugar.'); P.race = null; socket.to(chName).emit('p', { id: uid, x: Math.round(x), y: Math.round(y), f: P.f }); };
      socket.on('warp', (d, ack) => {
        if (!rate('warp', 2)) return safe(ack, { error: 'Calma!' });
        const p = world.warps.get(String(d?.id || '')); if (!p) return safe(ack, { error: 'Essa passagem não existe.' });
        if (!nearProp(q => q === p, 2.6)) return safe(ack, { error: 'Chegue mais perto da passagem.' });
        if (p.need?.item && !((inv(uid)[p.need.item] || 0) > 0)) return safe(ack, { error: p.need.text || 'Falta alguma coisa para passar.' });
        const t = X.warpTarget(world, p.warp); if (!t || colliderNow()(t.x, t.y)) return safe(ack, { error: 'A passagem está bloqueada.' });
        teleport(t.x, t.y); safe(ack, { ok: true, x: t.x, y: t.y, reg: t.reg });
      });
      socket.on('reg:seen', (d, ack) => { const i = Math.floor(d?.i); if (!(i >= 0 && i < W.NREG) || W.regionIdx(Math.floor(P.x / W.TS), Math.floor(P.y / W.TS)) !== i) return safe(ack, { error: 'Região errada.' }); if (!coll(uid)['reg:' + i]) addColl(uid, 'reg:' + i); safe(ack, { ok: true }); });
      socket.on('portal:list', (d, ack) => safe(ack, { ok: true, mine: portalsOf(uid), all: db.prepare('SELECT * FROM pingo_world_portal').all().map(portalOut) }));
      socket.on('portal:place', (d, ack) => {
        if (!rate('portal', 2)) return safe(ack, { error: 'Calma!' });
        const name = String(d?.name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, X.PORTAL.nameMax) || 'Portal';
        if (W.layerOf(W.regionIdx(Math.floor(P.x / W.TS), Math.floor(P.y / W.TS))) === 'room') return safe(ack, { error: 'Não dá para colocar portal dentro de um prédio.' });
        if (portalsOf(uid).length >= X.PORTAL.max) return safe(ack, { error: `Você já tem ${X.PORTAL.max} portais. Recolha um antes.` });
        if (colliderNow()(P.x, P.y)) return safe(ack, { error: 'Coloque o portal em chão firme.' });
        if (db.prepare('SELECT COUNT(*) n FROM pingo_world_portal WHERE ABS(x-?)<40 AND ABS(y-?)<40').get(P.x, P.y).n) return safe(ack, { error: 'Já tem um portal aqui perto.' });
        let row; try { tx(() => { take(uid, { portal: 1 }); const id = db.prepare('INSERT INTO pingo_world_portal(user_id,x,y,name,at) VALUES(?,?,?,?,?)').run(uid, P.x, P.y, name, clock()).lastInsertRowid; row = db.prepare('SELECT * FROM pingo_world_portal WHERE id=?').get(Number(id)); }); } catch (e) { return safe(ack, { error: e.message }); }
        ns.emit('portal:upd', { add: portalOut(row) }); safe(ack, { ok: true, mine: portalsOf(uid), inv: inv(uid), prof: profOut(uid) });
      });
      socket.on('portal:remove', (d, ack) => {
        if (!rate('portal', 2)) return safe(ack, { error: 'Calma!' });
        const r = db.prepare('SELECT * FROM pingo_world_portal WHERE id=? AND user_id=?').get(Math.floor(d?.id), uid); if (!r) return safe(ack, { error: 'Esse portal não é seu.' });
        if (Math.hypot(P.x - r.x, P.y - r.y) > X.PORTAL.near + 12) return safe(ack, { error: 'Chegue perto do portal para recolher.' });
        tx(() => { db.prepare('DELETE FROM pingo_world_portal WHERE id=?').run(r.id); give(uid, { portal: 1 }); });
        ns.emit('portal:upd', { del: r.id }); safe(ack, { ok: true, mine: portalsOf(uid), inv: inv(uid), prof: profOut(uid) });
      });
      socket.on('portal:use', (d, ack) => {
        if (!rate('portal', 2)) return safe(ack, { error: 'Calma!' });
        const mine = portalsOf(uid), from = mine.find(p => p.id === Math.floor(d?.from)); if (!from) return safe(ack, { error: 'Use um dos seus portais.' });
        if (Math.hypot(P.x - from.x, P.y - from.y) > X.PORTAL.near + 12) return safe(ack, { error: 'Chegue perto do portal.' });
        let to = null; if (d?.to === 'casa') to = spawnOf(uid); else { const q = mine.find(p => p.id === Math.floor(d?.to)); if (q) to = { x: q.x, y: q.y + 20 }; }
        if (!to || from.id === Math.floor(d?.to)) return safe(ack, { error: 'Escolha outro portal de destino.' });
        if (colliderNow()(to.x, to.y)) to = { x: to.x, y: to.y - 20 };
        teleport(to.x, to.y); safe(ack, { ok: true, x: to.x, y: to.y });
      });
      socket.on('craft', (d, ack) => {
        if (!rate('craft', 3)) return safe(ack, { error: 'Calma!' });
        const r = W.RECIPES.find(x => x.id === d?.id); if (!r) return safe(ack, { error: 'Receita desconhecida.' });
        if (!nearProp(q => q.k === r.at) && !(r.at === 'bancada' && (inv(uid).bancadap || 0) > 0)) return safe(ack, { error: r.at === 'bancada' ? 'Vá até uma bancada de trabalho (ou fabrique uma Bancada portátil).' : 'Vá até um fogão.' });
        const n = clamp(Math.floor(d?.n) || 1, 1, 10), cost = Object.fromEntries(Object.entries(r.cost).map(([k, v]) => [k, v * n])), out = Object.fromEntries(Object.entries(r.give).map(([k, v]) => [k, v * n]));
        const p = loadProf(uid); let up = null;
        if (r.lvl && W.skillLevel(p.skills[r.skill] || 0) < r.lvl) return safe(ack, { error: `Essa peça exige nível ${r.lvl} em ${W.SKILLS[r.skill]?.[0] || r.skill}.` });
        try { tx(() => { take(uid, cost); give(uid, out); up = addXp(p, r.skill, 4 * n); saveProf(uid, p); }); } catch (e) { return safe(ack, { error: e.message }); }
        safe(ack, { ok: true, got: out, up, inv: inv(uid), prof: profOut(uid) });
      });
      socket.on('tool:up', (d, ack) => {
        if (!rate('toolup', 2)) return safe(ack, { error: 'Calma!' });
        const k = String(d?.tool || ''), def = W.TOOLS[k]; if (!def) return safe(ack, { error: 'Ferramenta desconhecida.' });
        if (!nearProp(q => q.k === 'bancada') && !((inv(uid).bancadap || 0) > 0)) return safe(ack, { error: 'Vá até uma bancada de trabalho (ou use a Bancada portátil).' });
        const p = loadProf(uid), next = (p.tools[k] || 1) + 1; if (next > 5 || !def.cost[next]) return safe(ack, { error: 'Essa ferramenta já está no máximo.' });
        try { tx(() => { take(uid, def.cost[next]); p.tools[k] = next; const up = addXp(p, 'artesanato', 10 * next); saveProf(uid, p); }); } catch (e) { return safe(ack, { error: e.message }); }
        safe(ack, { ok: true, tool: k, tier: next, inv: inv(uid), prof: profOut(uid) });
      });
      socket.on('shop:buy', (d, ack) => {
        if (!rate('shop', 4)) return safe(ack, { error: 'Calma!' });
        const sh = String(d?.shop || ''), k = String(d?.item || ''), n = clamp(Math.floor(d?.n) || 1, 1, 99), stall = W.SHOPS[sh];
        if (!stall || !stall.sells[k]) return safe(ack, { error: 'Essa barraca não vende isso.' });
        if (!nearProp(q => q.shop === sh, 2.4)) return safe(ack, { error: 'Chegue mais perto da barraca.' });
        const total = Math.max(1, Math.ceil(stall.sells[k] * n * (1 - petB(uid).desconto))), p = loadProf(uid); if (p.bolotas < total) return safe(ack, { error: `Faltam ${total - p.bolotas} Bolotas.` });
        tx(() => { p.bolotas -= total; saveProf(uid, p); give(uid, { [k]: n }); });
        safe(ack, { ok: true, inv: inv(uid), prof: profOut(uid) });
      });
      socket.on('shop:sell', (d, ack) => {
        if (!rate('shop', 4)) return safe(ack, { error: 'Calma!' });
        const sh = String(d?.shop || ''), k = String(d?.item || ''), n = clamp(Math.floor(d?.n) || 1, 1, 999);
        if (!W.SHOPS[sh] || !W.PRICE[k]) return safe(ack, { error: 'Isso não dá para vender aqui.' });
        if (!nearProp(q => q.shop === sh, 2.4)) return safe(ack, { error: 'Chegue mais perto da barraca.' });
        const p = loadProf(uid), total = Math.floor(W.shopPrice(sh, k) * n * (1 + petB(uid).venda));
        try { tx(() => { take(uid, { [k]: n }); p.bolotas += total; saveProf(uid, p); }); } catch (e) { return safe(ack, { error: e.message }); }
        safe(ack, { ok: true, earned: total, inv: inv(uid), prof: profOut(uid) });
      });
      socket.on('prof', (d, ack) => safe(ack, { ok: true, prof: profOut(uid) }));
      socket.on('chest', (d, ack) => {
        if (!rate('chest', 2)) return safe(ack, { error: 'Calma!' });
        const c = world.chests.find(x => x.id === d?.id), def = W.CHESTS.find(x => x.id === d?.id); if (!c || !def) return safe(ack, { error: 'Baú desconhecido.' });
        if (!near(c.x, c.y)) return safe(ack, { error: 'Chegue mais perto.' });
        if (doneToday(uid, 'chest:' + c.id)) return safe(ack, { error: 'Você já abriu este baú hoje. Volte amanhã!' });
        tx(() => { give(uid, def.give); addBolotas(uid, 12); markToday(uid, 'chest:' + c.id); }); safe(ack, { ok: true, got: def.give, bol: 12, inv: inv(uid), daily: dailyState(uid), prof: profOut(uid) });
      });
      socket.on('order', (d, ack) => {
        if (!rate('order', 2)) return safe(ack, { error: 'Calma!' });
        const n = W.NPCS.find(x => x.id === d?.npc), o = n && W.orderFor(n.id, day()); if (!n || !o) return safe(ack, { error: 'Essa pessoa não está aqui.' });
        const pos = W.npcAt(n, W.npcHour(clock(), adm.snapshot().hour)); if (pos.hidden) return safe(ack, { error: `${n.name} está dormindo agora. Volte de manhã!` });
        if (!near(pos.x, pos.y, pos.moving ? 84 : 66)) return safe(ack, { error: 'Chegue mais perto.' });
        if (doneToday(uid, 'order:' + n.id)) return safe(ack, { error: 'Você já entregou o pedido de hoje. Obrigado!' });
        try { tx(() => { take(uid, o.need); give(uid, o.give); addBolotas(uid, 20); markToday(uid, 'order:' + n.id); }); } catch (e) { return safe(ack, { error: e.message }); }
        safe(ack, { ok: true, got: o.give, bol: 20, inv: inv(uid), daily: dailyState(uid), prof: profOut(uid) });
      });
      socket.on('race:start', (d, ack) => {
        if (!near(world.race.start.x, world.race.start.y, 56)) return safe(ack, { error: 'Vá até a bandeira vermelha da praça.' });
        P.race = { t0: clock(), next: 0 }; safe(ack, { ok: true, of: world.race.cps.length, cps: world.race.cps });
      });
      const broadcastFish = (state, extra = {}) => socket.to(chName).emit('p:fish', { id: uid, state, ...extra });
      function cancelFish(note) { if (!P.fish) return; clearTimeout(P.fish.timer); P.fish = null; socket.emit('fish', { state: 'cancel', note }); broadcastFish('end'); }
      // o ponto da água mais perto do ponto de pesca (onde a boia cai)
      const waterFor = n => { let best = null; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const x = n.x + i, y = n.y + j; if (x >= 0 && y >= 0 && x < W.MW && y < W.MH && world.gen[W.regionIdx(x, y)] && world.g[y * W.MW + x] === W.T.W) { const d = Math.hypot(i, j); if (!best || d < best.d) best = { d, x: (x + .5) * W.TS, y: (y + .5) * W.TS }; } } return best || { x: (n.x + .5) * W.TS, y: (n.y + .5) * W.TS }; };
      socket.on('cast', (d, ack) => {
        if (!rate('cast', 2)) return safe(ack, { error: 'Calma!' });
        const n = world.node(d?.id); if (!n || n.type !== 'pesca') return safe(ack, { error: 'Aqui não dá para pescar.' });
        if (!near(n.x, n.y)) return safe(ack, { error: 'Chegue mais perto da água.' });
        cancelFish(); const cell = W.lakeCell(n.x, n.y), ctx = fishCtx(cell), p = loadProf(uid), tier = p.tools.vara || 1, wt = W.BITE_WAIT(tier), biteAt = clock() + (wt[0] + Math.random() * (wt[1] - wt[0])) * W.biteMul(ctx.stock) * W.biteWeather(ctx.weather), endAt = biteAt + 1500 + (tier - 1) * 150, wp = waterFor(n);
        P.fish = { x: (n.x + .5) * W.TS, y: (n.y + .5) * W.TS, bx: wp.x, by: wp.y, region: W.regionIdx(n.x, n.y), cell, tier, biteAt, endAt, phase: 'wait', timer: setTimeout(() => { if (P.fish?.phase === 'wait') { socket.emit('fish', { state: 'bite' }); broadcastFish('bite'); } }, biteAt - clock()) };
        broadcastFish('cast', { x: Math.round(wp.x), y: Math.round(wp.y) });
        safe(ack, { ok: true, x: Math.round(wp.x), y: Math.round(wp.y), lake: lakeOut(cell) });
      });
      socket.on('reel', (d, ack) => {
        const f = P.fish; if (!f || f.phase !== 'wait') return safe(ack, { error: 'Jogue a linha primeiro.' });
        const t = clock(); clearTimeout(f.timer);
        if (t < f.biteAt || t > f.endAt) { P.fish = null; broadcastFish('end'); return safe(ack, { ok: false, note: t < f.biteAt ? 'Puxou cedo demais! O peixe fugiu.' : 'Devagar demais, o peixe escapou.' }); }
        const p = loadProf(uid), lvl = W.skillLevel(p.skills.pesca || 0), id = W.pickFish(f.region, f.tier, lvl, Math.random, fishCtx(f.cell));
        f.phase = 'fight'; f.fish = id; f.t0 = t; f.lvl = lvl; broadcastFish('fight', { x: Math.round(f.bx), y: Math.round(f.by) });
        safe(ack, { ok: true, hook: true, fish: id, tier: f.tier, lvl, params: W.fishParams(id, f.tier, lvl) });
      });
      socket.on('fish:stop', (d, ack) => { if (P.fish) { clearTimeout(P.fish.timer); P.fish = null; broadcastFish('end'); } safe(ack, { ok: true }); });
      // o minijogo da barra termina no navegador; o servidor confere o tempo mínimo e dá o prêmio
      socket.on('fish:end', (d, ack) => {
        if (!rate('fishend', 2)) return safe(ack, { error: 'Calma!' });
        const f = P.fish; if (!f || f.phase !== 'fight') return safe(ack, { error: 'Não tem peixe na linha.' });
        const t = clock(), el = t - f.t0; P.fish = null;
        if (!d?.win) { broadcastFish('end'); return safe(ack, { ok: true, lost: true }); }
        if (el < W.fishMinMs(f.fish) || el > 300000) { broadcastFish('end'); return safe(ack, { ok: false, note: 'O peixe escapou!' }); }
        const pbf = petB(uid), perfect = !!d.perfect, q = (perfect ? 2 : 1) + (Math.random() < pbf.pesca ? 1 : 0), got = { [f.fish]: q }, def = W.FISH[f.fish], p = loadProf(uid); let treasure = null;
        if (Math.random() < .05 + (perfect ? .05 : 0) + pbf.tesouro) { treasure = Math.random() < .2 ? { estrela: 1 } : { cristal: 1 }; Object.assign(got, treasure); }
        let first = false, up = null;
        tx(() => {
          give(uid, got); first = !db.prepare('SELECT 1 FROM pingo_world_dex WHERE user_id=? AND item=? AND n>0').get(uid, f.fish);
          db.prepare('INSERT INTO pingo_world_dex(user_id,item,n) VALUES(?,?,?) ON CONFLICT(user_id,item) DO UPDATE SET n=n+?').run(uid, f.fish, q, q);
          up = addXp(p, 'pesca', Math.round((4 + def.d * 2 + (perfect ? 4 : 0) + (first ? 6 : 0)) * (1 + pbf.xp))); saveProf(uid, p);
        });
        let bottle = null; try { bottle = rollBottle(uid, f.region); } catch { /* sem garrafa desta vez */ }
        const lake = lakeHit(f.cell, perfect ? W.LAKE.PERFECT : W.LAKE.COST);
        broadcastFish('catch', { item: f.fish });
        safe(ack, { ok: true, got, fish: f.fish, perfect, first, treasure, up, bottle, lake, inv: inv(uid), prof: profOut(uid) });
      });
      /* o que você faz aparece para quem está por perto: ações, ocarina, fogueira, rastro e lanterna */
      const ACT = {
        gather: (d, r) => { const n = world.node(d?.id); return n ? { a: r.partial ? 'hit' : 'gather', n: n.type, x: n.x, y: n.y } : null; }, 'foe:hit': (d, r) => ({ a: 'attack', fid: Math.floor(d?.id), tool: String(d?.tool || ''), dead: !!r.dead }),
        'farm:plant': d => ({ a: 'plant', bed: Math.floor(d?.bed) }), 'farm:water': d => ({ a: 'water', bed: Math.floor(d?.bed) }), 'farm:harvest': d => ({ a: 'harvest', bed: Math.floor(d?.bed) }),
        eat: d => ({ a: 'eat', item: String(d?.item || '') }), craft: d => ({ a: 'craft', at: W.RECIPES.find(x => x.id === d?.id)?.at || 'bancada' }), chest: () => ({ a: 'chest' }),
        'egg:open': d => ({ a: 'egg', r: String(d?.r || '') }), 'animal:act': (d, r) => ({ a: 'animal', fid: Math.floor(d?.id), tamed: !!r.tamed }), 'job:do': () => ({ a: 'job' }), 'job:deliver': () => ({ a: 'job' }),
        'shop:buy': () => ({ a: 'shop' }), 'shop:sell': () => ({ a: 'shop' }), order: () => ({ a: 'order' }),
      };
      socket.use((packet, next) => {
        const ev = packet[0], last = packet[packet.length - 1], m = ACT[ev], isPet = ev === 'pet:equip' || ev === 'pet:unequip' || ev === 'pet:fuse';
        if (typeof last === 'function' && (m || isPet)) {
          const req = packet[1];
          packet[packet.length - 1] = res => { try { if (res && res.ok && !res.lost) { if (isPet) pushSt(uid); else { const e = m(req, res); if (e) socket.to(chName).emit('p:act', { ...e, id: uid }); } } } catch { /* sem efeito para os outros */ } last(res); };
        }
        next();
      });
      socket.on('fx', d => {
        if (!rate('fx', 14)) return; const k = String(d?.k || '');
        if (k === 'st') { P.st = { trail: TRAIL_OK.has(String(d?.trail || '')) ? String(d.trail || '') : '', lantern: d?.lantern ? 1 : 0 }; ns.to(chName).emit('p:st', stOut(P)); }
        else if (k === 'fire') { const now = clock(); if (now - (P.fireAt || 0) < 5000) return; P.fireAt = now; const x = num(d?.x), y = num(d?.y); if (x == null || y == null || Math.hypot(x - P.x, y - P.y) > 60) return; fires.set(uid, { ch: chName, x: Math.round(x), y: Math.round(y), until: now + FIRE_MS }); socket.to(chName).emit('p:fire', { id: uid, x: Math.round(x), y: Math.round(y), left: FIRE_MS / 1000 }); }
        else if (k === 'note') { const i = Math.floor(d?.i); if (i >= 0 && i <= 7) socket.to(chName).emit('p:note', { id: uid, i, x: Math.round(P.x), y: Math.round(P.y) }); }
        else if (k === 'photo') socket.to(chName).emit('p:act', { id: uid, a: 'photo' });
      });
      /* D4: missões e evento (contam sozinhos a partir das respostas das ações) */
      const TRACK = new Set(['gather', 'drink', 'eat', 'craft', 'order', 'shop:sell', 'fish:end', 'bottle:throw', 'wall:post']);
      socket.use((packet, next) => {
        const ev = packet[0], last = packet[packet.length - 1];
        if (typeof last === 'function' && TRACK.has(ev)) {
          const req = packet[1];
          packet[packet.length - 1] = res => {
            try {
              if (res && res.ok && !res.lost) {
                const bumps = []; let pts = 0, kind = null;
                if (ev === 'gather') { if (res.partial) { last(res); return; } bumps.push('gather'); kind = 'gather'; pts = 1; }
                else if (ev === 'drink') bumps.push('drink'); else if (ev === 'eat') bumps.push('eat'); else if (ev === 'order') bumps.push('order'); else if (ev === 'shop:sell') bumps.push('sell');
                else if (ev === 'craft') { const rc = W.RECIPES.find(r => r.id === req?.id); bumps.push(rc?.at === 'fogao' ? 'cook' : 'make'); if (rc?.at === 'fogao') { kind = 'cook'; pts = W.eventPoints('cook', { item: Object.keys(rc.give)[0] }); } }
                else if (ev === 'fish:end') { bumps.push('fish'); if (res.perfect) bumps.push('perfect'); kind = 'fish'; pts = W.eventPoints('fish', { fish: res.fish, perfect: res.perfect }); }
                else if (ev === 'bottle:throw') bumps.push('bottle'); else if (ev === 'wall:post') bumps.push('wall');
                const done = []; for (const b of bumps) done.push(...questBump(uid, b));
                const evNow = W.eventOf(W.weekIdx(clock())); if (kind && kind === evNow.ev && pts > 0) eventAdd(uid, pts); else pts = 0;
                if (done.length || pts) res.q = { done, pts: pts || undefined };
              }
            } catch { /* missão não conta desta vez */ }
            last(res);
          };
        }
        next();
      });
      socket.on('quest:list', (d, ack) => safe(ack, { ok: true, ...questOut(uid), event: eventOut(uid) }));
      socket.on('quest:claim', (d, ack) => {
        if (!rate('qclaim', 3)) return safe(ack, { error: 'Calma!' });
        const d0 = day(), id = String(d?.id || ''); let bol = 0, items = {};
        if (id === '_bonus') {
          const o = questOut(uid); if (!o.bonus.ready) return safe(ack, { error: 'Complete as três missões do dia primeiro.' });
          bol = W.QUEST_BONUS.bol; items = { ...W.QUEST_BONUS.item }; db.prepare('INSERT INTO pingo_world_quest(user_id,day,id,n,claimed) VALUES(?,?,?,1,1) ON CONFLICT(user_id,day,id) DO UPDATE SET claimed=1').run(uid, d0, '_bonus');
        } else {
          const q = questRows(uid).find(x => x.id === id); if (!q) return safe(ack, { error: 'Missão não encontrada.' });
          if (q.claimed) return safe(ack, { error: 'Você já pegou esta recompensa.' }); if (q.n < q.goal) return safe(ack, { error: 'Esta missão ainda não está pronta.' });
          bol = q.bol; items = { ...(q.item || {}) }; db.prepare('UPDATE pingo_world_quest SET claimed=1 WHERE user_id=? AND day=? AND id=?').run(uid, d0, id);
        }
        tx(() => { addBolotas(uid, bol); give(uid, items); });
        safe(ack, { ok: true, got: items, bol, inv: inv(uid), prof: profOut(uid), ...questOut(uid), event: eventOut(uid) });
      });
      socket.on('event:claim', (d, ack) => {
        if (!rate('eclaim', 2)) return safe(ack, { error: 'Calma!' });
        const pw = W.weekIdx(clock()) - 1, r = rewardFor(pw, uid); if (!r) return safe(ack, { error: 'Você não tem recompensa do evento passado.' }); if (r.claimed) return safe(ack, { error: 'Você já pegou esta recompensa.' });
        tx(() => { db.prepare('UPDATE pingo_world_event SET claimed=1 WHERE week=? AND user_id=?').run(pw, uid); addBolotas(uid, r.bol); give(uid, r.items); });
        safe(ack, { ok: true, got: r.items, bol: r.bol, inv: inv(uid), prof: profOut(uid), event: eventOut(uid), ...questOut(uid) });
      });
      /* D2: mural da casa */
      const doorNear = hid => { const i = info(hid); if (!i || i.plot == null) return false; const s = W.doorStand(i.plot, i.level); return Math.hypot(P.x - s.x, P.y - s.y) <= 46; };
      socket.on('wall:list', (d, ack) => {
        const mineId = ownHouse(uid), hid = Number(d?.house) || mineId; if (!hid) return safe(ack, { error: 'Você ainda não tem uma casa.' });
        if (hid === mineId) return safe(ack, { ok: true, ...wallMine(hid) });
        if (!house.houseRow(hid)) return safe(ack, { error: 'Casa não encontrada.' });
        if (!api.canVisit(uid, hid)) return safe(ack, { ok: true, house: hid, closed: true, posts: [] });
        const posts = db.prepare('SELECT * FROM pingo_house_wall WHERE house_id=? AND hidden=0 ORDER BY at DESC, id DESC LIMIT 8').all(hid).map(r => ({ from: house.nameOf(r.author), text: r.text, at: r.at, gift: !!r.gift }));
        const done = !!db.prepare('SELECT 1 FROM pingo_house_wall WHERE house_id=? AND author=? AND at>?').get(hid, uid, clock() - 864e5);
        safe(ack, { ok: true, house: hid, posts, canPost: doorNear(hid) && !done, posted: done });
      });
      socket.on('wall:post', (d, ack) => {
        if (!rate('wall', 2)) return safe(ack, { error: 'Calma!' });
        const hid = Number(d?.house), mineId = ownHouse(uid); if (!hid || !house.houseRow(hid)) return safe(ack, { error: 'Casa não encontrada.' });
        if (hid === mineId) return safe(ack, { error: 'Os recados são para os visitantes deixarem na sua casa.' });
        if (!api.canVisit(uid, hid)) return safe(ack, { error: 'Esta casa não recebe recados seus.' });
        if (!doorNear(hid)) return safe(ack, { error: 'Chegue perto da porta da casa.' });
        const text = W.cleanBottleText(d?.text); if (!text) return safe(ack, { error: 'Escreva um recado de 2 a 140 letras, sem links.' });
        if (db.prepare('SELECT 1 FROM pingo_house_wall WHERE house_id=? AND author=? AND at>?').get(hid, uid, clock() - 864e5)) return safe(ack, { error: 'Você já deixou um recado aqui hoje. Volte amanhã!' });
        if (db.prepare('SELECT COUNT(*) n FROM pingo_house_wall WHERE author=? AND at>?').get(uid, clock() - 864e5).n >= 10) return safe(ack, { error: 'Você já deixou muitos recados hoje.' });
        let gift = null; if (d?.gift) { gift = String(d.gift); if (!W.ITEMS[gift]) return safe(ack, { error: 'Presente inválido.' }); }
        try { tx(() => { if (gift) take(uid, { [gift]: 1 }); db.prepare('INSERT INTO pingo_house_wall(house_id,author,text,gift,at) VALUES(?,?,?,?,?)').run(hid, uid, text, gift, clock()); }); } catch (e) { return safe(ack, { error: e.message }); }
        const own = house.houseRow(hid)?.owner_id; if (own) notifyUser(own, 'wall:new', { n: wallUnseen(hid), from: house.nameOf(uid), gift: gift ? W.ITEMS[gift][0] : null });
        safe(ack, { ok: true, inv: inv(uid) });
      });
      socket.on('wall:claim', (d, ack) => {
        let hid; try { hid = ownerOnly(uid); } catch (e) { return safe(ack, { error: e.message }); }
        const rows = db.prepare('SELECT * FROM pingo_house_wall WHERE house_id=? AND gift IS NOT NULL AND claimed=0').all(hid), got = {};
        for (const r of rows) got[r.gift] = (got[r.gift] || 0) + 1;
        tx(() => { give(uid, got); db.prepare('UPDATE pingo_house_wall SET claimed=1 WHERE house_id=? AND gift IS NOT NULL AND claimed=0').run(hid); });
        safe(ack, { ok: true, got, inv: inv(uid), ...wallMine(hid) });
      });
      socket.on('wall:del', (d, ack) => {
        let hid; try { hid = ownerOnly(uid); } catch (e) { return safe(ack, { error: e.message }); }
        const r = db.prepare('SELECT * FROM pingo_house_wall WHERE id=? AND house_id=?').get(Number(d?.id), hid); if (!r) return safe(ack, { error: 'Recado não encontrado.' });
        tx(() => { if (r.gift && !r.claimed) give(uid, { [r.gift]: 1 }); db.prepare('UPDATE pingo_house_wall SET hidden=1, claimed=1 WHERE id=?').run(r.id); });
        safe(ack, { ok: true, inv: inv(uid), ...wallMine(hid) });
      });
      socket.on('wall:seen', (d, ack) => { const hid = ownHouse(uid); if (hid) db.prepare('UPDATE pingo_house_wall SET seen=1 WHERE house_id=?').run(hid); safe(ack, { ok: true }); });
      /* D1: garrafas */
      socket.on('bottle:list', (d, ack) => safe(ack, { ok: true, ...bottleLists(uid) }));
      socket.on('bottle:seen', (d, ack) => { db.prepare('UPDATE pingo_world_bottle SET reply_seen=1 WHERE author=?').run(uid); safe(ack, { ok: true }); });
      socket.on('bottle:throw', (d, ack) => {
        if (!rate('bottle', 2)) return safe(ack, { error: 'Calma!' });
        const n = world.node(d?.id); if (!n || n.type !== 'pesca' || !near(n.x, n.y)) return safe(ack, { error: 'Chegue perto da água para jogar a garrafa.' });
        const text = W.cleanBottleText(d?.text); if (!text) return safe(ack, { error: 'Escreva um recado de 2 a 140 letras, sem links.' });
        if (bottleThrows(uid) >= W.BOTTLE.DAILY) return safe(ack, { error: `Você já jogou ${W.BOTTLE.DAILY} garrafas nas últimas 24 horas.` });
        try { tx(() => { take(uid, { garrafa: 1 }); db.prepare('INSERT INTO pingo_world_bottle(author,text,region,at) VALUES(?,?,?,?)').run(uid, text, W.regionIdx(n.x, n.y), clock()); }); } catch (e) { return safe(ack, { error: e.message }); }
        safe(ack, { ok: true, inv: inv(uid), ...bottleLists(uid) });
      });
      socket.on('bottle:reply', (d, ack) => {
        if (!rate('bottler', 2)) return safe(ack, { error: 'Calma!' });
        const r = db.prepare('SELECT * FROM pingo_world_bottle WHERE id=? AND found_by=? AND hidden=0').get(Number(d?.id), uid);
        if (!r || !r.author) return safe(ack, { error: 'Esta garrafa não aceita resposta.' });
        if (r.reply) return safe(ack, { error: 'Você já respondeu esta garrafa.' });
        const text = W.cleanBottleText(d?.text); if (!text) return safe(ack, { error: 'Escreva uma resposta de 2 a 140 letras, sem links.' });
        db.prepare('UPDATE pingo_world_bottle SET reply=?, reply_at=?, reply_seen=0 WHERE id=?').run(text, clock(), r.id);
        for (const s of ns.sockets.values()) if (s.userId === r.author) s.emit('bottle:reply', { n: 1, from: house.nameOf(uid) });
        safe(ack, { ok: true, ...bottleLists(uid) });
      });
      socket.on('bottle:drop', (d, ack) => { db.prepare('UPDATE pingo_world_bottle SET hidden=1 WHERE id=? AND found_by=?').run(Number(d?.id), uid); safe(ack, { ok: true, ...bottleLists(uid) }); });
      socket.on('bottle:report', (d, ack) => { db.prepare('UPDATE pingo_world_bottle SET hidden=1, reported=1 WHERE id=? AND found_by=? AND author IS NOT NULL').run(Number(d?.id), uid); safe(ack, { ok: true, ...bottleLists(uid) }); });
      socket.on('disconnect', () => {
        tradeAbort(uid, 'saiu');
        clearTimeout(P.fish?.timer); if (P.fish) socket.to(chName).emit('p:fish', { id: uid, state: 'end' }); try { saveProf(uid, loadProf(uid)); } catch { /* usuário removido */ } if (![...ns.sockets.values()].some(o => o !== socket && o.userId === uid)) online.delete(uid); ch.delete(uid); if (!ch.size && chName !== 'm1') channels.delete(chName);
        try { db.prepare('INSERT INTO pingo_world_pos(user_id,x,y) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET x=excluded.x, y=excluded.y').run(uid, P.x, P.y); } catch { /* usuário removido */ }
        socket.to(chName).emit('p:leave', { id: uid });
      });
    });
    channels.set('m1', new Map());
    return { close() { ns.removeAllListeners(); channels.clear(); api.onHouses = () => {}; } };
  };
  return api;
}
module.exports = { createPingoWorld, loadWorld };
