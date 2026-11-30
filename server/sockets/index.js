const Channel = require('../models/Channel');
const db = require('../database/db');
const { createAutomod } = require('../services/automod');
const automod = createAutomod(db);
const ServerModel = require('../models/Server');
const Friendship = require('../models/Friendship');
const Message = require('../models/Message');
const User = require('../models/User');
const ChannelRead = require('../models/ChannelRead');
const { sendIncomingCallPush, sendMessagePush } = require('../services/push');
const PingoBot = require('../services/pingoBot');
const PingoVoice = require('../services/pingoVoice');
const Slash = require('../services/slashCommands');
// Deduplicação por usuário também sobrevive à reconexão do socket (10 min).
const slashRequests = new Map();
const slashExecutionTimes = new Map();
const { PINGO_PACK_IDS } = require('../data/pingoStickers');
const recentRewards = new Map();

const MAX_MESSAGE_LENGTH = 2000;
const OFFLINE_DELAY_MS = 5000;
const SUPER_EMOJIS = new Set(['🌈','⚡','🚀','💥','🔥','❄️','🎉','💜','🌀','🎆','🪩','💀','😎']);
const AVATAR_BACKFLIP_ALLOWLIST = new Set(['nanowano', 'waifaier', 'desh', 'neutron']);

const onlineSockets = new Map(); // userId -> Set(socketId)
const offlineTimers = new Map(); // userId -> Timeout
const serverCallDisconnectTimers = new Map(); // userId:serverId:channelId -> Timeout
const lastChannelMessageAt = new Map(); // "channelId:userId" -> timestamp (para slowmode)

function serverCallPresenceKey(userId, serverId, channelId) {
  return `${userId}:${serverId}:${channelId}`;
}

function allowSlashExecution(userId,now=Date.now()){
  const key=String(userId),times=(slashExecutionTimes.get(key)||[]).filter(at=>now-at<10000);
  if(times.length>=20){slashExecutionTimes.set(key,times);return false;}
  times.push(now);slashExecutionTimes.set(key,times);
  if(slashExecutionTimes.size>10000){for(const [id,events] of slashExecutionTimes){if(!events.length||now-events[events.length-1]>=10000)slashExecutionTimes.delete(id);if(slashExecutionTimes.size<=8000)break;}}
  return true;
}

// "Ligação perdida": se quem está sendo chamado não tem nenhum socket
// conectado no momento (app fechado, ou em segundo plano e o Android matou
// a conexão — ver o comentário grande sobre isso em client/js/call.js), a
// oferta ia direto pro quarto vazio (io.to(userRoom(toUserId))) e se
// perdia pra sempre: reabrir o app minutos depois não mostrava nada,
// enquanto quem ligou continuava "chamando" pro outro lado indefinidamente
// (não tinha timeout nenhum — ver ringTimer em call.js). Guarda a última
// oferta de cada pessoa por um tempo curto (mesmo prazo do toque) e
// reenvia assim que o socket dela conecta de novo.
const pendingCalls = new Map(); // toUserId -> { fromUserId, sdp, callType, at }
const PENDING_CALL_TTL_MS = 45000;

// Prévia curta do conteúdo pra notificação push (mesma ideia de
// contentPreview em client/js/notifications.js, mas do lado do servidor —
// aqui não tem acesso a essa função do cliente).
function pushPreview(content) {
  const raw = String(content || '');
  if (raw.startsWith('__MEDIA__:')) return '📎 Enviou um arquivo';
  if (raw.startsWith('__COSMETIC_STICKER__:') || raw.startsWith('__STICKER__:') || raw.startsWith('__PINGOSTICKER__:')) return '✨ Enviou uma figurinha';
  if (raw.startsWith('__SUPER__:')) return '✨ Enviou um super emoji';
  return raw.length > 160 ? raw.slice(0, 157) + '…' : raw;
}

function userRoom(userId) {
  return 'user:' + userId;
}
function serverRoom(serverId) {
  return 'server:' + serverId;
}
function channelRoom(channelId) {
  return 'channel:' + channelId;
}
function dmRoom(userA, userB) {
  const pair = [userA, userB].sort((a, b) => a - b);
  return 'dm:' + pair[0] + ':' + pair[1];
}

// Lê, a partir das salas do socket.io, quem está conectado agora numa call
// de canal de voz de servidor (sem precisar guardar estado à parte).
function voiceRoomOccupants(io, serverId, channelId) {
  const room = 'server-call:' + serverId + ':' + channelId;
  const roomSet = io.sockets.adapter.rooms.get(room);
  const ids = [];
  if (roomSet) {
    for (const sid of roomSet) {
      const peer = io.sockets.sockets.get(sid);
      if (peer && peer.userId) ids.push(Number(peer.userId));
    }
  }
  // Pingo envia áudio sem socket de navegador: inclui a sessão dele na
  // presença e no snapshot, sem incluí-lo nos peers humanos do join.
  ids.push(...PingoVoice.getBotParticipantIds(serverId, channelId));
  return [...new Set(ids)];
}

// Extrai @usuario de uma mensagem e resolve para ids de membros do servidor,
// para poder notificar quem foi mencionado mesmo sem estar vendo o canal.
function extractMentionedUserIds(content, serverId, authorId) {
  const matches = String(content || '').match(/@([a-zA-Z0-9_.]{2,32})/g) || [];
  const ids = new Set();
  for (const m of matches) {
    const username = m.slice(1);
    const user = User.findByUsername(username);
    if (user && Number(user.id) !== Number(authorId) && ServerModel.isMember(serverId, user.id)) {
      ids.add(Number(user.id));
    }
  }
  return [...ids];
}

// Figurinha oficial do Pingo Pack: a mensagem só carrega um identificador
// (ex.: "pingo_found"), nunca o GIF nem um caminho de arquivo — ver o
// comentário grande em server/data/pingoStickers.js. Normaliza espaços e
// confere contra o catálogo fixo antes de deixar persistir; qualquer id
// fora dele (inventado, com caminho, etc.) é rejeitado aqui, não só
// escondido no cliente.
function validatedPingoStickerContent(content) {
  const stickerId = content.slice('__PINGOSTICKER__:'.length).trim();
  if (!PINGO_PACK_IDS.has(stickerId)) return null;
  return '__PINGOSTICKER__:' + stickerId;
}

