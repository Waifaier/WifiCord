// Conversas diretas para a tela inicial e a lista de amigos: a última
// mensagem real de cada conversa e quantas não foram lidas, numa consulta
// agrupada (sem uma consulta por conversa). Mensagens apagadas somem da
// tabela (Message.deleteById), então a "última" é sempre a que existe agora;
// edições aparecem porque a prévia é montada do conteúdo atual.
const db = require('../database/db');

const readsTableExisted = !!db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'dm_reads'").get();
db.exec(`
CREATE TABLE IF NOT EXISTS dm_reads (
  user_id INTEGER NOT NULL,
  other_user_id INTEGER NOT NULL,
  last_read_message_id INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, other_user_id)
);
CREATE INDEX IF NOT EXISTS idx_messages_dm_to ON messages(to_user_id, from_user_id);
`);
// Primeira vez: o histórico que já existia conta como lido (senão toda
// conversa antiga apareceria com centenas de não lidas depois do deploy).
if (!readsTableExisted) {
  db.exec(`
    INSERT OR IGNORE INTO dm_reads (user_id, other_user_id, last_read_message_id)
    SELECT to_user_id, from_user_id, MAX(id) FROM messages
    WHERE channel_id IS NULL AND to_user_id IS NOT NULL
    GROUP BY to_user_id, from_user_id
  `);
}

const STICKER_PREFIXES = ['__COSMETIC_STICKER__:', '__STICKER__:', '__PINGOSTICKER__:'];

// Prévia legível do conteúdo, sem expor URLs nem JSON internos.
function previewOf(content) {
  const raw = String(content || '');
  if (raw.startsWith('__MEDIA__:')) {
    let media = {};
    try { media = JSON.parse(raw.slice('__MEDIA__:'.length)) || {}; } catch (_) {}
    const mime = String(media.mime || '').toLowerCase();
    if (mime.startsWith('image/')) return { kind: mime === 'image/gif' ? 'gif' : 'image', text: mime === 'image/gif' ? 'GIF' : 'Imagem' };
    if (mime.startsWith('video/')) return { kind: 'video', text: 'Vídeo' };
    if (mime.startsWith('audio/')) return { kind: 'audio', text: 'Áudio' };
    const name = String(media.name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    return { kind: 'file', text: name ? 'Arquivo · ' + name : 'Arquivo' };
  }
  if (STICKER_PREFIXES.some(p => raw.startsWith(p))) return { kind: 'sticker', text: 'Figurinha' };
  if (raw.startsWith('__SUPER__:')) return { kind: 'super', text: ('Super emoji ' + raw.slice('__SUPER__:'.length).trim()).slice(0, 40) };
  const text = raw.replace(/\s+/g, ' ').trim();
  return { kind: 'text', text: text.length > 120 ? text.slice(0, 117) + '…' : text };
}

const DirectSummary = {
  previewOf,

  // withUserId opcional: recalcula só uma conversa (eventos em tempo real).
  listForUser(userId, withUserId = null, limit = 50) {
    const me = Number(userId);
    const other = withUserId == null ? null : Number(withUserId);
    const pairFilter = other == null ? '' : ' AND p.other = ?';
    const params = other == null ? [me, me] : [me, me, other];
    const rows = db.prepare(`
      WITH sides AS (
        SELECT to_user_id AS other, MAX(id) AS last_id FROM messages
          WHERE channel_id IS NULL AND from_user_id = ? AND to_user_id IS NOT NULL GROUP BY to_user_id
        UNION ALL
        SELECT from_user_id AS other, MAX(id) AS last_id FROM messages
          WHERE channel_id IS NULL AND to_user_id = ? GROUP BY from_user_id
      ),
      pairs AS (SELECT other, MAX(last_id) AS last_id FROM sides GROUP BY other)
      SELECT p.other AS other, m.id AS id, m.from_user_id AS from_user_id, m.content AS content,
             m.created_at AS created_at, m.edited_at AS edited_at
      FROM pairs p JOIN messages m ON m.id = p.last_id
      WHERE 1 = 1${pairFilter}
      ORDER BY m.id DESC
      LIMIT ${Math.max(1, Math.min(200, Number(limit) || 50))}
    `).all(...params);
    if (!rows.length) return [];
    // Não lidas: mensagens do outro para mim depois da última leitura,
    // contadas numa única consulta agrupada por remetente.
    const unreadRows = db.prepare(`
      SELECT m.from_user_id AS other, COUNT(*) AS n
      FROM messages m
      LEFT JOIN dm_reads r ON r.user_id = ? AND r.other_user_id = m.from_user_id
      WHERE m.channel_id IS NULL AND m.to_user_id = ? AND m.id > COALESCE(r.last_read_message_id, 0)${other == null ? '' : ' AND m.from_user_id = ?'}
      GROUP BY m.from_user_id
    `).all(...(other == null ? [me, me] : [me, me, other]));
    const unread = new Map(unreadRows.map(u => [Number(u.other), Number(u.n)]));
    return rows.map(r => {
      const preview = previewOf(r.content);
      return {
        withUserId: r.other,
        unread: unread.get(Number(r.other)) || 0,
        last: {
          id: r.id,
          fromUserId: r.from_user_id,
          mine: Number(r.from_user_id) === me,
          kind: preview.kind,
          preview: preview.text,
          createdAt: r.created_at,
          edited: !!r.edited_at,
        },
      };
    });
  },

  // Marca como lido até a mensagem mais recente que o outro enviou.
  markRead(userId, otherUserId) {
    const me = Number(userId), other = Number(otherUserId);
    const last = db.prepare('SELECT MAX(id) AS id FROM messages WHERE channel_id IS NULL AND from_user_id = ? AND to_user_id = ?').get(other, me);
    const lastId = Number(last?.id || 0);
    db.prepare(`
      INSERT INTO dm_reads (user_id, other_user_id, last_read_message_id, updated_at) VALUES (?, ?, ?, datetime('now'))
      ON CONFLICT(user_id, other_user_id) DO UPDATE SET
        last_read_message_id = MAX(dm_reads.last_read_message_id, excluded.last_read_message_id),
        updated_at = excluded.updated_at
    `).run(me, other, lastId);
    return lastId;
  },
};

module.exports = DirectSummary;
