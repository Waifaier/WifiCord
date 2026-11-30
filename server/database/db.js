const { DatabaseSync } = require('node:sqlite');
const { SQLITE_PATH } = require('../storage');

const db = new DatabaseSync(SQLITE_PATH);

db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  status TEXT NOT NULL DEFAULT 'offline',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT DEFAULT NULL,
  is_deleted INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS friendships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  friend_id INTEGER NOT NULL,
  requester_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY(friend_id) REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE(user_id, friend_id)
);
CREATE TABLE IF NOT EXISTS servers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  owner_id INTEGER NOT NULL,
  invite_code TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY(owner_id) REFERENCES users(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS server_members (
  server_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  joined_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (server_id, user_id),
  FOREIGN KEY(server_id) REFERENCES servers(id) ON DELETE CASCADE,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS channels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  server_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  channel_type TEXT NOT NULL DEFAULT 'text',
  is_private INTEGER NOT NULL DEFAULT 0,
  permission_overwrites_json TEXT NOT NULL DEFAULT '{}',
  topic TEXT NOT NULL DEFAULT '',
  slowmode_seconds INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY(server_id) REFERENCES servers(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel_id INTEGER,
  from_user_id INTEGER NOT NULL,
  to_user_id INTEGER,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY(channel_id) REFERENCES channels(id) ON DELETE CASCADE,
  FOREIGN KEY(from_user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY(to_user_id) REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_channel ON messages(channel_id);
CREATE INDEX IF NOT EXISTS idx_messages_dm ON messages(from_user_id, to_user_id);
-- Até quando cada pessoa já leu cada canal (guarda o id da última mensagem
-- vista). É o que permite calcular menção/não-lida ainda persistindo depois
-- de um F5, reconexão ou o app mobile ficar fechado — antes disso os
-- indicadores viviam só na memória da aba e zeravam a cada recarregamento.
CREATE TABLE IF NOT EXISTS channel_reads (
  user_id INTEGER NOT NULL,
  channel_id INTEGER NOT NULL,
  last_read_message_id INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, channel_id),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY(channel_id) REFERENCES channels(id) ON DELETE CASCADE
);
-- Quem foi @mencionado em cada mensagem, gravado na hora do envio. Sem
-- isso não dava pra recalcular a contagem de menções não lidas depois que
-- a pessoa reconecta — só existia o evento ao vivo "mention:new".
CREATE TABLE IF NOT EXISTS message_mentions (
  message_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  PRIMARY KEY (message_id, user_id),
  FOREIGN KEY(message_id) REFERENCES messages(id) ON DELETE CASCADE,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_message_mentions_user ON message_mentions(user_id);
CREATE TABLE IF NOT EXISTS user_inventory (
  user_id INTEGER NOT NULL,
  item_id TEXT NOT NULL,
  item_type TEXT NOT NULL,
  equipped INTEGER NOT NULL DEFAULT 0,
  acquired_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, item_id),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS message_reactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  emoji TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY(message_id) REFERENCES messages(id) ON DELETE CASCADE,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE(message_id, user_id, emoji)
);
CREATE INDEX IF NOT EXISTS idx_message_reactions_message ON message_reactions(message_id);
CREATE TABLE IF NOT EXISTS creator_redemptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  reward TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE(user_id, reward)
);
CREATE INDEX IF NOT EXISTS idx_creator_redemptions_user ON creator_redemptions(user_id);
CREATE TABLE IF NOT EXISTS point_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  amount INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS admin_actions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_id INTEGER NOT NULL,
  target_user_id INTEGER,
  action TEXT NOT NULL,
  payload_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY(admin_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY(target_user_id) REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_admin_actions_target ON admin_actions(target_user_id);
CREATE TABLE IF NOT EXISTS media_files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  original_name TEXT NOT NULL,
  stored_name TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  url TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_media_files_user ON media_files(user_id, id DESC);
CREATE TABLE IF NOT EXISTS server_settings (
  server_id INTEGER PRIMARY KEY,
  settings_json TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY(server_id) REFERENCES servers(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS server_roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  server_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#99aab5',
  position INTEGER NOT NULL DEFAULT 0,
  is_default INTEGER NOT NULL DEFAULT 0,
  permissions_json TEXT NOT NULL DEFAULT '{}',
  FOREIGN KEY(server_id) REFERENCES servers(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_server_roles_server ON server_roles(server_id, position DESC);
CREATE TABLE IF NOT EXISTS server_member_roles (
  server_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  role_id INTEGER NOT NULL,
  PRIMARY KEY(server_id,user_id,role_id),
  FOREIGN KEY(server_id) REFERENCES servers(id) ON DELETE CASCADE,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY(role_id) REFERENCES server_roles(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS server_nicknames (
  server_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  nickname TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY(server_id,user_id),
  FOREIGN KEY(server_id) REFERENCES servers(id) ON DELETE CASCADE,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS user_local_nicknames (
  owner_user_id INTEGER NOT NULL,
  target_user_id INTEGER NOT NULL,
  nickname TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY(owner_user_id,target_user_id),
  FOREIGN KEY(owner_user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY(target_user_id) REFERENCES users(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  sid TEXT PRIMARY KEY,
  sess TEXT NOT NULL,
  expire_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_expire ON sessions(expire_at);
CREATE TABLE IF NOT EXISTS push_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  token TEXT NOT NULL UNIQUE,
  platform TEXT NOT NULL DEFAULT 'android',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON push_tokens(user_id);
CREATE TABLE IF NOT EXISTS blocked_users (
  blocker_id INTEGER NOT NULL,
  blocked_id INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (blocker_id, blocked_id),
  FOREIGN KEY(blocker_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY(blocked_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_blocked_users_blocked ON blocked_users(blocked_id);
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter_id INTEGER NOT NULL,
  reported_user_id INTEGER NOT NULL,
  reason TEXT NOT NULL,
  evidence_json TEXT NOT NULL DEFAULT '[]',
  context_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending',
  resolution TEXT,
  resolved_by INTEGER,
  resolved_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY(reporter_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY(reported_user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY(resolved_by) REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status, id DESC);
CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  created_by INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE SET NULL
);
`);

for (const [table, column, definition] of [
  ['users','banner_url','TEXT'], ['users','bio','TEXT'], ['users','custom_status_text','TEXT'],
  ['users','custom_status_emoji','TEXT'], ['users','points','INTEGER NOT NULL DEFAULT 0'],
  ['users','wfna','INTEGER NOT NULL DEFAULT 0'], ['users','avatar_gif_url','TEXT'], ['users','role',"TEXT NOT NULL DEFAULT 'user'"],
  ['users','decoration','TEXT'], ['users','frame','TEXT'], ['users','settings_json','TEXT'],
  ['users','admin_note','TEXT'], ['users','super_emoji_uses','INTEGER NOT NULL DEFAULT 0'], ['users','banned_until','INTEGER'], ['users','chat_muted_until','INTEGER'],
  ['users','voice_muted_until','INTEGER'], ['users','punished_until','INTEGER'], ['users','punishment_reason','TEXT'],
  ['users','rainbow_until','INTEGER'], ['servers','icon_url','TEXT'], ['servers','banner_url','TEXT'], ['servers','background_url','TEXT'],
  ['channels','channel_type',"TEXT NOT NULL DEFAULT 'text'"], ['channels','is_private','INTEGER NOT NULL DEFAULT 0'], ['channels','permission_overwrites_json',"TEXT NOT NULL DEFAULT '{}'"], ['channels','topic',"TEXT NOT NULL DEFAULT ''"], ['channels','slowmode_seconds','INTEGER NOT NULL DEFAULT 0'],
  // Categoria do canal (texto livre, ex.: "TEXTO", "VOZ") — só agrupa
  // visualmente na barra lateral (separador estilo Discord, ver
  // renderChannels() em client/js/app.js). "" = sem categoria.
  ['channels','category',"TEXT NOT NULL DEFAULT ''"],
  ['messages','edited_at','TEXT'], ['messages','pinned_at','TEXT'], ['messages','pinned_by','INTEGER'],
  // Resposta a outra mensagem (canal ou DM). Sem chave estrangeira de propósito:
  // se a original for apagada, a resposta continua e mostra "mensagem apagada".
  ['messages','reply_to_id','INTEGER'],
  // Conta do bot Pingo: um único usuário reservado (is_bot=1) que pode ser
  // "adicionado" a servidores (vira membro normal) e manda mensagem como
  // qualquer outro usuário. Ver server/services/pingoBot.js.
  ['users','is_bot','INTEGER NOT NULL DEFAULT 0'],
  // Login com Google/Facebook (server/routes/oauth.js). google_id/
  // facebook_id guardam o "sub"/"id" que o provedor manda — nunca o token
  // de acesso. auth_provider é só informativo ('local'|'google'|'facebook'
  // — uma conta pode acumular mais de um login vinculado ao mesmo email,
  // então essa coluna reflete como a conta foi CRIADA, não todos os jeitos
  // que ela pode entrar).
  ['users','google_id','TEXT'],
  ['users','facebook_id','TEXT'],
  ['users','auth_provider',"TEXT NOT NULL DEFAULT 'local'"]
]) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name);
  if (!cols.includes(column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}

// Índices únicos pros IDs de OAuth — SQLite trata NULL como "diferente de
// qualquer outro NULL" em índice único, então contas locais (sem login
// social) convivem numa coluna só sem conflito nenhum.
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id)');
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_facebook_id ON users(facebook_id)');

// Adicionar colunas de soft delete se não existirem
const userCols = db.prepare('PRAGMA table_info(users)').all().map(c => c.name);
if (!userCols.includes('deleted_at')) {
  db.exec('ALTER TABLE users ADD COLUMN deleted_at TEXT DEFAULT NULL');
}
if (!userCols.includes('is_deleted')) {
  db.exec('ALTER TABLE users ADD COLUMN is_deleted INTEGER NOT NULL DEFAULT 0');
}

// Compatibilidade com versões do node:sqlite que expõem DatabaseSync sem
// o helper .transaction(). O projeto usa transações explícitas para manter
// pontos/inventário consistentes.
if (typeof db.transaction !== 'function') {
  let transactionDepth = 0;
  db.transaction = (fn) => (...args) => {
    const savepoint = transactionDepth ? `wc_nested_${transactionDepth}` : null;
    db.exec(savepoint ? `SAVEPOINT ${savepoint}` : 'BEGIN IMMEDIATE');
    transactionDepth++;
    try {
      const result = fn(...args);
      db.exec(savepoint ? `RELEASE SAVEPOINT ${savepoint}` : 'COMMIT');
      return result;
    } catch (err) {
      try {
        if (savepoint) {
          db.exec(`ROLLBACK TO SAVEPOINT ${savepoint}`);
          db.exec(`RELEASE SAVEPOINT ${savepoint}`);
        } else db.exec('ROLLBACK');
      } catch (_) {}
      throw err;
    } finally {
      transactionDepth--;
    }
  };
}

require('../services/cosmeticStore').initialize(db);
require('./trustSafetyMigrations').applyTrustSafetyMigrations(db);
module.exports = db;
