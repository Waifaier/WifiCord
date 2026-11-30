'use strict';
// Mundo do Pingo — Cidade Aurora: empregos, terrenos de plantio, veículos e carrinhos de venda.
// O servidor decide tudo (preços, tempos, posse). Regras e tabelas vêm de client/pingo-life2/shared/city.mjs.

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

function createCity(env) {
  const { db, W, C, house, inv, give, take, loadProf, saveProf, tx, clock, fail, petB, attrOf, addColl, coll, rnd, ns } = env;
  db.exec(`
    CREATE TABLE IF NOT EXISTS pingo_city_lot(lot INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, at INTEGER NOT NULL, paid INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS pingo_city_lot_u ON pingo_city_lot(user_id);
    CREATE TABLE IF NOT EXISTS pingo_city_plot(lot INTEGER NOT NULL, slot INTEGER NOT NULL, crop TEXT NOT NULL, planted INTEGER NOT NULL, PRIMARY KEY(lot, slot));
    CREATE TABLE IF NOT EXISTS pingo_city_work(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, job TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id, job));
    CREATE TABLE IF NOT EXISTS pingo_city_state(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, veh TEXT NOT NULL DEFAULT '', farm_n INTEGER NOT NULL DEFAULT 0, cart_day INTEGER NOT NULL DEFAULT 0, cart TEXT NOT NULL DEFAULT '{}');
  `);
  const day = () => W.dayIndex(clock());
  const st = uid => { db.prepare('INSERT OR IGNORE INTO pingo_city_state(user_id) VALUES(?)').run(uid); return db.prepare('SELECT * FROM pingo_city_state WHERE user_id=?').get(uid); };

  /* ───── veículos ───── */
  const vehIds = uid => { const have = inv(uid); return Object.keys(C.VEH).filter(id => (have[C.vehItem(id)] || 0) > 0); };
  const equipped = uid => { const v = st(uid).veh; return v && C.VEH[v] && vehIds(uid).includes(v) ? v : ''; };
  const speedMul = veh => (veh && C.VEH[veh] ? C.VEH[veh].mul : 1);
  const boatSea = veh => (veh && C.VEH[veh]?.kind === 'boat' ? C.VEH[veh].sea || 1 : 0); // barco: 1 = água rasa, 2 = também mar fundo

  /* ───── terrenos ───── */
  const lotRow = lot => db.prepare('SELECT * FROM pingo_city_lot WHERE lot=?').get(lot);
  const plotsOf = lot => db.prepare('SELECT slot, crop, planted FROM pingo_city_plot WHERE lot=? ORDER BY slot').all(lot);
  const lotOut = lot => { const r = lotRow(lot); return r ? { lot, uid: r.user_id, name: house.nameOf(r.user_id), plots: plotsOf(lot) } : { lot, uid: null, name: '', plots: [] }; };
  const lotsOf = uid => db.prepare('SELECT lot FROM pingo_city_lot WHERE user_id=?').all(uid).map(r => r.lot);
  const allLots = () => db.prepare('SELECT lot FROM pingo_city_lot ORDER BY lot').all().map(r => lotOut(r.lot));
  const ripe = (p, now) => now >= p.planted + C.LOT_CROPS[p.crop].grow * 1000;
  const upd = lot => { try { ns.emit('lot:upd', lotOut(lot)); } catch { /* sem tempo real */ } };

  /* ───── empregos ───── */
  const workN = uid => Object.fromEntries(db.prepare('SELECT job, n FROM pingo_city_work WHERE user_id=?').all(uid).map(r => [r.job, r.n]));
  const totalShifts = uid => Object.values(workN(uid)).reduce((a, n) => a + n, 0);
  const hourly = new Map(); // uid → carimbos dos últimos turnos pagos (na memória)
  const recent = uid => { const t = clock(), a = (hourly.get(uid) || []).filter(x => t - x < 3600e3); hourly.set(uid, a); return a; };
  const workOut = uid => { const n = workN(uid), tot = Object.values(n).reduce((a, b) => a + b, 0), jobs = {}; for (const j of C.JOBS) jobs[j.id] = { n: n[j.id] || 0, rank: W.careerOf(n[j.id] || 0) }; return { jobs, total: tot, left: Math.max(0, C.WORK.hourCap - recent(uid).length) }; };
  const cartLeft = (s, k) => { const sold = day() === s.cart_day ? (JSON.parse(s.cart || '{}')[k] || 0) : 0; return sold; };

  const out = uid => {
    const s = st(uid), mine = lotsOf(uid);
    return { lots: allLots(), mine, farm: { n: s.farm_n, lv: C.farmLevel(s.farm_n), name: C.FARM_NAMES[C.farmLevel(s.farm_n)], next: C.FARM_LV[C.farmLevel(s.farm_n) + 1] ?? null }, work: workOut(uid), veh: { eq: equipped(uid), have: vehIds(uid) }, price: C.lotPrice(mine.length) };
  };

  /* ───── ligação com o socket de cada jogador ───── */
  function bind(socket, c) {
    const { uid, P, rate, safe, chName, world } = c;
    let shift = null; const lastDone = new Map();
    const regionOk = () => W.regionIdx(Math.floor(P.x / W.TS), Math.floor(P.y / W.TS)) === 11;
    const door = at => {
      const b = C.buildingOf(at);
      if (b) { const q = world.props.find(p => p.k === 'predio' && p.bld === at); return q ? { x: (q.x + 3) * W.TS, y: (q.y + q.h + .6) * W.TS } : null; }
      const q = world.props.find(p => p.shop === at); return q ? { x: (q.x + 2) * W.TS, y: (q.y + 1.5) * W.TS } : null;
    };
    // trabalhar: na porta do prédio ou lá dentro, no balcão (interiores do lote 7)
    const atWork = (at, rad) => { const dr = door(at); if (dr && Math.hypot(P.x - dr.x, P.y - dr.y) <= rad * W.TS) return true; const q = world.props.find(p => p.k === 'movel' && p.m === 'balcao' && p.bld === at); return !!q && Math.hypot(P.x - (q.x + q.w / 2) * W.TS, P.y - (q.y + 1.6) * W.TS) <= (rad + 1.5) * W.TS; };
    const lotCenter = lot => { const l = C.LOTS[lot], q = world.props.find(p => p.k === 'lote' && p.lot === lot); const ox = q ? q.x - l.x : 0, oy = q ? q.y - l.y : 0; return { x: (ox + l.x + l.w / 2) * W.TS, y: (oy + l.y + l.h / 2) * W.TS }; };
    const nearLot = lot => { const p = lotCenter(lot); return Math.hypot(P.x - p.x, P.y - p.y) <= 5.2 * W.TS; };
    const lotNo = v => { const n = Math.floor(Number(v)); return n >= 0 && n < C.LOTS.length ? n : -1; };
    const myLot = lot => { const r = lotRow(lot); return r && r.user_id === uid ? r : null; };

    socket.on('city:state', (d, ack) => { if (!rate('cs', 3)) return safe(ack, { error: 'Calma!' }); safe(ack, { ok: true, ...out(uid), prof: c.profOut(uid), inv: inv(uid) }); });

    /* empregos */
    socket.on('work:start', (d, ack) => {
      if (!rate('wk', 3)) return safe(ack, { error: 'Calma!' });
      const j = C.jobOf(String(d?.job || '')); if (!j) return safe(ack, { error: 'Esse emprego não existe.' });
      if (!atWork(j.at, 3.2)) return safe(ack, { error: 'Vá até a porta do estabelecimento (ou entre e vá até o balcão) para trabalhar.' });
      const tot = totalShifts(uid); if (tot < j.req) return safe(ack, { error: `Esse cargo exige ${j.req} turnos de experiência no total (você tem ${tot}).` });
      if (j.needVeh) { const v = equipped(uid); if (!v || C.VEH[v].kind !== j.needVeh) return safe(ack, { error: 'Para esse emprego você precisa de um veículo equipado.' }); }
      { const need = C.JOB_NEED[j.id] || {}, p = loadProf(uid);
        if (need.skill && W.skillLevel(p.skills[need.skill[0]] || 0) < need.skill[1]) return safe(ack, { error: `Esse emprego pede ${W.SKILLS[need.skill[0]]} nível ${need.skill[1]}.` });
        if (need.tool && (p.tools[need.tool[0]] || 1) < need.tool[1]) return safe(ack, { error: `Esse emprego pede ${W.TOOLS[need.tool[0]].name} de ${W.TIER_NAME[need.tool[1]]} ou melhor.` });
        if (need.item) { const have = inv(uid), miss = Object.entries(need.item).filter(([k, n]) => (k === '@peixe' ? W.FISH_LIST.reduce((a, f) => a + (have[f] || 0), have.peixe || 0) : have[k] || 0) < n); if (miss.length) return safe(ack, { error: 'Faltam materiais para o turno: ' + miss.map(([k, n]) => `${n} ${k === '@peixe' ? 'peixes' : W.ITEMS[k][0]}`).join(', ') + '.' }); } }
      const t = clock(), cd = (lastDone.get(j.id) || 0) + C.WORK.cd * 1000 - t; if (cd > 0) return safe(ack, { error: `Descanse ${Math.ceil(cd / 1000)} s antes do próximo turno.` });
      shift = { job: j.id, t0: t }; safe(ack, { ok: true, job: j.id, game: j.game, secs: j.secs, verb: j.verb, seed: Math.floor(rnd() * 1e9) });
    });
    socket.on('work:cancel', (d, ack) => { shift = null; safe(ack, { ok: true }); });
    socket.on('work:done', (d, ack) => {
      if (!rate('wk', 3)) return safe(ack, { error: 'Calma!' });
      if (!shift) return safe(ack, { error: 'Você não começou nenhum turno.' });
      const j = C.jobOf(shift.job), t = clock(), el = t - shift.t0; shift = null;
      if (!j) return safe(ack, { error: 'Esse emprego não existe.' });
      if (el < j.secs * 1000 * .6) return safe(ack, { error: 'Rápido demais! Faça o turno com calma.' });
      if (el > C.WORK.maxSecs * 1000) return safe(ack, { error: 'O turno demorou demais e foi cancelado.' });
      if (!atWork(j.at, 4.2)) return safe(ack, { error: 'Você saiu do local de trabalho.' });
      const score = clamp(Number(d?.score) || 0, 0, 1), n = workN(uid)[j.id] || 0, rank = W.careerOf(n), a = recent(uid), over = a.length >= C.WORK.hourCap;
      const needIt = C.JOB_NEED[j.id]?.item || null; let bonus = (petB(uid).salario || 0) + (needIt ? C.JOB_ITEM_BONUS : 0); if (j.needVeh) { const v = equipped(uid); if (v) bonus += (C.VEH[v].mul - 1) * .4; }
      let pay = C.payOf(j, score, rank.mul, bonus); if (over) pay = Math.max(1, Math.round(pay * C.WORK.overMul));
      let rank2; try {
        tx(() => {
          if (needIt) take(uid, needIt); // os materiais do turno são gastos no fim (se faltar, o turno não paga)
          const p = loadProf(uid); p.bolotas += pay; saveProf(uid, p);
          db.prepare('INSERT INTO pingo_city_work(user_id,job,n) VALUES(?,?,1) ON CONFLICT(user_id,job) DO UPDATE SET n=n+1').run(uid, j.id);
          addColl(uid, 'job:done'); rank2 = W.careerOf(n + 1);
        });
      } catch (e) { return safe(ack, { error: e.message }); }
      a.push(t); lastDone.set(j.id, t);
      safe(ack, { ok: true, pay, score, over, inv: inv(uid), rank: rank2, promoted: rank2.lv > rank.lv ? rank2.name : null, work: workOut(uid), prof: c.profOut(uid) });
    });

    /* terrenos */
    socket.on('lot:buy', (d, ack) => {
      if (!rate('lot', 3)) return safe(ack, { error: 'Calma!' });
      const lot = lotNo(d?.lot); if (lot < 0) return safe(ack, { error: 'Terreno inexistente.' });
      if (!regionOk() || !nearLot(lot)) return safe(ack, { error: 'Chegue perto do terreno para comprar.' });
      if (lotRow(lot)) return safe(ack, { error: 'Esse terreno já tem dono.' });
      const mine = lotsOf(uid); if (mine.length >= C.LOT.max) return safe(ack, { error: `Cada pingo pode ter até ${C.LOT.max} terrenos.` });
      const price = C.lotPrice(mine.length), p = loadProf(uid); if (p.bolotas < price) return safe(ack, { error: `Faltam ${price - p.bolotas} Bolotas.` });
      try { tx(() => { if (lotRow(lot)) throw fail('Esse terreno já tem dono.'); p.bolotas -= price; saveProf(uid, p); db.prepare('INSERT INTO pingo_city_lot(lot,user_id,at,paid) VALUES(?,?,?,?)').run(lot, uid, clock(), price); }); } catch (e) { return safe(ack, { error: e.message }); }
      upd(lot); safe(ack, { ok: true, ...out(uid), prof: c.profOut(uid), paid: price });
    });
    socket.on('lot:sell', (d, ack) => {
      if (!rate('lot', 3)) return safe(ack, { error: 'Calma!' });
      const lot = lotNo(d?.lot), r = lot >= 0 && myLot(lot); if (!r) return safe(ack, { error: 'Esse terreno não é seu.' });
      if (!nearLot(lot)) return safe(ack, { error: 'Chegue perto do terreno.' });
      const back = Math.floor(r.paid * C.LOT.refund);
      tx(() => { db.prepare('DELETE FROM pingo_city_plot WHERE lot=?').run(lot); db.prepare('DELETE FROM pingo_city_lot WHERE lot=?').run(lot); const p = loadProf(uid); p.bolotas += back; saveProf(uid, p); });
      upd(lot); safe(ack, { ok: true, back, ...out(uid), prof: c.profOut(uid) });
    });
    const plantOne = (lot, slot, crop, p, now) => { db.prepare('INSERT INTO pingo_city_plot(lot,slot,crop,planted) VALUES(?,?,?,?)').run(lot, slot, crop, now); p.bolotas -= C.LOT_CROPS[crop].seed; };
    socket.on('lot:plant', (d, ack) => {
      if (!rate('lot', 6)) return safe(ack, { error: 'Calma!' });
      const lot = lotNo(d?.lot), crop = String(d?.crop || ''), cd = C.LOT_CROPS[crop]; if (lot < 0 || !myLot(lot)) return safe(ack, { error: 'Esse terreno não é seu.' });
      if (!cd) return safe(ack, { error: 'Planta desconhecida.' }); if (!nearLot(lot)) return safe(ack, { error: 'Chegue perto do terreno.' });
      const lv = C.farmLevel(st(uid).farm_n); if (cd.lvl > lv) return safe(ack, { error: `${cd.name} exige nível ${cd.lvl} de fazendeiro (${C.FARM_NAMES[cd.lvl]}).` });
      const have = new Set(plotsOf(lot).map(x => x.slot)), slots = d?.all ? [...Array(C.LOT.slots).keys()].filter(i => !have.has(i)) : [Math.floor(Number(d?.slot))].filter(i => i >= 0 && i < C.LOT.slots && !have.has(i));
      if (!slots.length) return safe(ack, { error: 'Não há canteiro livre.' });
      const p = loadProf(uid), total = cd.seed * slots.length; if (p.bolotas < total) return safe(ack, { error: `Faltam ${total - p.bolotas} Bolotas para as sementes.` });
      const now = clock(); tx(() => { for (const s of slots) plantOne(lot, s, crop, p, now); saveProf(uid, p); });
      upd(lot); safe(ack, { ok: true, n: slots.length, cost: total, prof: c.profOut(uid), lot: lotOut(lot) });
    });
    socket.on('lot:harvest', (d, ack) => {
      if (!rate('lot', 6)) return safe(ack, { error: 'Calma!' });
      const lot = lotNo(d?.lot); if (lot < 0 || !myLot(lot)) return safe(ack, { error: 'Esse terreno não é seu.' }); if (!nearLot(lot)) return safe(ack, { error: 'Chegue perto do terreno.' });
      const now = clock(), rows = plotsOf(lot).filter(x => (d?.all || x.slot === Math.floor(Number(d?.slot))) && ripe(x, now));
      if (!rows.length) return safe(ack, { error: 'Nada pronto para colher ainda.' });
      const got = {}, pb = petB(uid), at = attrOf(uid);
      tx(() => {
        for (const r of rows) {
          const cd = C.LOT_CROPS[r.crop]; let n = cd.y[0] + Math.floor(rnd() * (cd.y[1] - cd.y[0] + 1));
          if (rnd() < (pb.fazenda || 0) + .04 * (at.sorte || 0)) n += 1;
          got[cd.item] = (got[cd.item] || 0) + n; db.prepare('DELETE FROM pingo_city_plot WHERE lot=? AND slot=?').run(lot, r.slot);
        }
        give(uid, got); db.prepare('UPDATE pingo_city_state SET farm_n=farm_n+? WHERE user_id=?').run(rows.length, uid);
      });
      const s = st(uid); upd(lot); safe(ack, { ok: true, got, farm: { n: s.farm_n, lv: C.farmLevel(s.farm_n), name: C.FARM_NAMES[C.farmLevel(s.farm_n)] }, inv: inv(uid), prof: c.profOut(uid), lot: lotOut(lot) });
    });
    socket.on('lot:clear', (d, ack) => {
      if (!rate('lot', 6)) return safe(ack, { error: 'Calma!' });
      const lot = lotNo(d?.lot); if (lot < 0 || !myLot(lot)) return safe(ack, { error: 'Esse terreno não é seu.' }); if (!nearLot(lot)) return safe(ack, { error: 'Chegue perto do terreno.' });
      db.prepare('DELETE FROM pingo_city_plot WHERE lot=? AND slot=?').run(lot, Math.floor(Number(d?.slot))); upd(lot); safe(ack, { ok: true, lot: lotOut(lot) });
    });

    /* veículos */
    socket.on('veh:equip', (d, ack) => {
      if (!rate('veh', 3)) return safe(ack, { error: 'Calma!' });
      const id = String(d?.veh || '');
      { // no meio da água só dá para trocar por outro barco que aguente aquela água
        const tx = Math.floor(P.x / W.TS), ty = Math.floor(P.y / W.TS), need = W.BOAT_WATER[world.g[ty * W.MW + tx]] || 0;
        if (need && boatSea(id) < need) return safe(ack, { error: 'Você está na água! Volte para a terra antes de guardar ou trocar o barco.' }); } if (id === '') { db.prepare('UPDATE pingo_city_state SET veh=? WHERE user_id=?').run('', uid); st(uid); P.veh = ''; P.mulAt = 0; ns.to(chName).emit('p:veh', { id: uid, veh: '' }); return safe(ack, { ok: true, veh: '' }); }
      if (!C.VEH[id] || !vehIds(uid).includes(id)) return safe(ack, { error: 'Você não tem esse veículo. Fabrique na bancada da Cidade Aurora.' });
      st(uid); db.prepare('UPDATE pingo_city_state SET veh=? WHERE user_id=?').run(id, uid); P.veh = id; P.mulAt = 0; ns.to(chName).emit('p:veh', { id: uid, veh: id }); safe(ack, { ok: true, veh: id });
    });

    /* carrinho de venda: vende suas coisas mais caro na Cidade Aurora */
    socket.on('cart:sell', (d, ack) => {
      if (!rate('cart', 4)) return safe(ack, { error: 'Calma!' });
      const v = equipped(uid), vd = v && C.VEH[v]; if (!vd || vd.kind !== 'cart') return safe(ack, { error: 'Equipe um carrinho de venda (Carrinho de venda ou Carroça).' });
      if (!regionOk()) return safe(ack, { error: 'O carrinho vende na Cidade Aurora.' });
      const k = String(d?.item || ''), n = clamp(Math.floor(Number(d?.n)) || 1, 1, 999); if (!W.PRICE[k] || C.vehOfItem(k)) return safe(ack, { error: 'Isso não dá para vender no carrinho.' });
      const s = st(uid), sold = day() === s.cart_day ? JSON.parse(s.cart || '{}') : {}, done = sold[k] || 0;
      const farm = 1 + .03 * C.farmLevel(s.farm_n), fv = Object.values(C.LOT_CROPS).some(x => x.item === k) ? farm : 1;
      let total = 0; for (let i = 0; i < n; i++) { const idx = done + i, dm = idx < 20 ? 1 : idx < 60 ? .6 : .3; total += W.PRICE[k] * vd.sell * dm * fv * (1 + (petB(uid).venda || 0)); }
      total = Math.floor(total);
      try { tx(() => { take(uid, { [k]: n }); const p = loadProf(uid); p.bolotas += total; saveProf(uid, p); sold[k] = done + n; db.prepare('UPDATE pingo_city_state SET cart_day=?, cart=? WHERE user_id=?').run(day(), JSON.stringify(sold), uid); }); } catch (e) { return safe(ack, { error: e.message }); }
      safe(ack, { ok: true, earned: total, full: done < 20, inv: inv(uid), prof: c.profOut(uid) });
    });
  }

  return { bind, out, equipped, speedMul, boatSea, lotOut, allLots };
}

module.exports = { createCity };
