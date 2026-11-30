'use strict';
// Casa Pingo — a casa compartilhada onde os Pingos de até 4 amigos moram juntos.
//
// O servidor é a autoridade: quem mora, quem pode decorar, o que pode ser colocado,
// onde cada Pingo está e quais interações valem. Nada aqui mexe em moedas, itens ou
// contas de ninguém: os móveis vêm do que o próprio morador já tem, e a "amizade"
// entre Pingos é só um contador de carinho (cosmético).
//
// Duas partes:
//   • createPingoHouse(db): regras e persistência (REST usa isto);
//   • mountPingoHouse(io):  presença e interações em tempo real (namespace /pingo-casa).

const crypto = require('node:crypto');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const SHARED = path.join(__dirname, '..', '..', 'client', 'pingo-life2', 'shared');
const loadShared = name => import(pathToFileURL(path.join(SHARED, name)).href);

const LIMITS = Object.freeze({ members: 4, furniture: 40, name: 24, invites: 8 });
const WALK = Object.freeze({ x0: 60, x1: 580, y0: 362, y1: 462, speed: 150 });
const FLOOR = Object.freeze({ x0: 40, x1: 600, y0: 336, y1: 468 });
const WALL = Object.freeze({ x0: 60, x1: 580, y0: 70, y1: 250 });
const PLACEABLE = Object.freeze(['bed', 'rug', 'plant', 'lamp', 'screen', 'wall']);
const THEMES = Object.freeze(['aconchego', 'menta', 'por-do-sol', 'neon', 'madeira', 'nuvem']);
const EMOTES = Object.freeze(['feliz', 'coracao', 'risada', 'sono', 'bravo', 'pensando', 'surpreso', 'ola', 'dancar', 'chorar', 'festa', 'fome']);
// kind -> { bond, cooldown (ms entre repetições do mesmo par), reach (px) }
const ACTS = Object.freeze({
  abraco: { bond: 3, cooldown: 6000, reach: 170, label: 'abraçou' },
  highfive: { bond: 2, cooldown: 4000, reach: 170, label: 'bateu na mão de' },
  brincar: { bond: 2, cooldown: 8000, reach: 200, label: 'chamou para brincar' },
  cocegas: { bond: 2, cooldown: 6000, reach: 170, label: 'fez cócegas em' },
  dancar: { bond: 2, cooldown: 8000, reach: 220, label: 'dançou com' },
  carinho: { bond: 1, cooldown: 3000, reach: 170, label: 'fez carinho em' },
});
const BOND_DAILY_CAP = 40;
const BOND_LEVELS = Object.freeze([[0, 'Colegas'], [15, 'Amigos'], [60, 'Melhores amigos'], [150, 'Inseparáveis']]);
const bondLevel = v => { let lv = 0; for (let i = 0; i < BOND_LEVELS.length; i++) if (v >= BOND_LEVELS[i][0]) lv = i; return { level: lv, label: BOND_LEVELS[lv][1], next: BOND_LEVELS[lv + 1]?.[0] ?? null }; };

