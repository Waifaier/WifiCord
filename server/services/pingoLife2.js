'use strict';
// Pingo Life 2 — cuidado, loja, missões, níveis, conquistas e Sala de Jogos.
//
// O servidor é a autoridade: preço, saldo, nível, recompensa e pontuação das
// partidas (repetidas aqui a partir do seed e do registro de entradas).
// As tabelas antigas (pingo_life_state, pingo_life_food, pingo_wallet,
// pingo_owned, pingo_room, pingo_economy_*) continuam sendo usadas; só se
// acrescentam tabelas novas (pingo2_*). Nada é apagado nem renomeado.

const crypto = require('node:crypto');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createPingoLife } = require('./pingoLife');
const { createPingoLifeEconomy } = require('./pingoLifeEconomy');
const { CODES, hashCode } = require('./pingoCodes');

const SHARED = path.join(__dirname, '..', '..', 'client', 'pingo-life2', 'shared');
const load = name => import(pathToFileURL(path.join(SHARED, name)).href);

const EXCHANGE = { rate: 10, dailyCap: 150 }; // 1 moeda do Pingo = 10 pontos do WifiCord; até 150 moedas por dia
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const clamp = (n, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
const plain = value => JSON.parse(JSON.stringify(value));

function createPingoLife2(db, clock = Date.now, random = () => crypto.randomInt(1, 2 ** 31 - 1)) {
  // Garante o esquema antigo (idempotente) antes de acrescentar o novo.
  createPingoLife(db, clock);
  createPingoLifeEconomy(db, clock);
  db.exec(`
    CREATE TABLE IF NOT EXISTS pingo2_profile(
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      xp INTEGER NOT NULL DEFAULT 0, streak INTEGER NOT NULL DEFAULT 0, best_streak INTEGER NOT NULL DEFAULT 0,
      last_day INTEGER NOT NULL DEFAULT -1, daily_day INTEGER NOT NULL DEFAULT -1,
      last_pet_at INTEGER NOT NULL DEFAULT 0, sleep_at INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS pingo2_counters(
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, key TEXT NOT NULL, value INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(user_id, key));
    CREATE TABLE IF NOT EXISTS pingo2_quest_claims(
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, day INTEGER NOT NULL, quest_id TEXT NOT NULL,
      PRIMARY KEY(user_id, day, quest_id));
    CREATE TABLE IF NOT EXISTS pingo2_achievements(
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, id TEXT NOT NULL, at INTEGER NOT NULL,
      PRIMARY KEY(user_id, id));
    CREATE TABLE IF NOT EXISTS pingo2_room(
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, slot TEXT NOT NULL, item_id TEXT NOT NULL,
      PRIMARY KEY(user_id, slot));
    CREATE TABLE IF NOT EXISTS pingo2_events(
      id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      at INTEGER NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS pingo2_events_user ON pingo2_events(user_id, id);
    CREATE TABLE IF NOT EXISTS pingo2_runs(
      id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, game TEXT NOT NULL,
      seed INTEGER NOT NULL, started_at INTEGER NOT NULL, finished_at INTEGER, status TEXT NOT NULL DEFAULT 'open',
      score INTEGER, reward INTEGER, result TEXT);
    CREATE INDEX IF NOT EXISTS pingo2_runs_user ON pingo2_runs(user_id, started_at);
    CREATE TABLE IF NOT EXISTS pingo2_secrets(
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, code_id TEXT NOT NULL, at INTEGER NOT NULL,
      PRIMARY KEY(user_id, code_id));`);

  let content = null, sims = null;
  const ready = Promise.all([load('content.mjs'), load('sims.mjs')]).then(([c, s]) => { content = c; sims = s; });

  const q = {
    state: db.prepare('SELECT * FROM pingo_life_state WHERE user_id=?'),
    profile: db.prepare('SELECT * FROM pingo2_profile WHERE user_id=?'),
    counter: db.prepare('SELECT value FROM pingo2_counters WHERE user_id=? AND key=?'),
  };

  /* ─────────── contadores, eventos, carteira ─────────── */
  const getCounter = (user, key) => q.counter.get(user, key)?.value || 0;
  const bump = (user, key, n = 1) => db.prepare(
    'INSERT INTO pingo2_counters(user_id,key,value) VALUES(?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET value=value+excluded.value').run(user, key, n);
  const setMax = (user, key, n) => db.prepare(
    'INSERT INTO pingo2_counters(user_id,key,value) VALUES(?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET value=MAX(value,excluded.value)').run(user, key, n);
  const dayKey = (day, key) => `d:${day}:${key}`;

  function event(user, kind, text) {
    const now = clock();
    db.prepare('INSERT INTO pingo2_events(user_id,at,kind,text) VALUES(?,?,?,?)').run(user, now, kind, text);
    db.prepare('DELETE FROM pingo2_events WHERE user_id=? AND id NOT IN (SELECT id FROM pingo2_events WHERE user_id=? ORDER BY id DESC LIMIT 60)').run(user, user);
  }
  function initWallet(user) {
    db.prepare('INSERT OR IGNORE INTO pingo_wallet(user_id) VALUES(?)').run(user);
    db.prepare('INSERT OR IGNORE INTO pingo_room(user_id) VALUES(?)').run(user);
  }
  const balanceOf = user => db.prepare('SELECT balance FROM pingo_wallet WHERE user_id=?').get(user).balance;
  // Crédito único por (usuário, tipo, referência): repetir a mesma referência não paga de novo.
  function credit(user, kind, reference, amount) {
    if (amount <= 0) return 0;
    const r = db.prepare('INSERT OR IGNORE INTO pingo_economy_ledger(user_id,kind,reference,amount,created_at) VALUES(?,?,?,?,?)').run(user, kind, String(reference), amount, clock());
    if (!r.changes) return 0;
    db.prepare('UPDATE pingo_wallet SET balance=balance+? WHERE user_id=?').run(amount, user);
    return amount;
  }

  /* ─────────── perfil, XP e níveis ─────────── */
  function ensure(user) {
    const now = clock();
    initWallet(user);
    db.prepare('INSERT OR IGNORE INTO pingo_life_state(user_id,updated_at) VALUES(?,?)').run(user, now);
    for (const f of ['biscoito', 'morango', 'torrada']) db.prepare('INSERT OR IGNORE INTO pingo_life_food(user_id,food,quantity) VALUES(?,?,5)').run(user, f);
    if (!q.profile.get(user)) {
      db.prepare('INSERT INTO pingo2_profile(user_id,created_at) VALUES(?,?)').run(user, now);
      // Migra o que já estava decorando o quarto.
      const old = db.prepare('SELECT plant,rug FROM pingo_room WHERE user_id=?').get(user) || {};
      for (const slot of ['plant', 'rug']) {
        const id = old[slot];
        if (id && content.CATALOG[id]?.slot === slot) db.prepare('INSERT OR IGNORE INTO pingo2_room(user_id,slot,item_id) VALUES(?,?,?)').run(user, slot, id);
      }
      event(user, 'welcome', 'O Pingo se mudou para a casa nova!');
    }
    return q.profile.get(user);
  }
  const levelOf = xp => content.levelFromXp(xp);
  function grantXp(user, amount, { care = false } = {}) {
    if (amount <= 0) return { xp: 0, levelUp: null };
    const day = content.dayIndex(clock());
    if (care) {
      const used = getCounter(user, dayKey(day, 'xpcare'));
      amount = Math.max(0, Math.min(amount, content.CARE.xpDailyCap - used));
      if (amount === 0) return { xp: 0, levelUp: null };
      bump(user, dayKey(day, 'xpcare'), amount);
    }
    const before = levelOf(q.profile.get(user).xp).level;
    db.prepare('UPDATE pingo2_profile SET xp=xp+? WHERE user_id=?').run(amount, user);
    const after = levelOf(q.profile.get(user).xp).level;
    let coins = 0;
    for (let l = before + 1; l <= after; l++) {
      coins += credit(user, 'level', l, 4);
      event(user, 'level', `Subi para o nível ${l}!`);
    }
    return { xp: amount, levelUp: after > before ? after : null, levelCoins: coins };
  }

  /* ─────────── necessidades ─────────── */
  function advance(s, now) {
    const hours = clamp((now - s.updated_at) / 3600000, 0, 24);
    // Ficar fora nunca derruba uma necessidade abaixo de 10: voltar não pode ser um castigo.
    const dec = (v, rate) => (v <= 10 ? v : Math.max(10, v - hours * rate));
    s.hunger = dec(s.hunger, 2.0);
    s.hygiene = dec(s.hygiene, 1.2);
    s.happiness = dec(s.happiness, 1.0);
    s.affection = dec(s.affection, 0.8);
    s.energy = s.sleeping ? clamp(s.energy + hours * 8) : dec(s.energy, 1.0);
    s.updated_at = Math.max(now, s.updated_at);
    return s;
  }
  const liveState = (user, now) => advance({ ...q.state.get(user) }, now);
  function saveState(s) {
    db.prepare('UPDATE pingo_life_state SET hunger=?,energy=?,hygiene=?,happiness=?,affection=?,sleeping=?,updated_at=? WHERE user_id=?')
      .run(s.hunger, s.energy, s.hygiene, s.happiness, s.affection, s.sleeping, s.updated_at, s.user_id);
  }
  const foodStock = user => Object.fromEntries(db.prepare('SELECT food,quantity FROM pingo_life_food WHERE user_id=?').all(user).map(r => [r.food, r.quantity]));

  /* ─────────── missões ─────────── */
  function hash(a, b) { let h = (a * 73856093) ^ (b * 19349663); h = Math.imul(h ^ (h >>> 13), 0x5bd1e995); return (h ^ (h >>> 15)) >>> 0; }
  function questsFor(user, day) {
    const rng = sims.mulberry32(hash(user, day));
    const pool = [...content.QUESTS], picked = [];
    while (picked.length < 3) picked.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    return picked;
  }
  function questView(user, day) {
    const claimed = new Set(db.prepare('SELECT quest_id FROM pingo2_quest_claims WHERE user_id=? AND day=?').all(user, day).map(r => r.quest_id));
    const list = questsFor(user, day).map(qs => {
      const progress = Math.min(qs.target, getCounter(user, dayKey(day, qs.key)));
      return { id: qs.id, text: qs.text, target: qs.target, progress, coins: qs.coins, xp: qs.xp, claimed: claimed.has(qs.id), ready: progress >= qs.target && !claimed.has(qs.id) };
    });
    const all = list.every(x => x.claimed);
    return { list, bonus: { coins: content.QUEST_BONUS.coins, xp: content.QUEST_BONUS.xp, claimed: claimed.has('_bonus'), ready: all && !claimed.has('_bonus') } };
  }

  /* ─────────── conquistas ─────────── */
  function progressFor(user, key, profile) {
    switch (key) {
      case 'level': return levelOf(profile.xp).level;
      case 'streak': return profile.best_streak;
      case 'items': return getCounter(user, 'buy');
      case 'owned': return db.prepare('SELECT COUNT(*) n FROM pingo_owned WHERE user_id=?').get(user).n;
      default: return getCounter(user, key);
    }
  }
  function evaluate(user) {
    const profile = q.profile.get(user), got = [];
    for (const a of content.ACHIEVEMENTS) {
      if (progressFor(user, a.key, profile) < a.target) continue;
      const r = db.prepare('INSERT OR IGNORE INTO pingo2_achievements(user_id,id,at) VALUES(?,?,?)').run(user, a.id, clock());
      if (!r.changes) continue;
      credit(user, 'ach', a.id, a.coins);
      event(user, 'achievement', `Conquista: ${a.text}! (+${a.coins} moedas)`);
      got.push({ id: a.id, text: a.text, coins: a.coins });
    }
    return got;
  }

  /* ─────────── visão da casa ─────────── */
  function roomOf(user) {
    const set = Object.fromEntries(db.prepare('SELECT slot,item_id FROM pingo2_room WHERE user_id=?').all(user).map(r => [r.slot, r.item_id]));
    const room = {}, wear = {}, look = {};
    for (const slot of content.SLOTS.room) room[slot] = set[slot] ?? content.DEFAULTS[slot] ?? null;
    for (const slot of content.SLOTS.wear) wear[slot] = set[slot] ?? null;
    for (const slot of content.SLOTS.body) look[slot] = set[slot] ?? content.DEFAULTS[slot];
    // Um item que deixou de ser válido nunca quebra a casa.
    for (const slot of Object.keys(room)) if (room[slot] && !content.CATALOG[room[slot]]) room[slot] = content.DEFAULTS[slot] ?? null;
    for (const slot of Object.keys(wear)) if (wear[slot] && !content.CATALOG[wear[slot]]) wear[slot] = null;
    for (const slot of Object.keys(look)) if (!content.CATALOG[look[slot]]) look[slot] = content.DEFAULTS[slot];
    const custom = content.HEX_RE.test(set.custom || '') ? set.custom.toLowerCase() : content.CUSTOM_DEFAULT;
    const name = typeof set.name === 'string' && content.NAME_RE.test(set.name) ? set.name : 'Pingo';
    return { room, wear, skin: look.skin, look, custom, name };
  }
  function ownedOf(user) { return db.prepare('SELECT item_id FROM pingo_owned WHERE user_id=? ORDER BY item_id').all(user).map(r => r.item_id); }

  // Pontos do WifiCord ficam na tabela users (a mesma usada pelas mensagens e pela loja do WifiCord).
  function wifiPoints(user) { try { const r = db.prepare('SELECT points FROM users WHERE id=? AND is_deleted=0').get(user); return r ? Number(r.points) : null; } catch { return null; } }
  // Só a conta administradora "waifaier" pode repetir códigos e refazer o segredo.
  function isOwner(user) { try { const r = db.prepare('SELECT username, role FROM users WHERE id=? AND is_deleted=0').get(user); return !!r && r.role === 'admin' && String(r.username).toLowerCase() === 'waifaier'; } catch { return false; } }
  function exchangeView(user, now) {
    const day = content.dayIndex(now);
    const used = -db.prepare("SELECT COALESCE(SUM(amount),0) n FROM pingo_economy_ledger WHERE user_id=? AND kind='exchange' AND created_at>=? AND created_at<?").get(user, day * 86400000 + 3 * 3600000, (day + 1) * 86400000 + 3 * 3600000).n;
    const points = wifiPoints(user);
    return { available: points !== null, rate: EXCHANGE.rate, cap: EXCHANGE.dailyCap, left: Math.max(0, EXCHANGE.dailyCap - used), points };
  }
  const hasSecret = (user, id) => !!db.prepare('SELECT 1 FROM pingo2_secrets WHERE user_id=? AND code_id=?').get(user, id);
  function home(user, fx) {
    const now = clock(), profile = q.profile.get(user), day = content.dayIndex(now);
    const s = liveState(user, now), lv = levelOf(profile.xp), qv = questView(user, day);
    const ach = new Set(db.prepare('SELECT id FROM pingo2_achievements WHERE user_id=?').all(user).map(r => r.id));
    const gameToday = db.prepare("SELECT COALESCE(SUM(amount),0) n FROM pingo_economy_ledger WHERE user_id=? AND kind='game2' AND created_at>=? AND created_at<?")
      .get(user, (day * 86400000) + 3 * 3600000, ((day + 1) * 86400000) + 3 * 3600000).n;
    const best = {};
    for (const g of Object.keys(content.GAMES)) best[g] = getCounter(user, `best:${g}`);
    const streakNow = profile.last_day === day || profile.last_day === day - 1 ? profile.streak : 0;
    const dailyReady = profile.daily_day !== day;
    return {
      serverTime: now,
      state: { hunger: s.hunger, energy: s.energy, hygiene: s.hygiene, happiness: s.happiness, affection: s.affection, sleeping: !!s.sleeping, mood: content.moodOf({ ...s, sleeping: !!s.sleeping }) },
      food: foodStock(user),
      balance: balanceOf(user),
      owned: ownedOf(user),
      ...roomOf(user),
      profile: { xp: profile.xp, level: lv.level, into: lv.into, need: lv.need, streak: streakNow, bestStreak: profile.best_streak,
        dailyReady, dailyCoins: 2 + Math.min(streakNow, 7) },
      quests: qv.list, questBonus: qv.bonus,
      achievements: content.ACHIEVEMENTS.map(a => ({ id: a.id, text: a.text, hint: a.hint, coins: a.coins, target: a.target,
        progress: Math.min(a.target, progressFor(user, a.key, profile)), done: ach.has(a.id) })),
      events: db.prepare('SELECT at,kind,text FROM pingo2_events WHERE user_id=? ORDER BY id DESC LIMIT 30').all(user),
      games: { best, coinsToday: gameToday, coinCap: content.DAILY_GAME_COIN_CAP },
      exchange: exchangeView(user, now),
      secrets: { pingotita: hasSecret(user, 'unlock:pingotita'), done: hasSecret(user, 'done:pingotita'), owner: isOwner(user) },
      fx: fx || null,
    };
  }

  // Abre a casa: cria o perfil e registra a visita do dia (sequência de dias).
  const open = db.transaction(user => {
    const profile = ensure(user), now = clock(), day = content.dayIndex(now);
    if (profile.last_day !== day) {
      const streak = profile.last_day === day - 1 ? profile.streak + 1 : 1;
      db.prepare('UPDATE pingo2_profile SET last_day=?,streak=?,best_streak=MAX(best_streak,?) WHERE user_id=?').run(day, streak, streak, user);
    }
    const s = liveState(user, now);
    saveState(s);
    evaluate(user);
    return plain(home(user));
  });

  /* ─────────── operações idempotentes ─────────── */
  function idem(opId, kind, user, fn) {
    if (typeof opId !== 'string' || !UUID.test(opId)) throw fail('Identificador inválido.');
    const row = db.prepare('SELECT kind,result FROM pingo_economy_ops WHERE user_id=? AND op_id=?').get(user, opId);
    if (row) {
      if (row.kind !== kind) throw fail('Identificador já utilizado.', 409);
      return JSON.parse(row.result);
    }
    const text = JSON.stringify(fn());
    db.prepare('INSERT INTO pingo_economy_ops(user_id,op_id,kind,result) VALUES(?,?,?,?)').run(user, opId, kind, text);
    return JSON.parse(text); // a primeira resposta é idêntica às repetições
  }
  const unlocked = (user, id) => !!db.prepare('SELECT 1 FROM pingo_owned WHERE user_id=? AND item_id=?').get(user, id) || !!content.CATALOG[id]?.free;

  /* Cuidados */
  const care = db.transaction((user, kind, opId, foodId) => {
    if (!['feed', 'wash', 'pet', 'play', 'sleep', 'wake', 'aid'].includes(kind)) throw fail('Ação inválida.');
    return idem(opId, `care:${kind}${foodId ? ':' + foodId : ''}`, user, () => {
      const profile = ensure(user), now = clock(), day = content.dayIndex(now), C = content.CARE;
      const s = liveState(user, now), before = { ...s }, fx = { gains: {}, xp: 0, levelUp: null, coins: 0, ach: [] };
      if (s.sleeping && !['wake', 'sleep'].includes(kind)) throw fail('O Pingo está dormindo.', 409);
      let xp = 0;
      if (kind === 'feed') {
        const food = content.FOODS[foodId];
        if (!food) throw fail('Alimento inválido.');
        if (levelOf(profile.xp).level < food.minLevel) throw fail('Este lanche ainda não foi liberado.', 403);
        if (s.hunger >= 95 && !(food.energy > 0 && s.energy < 90)) throw fail(food.drink ? 'O Pingo não quer beber agora.' : 'O Pingo está sem fome agora.', 409);
        const used = db.prepare('UPDATE pingo_life_food SET quantity=quantity-1 WHERE user_id=? AND food=? AND quantity>0').run(user, food.id);
        if (!used.changes) throw fail('Este lanche acabou. Compre mais na loja.', 409);
        s.hunger = clamp(s.hunger + food.hunger); s.happiness = clamp(s.happiness + food.happy); if (food.energy) s.energy = clamp(s.energy + food.energy);
        xp = 4; bump(user, 'feed'); bump(user, dayKey(day, 'feed'));
      } else if (kind === 'wash') {
        if (s.hygiene >= 95) throw fail('O Pingo já está limpinho.', 409);
        s.hygiene = clamp(s.hygiene + C.wash.hygiene); xp = C.wash.xp; bump(user, 'wash'); bump(user, dayKey(day, 'wash'));
      } else if (kind === 'pet') {
        const full = now - profile.last_pet_at >= C.petCooldownMs, g = full ? C.petFull : C.petSoft;
        s.affection = clamp(s.affection + g.affection); s.happiness = clamp(s.happiness + g.happiness); xp = g.xp;
        if (full) db.prepare('UPDATE pingo2_profile SET last_pet_at=? WHERE user_id=?').run(now, user);
        bump(user, 'pet'); bump(user, dayKey(day, 'pet'));
      } else if (kind === 'play') {
        if (s.energy < C.play.minEnergy) throw fail('O Pingo está cansado demais para brincar.', 409);
        s.happiness = clamp(s.happiness + C.play.happiness); s.energy = clamp(s.energy + C.play.energy); s.hunger = clamp(s.hunger + C.play.hunger);
        xp = C.play.xp; bump(user, 'play'); bump(user, dayKey(day, 'play'));
      } else if (kind === 'sleep') {
        if (!s.sleeping) { s.sleeping = 1; db.prepare('UPDATE pingo2_profile SET sleep_at=? WHERE user_id=?').run(now, user); }
      } else if (kind === 'wake') {
        if (s.sleeping) {
          s.sleeping = 0;
          if (now - profile.sleep_at >= C.wakeMinSleepMs) { xp = C.wakeXp; bump(user, 'sleeps'); event(user, 'sleep', 'Dormi bem e acordei cheio de energia.'); }
        }
      } else if (kind === 'aid') {
        const stock = foodStock(user), total = Object.values(stock).reduce((a, b) => a + b, 0);
        if (total > 0 || balanceOf(user) >= 1) throw fail('Você ainda tem como alimentar o Pingo.', 409);
        if (getCounter(user, dayKey(day, 'aid')) > 0) throw fail('O auxílio lanche de hoje já foi usado.', 409);
        bump(user, dayKey(day, 'aid'));
        db.prepare('UPDATE pingo_life_food SET quantity=quantity+2 WHERE user_id=? AND food=?').run(user, 'biscoito');
        event(user, 'aid', 'Recebi dois biscoitos de auxílio.');
      }
      saveState(s);
      for (const k of ['hunger', 'energy', 'hygiene', 'happiness', 'affection']) { const d = Math.round(s[k] - before[k]); if (d) fx.gains[k] = d; }
      const g = grantXp(user, xp, { care: kind !== 'wake' });
      fx.xp = g.xp; fx.levelUp = g.levelUp; fx.coins += g.levelCoins || 0;
      fx.ach = evaluate(user);
      return home(user, fx);
    });
  });

  /* Loja */
  const buy = db.transaction((user, opId, id, qty) => {
    return idem(opId, `buy:${id}:${qty ?? 1}`, user, () => {
      const profile = ensure(user), lv = levelOf(profile.xp).level, fx = { bought: id, qty: 1, xp: 0, levelUp: null, coins: 0, ach: [] };
      const food = content.FOODS[id];
      const item = content.CATALOG[id];
      if (!food && !item) throw fail('Item inválido.');
      let price, reference;
      if (food) {
        const n = qty === undefined ? 1 : qty;
        if (!Number.isInteger(n) || n < 1 || n > 10) throw fail('Quantidade inválida.');
        if (lv < food.minLevel) throw fail(`Libera no nível ${food.minLevel}.`, 403);
        const stock = foodStock(user)[id] || 0;
        if (stock + n > content.MAX_FOOD_STOCK) throw fail('A despensa está cheia.', 409);
        price = food.price * n; fx.qty = n; reference = `${opId}`;
      } else {
        if (item.secret) throw fail('Este item não está à venda.', 403);
        if (item.free) throw fail('Este item já é seu.', 409);
        if (lv < item.minLevel) throw fail(`Libera no nível ${item.minLevel}.`, 403);
        if (db.prepare('SELECT 1 FROM pingo_owned WHERE user_id=? AND item_id=?').get(user, id)) throw fail('Você já possui este item.', 409);
        price = item.price; reference = opId;
      }
      const paid = db.prepare('UPDATE pingo_wallet SET balance=balance-? WHERE user_id=? AND balance>=?').run(price, user, price);
      if (!paid.changes) throw fail('Moedas insuficientes.', 409);
      db.prepare('INSERT INTO pingo_economy_ledger(user_id,kind,reference,amount,created_at) VALUES(?,?,?,?,?)').run(user, 'purchase', reference, -price, clock());
      const day = content.dayIndex(clock());
      if (food) {
        db.prepare('INSERT INTO pingo_life_food(user_id,food,quantity) VALUES(?,?,?) ON CONFLICT(user_id,food) DO UPDATE SET quantity=quantity+excluded.quantity').run(user, id, fx.qty);
      } else {
        db.prepare('INSERT INTO pingo_owned(user_id,item_id) VALUES(?,?)').run(user, id);
        event(user, 'buy', `Ganhei: ${item.name}!`);
      }
      bump(user, 'buy'); bump(user, dayKey(day, 'buy'));
      const g = grantXp(user, 3);
      fx.xp = g.xp; fx.levelUp = g.levelUp; fx.coins += g.levelCoins || 0;
      fx.ach = evaluate(user);
      return home(user, fx);
    });
  });

  /* Decoração, roupas, aparência do corpo, cor livre e nome */
  const upsertSlot = (user, slot, value) => db.prepare('INSERT INTO pingo2_room(user_id,slot,item_id) VALUES(?,?,?) ON CONFLICT(user_id,slot) DO UPDATE SET item_id=excluded.item_id').run(user, slot, value);
  const equip = db.transaction((user, slot, id) => {
    const profile = ensure(user);
    if (typeof slot !== 'string' || !content.ALL_SLOTS.includes(slot)) throw fail('Espaço inválido.');
    if (id === null || id === undefined) {
      if (slot === 'skin') throw fail('O Pingo precisa de uma cor.');
      // "Nada" no slot: espaços com padrão voltam ao padrão; roupas ficam vazias.
      if (content.DEFAULTS[slot]) upsertSlot(user, slot, content.DEFAULTS[slot]);
      else db.prepare('DELETE FROM pingo2_room WHERE user_id=? AND slot=?').run(user, slot);
    } else {
      const item = typeof id === 'string' ? content.CATALOG[id] : null;
      if (!item || item.slot !== slot) throw fail('Item não serve neste espaço.', 403);
      if (!unlocked(user, id)) throw fail('Você ainda não tem este item.', 403);
      if (levelOf(profile.xp).level < item.minLevel) throw fail('Nível insuficiente.', 403);
      upsertSlot(user, slot, id);
    }
    return plain(home(user));
  });
  // Cor livre: qualquer #rrggbb, para quem comprou "Cor livre". Já deixa a cor equipada.
  const paint = db.transaction((user, hex) => {
    const profile = ensure(user);
    if (typeof hex !== 'string' || !content.HEX_RE.test(hex)) throw fail('Cor inválida.');
    const item = content.CATALOG['skin-personalizada'];
    if (!unlocked(user, item.id)) throw fail('Compre "Cor livre" na loja primeiro.', 403);
    if (levelOf(profile.xp).level < item.minLevel) throw fail('Nível insuficiente.', 403);
    upsertSlot(user, 'custom', hex.toLowerCase());
    upsertSlot(user, 'skin', item.id);
    return plain(home(user));
  });
  const rename = db.transaction((user, raw) => {
    ensure(user);
    const name = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
    if (!content.NAME_RE.test(name)) throw fail('O nome pode ter até 14 letras, números ou espaços.');
    upsertSlot(user, 'name', name);
    return plain(home(user));
  });

  /* Presente diário */
  const daily = db.transaction((user, opId) => idem(opId, 'daily', user, () => {
    const profile = ensure(user), day = content.dayIndex(clock());
    if (profile.daily_day === day) throw fail('O presente de hoje já foi aberto.', 409);
    const streak = profile.last_day === day ? profile.streak : 1;
    let coins = 2 + Math.min(streak, 7);
    coins += content.STREAK_REWARDS[streak] || 0;
    db.prepare('UPDATE pingo2_profile SET daily_day=? WHERE user_id=?').run(day, user);
    credit(user, 'daily', day, coins);
    event(user, 'daily', `Presente do dia: ${coins} moedas (sequência de ${streak}).`);
    const fx = { coins, xp: 0, levelUp: null, ach: [] };
    const g = grantXp(user, 5); fx.xp = g.xp; fx.levelUp = g.levelUp;
    fx.ach = evaluate(user);
    return home(user, fx);
  }));

  /* Missões */
  const claimQuest = db.transaction((user, opId, questId) => idem(opId, `quest:${questId}`, user, () => {
    ensure(user);
    const day = content.dayIndex(clock()), view = questView(user, day), fx = { coins: 0, xp: 0, levelUp: null, ach: [] };
    if (questId === '_bonus') {
      if (!view.bonus.ready) throw fail('Termine as três missões primeiro.', 409);
      db.prepare('INSERT INTO pingo2_quest_claims(user_id,day,quest_id) VALUES(?,?,?)').run(user, day, '_bonus');
      fx.coins = credit(user, 'quest', `${day}:_bonus`, view.bonus.coins);
      const g = grantXp(user, view.bonus.xp); fx.xp = g.xp; fx.levelUp = g.levelUp;
      event(user, 'quest', 'Terminei todas as missões do dia!');
    } else {
      const m = view.list.find(x => x.id === questId);
      if (!m) throw fail('Missão inválida.');
      if (!m.ready) throw fail(m.claimed ? 'Esta missão já foi recebida.' : 'A missão ainda não foi concluída.', 409);
      db.prepare('INSERT INTO pingo2_quest_claims(user_id,day,quest_id) VALUES(?,?,?)').run(user, day, questId);
      fx.coins = credit(user, 'quest', `${day}:${questId}`, m.coins);
      const g = grantXp(user, m.xp); fx.xp = g.xp; fx.levelUp = g.levelUp;
    }
    fx.ach = evaluate(user);
    return home(user, fx);
  }));

  /* Sala de Jogos */
  const RUN_TTL = 20 * 60000;
  /* Códigos secretos e o segredo do duto */
  function redeem(user, opId, raw) {
    if (typeof opId !== 'string' || !UUID.test(opId)) throw fail('Identificador inválido.');
    if (typeof raw !== 'string' || raw.length < 1 || raw.length > 40) throw fail('Código inválido.', 404);
    ensure(user);
    const hourKey = `redeemfail:${Math.floor(clock() / 3600000)}`;
    const owner = isOwner(user);
    if (!owner && getCounter(user, hourKey) >= 8) throw fail('Muitas tentativas. Tente de novo mais tarde.', 429);
    const entry = CODES[hashCode(raw)];
    if (!entry) { if (!owner) bump(user, hourKey); throw fail('Código inválido.', 404); }
    return db.transaction(() => idem(opId, `redeem:${entry.id}`, user, () => {
      const mark = entry.reward.unlock ? `unlock:${entry.reward.unlock}` : entry.id;
      if (!owner && hasSecret(user, mark)) throw fail('Você já usou este código.', 409);
      db.prepare('INSERT OR REPLACE INTO pingo2_secrets(user_id,code_id,at) VALUES(?,?,?)').run(user, mark, clock());
      const gained = [];
      for (const id of entry.reward.items || []) {
        const item = content.CATALOG[id]; if (!item) continue;
        db.prepare('INSERT OR IGNORE INTO pingo_owned(user_id,item_id) VALUES(?,?)').run(user, id);
        gained.push({ id, name: item.name });
        event(user, 'secret', `Código secreto: ganhei ${item.name}!`);
      }
      const coins = credit(user, 'redeem', owner ? `${entry.id}:${opId}` : entry.id, entry.reward.coins || 0);
      if (coins) event(user, 'secret', `Código secreto: +${coins} moedas!`);
      if (entry.reward.unlock) event(user, 'secret', 'Algo novo apareceu no canto da tela…');
      const fx = { redeemed: true, gained, coins, unlock: entry.reward.unlock || null, xp: 0, levelUp: null, ach: evaluate(user) };
      return home(user, fx);
    }))();
  }
  /* Troca de moedas do Pingo Life por pontos do WifiCord (uma via, com taxa fixa e limite diário). */
  function exchange(user, opId, coins) {
    const n = Number(coins);
    if (!Number.isInteger(n) || n < 1 || n > EXCHANGE.dailyCap) throw fail(`Escolha de 1 a ${EXCHANGE.dailyCap} moedas.`);
    return db.transaction(() => idem(opId, 'exchange', user, () => {
      ensure(user);
      if (wifiPoints(user) === null) throw fail('A troca não está disponível para esta conta.', 403);
      const view = exchangeView(user, clock());
      if (n > view.left) throw fail(view.left ? `Hoje você ainda pode trocar ${view.left} moedas.` : 'Você já trocou o máximo de hoje. Volte amanhã.', 409);
      const paid = db.prepare('UPDATE pingo_wallet SET balance=balance-? WHERE user_id=? AND balance>=?').run(n, user, n);
      if (!paid.changes) throw fail('Moedas insuficientes.', 409);
      db.prepare('INSERT INTO pingo_economy_ledger(user_id,kind,reference,amount,created_at) VALUES(?,?,?,?,?)').run(user, 'exchange', opId, -n, clock());
      const gain = n * EXCHANGE.rate;
      const up = db.prepare('UPDATE users SET points=points+? WHERE id=? AND is_deleted=0').run(gain, user);
      if (!up.changes) throw fail('A troca não está disponível para esta conta.', 403);
      db.prepare('INSERT INTO point_events(user_id,amount,reason) VALUES (?,?,?)').run(user, gain, 'pingo-life:exchange:' + opId);
      event(user, 'exchange', `Troquei ${n} moedas por ${gain} pontos do WifiCord.`);
      return home(user, { exchanged: { coins: n, points: gain, total: wifiPoints(user) }, coins: 0, xp: 0, levelUp: null, ach: [] });
    }))();
  }
  function secretStart(user, id) {
    ensure(user);
    if (id !== 'pingotita' || !hasSecret(user, 'unlock:pingotita')) throw fail('Segredo ainda trancado.', 403);
    db.prepare("INSERT INTO pingo2_counters(user_id,key,value) VALUES(?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET value=excluded.value").run(user, 'secret:start:pingotita', clock());
    return { ok: true };
  }
  function secretComplete(user, opId, id) {
    return db.transaction(() => idem(opId, `secret:${id}`, user, () => {
      ensure(user);
      if (id !== 'pingotita' || !hasSecret(user, 'unlock:pingotita')) throw fail('Segredo ainda trancado.', 403);
      const started = getCounter(user, 'secret:start:pingotita'), now = clock();
      if (!started || now - started < 25000 || now - started > 30 * 60000) throw fail('O segredo ainda não terminou.', 409);
      const first = !hasSecret(user, 'done:pingotita');
      if (first) {
        db.prepare('INSERT INTO pingo2_secrets(user_id,code_id,at) VALUES(?,?,?)').run(user, 'done:pingotita', now);
        db.prepare('INSERT OR IGNORE INTO pingo_owned(user_id,item_id) VALUES(?,?)').run(user, 'x-skin-tita');
        event(user, 'secret', 'O Pingo Titã agora é seu.');
      }
      return home(user, { secretDone: true, gained: first ? [{ id: 'x-skin-tita', name: content.CATALOG['x-skin-tita'].name }] : [], coins: 0, xp: 0, levelUp: null, ach: first ? evaluate(user) : [] });
    }))();
  }

  const runStart = db.transaction((user, opId, game) => idem(opId, `run:${game}`, user, () => {
    ensure(user);
    if (!content.GAMES[game]) throw fail('Jogo inválido.');
    const now = clock();
    db.prepare("UPDATE pingo2_runs SET status='abandoned', finished_at=? WHERE user_id=? AND status='open'").run(now, user);
    const id = crypto.randomUUID(), seed = random();
    db.prepare('INSERT INTO pingo2_runs(id,user_id,game,seed,started_at) VALUES(?,?,?,?,?)').run(id, user, game, seed, now);
    return { runId: id, game, seed, startedAt: now };
  }));

  function finishRun(user, opId, runId, inputs) {
    const sim = sims.SIMS;
    return db.transaction(() => idem(opId, `finish:${runId}`, user, () => {
      if (typeof runId !== 'string' || !UUID.test(runId)) throw fail('Partida inválida.');
      const run = db.prepare('SELECT * FROM pingo2_runs WHERE id=? AND user_id=?').get(runId, user);
      if (!run) throw fail('Partida não encontrada.', 404);
      if (run.status === 'done') return { ...JSON.parse(run.result), repeated: true, home: home(user) };
      if (run.status !== 'open') throw fail('Esta partida foi encerrada.', 409);
      const now = clock(), elapsed = now - run.started_at;
      if (elapsed > RUN_TTL) { db.prepare("UPDATE pingo2_runs SET status='expired', finished_at=? WHERE id=?").run(now, runId); throw fail('A partida expirou.', 409); }
      if (!sims.validInputs(run.game, inputs)) throw fail('Registro da partida inválido.');
      const rep = sims.replay(run.game, run.seed, inputs);
      if (!rep.over) throw fail('Termine a partida antes de receber.', 409);
      const tps = sims[run.game.toUpperCase()]?.TPS || (run.game === 'rain' ? 30 : 60);
      // A partida simulada não pode ter durado mais do que o relógio permitiu.
      if (rep.summary.ticks / tps * 1000 > elapsed + 3000) throw fail('A partida terminou rápido demais.', 409);
      const day = content.dayIndex(now), summary = rep.summary, wanted = sim[run.game].reward(summary);
      const used = db.prepare("SELECT COALESCE(SUM(amount),0) n FROM pingo_economy_ledger WHERE user_id=? AND kind='game2' AND created_at>=? AND created_at<?")
        .get(user, day * 86400000 + 3 * 3600000, (day + 1) * 86400000 + 3 * 3600000).n;
      const coins = credit(user, 'game2', runId, Math.max(0, Math.min(wanted, content.DAILY_GAME_COIN_CAP - used)));
      db.prepare("UPDATE pingo2_runs SET status='done', finished_at=?, score=?, reward=?, result=? WHERE id=?").run(now, summary.score, coins, JSON.stringify({ game: run.game, summary, coins, wanted }), runId);
      bump(user, 'run'); bump(user, dayKey(day, 'run')); setMax(user, `best:${run.game}`, summary.score);
      const flag = key => { setMax(user, key, 1); setMax(user, dayKey(day, key), 1); };
      if (run.game === 'rhythm') { if (summary.accuracy >= 0.7) flag('rhythm70'); if (summary.accuracy >= 0.9) flag('rhythm90'); }
      if (run.game === 'rain') { if (summary.score >= 80) flag('rain80'); if (summary.score >= 150) flag('rain150'); }
      if (run.game === 'toca') { if (summary.score >= 50) flag('toca50'); if (summary.score >= 80) flag('toca80'); }
      if (run.game === 'eco') { if (summary.rounds >= 5) flag('eco5'); if (summary.rounds >= 8) flag('eco8'); }
      if (run.game === 'corrida') { if (summary.score >= 80) flag('corrida80'); if (summary.score >= 150) flag('corrida150'); }
      if (run.game === 'tower') { if (summary.score >= 60) flag('tower60'); if (summary.score >= 150) flag('tower150'); }
      const g = grantXp(user, 8 + coins * 2);
      const fx = { game: run.game, summary, coins, wanted, capped: wanted > coins, xp: g.xp, levelUp: g.levelUp, ach: evaluate(user) };
      event(user, 'game', `${content.GAMES[run.game].name}: ${summary.score} pontos${coins ? ` (+${coins} moedas)` : ''}.`);
      return { game: run.game, summary, coins, wanted, fx, home: home(user, fx) };
    }))();
  }
  const runFinish = (user, opId, runId, inputs) => finishRun(user, opId, runId, inputs);

  // Métodos públicos: assíncronos porque dependem do carregamento dos módulos ESM compartilhados.
  const wrap = fn => async (...args) => { await ready; return fn(...args); };
  return {
    ready,
    open: wrap(open),
    care: wrap(care),
    buy: wrap(buy),
    equip: wrap((user, slot, id) => equip(user, slot, id)),
    paint: wrap((user, hex) => paint(user, hex)),
    rename: wrap((user, name) => rename(user, name)),
    daily: wrap(daily),
    claimQuest: wrap(claimQuest),
    runStart: wrap(runStart),
    runFinish: wrap(runFinish),
    redeem: wrap(redeem),
    exchange: wrap(exchange),
    secretStart: wrap(secretStart),
    secretComplete: wrap(secretComplete),
  };
}

module.exports = { createPingoLife2 };
