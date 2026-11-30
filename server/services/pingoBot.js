// Conta do bot Pingo: um usuário reservado (is_bot=1) que pode ser
// "adicionado" a um servidor (vira membro normal, com um cargo próprio) e
// responde a comandos "/..." digitados no chat, igual um bot de Discord
// com prefixo. Ver server/services/pingoCommands.js pros comandos de texto
// e server/services/pingoVoice.js pro comando de música/voz.
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const db = require('../database/db');
const User = require('../models/User');
const ServerModel = require('../models/Server');
const Channel = require('../models/Channel');
const Message = require('../models/Message');
const Commands = require('./pingoCommands');

const PINGO_USERNAME = 'pingo';
const PINGO_DISPLAY_NAME = 'Pingo';
// E-mail/placeholder reservados — nunca usados pra login de verdade (ver a
// trava extra em server/routes/auth.js, is_bot bloqueia o /login mesmo que
// alguém descubra a senha aleatória abaixo).
const PINGO_EMAIL = 'pingo@bot.wificord.local';

let cachedId = null;

function channelRoom(channelId) {
  return 'channel:' + channelId;
}
function serverRoom(serverId) {
  return 'server:' + serverId;
}

// Cria a conta do Pingo da primeira vez que o servidor sobe (idempotente —
// se já existe, só devolve o usuário). A senha é um valor aleatório que
// nunca é mostrado nem guardado em lugar nenhum fora do hash.
function ensurePingoUser() {
  if (cachedId) {
    const existing = User.findById(cachedId);
    if (existing) return existing;
  }
  let row = db.prepare('SELECT * FROM users WHERE is_bot = 1 LIMIT 1').get();
  if (!row) {
    const randomPassword = crypto.randomBytes(24).toString('hex');
    const hash = bcrypt.hashSync(randomPassword, 10);
    const info = db
      .prepare(
        `INSERT INTO users (username, email, password_hash, display_name, status, is_bot)
         VALUES (?, ?, ?, ?, 'online', 1)`
      )
      .run(PINGO_USERNAME, PINGO_EMAIL, hash, PINGO_DISPLAY_NAME);
    row = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
    console.log('🩵 Conta do Pingo criada (id ' + row.id + ').');
  }
  cachedId = row.id;
  return row;
}

function getPingoId() {
  return ensurePingoUser().id;
}

// Garante um cargo "Pingo" (cor ciano, sem permissões administrativas) pra
// não misturar o bot com o cargo padrão "Membro" nem precisar dar
// permissão nenhuma de moderação a ele.
function ensurePingoRole(serverId) {
  const existing = db.prepare("SELECT * FROM server_roles WHERE server_id=? AND name='Pingo' LIMIT 1").get(serverId);
  if (existing) return existing;
  ServerModel.ensureRoles(serverId);
  return ServerModel.createRole(serverId, 'Pingo', '#3feed0', 40, { sendMessages: true, connectVoice: true });
}

// Adiciona o Pingo como membro de um servidor (idempotente) e manda uma
// mensagem de apresentação no primeiro canal de texto disponível.
function addToServer(serverId, io) {
  const pingo = ensurePingoUser();
  const alreadyMember = ServerModel.isMember(serverId, pingo.id);
  db.prepare('INSERT OR IGNORE INTO server_members (server_id, user_id) VALUES (?, ?)').run(serverId, pingo.id);
  const role = ensurePingoRole(serverId);
  db.prepare('INSERT OR IGNORE INTO server_member_roles(server_id,user_id,role_id) VALUES (?,?,?)').run(serverId, pingo.id, role.id);
  if (!alreadyMember) {
    const channels = Channel.listForServer(serverId).filter((c) => (c.channel_type || 'text') === 'text');
    const firstChannel = channels[0];
    if (firstChannel) {
      reply(io, firstChannel.id, 'Oi, eu sou o Pingo! 🩵 Mandem **/ajuda** aqui no chat pra ver tudo que eu sei fazer.');
    }
  }
  return true;
}

// Publica uma mensagem como o Pingo num canal, do mesmo jeito que uma
// mensagem normal de usuário (ver channel:message em server/sockets/index.js)
// — assim ela aparece em tempo real pra quem está no canal e fica salva no
// histórico igual qualquer outra.
function reply(io, channelId, content) {
  if (!content) return null;
  const pingoId = getPingoId();
  const saved = Message.toPublic(Message.createChannelMessage(channelId, pingoId, content));
  saved.reactions = [];
  const channel = Channel.findById(channelId);
  if (channel) {
    saved.serverId = channel.server_id;
    saved.channelName = channel.name;
  }
  if (io) io.to(channelRoom(channelId)).emit('channel:message', saved);
  return saved;
}

// Chamado pelo socket handler de channel:message pra TODA mensagem enviada
// num canal de servidor onde o Pingo é membro. Se não for um comando
// "/algo", não faz nada (devolve false). Processa de forma assíncrona e não
// bloqueia o envio da mensagem original do usuário.
function maybeHandleCommand({ io, channel, userId, content, commandEntities, adminMfaVerified = false, adminAuthenticatedAt = 0, onResult }) {
  if (!channel || !Commands.isCommand(content)) return false;
  const pingoId = getPingoId();
  if (!ServerModel.isMember(channel.server_id, pingoId)) return false;
  const ctx = {
    content,
    commandEntities,
    adminMfaVerified,
    adminAuthenticatedAt,
    channel,
    serverId: channel.server_id,
    userId,
    io,
    User,
    ServerModel,
    Channel,
    Message,
    db,
  };
  Commands.dispatch(ctx)
    .then((result) => {
      // Normalmente um comando devolve uma string só (uma resposta). Alguns
      // comandos novos (ex.: /piada, /abraçar, /pingo dançar) devolvem um
      // array de strings pra mandar MAIS de uma mensagem em sequência — a
      // segunda costuma ser uma figurinha oficial do Pingo Pack
      // ("__PINGOSTICKER__:pingo_x", ver server/data/pingoStickers.js), que
      // é como o comando de texto "conversa" com o mascote-figurinha sem
      // misturar os dois sistemas (ver onPingoSticker em client/js/pingo.js).
      if (!result) { onResult?.({}); return; }
      const parts = Array.isArray(result) ? result : [result];
      parts.forEach((part) => {
        if (part) reply(io, channel.id, part);
      });
      // A interface distingue aceitação de falha; a resposta continua no chat.
      onResult?.(ctx.commandError?{error:ctx.commandError}:{});
    })
    .catch((err) => { console.error('Pingo: erro processando comando:', err); onResult?.({error:'Não foi possível concluir o comando.'}); });
  return true;
}

module.exports = {
  PINGO_USERNAME,
  ensurePingoUser,
  getPingoId,
  addToServer,
  reply,
  maybeHandleCommand,
  channelRoom,
  serverRoom,
};
