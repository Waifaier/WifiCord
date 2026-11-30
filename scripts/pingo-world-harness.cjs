'use strict';
// Servidor mínimo só com o Pingo Life + Casa + Mundo do Pingo, para testar o jogo localmente
// (com Playwright) sem precisar do WifiCord inteiro. Usa um SQLite temporário e troca por
// versões simples os módulos do app principal que o Mundo só usa de passagem (login, admin, auditoria).
//
//   node scripts/pingo-world-harness.cjs [porta] [arquivo.db]
//   GET /__login?name=Fulano  → cria/entra como esse usuário e redireciona para o jogo
const path = require('node:path');
const fs = require('node:fs');
const Module = require('node:module');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.join(__dirname, '..');
const PORT = Number(process.argv[2] || 3999);
const DBFILE = process.argv[3] || path.join(require('node:os').tmpdir(), 'pingo-harness.db');

const db = new DatabaseSync(DBFILE);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
db.exec(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, email TEXT, password_hash TEXT, display_name TEXT NOT NULL, avatar_url TEXT, status TEXT DEFAULT 'online', role TEXT DEFAULT 'user', points INTEGER DEFAULT 0, wfna INTEGER DEFAULT 0, banned_until INTEGER DEFAULT 0, is_deleted INTEGER DEFAULT 0, settings_json TEXT, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS friendships (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, friend_id INTEGER, requester_id INTEGER, status TEXT DEFAULT 'pending');`);
// mesmo helper de transação do server/database/db.js
let depth = 0;
db.transaction = fn => (...args) => {
  const sp = depth ? `h_${depth}` : null; db.exec(sp ? `SAVEPOINT ${sp}` : 'BEGIN IMMEDIATE'); depth++;
  try { const r = fn(...args); db.exec(sp ? `RELEASE SAVEPOINT ${sp}` : 'COMMIT'); return r; }
  catch (e) { try { if (sp) { db.exec(`ROLLBACK TO SAVEPOINT ${sp}`); db.exec(`RELEASE SAVEPOINT ${sp}`); } else db.exec('ROLLBACK'); } catch { /* já desfeito */ } throw e; }
  finally { depth--; }
};

const User = {
  findById: id => db.prepare('SELECT * FROM users WHERE id=?').get(Number(id)) || null,
  findByUsername: n => db.prepare('SELECT * FROM users WHERE username=?').get(String(n)) || null,
  isBanned: () => false,
  publicUser: u => u && { id: u.id, username: u.username, displayName: u.display_name, avatarUrl: u.avatar_url, role: u.role, points: u.points },
  addPoints(id, n) { db.prepare('UPDATE users SET points=points+? WHERE id=?').run(n, id); return User.findById(id); },
};
const anyFn = obj => new Proxy(obj, { get: (t, k) => (k in t ? t[k] : () => null) });
const stubs = {
  'server/database/db': db,
  'server/models/User': anyFn(User),
  'server/models/Friendship': anyFn({ areFriends: () => false, listFriends: () => [] }),
  'server/routes/auth': { requireAuth: (req, res, next) => (req.session?.userId && User.findById(req.session.userId) ? next() : res.status(401).json({ error: 'Não autenticado.' })) },
  'server/utils/adminMfaAssurance': { hasFreshAdminMfaSession: () => true },
  'server/services/securityAudit': { createSecurityAudit: () => anyFn({}) },
  'server/services/commands/zoeira': anyFn({ list: () => [] }),
  'server/services/commands/kit': anyFn({}),
  'server/services/commands/admin': anyFn({}),
  'server/services/adminMutation': { runAuditedAdminMutation: (opts, fn) => (typeof opts === 'function' ? opts() : fn()) },
};
const origResolve = Module._resolveFilename, origLoad = Module._load;
const keyOf = abs => path.relative(ROOT, abs).replace(/\\/g, '/').replace(/\.js$/, '');
Module._load = function (request, parent, isMain) {
  if (parent && request.startsWith('.')) { const k = keyOf(path.resolve(path.dirname(parent.filename), request)); if (k in stubs) return stubs[k]; }
  return origLoad.call(this, request, parent, isMain);
};
void origResolve;

const express = require('express');
const session = require('express-session');
const http = require('node:http');
const { Server } = require('socket.io');

const app = express();
const sessionMiddleware = session({ secret: 'harness', resave: false, saveUninitialized: false });
app.use(express.json({ limit: '1mb' }));
app.use(sessionMiddleware);
app.get('/__login', (req, res) => {
  const name = String(req.query.name || 'Tester').replace(/[^\w-]/g, '').slice(0, 20) || 'Tester';
  let u = User.findByUsername(name);
  if (!u) { db.prepare('INSERT INTO users(username,email,display_name,role) VALUES(?,?,?,?)').run(name, name + '@x', name, req.query.admin ? 'admin' : 'user'); u = User.findByUsername(name); }
  req.session.userId = u.id;
  req.session.save(() => res.redirect(String(req.query.to || '/pingo-life2/')));
});
app.get('/__me', (req, res) => res.json({ id: req.session.userId || null }));
app.use('/api/pingo-life', require(path.join(ROOT, 'server/routes/pingoLife')));
app.use(express.static(path.join(ROOT, 'client'), { etag: false, maxAge: 0 }));

const server = http.createServer(app);
const io = new Server(server);
io.engine.use(sessionMiddleware);
try { require(path.join(ROOT, 'server/services/pingoLifeCoop')).mountPingoCoop(io); } catch (e) { console.warn('coop:', e.message); }
const casa = require(path.join(ROOT, 'server/services/pingoHouse'));
casa.mountPingoHouse(io, casa.shared(db), db);
const mw = require(path.join(ROOT, 'server/services/pingoWorld'));
mw.createPingoWorld(db, casa.shared(db), () => false).then(w => { w.mount(io); require(path.join(ROOT, 'server/routes/pingoWorld')).attach(w); console.log('mundo pronto'); })
  .catch(e => { console.error('Mundo do Pingo:', e); process.exit(1); });
server.listen(PORT, () => console.log('harness em http://localhost:' + PORT + ' db=' + DBFILE));
if (fs.existsSync && process.env.HARNESS_EXIT_AFTER) setTimeout(() => process.exit(0), Number(process.env.HARNESS_EXIT_AFTER));
