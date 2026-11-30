// Isolated database: migration, authorization boundaries and summary lifecycle.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=path.resolve('outputs/shell-v2/models-'+Date.now());fs.mkdirSync(dir,{recursive:true});
process.env.SQLITE_PATH=path.join(dir,'test.db');process.env.UPLOAD_DIR=path.join(dir,'uploads');
delete process.env.TURSO_DATABASE_URL;delete process.env.TURSO_AUTH_TOKEN;
const db=require('../server/database/db');
try {
 const insert=db.prepare('INSERT INTO users(username,email,password_hash,display_name) VALUES(?,?,?,?)');
 for(let i=1;i<=3;i++)insert.run('test'+i,'test'+i+'@example.test','unused','Teste '+i);
 const message=db.prepare('INSERT INTO messages(from_user_id,to_user_id,content) VALUES(?,?,?)');
 message.run(2,1,'Histórico antigo');
 let Summary=require('../server/models/DirectSummary');
 assert.equal(Summary.listForUser(1)[0].unread,0);
 const fresh=Number(message.run(2,1,'Nova mensagem').lastInsertRowid);
 assert.equal(Summary.listForUser(1)[0].unread,1);
 delete require.cache[require.resolve('../server/models/DirectSummary')];Summary=require('../server/models/DirectSummary');
 assert.equal(Summary.listForUser(1)[0].unread,1,'restart must not mark new messages read');
 assert.deepEqual(Summary.listForUser(3),[]);assert.deepEqual(Summary.listForUser(1,3),[]);
 db.prepare('UPDATE messages SET content=?,edited_at=datetime(\'now\') WHERE id=?').run('Editada',fresh);
 assert.equal(Summary.listForUser(1)[0].last.preview,'Editada');assert.equal(Summary.listForUser(1)[0].last.edited,true);
 Summary.markRead(1,2);Summary.markRead(1,2);assert.equal(Summary.listForUser(1)[0].unread,0);
 db.prepare('DELETE FROM messages WHERE id=?').run(fresh);assert.equal(Summary.listForUser(1)[0].last.preview,'Histórico antigo');
 for(const [mime,label]of [['image/png','Imagem'],['image/gif','GIF'],['video/mp4','Vídeo'],['audio/ogg','Áudio']])assert.equal(Summary.previewOf('__MEDIA__:'+JSON.stringify({mime,url:'https://private.invalid/secret'})).text,label);
 assert.equal(Summary.previewOf('__PINGOSTICKER__:secret').text,'Figurinha');
 const Favorites=require('../server/models/FriendFavorite');
 assert.throws(()=>Favorites.set(1,2,true),e=>e.status===403);
 db.prepare("INSERT INTO friendships(user_id,friend_id,requester_id,status) VALUES(1,2,1,'accepted')").run();
 Favorites.set(1,2,true);Favorites.set(2,1,true);assert.deepEqual(Favorites.list(1),[2]);assert.deepEqual(Favorites.list(3),[]);
 Favorites.clearPair(1,2);assert.deepEqual(Favorites.list(1),[]);assert.deepEqual(Favorites.list(2),[]);
 const result={ok:true,checks:['histórico inicial lido','migração idempotente','novas mensagens não lidas','leitura idempotente','edição e exclusão atualizam prévia','mídia sem URL','isolamento por participante','favoritos e limpeza nos dois sentidos']};
 fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({dir,...result}));
} finally { db.close(); }