const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const NAME_OK = /^[\p{L}\p{N} .'!-]{1,24}$/u;
const CODE_OK = /^[A-F0-9]{8}$/;

function createPingoHouse(db, clock = Date.now) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS pingo_house(
      id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
      owner_id INTEGER NOT NULL, theme TEXT NOT NULL DEFAULT 'aconchego', created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS pingo_house_members(
      house_id INTEGER NOT NULL REFERENCES pingo_house(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'morador', joined_at INTEGER NOT NULL, last_seen INTEGER NOT NULL DEFAULT 0,
      last_x REAL NOT NULL DEFAULT 320, last_y REAL NOT NULL DEFAULT 420,
      PRIMARY KEY(house_id, user_id));
    CREATE TABLE IF NOT EXISTS pingo_house_invites(
      id INTEGER PRIMARY KEY AUTOINCREMENT, house_id INTEGER NOT NULL REFERENCES pingo_house(id) ON DELETE CASCADE,
      from_user INTEGER NOT NULL, to_user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL, UNIQUE(house_id, to_user));
    CREATE TABLE IF NOT EXISTS pingo_house_items(
      id INTEGER PRIMARY KEY AUTOINCREMENT, house_id INTEGER NOT NULL REFERENCES pingo_house(id) ON DELETE CASCADE,
      item_id TEXT NOT NULL, x REAL NOT NULL, y REAL NOT NULL, placed_by INTEGER NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS pingo_house_bonds(
      house_id INTEGER NOT NULL REFERENCES pingo_house(id) ON DELETE CASCADE,
      a INTEGER NOT NULL, b INTEGER NOT NULL, value INTEGER NOT NULL DEFAULT 0,
      day INTEGER NOT NULL DEFAULT -1, day_gain INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(house_id, a, b));
    CREATE TABLE IF NOT EXISTS pingo_house_diary(
      id INTEGER PRIMARY KEY AUTOINCREMENT, house_id INTEGER NOT NULL REFERENCES pingo_house(id) ON DELETE CASCADE,
      at INTEGER NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS pingo_house_diary_idx ON pingo_house_diary(house_id, id);
    CREATE INDEX IF NOT EXISTS pingo_house_items_idx ON pingo_house_items(house_id);
  `);

  const api = { onChange: () => {}, online: () => false, capOf: () => LIMITS.furniture, extOf: () => null, canVisit: () => false };
  // a sala cresce para a direita, 320 px a cada 3 níveis da casa (mesma regra do cliente: shared/city.mjs → roomExtra)
  const extraOf = hid => { try { const e = api.extOf(hid); const lv = Math.min(24, Math.max(1, Number(e?.level) || 1)); return e ? 320 * Math.floor((lv - 1) / 3) : 0; } catch { return 0; } };
  let contentP = null;
  const content = () => (contentP ||= loadShared('content.mjs'));

  /* ─────────── leitura ─────────── */
  const userRow = id => { try { return db.prepare('SELECT id, username, display_name FROM users WHERE id=? AND is_deleted=0').get(id) || null; } catch { return null; } };
  const nameOf = id => { const u = userRow(id); return u ? String(u.display_name || u.username || 'Pingo').slice(0, 32) : 'Alguém'; };
  const slotsOf = id => { try { return Object.fromEntries(db.prepare('SELECT slot, item_id FROM pingo2_room WHERE user_id=?').all(id).map(r => [r.slot, r.item_id])); } catch { return {}; } };
  const membership = user => db.prepare('SELECT house_id, role FROM pingo_house_members WHERE user_id=?').get(user) || null;
  const houseRow = id => db.prepare('SELECT * FROM pingo_house WHERE id=?').get(id) || null;
  const memberIds = house => db.prepare('SELECT user_id FROM pingo_house_members WHERE house_id=? ORDER BY joined_at, user_id').all(house).map(r => r.user_id);
  const pair = (x, y) => (x < y ? [x, y] : [y, x]);

  async function petOf(id, c) {
    const set = slotsOf(id);
    const room = {};
    for (const s of [...c.SLOTS.body, ...c.SLOTS.wear]) if (typeof set[s] === 'string' && c.CATALOG[set[s]]) room[s] = set[s];
    if (c.HEX_RE.test(set.custom || '')) room.custom = set.custom.toLowerCase();
    const petName = typeof set.name === 'string' && c.NAME_RE.test(set.name) ? set.name : null;
    return { room, petName };
  }

  async function view(user, visitId) {
    const mine = visitId ? { house_id: visitId } : membership(user);
    const invites = visitId ? [] : db.prepare(`SELECT i.id, i.created_at at, i.from_user, h.name house FROM pingo_house_invites i JOIN pingo_house h ON h.id=i.house_id WHERE i.to_user=? ORDER BY i.id DESC LIMIT 20`)
      .all(user).map(i => ({ id: i.id, house: i.house, from: nameOf(i.from_user), at: i.at }));
    if (!mine) return { house: null, invites, limits: LIMITS, now: clock() };
    const h = houseRow(mine.house_id), c = await content();
    const rows = db.prepare('SELECT user_id, role, joined_at, last_seen, last_x, last_y FROM pingo_house_members WHERE house_id=? ORDER BY joined_at, user_id').all(h.id);
    const members = [];
    for (const r of rows) {
      const pet = await petOf(r.user_id, c);
      members.push({ id: r.user_id, name: nameOf(r.user_id), pet: pet.petName, room: pet.room, role: r.role, online: !!api.online(h.id, r.user_id), lastSeen: r.last_seen, x: r.last_x, y: r.last_y, joinedAt: r.joined_at });
    }
    const bonds = db.prepare('SELECT a, b, value FROM pingo_house_bonds WHERE house_id=?').all(h.id).map(b => ({ a: b.a, b: b.b, value: b.value, ...bondLevel(b.value) }));
    const furniture = db.prepare('SELECT id, item_id item, x, y, placed_by `by` FROM pingo_house_items WHERE house_id=? ORDER BY id').all(h.id);
    const diary = db.prepare('SELECT at, kind, text FROM pingo_house_diary WHERE house_id=? ORDER BY id DESC LIMIT 25').all(h.id);
    return {
      house: { id: h.id, code: visitId ? null : h.code, name: h.name, theme: h.theme, ownerId: h.owner_id, createdAt: h.created_at, members, bonds: visitId ? [] : bonds, furniture, diary: visitId ? [] : diary },
      me: user, invites, limits: { ...LIMITS, furniture: api.capOf(h.id) }, themes: THEMES, now: clock(), ext: api.extOf(h.id), extra: extraOf(h.id), ...(visitId ? { visitor: true } : {}),
    };
  }

  const diary = (house, kind, text) => {
    db.prepare('INSERT INTO pingo_house_diary(house_id,at,kind,text) VALUES(?,?,?,?)').run(house, clock(), kind, String(text).slice(0, 160));
    db.prepare('DELETE FROM pingo_house_diary WHERE house_id=? AND id NOT IN (SELECT id FROM pingo_house_diary WHERE house_id=? ORDER BY id DESC LIMIT 60)').run(house, house);
  };
  const changed = (house, reason, extra) => { try { api.onChange(house, reason, extra); } catch { /* a casa segue mesmo sem tempo real */ } };
  const newCode = () => { for (let i = 0; i < 20; i++) { const code = crypto.randomBytes(4).toString('hex').toUpperCase(); if (!db.prepare('SELECT 1 FROM pingo_house WHERE code=?').get(code)) return code; } throw fail('Não consegui gerar o código. Tente de novo.', 500); };
  const cleanName = raw => { const n = String(raw ?? '').trim().replace(/\s+/g, ' '); if (!NAME_OK.test(n)) throw fail('Nome da casa: 1 a 24 letras, números ou . \' ! -'); return n; };
  const needHouse = user => { const m = membership(user); if (!m) throw fail('Você ainda não mora em uma Casa Pingo.', 404); return m; };
  const needOwner = user => { const m = needHouse(user); if (m.role !== 'dono') throw fail('Só o dono da casa pode fazer isso.', 403); return m; };

  /* ─────────── casa e moradores ─────────── */
  const create = db.transaction((user, rawName) => {
    if (membership(user)) throw fail('Você já mora em uma casa. Saia dela antes de criar outra.');
    const name = cleanName(rawName || `Casa de ${nameOf(user)}`.slice(0, LIMITS.name)), now = clock();
    const id = Number(db.prepare('INSERT INTO pingo_house(code,name,owner_id,created_at) VALUES(?,?,?,?)').run(newCode(), name, user, now).lastInsertRowid);
    db.prepare("INSERT INTO pingo_house_members(house_id,user_id,role,joined_at,last_seen) VALUES(?,?,'dono',?,?)").run(id, user, now, now);
    db.prepare('DELETE FROM pingo_house_invites WHERE to_user=?').run(user);
    // Uma casa nunca nasce vazia: sofá-cama e planta do dono já ficam no lugar.
    db.prepare('INSERT INTO pingo_house_items(house_id,item_id,x,y,placed_by,created_at) VALUES(?,?,?,?,?,?)').run(id, 'cama-azul', 470, 380, user, now);
    db.prepare('INSERT INTO pingo_house_items(house_id,item_id,x,y,placed_by,created_at) VALUES(?,?,?,?,?,?)').run(id, 'tapete-liso', 250, 430, user, now);
    db.prepare('INSERT INTO pingo_house_items(house_id,item_id,x,y,placed_by,created_at) VALUES(?,?,?,?,?,?)').run(id, 'vaso-broto', 70, 400, user, now);
    diary(id, 'casa', `${nameOf(user)} abriu a casa.`);
    return id;
  });

  function addMember(house, user) {
    if (membership(user)) throw fail('Você já mora em uma casa. Saia dela antes de entrar em outra.');
    if (memberIds(house).length >= LIMITS.members) throw fail('Esta casa já está cheia (máximo de 4 moradores).');
    const now = clock();
    db.prepare("INSERT INTO pingo_house_members(house_id,user_id,role,joined_at,last_seen) VALUES(?,?,'morador',?,?)").run(house, user, now, now);
    db.prepare('DELETE FROM pingo_house_invites WHERE to_user=?').run(user);
    diary(house, 'chegou', `${nameOf(user)} se mudou para a casa.`);
  }
  const join = db.transaction((user, rawCode) => {
    const code = String(rawCode ?? '').trim().toUpperCase();
    if (!CODE_OK.test(code)) throw fail('Código inválido.');
    const h = db.prepare('SELECT * FROM pingo_house WHERE code=?').get(code);
    if (!h) throw fail('Casa não encontrada.', 404);
    addMember(h.id, user); return h.id;
  });
  const invite = db.transaction((user, toUser, areFriends) => {
    const m = needOwner(user), to = Number(toUser);
    if (!Number.isInteger(to) || to === user || !userRow(to)) throw fail('Pessoa inválida.');
    if (!areFriends(user, to)) throw fail('Você só pode convidar amigos.', 403);
    if (membership(to)) throw fail('Essa pessoa já mora em uma casa.');
    if (memberIds(m.house_id).length >= LIMITS.members) throw fail('A casa já está cheia.');
    if (db.prepare('SELECT COUNT(*) n FROM pingo_house_invites WHERE house_id=?').get(m.house_id).n >= LIMITS.invites) throw fail('Muitos convites pendentes. Espere alguém responder.');
    db.prepare('INSERT OR IGNORE INTO pingo_house_invites(house_id,from_user,to_user,created_at) VALUES(?,?,?,?)').run(m.house_id, user, to, clock());
    return { house: m.house_id, to };
  });
  const answer = db.transaction((user, inviteId, accept) => {
    const inv = db.prepare('SELECT * FROM pingo_house_invites WHERE id=? AND to_user=?').get(Number(inviteId), user);
    if (!inv) throw fail('Convite não encontrado.', 404);
    db.prepare('DELETE FROM pingo_house_invites WHERE id=?').run(inv.id);
    if (!accept) return { house: inv.house_id, joined: false };
    addMember(inv.house_id, user); return { house: inv.house_id, joined: true };
  });
  const leave = db.transaction(user => {
    const m = needHouse(user), id = m.house_id, who = nameOf(user);
    db.prepare('DELETE FROM pingo_house_members WHERE user_id=?').run(user);
    db.prepare('DELETE FROM pingo_house_bonds WHERE house_id=? AND (a=? OR b=?)').run(id, user, user);
    const rest = memberIds(id);
    if (!rest.length) { db.prepare('DELETE FROM pingo_house WHERE id=?').run(id); return { house: id, closed: true }; }
    if (m.role === 'dono') { db.prepare("UPDATE pingo_house_members SET role='dono' WHERE house_id=? AND user_id=?").run(id, rest[0]); db.prepare('UPDATE pingo_house SET owner_id=? WHERE id=?').run(rest[0], id); }
    diary(id, 'saiu', `${who} saiu da casa.`);
    return { house: id, closed: false };
  });
  const kick = db.transaction((user, target) => {
    const m = needOwner(user), t = Number(target);
    if (t === user) throw fail('Para sair, use "Sair da casa".');
    const row = db.prepare('SELECT 1 FROM pingo_house_members WHERE house_id=? AND user_id=?').get(m.house_id, t);
    if (!row) throw fail('Essa pessoa não mora aqui.', 404);
    const who = nameOf(t);
    db.prepare('DELETE FROM pingo_house_members WHERE user_id=?').run(t);
    db.prepare('DELETE FROM pingo_house_bonds WHERE house_id=? AND (a=? OR b=?)').run(m.house_id, t, t);
    diary(m.house_id, 'saiu', `${who} deixou a casa.`);
    return { house: m.house_id, kicked: t };
  });
  const rename = db.transaction((user, name) => { const m = needOwner(user); db.prepare('UPDATE pingo_house SET name=? WHERE id=?').run(cleanName(name), m.house_id); return m.house_id; });
  const setTheme = db.transaction((user, theme) => {
    const m = needHouse(user); if (!THEMES.includes(theme)) throw fail('Tema desconhecido.');
    db.prepare('UPDATE pingo_house SET theme=? WHERE id=?').run(theme, m.house_id); diary(m.house_id, 'decor', `${nameOf(user)} trocou o tema da casa.`); return m.house_id;
  });
  const newInviteCode = db.transaction(user => { const m = needOwner(user); db.prepare('UPDATE pingo_house SET code=? WHERE id=?').run(newCode(), m.house_id); return m.house_id; });

  /* ─────────── móveis ─────────── */
  async function placeable(user, itemId) {
    const c = await content(), it = c.CATALOG[itemId];
    if (!it || !PLACEABLE.includes(it.slot)) throw fail('Esse item não pode ir para a casa.');
    const has = it.free || db.prepare('SELECT 1 FROM pingo_owned WHERE user_id=? AND item_id=?').get(user, itemId);
    if (!has) throw fail('Você ainda não tem esse item. Compre na loja.', 403);
    return it;
  }
  const spot = (slot, x, y, extra = 0) => {
    const box = slot === 'wall' ? WALL : FLOOR;
    return { x: Math.round(clamp(num(x) ?? 320, box.x0, box.x1 + extra)), y: Math.round(clamp(num(y) ?? (slot === 'wall' ? 140 : 420), box.y0, box.y1)) };
  };
  async function addItem(user, itemId, x, y) {
    const m = needHouse(user), it = await placeable(user, itemId), p = spot(it.slot, x, y, extraOf(m.house_id));
    const n = db.prepare('SELECT COUNT(*) n FROM pingo_house_items WHERE house_id=?').get(m.house_id).n;
    const cap = api.capOf(m.house_id); if (n >= cap) throw fail(`A casa está cheia de móveis (máximo de ${cap}). Remova algum ou evolua a casa no Mundo.`);
    const id = Number(db.prepare('INSERT INTO pingo_house_items(house_id,item_id,x,y,placed_by,created_at) VALUES(?,?,?,?,?,?)').run(m.house_id, itemId, p.x, p.y, user, clock()).lastInsertRowid);
    diary(m.house_id, 'decor', `${nameOf(user)} colocou ${it.name} na casa.`);
    return { house: m.house_id, id };
  }
  const itemRow = (user, id) => {
    const m = needHouse(user), row = db.prepare('SELECT * FROM pingo_house_items WHERE id=? AND house_id=?').get(Number(id), m.house_id);
    if (!row) throw fail('Móvel não encontrado.', 404); return { m, row };
  };
  async function moveItem(user, id, x, y) {
    const { m, row } = itemRow(user, id), c = await content(), p = spot(c.CATALOG[row.item_id]?.slot, x, y, extraOf(m.house_id));
    db.prepare('UPDATE pingo_house_items SET x=?, y=? WHERE id=?').run(p.x, p.y, row.id); return { house: m.house_id };
  }
  async function removeItem(user, id) {
    const { m, row } = itemRow(user, id);
    if (m.role !== 'dono' && row.placed_by !== user) throw fail('Só o dono da casa ou quem colocou o móvel pode tirá-lo.', 403);
    const c = await content();
    db.prepare('DELETE FROM pingo_house_items WHERE id=?').run(row.id); diary(m.house_id, 'decor', `${nameOf(user)} tirou ${c.CATALOG[row.item_id]?.name || 'um móvel'} da casa.`);
    return { house: m.house_id };
  }
  // O que o morador pode colocar: itens de quarto que ele tem (os gratuitos e os comprados).
  async function wardrobe(user) {
    const c = await content(), owned = new Set(db.prepare('SELECT item_id FROM pingo_owned WHERE user_id=?').all(user).map(r => r.item_id));
    return Object.values(c.CATALOG).filter(i => PLACEABLE.includes(i.slot) && (i.free || owned.has(i.id)) && !i.secret).map(i => ({ id: i.id, name: i.name, slot: i.slot }));
  }

  /* ─────────── amizade entre Pingos ─────────── */
  function addBond(house, x, y, amount, now = clock()) {
    const [a, b] = pair(x, y), c = Math.floor((now - 3 * 3600000) / 86400000);
    db.prepare('INSERT OR IGNORE INTO pingo_house_bonds(house_id,a,b) VALUES(?,?,?)').run(house, a, b);
    const row = db.prepare('SELECT value, day, day_gain FROM pingo_house_bonds WHERE house_id=? AND a=? AND b=?').get(house, a, b);
    const gain0 = row.day === c ? row.day_gain : 0, gain = Math.max(0, Math.min(amount, BOND_DAILY_CAP - gain0));
    const before = row.value, value = before + gain;
    db.prepare('UPDATE pingo_house_bonds SET value=?, day=?, day_gain=? WHERE house_id=? AND a=? AND b=?').run(value, c, gain0 + gain, house, a, b);
    const lb = bondLevel(before).level, la = bondLevel(value);
    return { a, b, value, gain, ...la, up: la.level > lb };
  }

  const seen = (user, x, y) => { try { db.prepare('UPDATE pingo_house_members SET last_seen=?, last_x=COALESCE(?,last_x), last_y=COALESCE(?,last_y) WHERE user_id=?').run(clock(), x ?? null, y ?? null, user); } catch { /* sem registro */ } };

  return Object.assign(api, {
    extraOf, LIMITS, WALK, THEMES, EMOTES, ACTS, bondLevel, membership, memberIds, nameOf, view, wardrobe, seen, addBond, diary, houseRow, petOf, content,
    visitView: async (u, hid) => { if (!api.canVisit(u, hid)) throw fail('Esta casa não está aberta para visitas.', 403); return view(u, hid); },
    create: (u, n) => { const id = create(u, n); changed(id, 'create'); return view(u); },
    join: async (u, code) => { const id = join(u, code); changed(id, 'members'); return view(u); },
    invite: async (u, to, areFriends) => { const r = invite(u, to, areFriends); changed(r.house, 'invite', { to: r.to }); return view(u); },
    answer: async (u, id, accept) => { const r = answer(u, id, !!accept); if (r.joined) changed(r.house, 'members'); return view(u); },
    leave: async u => { const r = leave(u); changed(r.house, 'members', { left: u }); return view(u); },
    kick: async (u, t) => { const r = kick(u, t); changed(r.house, 'members', { left: r.kicked }); return view(u); },
    rename: async (u, n) => { changed(rename(u, n), 'decor'); return view(u); },
    setTheme: async (u, t) => { changed(setTheme(u, t), 'decor'); return view(u); },
    newInviteCode: async u => { changed(newInviteCode(u), 'decor'); return view(u); },
    addItem: async (u, id, x, y) => { const r = await addItem(u, id, x, y); changed(r.house, 'decor'); return view(u); },
    moveItem: async (u, id, x, y) => { const r = await moveItem(u, id, x, y); changed(r.house, 'decor'); return view(u); },
    removeItem: async (u, id) => { const r = await removeItem(u, id); changed(r.house, 'decor'); return view(u); },
  });
}

let single = null;
const shared = db => (single ||= createPingoHouse(db));

/* ───────────────────────── tempo real ───────────────────────── */
function mountPingoHouse(io, house, db) {
  const User = require('../models/User');
  const ns = io.of('/pingo-casa');
  const presence = new Map(); // houseId -> Map(userId -> { x, y, tx, ty, t0, sockets:Set })
  const cool = new Map();     // "casa:a:b:kind" -> última vez
  const room = id => `casa:${id}`;
  const now = () => Date.now();
  const at = (p, t = now()) => {
    const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy), run = house.WALK.speed * Math.max(0, t - p.t0) / 1000;
    if (d <= run || d === 0) return { x: p.tx, y: p.ty };
    return { x: p.x + dx / d * run, y: p.y + dy / d * run };
  };
  house.online = (houseId, userId) => { const p = presence.get(houseId)?.get(userId); return !!p?.sockets.size && !p.visitor; };
  house.onChange = (houseId, reason, extra) => {
    ns.to(room(houseId)).emit('house:changed', { reason });
    if (extra?.left) { const left = extra.left; for (const s of ns.sockets.values()) if (s.userId === left) { s.emit('house:kicked'); s.leave(room(houseId)); s.houseId = null; dropSocket(s, houseId); } }
  };
  function dropSocket(socket, houseId) {
    const hp = presence.get(houseId), p = hp?.get(socket.userId); if (!p) return;
    p.sockets.delete(socket.id);
    if (p.sockets.size) return;
    const pos = at(p); hp.delete(socket.userId); if (!hp.size) presence.delete(houseId);
    if (!p.visitor) house.seen(socket.userId, pos.x, pos.y);
    ns.to(room(houseId)).emit('p:leave', { id: socket.userId, x: pos.x, y: pos.y });
  }

  ns.use(async (socket, next) => {
    const id = socket.request.session?.userId, user = id && User.findById(id);
    if (!user || User.isBanned(user)) return next(new Error('Não autenticado.'));
    const visit = Number(socket.handshake.auth?.visit || 0);
    if (visit) {
      if (!house.canVisit(Number(id), visit)) return next(new Error('Esta casa não está aberta para visitas.'));
      const hp = presence.get(visit); if (hp && [...hp.values()].filter(q => q.visitor).length >= 6 && !hp.get(Number(id))) return next(new Error('Já tem visita demais na casa agora.'));
      try { const pet = await house.petOf(Number(id), await house.content()); socket.look = { name: house.nameOf(Number(id)), pet: pet.petName, room: pet.room }; } catch { socket.look = { name: house.nameOf(Number(id)), pet: null, room: {} }; }
      socket.userId = Number(id); socket.houseId = visit; socket.visitor = !house.membership(Number(id)) || house.membership(Number(id)).house_id !== visit; return next();
    }
    const m = house.membership(Number(id)); if (!m) return next(new Error('Você não mora em uma Casa Pingo.'));
    socket.userId = Number(id); socket.houseId = m.house_id; next();
  });
  ns.on('connection', socket => {
    const hid = socket.houseId, uid = socket.userId;
    const buckets = {};
    const rate = (key, max) => { const t = now(), b = buckets[key] ||= { at: t, n: 0 }; if (t - b.at > 1000) { b.at = t; b.n = 0; } return ++b.n <= max; };
    const safe = (ack, data) => { if (typeof ack === 'function') ack(data); };
    socket.join(room(hid));
    let hp = presence.get(hid); if (!hp) presence.set(hid, hp = new Map());
    let p = hp.get(uid);
    const isNew = !p;
    if (!p) { const last = socket.visitor ? { x: 320, y: 440 } : lastPos(uid); p = { x: last.x, y: last.y, tx: last.x, ty: last.y, t0: now(), sockets: new Set(), visitor: !!socket.visitor, v: socket.visitor ? socket.look : undefined }; hp.set(uid, p); }
    p.sockets.add(socket.id);
    const t = now();
    socket.emit('presence', { now: t, list: [...hp].map(([id, q]) => { const pos = at(q, t); return { id, x: pos.x, y: pos.y, tx: q.tx, ty: q.ty, t0: q.t0, ...(q.visitor ? { v: q.v } : {}) }; }) });
    if (isNew) { const pos = at(p, t); socket.to(room(hid)).emit('p:join', { id: uid, x: pos.x, y: pos.y, ...(p.visitor ? { v: p.v } : {}) }); }

    socket.on('move', (data, ack) => {
      if (!rate('move', 20)) return;
      const tx = num(data?.x), ty = num(data?.y); if (tx == null || ty == null) return;
      const q = hp.get(uid); if (!q) return; const cur = at(q);
      q.x = cur.x; q.y = cur.y; q.tx = clamp(tx, house.WALK.x0, house.WALK.x1 + house.extraOf(hid)); q.ty = clamp(ty, house.WALK.y0, house.WALK.y1); q.t0 = now();
      ns.to(room(hid)).emit('p:move', { id: uid, x: q.x, y: q.y, tx: q.tx, ty: q.ty, t0: q.t0 });
      safe(ack, { ok: true });
    });
    socket.on('emote', (data, ack) => {
      if (!rate('emote', 4)) return;
      const kind = String(data?.kind || ''); if (!house.EMOTES.includes(kind)) return safe(ack, { error: 'Emoção desconhecida.' });
      ns.to(room(hid)).emit('p:emote', { id: uid, kind }); safe(ack, { ok: true });
    });
    socket.on('act', (data, ack) => {
      if (!rate('act', 6)) return safe(ack, { error: 'Calma, devagar!' });
      if (socket.visitor) return safe(ack, { error: 'Visitas não fazem brincadeiras. Peça para morar na casa!' });
      const kind = String(data?.kind || ''), def = house.ACTS[kind], to = Number(data?.to);
      if (!def) return safe(ack, { error: 'Interação desconhecida.' });
      if (!Number.isInteger(to) || to === uid) return safe(ack, { error: 'Escolha outro morador.' });
      const tp = hp.get(to), mp = hp.get(uid);
      if (!tp || !mp) return safe(ack, { error: 'Essa pessoa não está na casa agora.' });
      const a = at(mp), b = at(tp);
      if (Math.hypot(a.x - b.x, a.y - b.y) > def.reach) return safe(ack, { error: 'Chegue mais perto.' });
      const key = `${hid}:${Math.min(uid, to)}:${Math.max(uid, to)}:${kind}`, last = cool.get(key) || 0;
      if (now() - last < def.cooldown) return safe(ack, { error: 'Acabaram de fazer isso. Esperem um pouquinho.' });
      cool.set(key, now()); if (cool.size > 2000) for (const k of [...cool.keys()].slice(0, 500)) cool.delete(k);
      const bond = house.addBond(hid, uid, to, def.bond);
      ns.to(room(hid)).emit('p:act', { from: uid, to, kind, bond, at: now() });
      if (bond.up) house.diary(hid, 'amizade', `${house.nameOf(uid)} e ${house.nameOf(to)} agora são ${bond.label}!`);
      safe(ack, { ok: true, bond });
    });
    socket.on('disconnect', () => dropSocket(socket, hid));
  });
  function lastPos(uid) { try { const r = db.prepare('SELECT last_x x, last_y y FROM pingo_house_members WHERE user_id=?').get(uid); return { x: clamp(r?.x ?? 320, house.WALK.x0, house.WALK.x1), y: clamp(r?.y ?? 420, house.WALK.y0, house.WALK.y1) }; } catch { return { x: 320, y: 420 }; } }
  return { close() { ns.removeAllListeners(); presence.clear(); cool.clear(); house.onChange = () => {}; house.online = () => false; } };
}

module.exports = { createPingoHouse, shared, mountPingoHouse, LIMITS, WALK, THEMES, EMOTES, ACTS, bondLevel };
