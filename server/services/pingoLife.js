'use strict';

// Care and the small replenishable food stock are authoritative on the server.
function createPingoLife(db, clock = Date.now) {
  db.exec(`CREATE TABLE IF NOT EXISTS pingo_life_state (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    hunger REAL NOT NULL DEFAULT 100, energy REAL NOT NULL DEFAULT 100,
    hygiene REAL NOT NULL DEFAULT 100, happiness REAL NOT NULL DEFAULT 100,
    affection REAL NOT NULL DEFAULT 100, sleeping INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS pingo_life_actions (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    action_id TEXT NOT NULL, kind TEXT NOT NULL, response TEXT NOT NULL,
    PRIMARY KEY(user_id, action_id)
  );
  CREATE TABLE IF NOT EXISTS pingo_life_food (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    food TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity >= 0),
    PRIMARY KEY(user_id, food)
  );`);
  const foods = ['biscoito','morango','torrada'];
  const load = db.prepare('SELECT * FROM pingo_life_state WHERE user_id=?');
  const clamp = n => Math.max(0, Math.min(100, n));
  function advance(s, now) {
    const hours = Math.max(0, Math.min(48, (now - s.updated_at) / 3600000));
    s.hunger = clamp(s.hunger - hours * 0.8);
    s.hygiene = clamp(s.hygiene - hours * 0.5);
    s.happiness = clamp(s.happiness - hours * 0.35);
    s.affection = clamp(s.affection - hours * 0.3);
    s.energy = clamp(s.energy + hours * (s.sleeping ? 5 : -0.45));
    s.updated_at = Math.max(now, s.updated_at);
    return s;
  }
  function state(user, now) {
    db.prepare('INSERT OR IGNORE INTO pingo_life_state(user_id,updated_at) VALUES(?,?)').run(user, now);
    for (const food of foods) db.prepare('INSERT OR IGNORE INTO pingo_life_food(user_id,food,quantity) VALUES(?,?,5)').run(user,food);
    return advance({ ...load.get(user) }, now);
  }
  function save(s) {
    db.prepare(`UPDATE pingo_life_state SET hunger=?,energy=?,hygiene=?,happiness=?,affection=?,sleeping=?,updated_at=? WHERE user_id=?`)
      .run(s.hunger, s.energy, s.hygiene, s.happiness, s.affection, s.sleeping, s.updated_at, s.user_id);
    const inventory=Object.fromEntries(db.prepare('SELECT food,quantity FROM pingo_life_food WHERE user_id=?').all(s.user_id).map(row=>[row.food,row.quantity]));
    return { hunger:s.hunger, energy:s.energy, hygiene:s.hygiene, happiness:s.happiness, affection:s.affection, sleeping:!!s.sleeping, updatedAt:s.updated_at, inventory };
  }
  const read = db.transaction(user => save(state(user, clock())));
  const act = db.transaction((user, kind, id, requestedFood) => {
    if (!['feed','wash','pet','sleep','wake','refill'].includes(kind) || typeof id !== 'string' || !/^[a-f0-9-]{36}$/i.test(id)) {
      const e = new Error('Ação inválida.'); e.status = 400; throw e;
    }
    const food = kind === 'feed' ? (requestedFood === undefined ? 'biscoito' : requestedFood) : null;
    if (food !== null && !foods.includes(food)) { const e=new Error('Alimento inválido.'); e.status=400; throw e; }
    const actionKind = food ? 'feed:' + food : kind;
    const previous = db.prepare('SELECT kind,response FROM pingo_life_actions WHERE user_id=? AND action_id=?').get(user,id);
    if (previous) {
      if (previous.kind !== actionKind && !(previous.kind === 'feed' && actionKind === 'feed:biscoito')) { const e = new Error('Identificador já utilizado.'); e.status=409; throw e; }
      return JSON.parse(previous.response);
    }
    const s = state(user, clock());
    if (s.sleeping && !['wake','sleep','refill'].includes(kind)) { const e = new Error('O Pingo está dormindo.'); e.status=409; throw e; }
    if (kind === 'refill') {
      const result=db.prepare('UPDATE pingo_life_food SET quantity=5 WHERE user_id=? AND quantity=0').run(user);
      if (!result.changes) { const e=new Error('Ainda há lanches de todos os tipos.'); e.status=409; throw e; }
    }
    if (kind === 'feed') {
      const update=db.prepare('UPDATE pingo_life_food SET quantity=quantity-1 WHERE user_id=? AND food=? AND quantity>0').run(user,food);
      if (!update.changes) { const e=new Error('Este lanche acabou.'); e.status=409; throw e; }
      s.hunger=clamp(s.hunger+12);
    }
    if (kind === 'wash') s.hygiene=clamp(s.hygiene+5);
    if (kind === 'pet') { s.affection=clamp(s.affection+4); s.happiness=clamp(s.happiness+2); }
    if (kind === 'sleep') s.sleeping=1;
    if (kind === 'wake') s.sleeping=0;
    const result=save(s);
    db.prepare('INSERT INTO pingo_life_actions(user_id,action_id,kind,response) VALUES(?,?,?,?)').run(user,id,actionKind,JSON.stringify(result));
    return result;
  });
  return { read, act };
}
module.exports = { createPingoLife };
