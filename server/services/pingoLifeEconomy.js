'use strict';
const crypto=require('node:crypto');
const CATALOG=Object.freeze(Object.fromEntries([
 ['vaso-flor','Vaso florido',6,'plant'], ['vaso-cacto','Cacto do sol',8,'plant'],
 ['tapete-listrado','Tapete listrado',6,'rug'], ['tapete-bordado','Tapete bordado',8,'rug'],
].map(([id,name,price,slot])=>[id,Object.freeze({id,name,price,slot,asset:id+'.svg'})])));
const ROUNDS=5, MIN_STEP_MS=500, MAX_GAME_MS=300000, REWARD_PER_CORRECT=2;
const SEQUENCE_FRAME_MS=650, SEQUENCE_LEAD_MS=600;
function createPingoLifeEconomy(db,clock=Date.now,random=()=>crypto.randomInt(3)) {
 db.exec(`CREATE TABLE IF NOT EXISTS pingo_wallet(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,balance INTEGER NOT NULL DEFAULT 0 CHECK(balance>=0));
 CREATE TABLE IF NOT EXISTS pingo_owned(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,item_id TEXT NOT NULL,PRIMARY KEY(user_id,item_id));
 CREATE TABLE IF NOT EXISTS pingo_room(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,plant TEXT);
 CREATE TABLE IF NOT EXISTS pingo_economy_ops(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,op_id TEXT NOT NULL,kind TEXT NOT NULL,result TEXT NOT NULL,PRIMARY KEY(user_id,op_id));
 CREATE TABLE IF NOT EXISTS pingo_economy_ledger(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,kind TEXT NOT NULL,reference TEXT NOT NULL,amount INTEGER NOT NULL,created_at INTEGER NOT NULL,UNIQUE(user_id,kind,reference));
 CREATE TABLE IF NOT EXISTS pingo_game_rounds(id TEXT PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,step INTEGER NOT NULL DEFAULT 0,correct INTEGER NOT NULL DEFAULT 0,target INTEGER NOT NULL,started_at INTEGER NOT NULL,last_at INTEGER NOT NULL,finished_at INTEGER,reward INTEGER);
 CREATE INDEX IF NOT EXISTS pingo_game_user ON pingo_game_rounds(user_id,started_at);`);
 // Additive migration: old plants and in-flight figure games remain valid.
 const columns=table=>db.prepare(`PRAGMA table_info(${table})`).all().map(c=>c.name);
 db.transaction(()=>{
  if(!columns('pingo_room').includes('rug'))db.exec('ALTER TABLE pingo_room ADD COLUMN rug TEXT');
  if(!columns('pingo_game_rounds').includes('sequence'))db.exec('ALTER TABLE pingo_game_rounds ADD COLUMN sequence TEXT');
 })();
 const error=(msg,status=400)=>Object.assign(new Error(msg),{status});
 const uuid=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
 const init=user=>{db.prepare('INSERT OR IGNORE INTO pingo_wallet(user_id) VALUES(?)').run(user);db.prepare('INSERT OR IGNORE INTO pingo_room(user_id) VALUES(?)').run(user)};
 const current=user=>{init(user);return {balance:db.prepare('SELECT balance FROM pingo_wallet WHERE user_id=?').get(user).balance,owned:db.prepare('SELECT item_id FROM pingo_owned WHERE user_id=? ORDER BY item_id').all(user).map(row=>row.item_id),...db.prepare('SELECT plant,rug FROM pingo_room WHERE user_id=?').get(user),userId:user,pendingGameId:db.prepare('SELECT id FROM pingo_game_rounds WHERE user_id=? AND finished_at IS NULL ORDER BY started_at DESC LIMIT 1').get(user)?.id||null,catalog:Object.values(CATALOG)}};
 const snapshot=db.transaction(user=>current(user));
 const replay=(user,id,kind)=>{if(!uuid(id))throw error('Identificador inválido.');const row=db.prepare('SELECT kind,result FROM pingo_economy_ops WHERE user_id=? AND op_id=?').get(user,id);if(row&&row.kind!==kind)throw error('Identificador já utilizado.',409);return row?JSON.parse(row.result):null};
 const remember=(user,id,kind,result)=>db.prepare('INSERT INTO pingo_economy_ops(user_id,op_id,kind,result) VALUES(?,?,?,?)').run(user,id,kind,JSON.stringify(result));
 const newSequence=step=>Array.from({length:step+2},()=>random());
 const minimum=sequence=>sequence?SEQUENCE_LEAD_MS+sequence.length*SEQUENCE_FRAME_MS:MIN_STEP_MS;
 const view=g=>{const sequence=g.sequence?JSON.parse(g.sequence):null;return {gameId:g.id,step:g.step,total:ROUNDS,correct:g.correct,sequence:g.step<ROUNDS?sequence:null,target:g.step<ROUNDS?g.target:null,minStepMs:minimum(sequence),sequenceFrameMs:SEQUENCE_FRAME_MS,sequenceLeadMs:SEQUENCE_LEAD_MS,finished:g.finished_at!==null}};
 const resume=(user,id)=>{
  if(!uuid(id))throw error('Partida inválida.');
  const g=db.prepare('SELECT * FROM pingo_game_rounds WHERE id=? AND user_id=?').get(id,user);
  if(!g)throw error('Partida indisponível.',404);
  if(g.step<ROUNDS&&(g.finished_at!==null||clock()-g.started_at>MAX_GAME_MS))throw error('Partida expirada.',409);
  return view(g);
 };
 const start=db.transaction(user=>{
  init(user);const now=clock();
  // Never discard completed, unclaimed rewards when starting another game.
  db.prepare('UPDATE pingo_game_rounds SET finished_at=?,reward=0 WHERE user_id=? AND finished_at IS NULL AND step<?').run(now,user,ROUNDS);
  const id=crypto.randomUUID(),sequence=newSequence(0);
  db.prepare('INSERT INTO pingo_game_rounds(id,user_id,target,sequence,started_at,last_at) VALUES(?,?,?,?,?,?)').run(id,user,sequence[0],JSON.stringify(sequence),now,now);
  return resume(user,id);
 });
 const turn=db.transaction((user,id,op,choice,expectedStep)=>{
  if(!uuid(id))throw error('Jogada inválida.');
  if(!(Number.isInteger(choice)&&choice>=0&&choice<=2)&&!(Array.isArray(choice)&&choice.length>=2&&choice.length<=6&&choice.every(n=>Number.isInteger(n)&&n>=0&&n<=2)))throw error('Jogada inválida.');
  const kind=`turn:${id}:${JSON.stringify(choice)}`;const old=replay(user,op,kind);if(old)return old;
  const g=db.prepare('SELECT * FROM pingo_game_rounds WHERE id=? AND user_id=?').get(id,user);if(!g||g.finished_at!==null)throw error('Partida indisponível.',404);
  const now=clock();if(now-g.started_at>MAX_GAME_MS)throw error('Partida expirada.',409);if(g.step>=ROUNDS)throw error('Partida já terminou.',409);
  const sequence=g.sequence?JSON.parse(g.sequence):null;
  if(sequence&&(!Array.isArray(choice)||choice.length!==sequence.length||expectedStep!==g.step))throw error('Sequência ou rodada inválida.',409);
  if(now-g.last_at<minimum(sequence))throw error('Espere a sequência terminar antes da próxima jogada.',429);
  const hit=sequence?choice.every((n,i)=>n===sequence[i]):choice===g.target;
  const correct=g.correct+(hit?1:0),step=g.step+1,next=sequence?newSequence(step):null,target=next?next[0]:random();
  db.prepare('UPDATE pingo_game_rounds SET step=?,correct=?,target=?,sequence=?,last_at=? WHERE id=?').run(step,correct,target,next?JSON.stringify(next):null,now,id);
  const result={...view({...g,step,correct,target,sequence:next?JSON.stringify(next):null}),hit};remember(user,op,kind,result);return result;
 });
 const finish=db.transaction((user,id)=>{
  if(!uuid(id))throw error('Partida inválida.');const g=db.prepare('SELECT * FROM pingo_game_rounds WHERE id=? AND user_id=?').get(id,user);if(!g)throw error('Partida indisponível.',404);init(user);
  if(g.finished_at!==null){if(g.reward===0&&g.step<ROUNDS)throw error('Partida cancelada.',409);return {reward:g.reward,correct:g.correct,...current(user)}}
  const now=clock();if(g.step!==ROUNDS||g.last_at-g.started_at>MAX_GAME_MS)throw error('Conclua as cinco rodadas antes de receber.',409);
  const reward=Math.min(ROUNDS*REWARD_PER_CORRECT,g.correct*REWARD_PER_CORRECT);db.prepare('UPDATE pingo_game_rounds SET finished_at=?,reward=? WHERE id=? AND finished_at IS NULL').run(now,reward,id);db.prepare('UPDATE pingo_wallet SET balance=balance+? WHERE user_id=?').run(reward,user);db.prepare('INSERT INTO pingo_economy_ledger(user_id,kind,reference,amount,created_at) VALUES(?,?,?,?,?)').run(user,'game',id,reward,now);return {reward,correct:g.correct,...current(user)};
 });
 const purchase=db.transaction((user,id,item)=>{
  if(!Object.hasOwn(CATALOG,item||''))throw error('Item inválido.');const kind='buy:'+item;const old=replay(user,id,kind);if(old)return {...old,...current(user)};const product=CATALOG[item];init(user);if(db.prepare('SELECT 1 FROM pingo_owned WHERE user_id=? AND item_id=?').get(user,item))throw error('Você já possui este item.',409);
  const result=db.prepare('UPDATE pingo_wallet SET balance=balance-? WHERE user_id=? AND balance>=?').run(product.price,user,product.price);if(!result.changes)throw error('Moedas insuficientes.',409);
  db.prepare('INSERT INTO pingo_owned(user_id,item_id) VALUES(?,?)').run(user,item);db.prepare('INSERT INTO pingo_economy_ledger(user_id,kind,reference,amount,created_at) VALUES(?,?,?,?,?)').run(user,'purchase',id,-product.price,clock());const receipt={purchased:item};remember(user,id,kind,receipt);return {...receipt,...current(user)};
 });
 const equipSlot=db.transaction((user,slot,item)=>{
  if(!['plant','rug'].includes(slot))throw error('Espaço inválido.');init(user);
  if(item!==null&&(!Object.hasOwn(CATALOG,item)||CATALOG[item].slot!==slot||!db.prepare('SELECT 1 FROM pingo_owned WHERE user_id=? AND item_id=?').get(user,item)))throw error('Item não disponível.',403);
  // Column name is restricted to the two constants above.
  db.prepare(`UPDATE pingo_room SET ${slot}=? WHERE user_id=?`).run(item,user);return current(user);
 });
 const equip=(user,item)=>equipSlot(user,'plant',item);
 return {snapshot,start,resume,turn,finish,purchase,equip,equipSlot};
}
module.exports={createPingoLifeEconomy,ROUNDS,MIN_STEP_MS,MAX_GAME_MS};