function broadcastTyping(io, socket, data, isTyping) {
  const userId = socket.userId;
  const event = isTyping ? 'typing:start' : 'typing:stop';

  if (data && data.channelId) {
    socket.to(channelRoom(data.channelId)).emit(event, { channelId: data.channelId, userId });
  } else if (data && data.toUserId) {
    socket.to(dmRoom(userId, data.toUserId)).emit(event, { fromUserId: userId, userId });
  }
}

function rewardMessage(userId, content) {
  // anti-spam: texto minimamente significativo e no máximo 1 ponto/30s
  if (content.trim().length < 3) return;
  const now=Date.now(), last=recentRewards.get(userId)||0;
  if(now-last<30000)return;
  recentRewards.set(userId,now);
  User.addPoints(userId, 5, 'message');
}
function canAccessMessage(userId, message) {
  if (!message) return false;
  if (message.channel_id) {
    const channel = Channel.findById(message.channel_id);
    return !!channel && ServerModel.isMember(channel.server_id, userId);
  }
  if (message.to_user_id) return Number(message.from_user_id)===Number(userId) || Number(message.to_user_id)===Number(userId) || Friendship.areFriends(userId, Number(message.to_user_id));
  return false;
}

function initSockets(io) {
  io.use((socket, next) => {
    const session = socket.request.session;
    if (!session || !session.userId) { return next(new Error('unauthorized')); }
    const authUser=User.findById(session.userId);
    if(!authUser || User.isBanned(authUser)) return next(new Error('banned'));
    socket.userId = session.userId;
    next();
  });

  // Chamado pela rota POST /api/push/reject-call (botão "Rejeitar" da
  // notificação nativa de ligação no Android, tocado sem abrir o app) —
  // avisa quem ligou na hora, igual um hangup normal, e limpa a oferta
  // pendente pra ela não reaparecer se a pessoa abrir o app depois.
  io.wcRejectPendingCall = function (rejectingUserId, callerUserId) {
    const pending = pendingCalls.get(rejectingUserId);
    if (pending && pending.fromUserId === callerUserId) pendingCalls.delete(rejectingUserId);
    io.to(userRoom(callerUserId)).emit('call:hangup', { fromUserId: rejectingUserId });
  };

  io.on('connection', (socket) => {
    const userId = socket.userId;

    if (!onlineSockets.has(userId)) onlineSockets.set(userId, new Set());
    onlineSockets.get(userId).add(socket.id);

    socket.join(userRoom(userId));

    // Ver o comentário grande sobre pendingCalls lá em cima: se tinha uma
    // ligação esperando essa pessoa e quem ligou ainda está online, reenvia
    // a oferta agora — é isso que faz a tela de "fulano está te ligando"
    // aparecer ao reabrir o app, em vez de nunca mostrar nada enquanto o
    // outro lado fica "chamando" pra sempre.
    const pendingForMe = pendingCalls.get(userId);
    if (pendingForMe) {
      const expired = Date.now() - pendingForMe.at > PENDING_CALL_TTL_MS;
      const callerStillOnline = onlineSockets.has(pendingForMe.fromUserId);
      if (expired || !callerStillOnline) {
        pendingCalls.delete(userId);
      } else {
        socket.emit('call:offer', {
          fromUserId: pendingForMe.fromUserId,
          sdp: pendingForMe.sdp,
          callType: pendingForMe.callType,
          renegotiation: false,
        });
      }
    }

    if (offlineTimers.has(userId)) {
      clearTimeout(offlineTimers.get(userId));
      offlineTimers.delete(userId);
    }

    User.setStatus(userId, 'online');
    io.emit('presence:update', { userId, status: 'online' });

    socket.on('server:join', (data) => {
      const serverId = data && data.serverId;
      if (!serverId || !ServerModel.isMember(serverId, userId)) return;
      socket.join(serverRoom(serverId));
    });

    socket.on('channel:join', (data) => {
      const channelId = data && data.channelId;
      const channel = channelId && Channel.findById(channelId);
      if (!channel || !ServerModel.isMember(channel.server_id, userId) || !Channel.canView(channel,userId)) return;
      socket.join(channelRoom(channelId));
      // A pessoa está abrindo este canal agora: marca como lido até a
      // mensagem mais recente, pra sumir o indicador de não lida/menção do
      // servidor (e continuar sumido depois de reconectar/recarregar — ver
      // Message.getUnreadSummaryForUser).
      const latest = db.prepare('SELECT MAX(id) AS id FROM messages WHERE channel_id=?').get(channelId);
      if (latest && latest.id) ChannelRead.markRead(userId, channelId, latest.id);
    });

    socket.on('dm:join', (data) => {
      const otherId = data && data.userId;
      if (!otherId) return;
      if (otherId !== userId && !Friendship.areFriends(userId, otherId)) return;
      socket.join(dmRoom(userId, otherId));
    });

    // Catálogo e seletores sempre usam o usuário autenticado do socket.
    let slashQueries = [];
    for (const [event, handler] of [['slash:catalog', d => Slash.catalog(userId,d.channelId,io)], ['slash:options', d => Slash.options(userId,d,io)]]) {
      socket.on(event, (data, ack) => {
        if(typeof ack !== 'function') return;
        slashQueries=slashQueries.filter(t=>Date.now()-t<10000);
        if(slashQueries.length>=40)return ack({error:'Aguarde um instante antes de pesquisar novamente.'});
        slashQueries.push(Date.now());
        try { ack(handler(data||{})); } catch(err) { ack({error:err.message}); }
      });
    }
    socket.on('channel:message', (data, callback) => {
      callback = typeof callback === 'function' ? callback : () => {};
      // Repetir uma solicitação não pode repetir uma ação administrativa.
      let commandEntities;
      if(data?.slash) {
        const id=String(data.requestId||'');
        if(!/^[a-zA-Z0-9-]{12,80}$/.test(id))return callback({error:'Identificador do comando inválido.'});
        const key=userId+':'+String(data.channelId)+':'+id;
        for(const [k,v]of slashRequests)if(Date.now()-v.time>600000)slashRequests.delete(k);
        const previous=slashRequests.get(key);
        if(previous){if(previous.pending){if(previous.callbacks.length>=8)return callback({error:'Este comando já está em andamento.'});previous.callbacks.push(callback);}else callback(previous.result);return;}
        if(slashRequests.size>=1000)return callback({error:'Muitos comandos em andamento. Aguarde um instante.'});
        const record={time:Date.now(),pending:true,callbacks:[callback]};slashRequests.set(key,record);
        callback=result=>{record.pending=false;record.result=result;for(const cb of record.callbacks)cb(result);record.callbacks=[];};
        try { const normalized=Slash.normalize(userId,data.channelId,data.slash,io);if(!allowSlashExecution(userId))return callback({error:'Muitos comandos em pouco tempo. Aguarde alguns segundos.'});data={...data,content:normalized.content};commandEntities=normalized.entities; }
        catch(err){return callback({error:err.message});}
      }
      const channelId = data && data.channelId;
      let content = data && typeof data.content === 'string' ? data.content.trim() : '';
      if(data?.type==='sticker'){if(typeof data.cosmeticProductId!=='string'||typeof data.cosmeticVariantId!=='string'||! /^[a-z0-9-]{3,90}$/.test(data.cosmeticProductId)||! /^[a-z0-9-]{1,40}$/.test(data.cosmeticVariantId))return callback({error:'Figurinha inválida.'});content='__COSMETIC_STICKER__:'+data.cosmeticProductId+':'+data.cosmeticVariantId;}
      const sender=User.findById(userId);
      if(User.isChatMuted(sender)) return callback({error:'Você está impedido de enviar mensagens no momento.'});

      if (!channelId || !content) return callback({ error: 'Mensagem inválida.' });
      if (content.length > MAX_MESSAGE_LENGTH) return callback({ error: 'Mensagem muito longa.' });
      const channel = channelId && Channel.findById(channelId);
      if (!channel || !ServerModel.isMember(channel.server_id, userId) || !Channel.canView(channel,userId)) {
        return callback({ error: 'Não autorizado.' });
      }
      if (!content.startsWith('__')) {
        const moderation = automod.checkChannel({
          serverId: Number(channel.server_id), channelId: Number(channelId), userId: Number(userId), content,
          settings: ServerModel.getSettings(channel.server_id),rateLimit:!data?.slash,
        });
        if (!moderation.allowed) return callback({ error: 'Mensagem bloqueada pela moderação automática.', code: 'AUTOMOD_BLOCKED', category: moderation.category });
        if (moderation.action === 'warn') socket.emit('automod:warning', { category: moderation.category });
      }
      const isOwner = Number(ServerModel.findById(channel.server_id)?.owner_id) === Number(userId);
      const slowmode = Number(channel.slowmode_seconds || 0);
      if (slowmode > 0 && !isOwner) {
        const key = channelId + ':' + userId;
        const last = lastChannelMessageAt.get(key) || 0;
        const remaining = slowmode * 1000 - (Date.now() - last);
        if (remaining > 0) return callback({ error: 'Slowmode ativo. Aguarde ' + Math.ceil(remaining / 1000) + 's para enviar de novo.' });
      }
      if (content.startsWith('__SUPER__:')) {
        const emoji = content.slice(10).trim();
        if (!ServerModel.getSettings(channel.server_id).allowSuperEmojis) return callback({ error: 'Super emojis estão desativados neste servidor.' });
        if (!SUPER_EMOJIS.has(emoji)) return callback({ error: 'Super emoji inválido.' });
        const quota = User.consumeSuperEmoji(userId);
        if (!quota.allowed) return callback({ error: 'Você usou seus 10 super emojis gratuitos. Ative o WFNA para uso ilimitado.' });
      }

      if (content.startsWith('__MEDIA__:')) {
        try {
          const media = JSON.parse(content.slice(10));
          const mf=db.prepare('SELECT id,user_id,original_name,mime_type,size_bytes,url FROM media_files WHERE id=?').get(Number(media?.id));
          if (!mf || Number(mf.user_id)!==Number(userId) || !String(mf.url||'').startsWith('/uploads/')) return callback({error:'Arquivo de mídia inválido.'});
          // Reconstroi a referência a partir do registro do banco para evitar
          // que diferenças de MIME/URL do navegador invalidem um upload válido.
          content='__MEDIA__:'+JSON.stringify({id:mf.id,url:mf.url,name:mf.original_name,mime:mf.mime_type,size:Number(mf.size_bytes)});
        } catch (_) { return callback({error:'Arquivo de mídia inválido.'}); }
      }
      if (content.startsWith('__COSMETIC_STICKER__:')) {
        try { content=require('../services/cosmeticStore').createStore(db).sticker(userId,...content.slice('__COSMETIC_STICKER__:'.length).trim().split(':')); }
        catch(err) { return callback({error:err.status?err.message:'Não foi possível validar a figurinha.'}); }
      }
      if (content.startsWith('__PINGOSTICKER__:')) {
        const validated = validatedPingoStickerContent(content);
        if (!validated) return callback({ error: 'Figurinha inválida.' });
        content = validated;
      }
      // Resposta a outra mensagem: só vale se a original está NESTE canal. Comando
      // "/" nunca é resposta. Se a original sumiu, avisa em vez de enviar sem contexto.
      let replyTarget = null;
      if (data && data.replyTo != null && !data.slash) {
        replyTarget = Message.resolveReplyTarget(data.replyTo, { channelId });
        if (!replyTarget) return callback({ error: 'A mensagem que você está respondendo não existe mais.', code: 'REPLY_GONE' });
      }
      const saved = Message.toPublic(Message.createChannelMessage(channelId, userId, content, replyTarget ? replyTarget.id : null));
      saved.reactions = Message.getReactionSummary(saved.id, userId);
      // serverId/channelName vão junto pra quem recebe poder montar uma
      // notificação (ver client/js/notifications.js) sem precisar já estar
      // olhando esse servidor — sem isso não dava pra saber nem o nome do
      // canal nem pra onde navegar ao clicar, quando a mensagem chega de um
      // servidor diferente do que a pessoa está vendo.
      saved.serverId = channel.server_id;
      saved.channelName = channel.name;
      if (slowmode > 0 && !isOwner) lastChannelMessageAt.set(channelId + ':' + userId, Date.now());
      rewardMessage(userId, content);
      io.to(channelRoom(channelId)).emit('channel:message', saved);
      io.to(serverRoom(channel.server_id)).emit('server:activity', { serverId: channel.server_id, channelId, authorId: userId });
      // O autor já viu a própria mensagem — evita que ela conte como "não
      // lida" pra ele mesmo quando reconectar noutro dispositivo/aba.
      ChannelRead.markRead(userId, channelId, saved.id);
      const mentionedIds = extractMentionedUserIds(content, channel.server_id, userId);
      // Responder também avisa o autor da mensagem original (como uma menção), se ele
      // ainda é membro e enxerga o canal.
      const replyOnlyIds = new Set();
      if (replyTarget) {
        const replied = Number(replyTarget.from_user_id);
        if (replied !== Number(userId) && !mentionedIds.includes(replied) && ServerModel.isMember(channel.server_id, replied) && Channel.canView(channel, replied)) { mentionedIds.push(replied); replyOnlyIds.add(replied); }
      }
      Message.addMentions(saved.id, mentionedIds);
      mentionedIds.forEach(function (mentionedId) {
        io.to(userRoom(mentionedId)).emit('mention:new', { serverId: channel.server_id, channelId, messageId: saved.id, fromUserId: userId, reply: replyOnlyIds.has(mentionedId) });
        // Só push pra quem foi @mencionado, não pro canal inteiro — igual
        // Discord: mensagem solta de canal não acorda ninguém, menção sim.
        { // Socket conectado não prova que o Android está em primeiro plano.
          const author = User.findById(userId);
          sendMessagePush(mentionedId, {
            fromUserId: userId,
            fromName: author?.displayName || author?.username,
            fromAvatar: author?.avatarUrl,
            preview: pushPreview(content),
            kind: 'channel',
            messageId: saved.id,
            channelId,
            serverId: channel.server_id,
            channelName: channel.name,
          }).catch(() => {});
        }
      });
      if(!data.slash)callback({ message: saved });

      // Comando "/algo" pro Pingo (bot do servidor) — ver
      // server/services/pingoBot.js. Roda depois do callback/emit de cima
      // pra não atrasar nem arriscar quebrar o envio da mensagem normal do
      // usuário; se não for um comando, ou o Pingo não for membro desse
      // servidor, maybeHandleCommand não faz nada.
      try { const handled=PingoBot.maybeHandleCommand({ io, channel, userId, content, commandEntities,
        adminMfaVerified: socket.request.session?.mfaVerified === true,
        adminAuthenticatedAt: Number(socket.request.session?.authenticatedAt || 0),
        onResult:data.slash?result=>callback({message:saved,...result}):undefined });if(data.slash&&!handled)callback({message:saved,error:'O Pingo não está disponível neste servidor.'}); } catch (err) { console.error('Pingo: erro no hook de comando:', err);if(data.slash)callback({message:saved,error:'Não foi possível concluir o comando.'}); }
    });

    socket.on('dm:message', (data, callback) => {
      callback = typeof callback === 'function' ? callback : () => {};
      const toUserId = data && data.toUserId;
      let content = data && typeof data.content === 'string' ? data.content.trim() : '';
      if(data?.type==='sticker'){if(typeof data.cosmeticProductId!=='string'||typeof data.cosmeticVariantId!=='string'||! /^[a-z0-9-]{3,90}$/.test(data.cosmeticProductId)||! /^[a-z0-9-]{1,40}$/.test(data.cosmeticVariantId))return callback({error:'Figurinha inválida.'});content='__COSMETIC_STICKER__:'+data.cosmeticProductId+':'+data.cosmeticVariantId;}
      const sender=User.findById(userId);
      if(User.isChatMuted(sender)) return callback({error:'Você está impedido de enviar mensagens no momento.'});

      if (!toUserId || !content) return callback({ error: 'Mensagem inválida.' });
      if (content.length > MAX_MESSAGE_LENGTH) return callback({ error: 'Mensagem muito longa.' });
      if (!Friendship.areFriends(userId, toUserId)) {
        return callback({ error: 'Vocês precisam ser amigos para conversar.' });
      }
      const directModeration = automod.checkDirect({ userId: Number(userId), otherUserId: Number(toUserId), content });
      if (!directModeration.allowed) return callback({ error: 'Aguarde antes de enviar mensagens repetidas.', code: 'AUTOMOD_BLOCKED', category: directModeration.category });
      if (content.startsWith('__SUPER__:')) {
        const emoji = content.slice(10).trim();
        if (!SUPER_EMOJIS.has(emoji)) return callback({ error: 'Super emoji inválido.' });
        const quota = User.consumeSuperEmoji(userId);
        if (!quota.allowed) return callback({ error: 'Você usou seus 10 super emojis gratuitos. Ative o WFNA para uso ilimitado.' });
      }
      if (content.startsWith('__MEDIA__:')) {
        try {
          const media = JSON.parse(content.slice(10));
          const mf=db.prepare('SELECT id,user_id,original_name,mime_type,size_bytes,url FROM media_files WHERE id=?').get(Number(media?.id));
          if (!mf || Number(mf.user_id)!==Number(userId) || !String(mf.url||'').startsWith('/uploads/')) return callback({error:'Arquivo de mídia inválido.'});
          // Reconstroi a referência a partir do registro do banco para evitar
          // que diferenças de MIME/URL do navegador invalidem um upload válido.
          content='__MEDIA__:'+JSON.stringify({id:mf.id,url:mf.url,name:mf.original_name,mime:mf.mime_type,size:Number(mf.size_bytes)});
        } catch (_) { return callback({error:'Arquivo de mídia inválido.'}); }
      }
      if (content.startsWith('__COSMETIC_STICKER__:')) {
        try { content=require('../services/cosmeticStore').createStore(db).sticker(userId,...content.slice('__COSMETIC_STICKER__:'.length).trim().split(':')); }
        catch(err) { return callback({error:err.status?err.message:'Não foi possível validar a figurinha.'}); }
      }
      if (content.startsWith('__PINGOSTICKER__:')) {
        const validated = validatedPingoStickerContent(content);
        if (!validated) return callback({ error: 'Figurinha inválida.' });
        content = validated;
      }

      let replyTarget = null;
      if (data && data.replyTo != null) {
        replyTarget = Message.resolveReplyTarget(data.replyTo, { userA: userId, userB: toUserId });
        if (!replyTarget) return callback({ error: 'A mensagem que você está respondendo não existe mais.', code: 'REPLY_GONE' });
      }
      const saved = Message.toPublic(Message.createDirectMessage(userId, toUserId, content, replyTarget ? replyTarget.id : null));
      saved.reactions = Message.getReactionSummary(saved.id, userId);
      rewardMessage(userId, content);
      io.to(dmRoom(userId, toUserId)).emit('dm:message', saved);
      io.to(userRoom(toUserId)).emit('dm:message', saved);
      { // Push também atende dispositivos em segundo plano com socket vivo.
        sendMessagePush(toUserId, {
          fromUserId: userId,
          fromName: sender?.displayName || sender?.username,
          fromAvatar: sender?.avatarUrl,
          preview: pushPreview(content),
          kind: 'dm',
          messageId: saved.id,
        }).catch(() => {});
      }
      callback({ message: saved });
    });

    socket.on('message:reaction', (data, callback) => {
      callback = typeof callback === 'function' ? callback : () => {};
      const messageId = Number(data && data.messageId);
      const emoji = String(data && data.emoji || '').trim();
      if (!Number.isInteger(messageId) || messageId <= 0 || !emoji || emoji.length > 16) return callback({error:'Reação inválida.'});
      const message = Message.findById(messageId);
      if (!canAccessMessage(userId, message)) return callback({error:'Não autorizado.'});
      Message.toggleReaction(messageId, userId, emoji);
      const reactions = Message.getReactionSummary(messageId, userId);
      const payload = {messageId, reactions};
      if (message.channel_id) io.to(channelRoom(message.channel_id)).emit('message:reaction', payload);
      else {
        io.to(dmRoom(message.from_user_id, message.to_user_id)).emit('message:reaction', payload);
        io.to(userRoom(message.from_user_id)).emit('message:reaction', payload);
        io.to(userRoom(message.to_user_id)).emit('message:reaction', payload);
      }
      callback({ok:true, ...payload});
    });

    socket.on('typing:start', (data) => broadcastTyping(io, socket, data, true));
    socket.on('typing:stop', (data) => broadcastTyping(io, socket, data, false));

    // Easter egg "piruleta": só repassa o evento para a mesma sala de
    // canal/DM já usada pelo typing, sem persistir nada.
    socket.on('piruleta:trigger', (data) => {
      if (!data) return;
      const payload = { userId };
      if (data.channelId) {
        payload.channelId = data.channelId;
        socket.to(channelRoom(data.channelId)).emit('piruleta:trigger', payload);
      } else if (data.toUserId) {
        socket.to(dmRoom(userId, data.toUserId)).emit('piruleta:trigger', payload);
      }
    });

    // Botão "mortal" do avatar: liberado só para um punhado de contas
    // específicas (allowlist fixa por username). A checagem é sempre feita
    // aqui, no servidor — o botão só fica escondido no cliente para os
    // outros usuários, mas isso é apenas cosmético.
    socket.on('avatar:backflip', () => {
      const user = User.findById(userId);
      const username = String(user && user.username || '').toLowerCase();
      if (!AVATAR_BACKFLIP_ALLOWLIST.has(username)) return;
      io.emit('avatar:backflip', { userId });
    });

    // Sinalização WebRTC 1:1. O servidor valida amizade e somente repassa
    // SDP/ICE; áudio, vídeo e tela continuam P2P entre os navegadores.
    function canCall(toUserId) {
      const me=User.findById(userId), target=User.findById(Number(toUserId));
      return Number.isInteger(Number(toUserId)) && Number(toUserId)!==Number(userId) && Friendship.areFriends(userId,Number(toUserId)) && !User.isBanned(me) && !User.isVoiceMuted(me) && !User.isBanned(target) && !User.isVoiceMuted(target);
    }

    socket.on('call:offer', (data, ack) => {
      // 'ack' é opcional (clientes antigos não mandam): devolve a quem liga se o convite foi aceito e se a pessoa
      // está online — antes a ligação sumia em silêncio (não são amigos, conta banida/mutada, etc.).
      const reply = typeof ack === 'function' ? ack : () => {};
      const toUserId = Number(data && data.toUserId);
      if (!canCall(toUserId) || !data?.sdp) { reply({ ok: false, reason: 'not-allowed' }); return; }
      reply({ ok: true, online: (onlineSockets.get(toUserId)?.size || 0) > 0 });
      const callType = data.callType === 'audio' ? 'audio' : 'video';
      const isFreshCall = data.renegotiation !== true;
      // Só guarda/repete convite novo — uma renegociação (ICE restart etc.)
      // é sobre uma chamada da qual já se faz parte, não uma ligação nova
      // pra "acordar" ninguém (ver o guard equivalente em handleOffer,
      // client/js/call.js).
      if (isFreshCall) pendingCalls.set(toUserId, { fromUserId: userId, sdp: data.sdp, callType, at: Date.now() });
      io.to(userRoom(toUserId)).emit('call:offer', {
        fromUserId: userId,
        sdp: data.sdp,
        callType,
        renegotiation: data.renegotiation === true,
      });
      // Ninguém com socket aberto pra receber ao vivo agora — manda um push
      // pra acordar o app no celular (ver server/services/push.js; vira
      // no-op silencioso até o Firebase estar configurado).
      if (isFreshCall) {
        const caller = User.findById(userId);
        sendIncomingCallPush(toUserId, {
          fromUserId: userId,
          fromName: caller?.displayName || caller?.username,
          fromAvatar: caller?.avatarUrl,
          callType,
        }).catch(() => {});
      }
    });

    socket.on('call:answer', (data) => {
      const toUserId = Number(data && data.toUserId);
      if (!canCall(toUserId) || !data?.sdp) return;
      // A pessoa (userId) respondeu: a oferta que estava pendente pra ela
      // já foi entregue/atendida, não precisa mais ser reenviada se
      // reconectar de novo.
      pendingCalls.delete(userId);
      io.to(userRoom(toUserId)).emit('call:answer', {
        fromUserId: userId,
        sdp: data.sdp,
        renegotiation: data.renegotiation === true,
      });
    });

    socket.on('call:ice-candidate', (data) => {
      const toUserId = Number(data && data.toUserId);
      if (!canCall(toUserId) || !data?.candidate) return;
      io.to(userRoom(toUserId)).emit('call:ice-candidate', {
        fromUserId: userId,
        candidate: data.candidate,
      });
    });

    socket.on('call:hangup', (data) => {
      const toUserId = Number(data && data.toUserId);
      if (!canCall(toUserId)) return;
      // Limpa qualquer oferta pendente entre essas duas pessoas, não
      // importa quem mandou o hangup — quem ligou cancelando antes de ser
      // atendido, ou quem recebeu recusando.
      const p1 = pendingCalls.get(toUserId);
      if (p1 && p1.fromUserId === userId) pendingCalls.delete(toUserId);
      const p2 = pendingCalls.get(userId);
      if (p2 && p2.fromUserId === toUserId) pendingCalls.delete(userId);
      io.to(userRoom(toUserId)).emit('call:hangup', { fromUserId: userId });
    });

    // Chamadas em canais: malha P2P entre os membros do canal de voz.
    socket.on('server-call:join', (data, callback) => {
      callback = typeof callback === 'function' ? callback : () => {};
      const serverId = Number(data?.serverId), channelId = Number(data?.channelId);
      const channel = Channel.findById(channelId);
      if (!serverId || !channel || Number(channel.server_id)!==serverId || !ServerModel.isMember(serverId,userId) || !Channel.canView(channel,userId)) return callback({error:'Não autorizado.'});
      const room='server-call:'+serverId+':'+channelId;
      const presenceKey = serverCallPresenceKey(userId, serverId, channelId);
      const pendingDisconnect = serverCallDisconnectTimers.get(presenceKey);
      if (pendingDisconnect) {
        clearTimeout(pendingDisconnect);
        serverCallDisconnectTimers.delete(presenceKey);
      }
      const peers=[]; const roomSet=io.sockets.adapter.rooms.get(room); if(roomSet){for(const sid of roomSet){const peer=io.sockets.sockets.get(sid);if(peer&&peer.userId!==userId)peers.push(Number(peer.userId));}}
      const uniquePeers=[...new Set(peers)];
      const voiceLimit=Number(ServerModel.getSettings(serverId)?.voiceUserLimit)||0;
      if (voiceLimit > 0 && uniquePeers.length >= voiceLimit && !uniquePeers.includes(userId)) {
        return callback({ error: 'Este canal de voz atingiu o limite de ' + voiceLimit + ' pessoas.' });
      }
      socket.join(room); socket.data.serverCall={serverId,channelId,room};
      callback({ok:true,peers:uniquePeers,music:PingoVoice.getMusicState(serverId,channelId)});
      socket.to(room).emit('server-call:user-joined',{userId,serverId,channelId});
      io.to(serverRoom(serverId)).emit('server-call:presence', { channelId, userIds: voiceRoomOccupants(io, serverId, channelId) });
      // Se o Pingo já estiver tocando música nesse canal (ver
      // server/services/pingoVoice.js), conecta com quem acabou de entrar
      // também — sem isso, só quem já estava na call antes do /tocar
      // ouviria alguma coisa.
      try { PingoVoice.handleUserJoined(io, serverId, channelId, userId); } catch (err) { console.error('Pingo (voz): erro no hook de entrada na call:', err); }
    });
    // Só quem está no canal pode pedir uma nova oferta do bot; nunca
    // encaminha oferta humana para uma sala vazia do usuário virtual.
    socket.on('server-call:bot-reconnect',data=>{
      const sc=socket.data.serverCall;const serverId=Number(data?.serverId),channelId=Number(data?.channelId);
      if(!sc||sc.serverId!==serverId||sc.channelId!==channelId||!ServerModel.isMember(serverId,userId))return;
      PingoVoice.handleUserReconnect(io,serverId,channelId,userId);
    });
    socket.on('server-call:media-state',data=>{
      const sc=socket.data.serverCall;
      if(!sc||Number(data?.serverId)!==sc.serverId||Number(data?.channelId)!==sc.channelId)return;
      socket.to(sc.room).emit('server-call:media-state',{userId,serverId:sc.serverId,channelId:sc.channelId,camera:!!data.camera,screen:!!data.screen});
    });
    socket.on('server-call:media-capability',data=>{
      const sc=socket.data.serverCall,profile=String(data?.profile||'');
      if(!sc||Number(data?.serverId)!==sc.serverId||Number(data?.channelId)!==sc.channelId||!['low','standard','high'].includes(profile))return;
      socket.to(sc.room).emit('server-call:media-capability',{userId,serverId:sc.serverId,channelId:sc.channelId,profile});
    });
    socket.on('server-call:presence-snapshot', (data, callback) => {
      callback = typeof callback === 'function' ? callback : () => {};
      const serverId = Number(data?.serverId);
      if (!serverId || !ServerModel.isMember(serverId, userId)) return callback({ error: 'Não autorizado.' });
      const channels = Channel.listForUser(serverId, userId).filter(c => c.channel_type === 'voice');
      const presence = {};
      channels.forEach(c => { presence[c.id] = voiceRoomOccupants(io, serverId, c.id); });
      callback({ ok: true, presence });
    });
    socket.on('server-call:offer', data=>{const to=Number(data?.toUserId),serverId=Number(data?.serverId),channelId=Number(data?.channelId);if(!to||!serverId||!channelId||!ServerModel.isMember(serverId,userId))return;io.to(userRoom(to)).emit('server-call:offer',{fromUserId:userId,serverId,channelId,sdp:data.sdp,callType:data.callType==='video'?'video':'audio'});});
    // 'server-call:answer' e 'server-call:ice' normalmente só repassam de
    // um socket humano pra outro (io.to(userRoom(to))). O Pingo não tem
    // socket de verdade, então quando 'to' é o ID dele, essas duas
    // mensagens são desviadas pro registro interno de RTCPeerConnections
    // do pingoVoice.js em vez de caírem num quarto vazio — ver o comentário
    // grande no topo desse arquivo.
    socket.on('server-call:answer', data=>{const to=Number(data?.toUserId),serverId=Number(data?.serverId),channelId=Number(data?.channelId);if(!to||!serverId||!channelId||!ServerModel.isMember(serverId,userId))return;if(to===PingoBot.getPingoId()){PingoVoice.handleAnswer(serverId,channelId,userId,data.sdp);return;}io.to(userRoom(to)).emit('server-call:answer',{fromUserId:userId,serverId,channelId,sdp:data.sdp});});
    socket.on('server-call:ice', data=>{const to=Number(data?.toUserId),serverId=Number(data?.serverId),channelId=Number(data?.channelId);if(!to||!serverId||!channelId||!data?.candidate||!ServerModel.isMember(serverId,userId))return;if(to===PingoBot.getPingoId()){PingoVoice.handleIce(serverId,channelId,userId,data.candidate);return;}io.to(userRoom(to)).emit('server-call:ice',{fromUserId:userId,serverId,channelId,candidate:data.candidate});});
    socket.on('server-call:leave', data=>{const sc=socket.data.serverCall;if(!sc)return;const room=sc.room;socket.leave(room);socket.to(room).emit('server-call:user-left',{userId,serverId:sc.serverId,channelId:sc.channelId});socket.data.serverCall=null;io.to(serverRoom(sc.serverId)).emit('server-call:presence',{channelId:sc.channelId,userIds:voiceRoomOccupants(io,sc.serverId,sc.channelId)});try{PingoVoice.handleUserLeft(sc.serverId,sc.channelId,userId);}catch(err){console.error('Pingo (voz): erro no hook de saída da call:',err);}});

    socket.on('message:delete', (data, callback) => {
      callback = typeof callback === 'function' ? callback : () => {};
      const messageId = Number(data && data.messageId);
      if (!Number.isInteger(messageId) || messageId <= 0) {
        return callback({ error: 'Mensagem inválida.' });
      }

      const message = Message.findById(messageId);
      if (!message || Number(message.from_user_id) !== Number(userId)) {
        return callback({ error: 'Você só pode apagar suas próprias mensagens.' });
      }

      let allowed = false;
      if (message.channel_id) {
        const channel = Channel.findById(message.channel_id);
        allowed = !!channel && ServerModel.isMember(channel.server_id, userId);
      } else if (message.to_user_id) {
        allowed = Number(message.to_user_id) === Number(userId) ||
          Friendship.areFriends(userId, Number(message.to_user_id));
      }

      if (!allowed) return callback({ error: 'Não autorizado.' });

      Message.deleteById(messageId);
      const payload = {
        messageId,
        channelId: message.channel_id || null,
        toUserId: message.to_user_id || null,
        fromUserId: message.from_user_id,
      };

      if (message.channel_id) {
        io.to(channelRoom(message.channel_id)).emit('message:deleted', payload);
      } else {
        io.to(dmRoom(message.from_user_id, message.to_user_id)).emit('message:deleted', payload);
        io.to(userRoom(message.from_user_id)).emit('message:deleted', payload);
        io.to(userRoom(message.to_user_id)).emit('message:deleted', payload);
      }
      callback({ ok: true, messageId });
    });

    socket.on('dm:clear', (data, callback) => {
      callback = typeof callback === 'function' ? callback : () => {};
      const otherUserId = Number(data && data.userId);
      if (!Number.isInteger(otherUserId) || otherUserId <= 0) {
        return callback({ error: 'Conversa inválida.' });
      }
      if (otherUserId !== userId && !Friendship.areFriends(userId, otherUserId)) {
        return callback({ error: 'Não autorizado.' });
      }

      Message.deleteDMConversation(userId, otherUserId);
      const payload = { withUserId: otherUserId, byUserId: userId };
      io.to(userRoom(userId)).emit('dm:cleared', payload);
      io.to(userRoom(otherUserId)).emit('dm:cleared', { withUserId: userId, byUserId: userId });
      callback({ ok: true });
    });

    socket.on('message:edit', (data, callback) => {
      callback = typeof callback === 'function' ? callback : () => {};
      const messageId = Number(data && data.messageId);
      let content = data && typeof data.content === 'string' ? data.content.trim() : '';
      if (!Number.isInteger(messageId) || messageId <= 0 || !content) {
        return callback({ error: 'Mensagem inválida.' });
      }
      if (content.length > MAX_MESSAGE_LENGTH) return callback({ error: 'Mensagem muito longa.' });

      const message = Message.findById(messageId);
      if (!message || Number(message.from_user_id) !== Number(userId)) {
        return callback({ error: 'Você só pode editar suas próprias mensagens.' });
      }
      if (String(message.content).startsWith('__COSMETIC_STICKER__:') || String(message.content).startsWith('__MEDIA__:') || String(message.content).startsWith('__STICKER__:') || String(message.content).startsWith('__SUPER__:') || String(message.content).startsWith('__PINGOSTICKER__:')) {
        return callback({ error: 'Esse tipo de mensagem não pode ser editado.' });
      }
      if (!canAccessMessage(userId, message)) return callback({ error: 'Não autorizado.' });

      if (message.channel_id) {
        const channel = Channel.findById(message.channel_id);
        if (channel && !content.startsWith('__')) {
          const moderation = automod.checkChannel({
            serverId: Number(channel.server_id), channelId: Number(message.channel_id), userId: Number(userId), content,
            settings: ServerModel.getSettings(channel.server_id), rateLimit: false,
          });
          if (!moderation.allowed) return callback({ error: 'Edição bloqueada pela moderação automática.', code: 'AUTOMOD_BLOCKED', category: moderation.category });
          if (moderation.action === 'warn') socket.emit('automod:warning', { category: moderation.category });
        }
      }

      if(content.startsWith('__COSMETIC_STICKER__:'))return callback({error:'Envie a figurinha pelo seletor, sem substituir uma mensagem de texto.'});
      const updated = Message.toPublic(Message.editContent(messageId, content));
      updated.reactions = Message.getReactionSummary(messageId, userId);
      const payload = { messageId, content: updated.content, editedAt: updated.editedAt };

      if (message.channel_id) {
        io.to(channelRoom(message.channel_id)).emit('message:edited', payload);
      } else {
        io.to(dmRoom(message.from_user_id, message.to_user_id)).emit('message:edited', payload);
        io.to(userRoom(message.from_user_id)).emit('message:edited', payload);
        io.to(userRoom(message.to_user_id)).emit('message:edited', payload);
      }
      callback({ ok: true, message: updated });
    });

    socket.on('message:pin', (data, callback) => {
      callback = typeof callback === 'function' ? callback : () => {};
      const messageId = Number(data && data.messageId);
      const pinned = !!(data && data.pinned);
      if (!Number.isInteger(messageId) || messageId <= 0) return callback({ error: 'Mensagem inválida.' });

      const message = Message.findById(messageId);
      if (!message || !canAccessMessage(userId, message)) return callback({ error: 'Não autorizado.' });

      const updated = Message.toPublic(Message.setPinned(messageId, pinned, userId));
      const payload = { messageId, pinnedAt: updated.pinnedAt, message: updated };

      if (message.channel_id) {
        io.to(channelRoom(message.channel_id)).emit('message:pin-changed', payload);
      } else {
        io.to(dmRoom(message.from_user_id, message.to_user_id)).emit('message:pin-changed', payload);
      }
      callback({ ok: true, ...payload });
    });

    // Confirmação de leitura simples em DMs: efêmera, sem persistência.
    socket.on('dm:seen', (data) => {
      const otherId = Number(data && data.toUserId);
      if (!otherId || !Friendship.areFriends(userId, otherId)) return;
      io.to(userRoom(otherId)).emit('dm:seen', { byUserId: userId, forUserId: otherId });
    });

    socket.on('presence:set', (data) => {
      const status = data && data.status;
      if (!['online', 'away', 'offline'].includes(status)) return;
      User.setStatus(userId, status);
      io.emit('presence:update', { userId, status });
    });

    socket.on('call:speaking', (data) => {
      const toUserId=Number(data&&data.toUserId);
      if(!canCall(toUserId)) return;
      io.to(userRoom(toUserId)).emit('call:speaking',{fromUserId:userId,speaking:!!data.speaking});
    });

    // Chamada 1:1: início/fim da apresentação de tela, para o outro lado
    // limpar o palco na hora (sem depender do 'mute' da track remota).
    socket.on('call:media-state', (data) => {
      const toUserId=Number(data&&data.toUserId);
      if(!canCall(toUserId)) return;
      io.to(userRoom(toUserId)).emit('call:media-state',{fromUserId:userId,screen:!!data.screen});
    });
    socket.on('call:media-capability', (data) => {
      const toUserId=Number(data&&data.toUserId),profile=String(data?.profile||'');
      if(!canCall(toUserId)||!['low','standard','high'].includes(profile))return;
      io.to(userRoom(toUserId)).emit('call:media-capability',{fromUserId:userId,profile});
    });

    socket.on('admin:effect:ack', ()=>{});

    socket.on('disconnect', () => {
      const sc=socket.data.serverCall;
      if(sc){
        const key=serverCallPresenceKey(userId,sc.serverId,sc.channelId);
        clearTimeout(serverCallDisconnectTimers.get(key));
        // Uma queda breve do socket de sinalização não encerra a mídia WebRTC.
        // Aguarda a reconexão do Socket.IO antes de anunciar a saída e fazer
        // os demais clientes destruírem seus peers ainda ativos.
        const timer=setTimeout(()=>{
          serverCallDisconnectTimers.delete(key);
          const roomSet=io.sockets.adapter.rooms.get(sc.room);
          const sameUserStillJoined=roomSet&&[...roomSet].some(sid=>io.sockets.sockets.get(sid)?.userId===userId);
          if(sameUserStillJoined)return;
          socket.to(sc.room).emit('server-call:user-left',{userId,serverId:sc.serverId,channelId:sc.channelId});
          io.to(serverRoom(sc.serverId)).emit('server-call:presence',{channelId:sc.channelId,userIds:voiceRoomOccupants(io,sc.serverId,sc.channelId)});
          try{PingoVoice.handleUserLeft(sc.serverId,sc.channelId,userId);}catch(err){console.error('Pingo (voz): erro no hook de desconexão da call:',err);}
        },10000);
        serverCallDisconnectTimers.set(key,timer);
      }
      const set = onlineSockets.get(userId);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) {
          onlineSockets.delete(userId);
          const timer = setTimeout(() => {
            User.setStatus(userId, 'offline');
            io.emit('presence:update', { userId, status: 'offline' });
            offlineTimers.delete(userId);
          }, OFFLINE_DELAY_MS);
          offlineTimers.set(userId, timer);
        }
      }
    });
  });
}

module.exports = { initSockets };
