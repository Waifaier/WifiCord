// Comandos mantidos do catálogo anterior, reorganizados nas categorias novas.
// (Música, gestão de servidor, social e as diversões/utilidades que dependem de
// integrações já testadas.) Tudo que é novo mora em admin.js, zoeira.js, fun.js e tools.js.
const {
  crypto, PingoVoice, Block, Report, Friendship, fail, resolveMentionedUser, splitMentionAndRest,
  pick, safeCalc, PIADAS, OITO_BOLA,
} = require('./shared');

module.exports = {
  avatar: {
    usage: '/avatar [@usuário]',
    description: 'Mostra o avatar seu ou de alguém do servidor.',
    category: 'utilidades',
    async run(ctx) {
      const target = resolveMentionedUser(ctx, true);
      if (!target) return 'Não achei esse usuário no servidor.';
      if (!target.avatar_url) return (target.display_name || target.username) + ' ainda não tem avatar definido.';
      return '__MEDIA__:' + JSON.stringify({
        id: 0,
        url: target.avatar_url,
        name: (target.username || 'avatar') + '.png',
        mime: 'image/png',
        size: 0,
      });
    },
  },

  perfil: {
    usage: '/perfil [@usuário]',
    description: 'Mostra o perfil (pontos, status) seu ou de alguém do servidor.',
    category: 'utilidades',
    async run(ctx) {
      const target = resolveMentionedUser(ctx, true);
      if (!target) return 'Não achei esse usuário no servidor.';
      const statusLabel = { online: '🟢 Online', away: '🌙 Ausente', offline: '⚫ Offline' }[target.status] || target.status;
      return [
        '🪪 **' + (target.display_name || target.username) + '** (@' + target.username + ')',
        statusLabel,
        '✨ Pontos: ' + Number(target.points || 0).toLocaleString('pt-BR'),
        target.bio ? '📝 ' + target.bio : null,
      ].filter(Boolean).join('\n');
    },
  },

  apelido: {
    usage: '/apelido [novo apelido]',
    description: 'Muda seu apelido neste servidor (sem argumento, remove o apelido).',
    category: 'utilidades',
    async run(ctx) {
      const nick = String(ctx.args || '').trim().slice(0, 32);
      ctx.ServerModel.setServerNickname(ctx.serverId, ctx.userId, nick);
      if (ctx.io) ctx.io.to('server:' + ctx.serverId).emit('server:members:update', { serverId: ctx.serverId });
      return nick ? ('✏️ Seu apelido agora é **' + nick + '**.') : '✏️ Apelido removido.';
    },
  },

  membros: {
    usage: '/membros',
    description: 'Lista os membros deste servidor (até 25).',
    category: 'utilidades',
    async run(ctx) {
      const members = ctx.ServerModel.listMembers(ctx.serverId);
      if (!members.length) return '👥 Esse servidor não tem membros.';
      const shown = members.slice(0, 25);
      const lines = shown.map((m) => '• ' + (m.server_nickname || m.display_name || m.username) + (Number(m.owner_id) === Number(m.id) ? ' 👑' : ''));
      const extra = members.length > 25 ? '\n…e mais ' + (members.length - 25) + '.' : '';
      return '👥 **' + members.length + ' membro' + (members.length === 1 ? '' : 's') + '**\n' + lines.join('\n') + extra;
    },
  },

  ranking: {
    usage: '/ranking',
    description: 'Mostra os 5 membros com mais pontos neste servidor.',
    category: 'utilidades',
    async run(ctx) {
      const members = ctx.ServerModel.listMembers(ctx.serverId);
      const withPoints = members
        .map((m) => {
          const u = ctx.User.findById(m.id);
          return { name: m.server_nickname || m.display_name || m.username, points: Number(u && u.points || 0) };
        })
        .sort((a, b) => b.points - a.points)
        .slice(0, 5);
      if (!withPoints.length) return '🏆 Ninguém pontuou ainda.';
      const medals = ['🥇', '🥈', '🥉', '4º', '5º'];
      return '🏆 **Ranking de pontos**\n' + withPoints.map((m, i) => medals[i] + ' ' + m.name + ' — ' + m.points.toLocaleString('pt-BR')).join('\n');
    },
  },

  servidor: {
    usage: '/servidor',
    description: 'Mostra informações sobre este servidor.',
    category: 'utilidades',
    async run(ctx) {
      const { ServerModel, Channel } = ctx;
      const server = ServerModel.findById(ctx.serverId);
      if (!server) return 'Não consegui achar informações desse servidor.';
      const owner = ctx.User.findById(server.owner_id);
      const members = ServerModel.listMembers(ctx.serverId);
      const channels = Channel.listForServer(ctx.serverId);
      const textCount = channels.filter((c) => (c.channel_type || 'text') === 'text').length;
      const voiceCount = channels.filter((c) => c.channel_type === 'voice').length;
      return [
        '📋 **' + server.name + '**',
        '👑 Dono: ' + (owner ? owner.display_name || owner.username : 'desconhecido'),
        '👥 Membros: ' + members.length,
        '💬 Canais de texto: ' + textCount + ' · 🔊 Canais de voz: ' + voiceCount,
        '📅 Criado em: ' + (server.created_at || '—'),
      ].join('\n');
    },
  },

  calc: {
    usage: '/calc <expressão>',
    description: 'Calcula uma expressão matemática simples (+, -, *, /, parênteses).',
    category: 'utilidades',
    async run(ctx) {
      const expr = String(ctx.args || '').trim();
      if (!expr) return '🧮 Me manda uma conta, tipo `/calc (4+2)*3`.';
      let result;
      try { result = safeCalc(expr); } catch (_) {
        return fail(ctx, '⚠️ Não consegui calcular essa expressão. Usa só números, + - * / e parênteses.');
      }
      const rounded = Math.round(result * 1e6) / 1e6;
      return '🧮 ' + expr + ' = **' + rounded + '**';
    },
  },

  horas: {
    usage: '/horas',
    description: 'Mostra a hora atual (horário de Brasília).',
    category: 'utilidades',
    async run() {
      return '🕒 Agora são ' + new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) + ' (horário de Brasília).';
    },
  },

  senha: {
    usage: '/senha [tamanho]',
    description: 'Gera uma senha aleatória (padrão 16 caracteres, máximo 64).',
    category: 'utilidades',
    async run(ctx) {
      let len = parseInt(String(ctx.args || '').trim(), 10);
      if (!Number.isFinite(len)) len = 16;
      len = Math.min(Math.max(len, 4), 64);
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*';
      const bytes = crypto.randomBytes(len);
      let out = '';
      for (let i = 0; i < len; i++) out += chars[bytes[i] % chars.length];
      return '🔐 Sua senha: `' + out + '`\n(gerada na hora, não fica guardada em lugar nenhum)';
    },
  },

  gritar: {
    usage: '/gritar <texto>',
    description: 'Escreve o texto em CAIXA ALTA.',
    category: 'utilidades',
    async run(ctx) {
      const t = String(ctx.args || '').trim();
      if (!t) return '📢 Manda um texto!';
      return '📢 ' + t.toUpperCase() + '!!!';
    },
  },

  sussurrar: {
    usage: '/sussurrar <texto>',
    description: 'Escreve o texto bem baixinho.',
    category: 'utilidades',
    async run(ctx) {
      const t = String(ctx.args || '').trim();
      if (!t) return '🤫 Manda um texto...';
      return '🤫 *' + t.toLowerCase() + '...*';
    },
  },

  tocar: {
    usage: '/tocar <nome da música>',
    description: 'Entra no seu canal de voz e toca uma música (busca no YouTube).',
    category: 'musica',
    async run(ctx) {
      const channelId = PingoVoice.findUserVoiceChannel(ctx.io, ctx.serverId, ctx.userId);
      if (!channelId) return fail(ctx, '🔇 Você precisa estar em um canal de voz pra eu tocar alguma coisa.');
      const response = await PingoVoice.playInChannel({
        io: ctx.io,
        serverId: ctx.serverId,
        channelId,
        textChannelId: ctx.channel.id,
        query: ctx.args,
      });
      // Compatibilidade com o serviço de voz, que ainda retorna texto.
      return /^(?:⚠|🔇)/u.test(response) ? fail(ctx,response) : response;
    },
  },

  parar: {
    usage: '/parar',
    description: 'Para a música e sai da call.',
    category: 'musica',
    async run(ctx) {
      const channelId = PingoVoice.findUserVoiceChannel(ctx.io, ctx.serverId, ctx.userId);
      if (!channelId) return fail(ctx, '🔇 Você precisa estar em um canal de voz.');
      return PingoVoice.stopInChannel(ctx.serverId, channelId);
    },
  },

  tocando: {
    usage: '/tocando',
    description: 'Mostra a música tocando agora na call deste servidor.',
    category: 'musica',
    async run(ctx) {
      const channelId = PingoVoice.findUserVoiceChannel(ctx.io, ctx.serverId, ctx.userId);
      if (!channelId) return fail(ctx, '🔇 Você precisa estar numa call pra eu checar.');
      const info = PingoVoice.nowPlaying(ctx.serverId, channelId);
      if (!info) return fail(ctx, '🔇 Não tem nada tocando agora.');
      return '🎶 Tocando: **' + info.title + '** (' + info.listeners + ' ouvindo)';
    },
  },

  criarcanal: {
    usage: '/criarcanal <nome> [voz]',
    description: 'Cria um canal de texto (ou de voz, terminando com "voz").',
    category: 'servidor',
    async run(ctx) {
      if (!ctx.ServerModel.canManage(ctx.serverId, ctx.userId)) return fail(ctx, '🔒 Você precisa gerenciar esse servidor pra criar canais.');
      const raw = String(ctx.args || '').trim();
      if (!raw) return '📁 Me diz o nome do canal. Ex.: `/criarcanal anuncios` ou `/criarcanal geral voz`.';
      const parts = raw.split(/\s+/);
      let type = 'text';
      const last = parts[parts.length - 1].toLowerCase();
      if (last === 'voz' || last === 'voice') { type = 'voice'; parts.pop(); }
      const name = parts.join(' ').trim().slice(0, 64);
      if (!name) return '📁 Me diz o nome do canal.';
      ctx.Channel.create(ctx.serverId, name, { type });
      if (ctx.io) ctx.io.to('server:' + ctx.serverId).emit('server:channels:update', { serverId: ctx.serverId });
      return '✅ Canal **' + name + '** (' + (type === 'voice' ? 'voz' : 'texto') + ') criado!';
    },
  },

  apagarcanal: {
    usage: '/apagarcanal <nome>',
    description: 'Apaga um canal pelo nome.',
    category: 'servidor',
    async run(ctx) {
      if (!ctx.ServerModel.canManage(ctx.serverId, ctx.userId)) return fail(ctx, '🔒 Você precisa gerenciar esse servidor pra apagar canais.');
      const name = String(ctx.args || '').trim().replace(/^#/, '');
      if (!name) return '🗑️ Me diz o nome do canal pra apagar.';
      const channels = ctx.Channel.listForServer(ctx.serverId);
      const target = ctx.commandEntities?.channel || channels.find((c) => c.name.toLowerCase() === name.toLowerCase());
      if (!target) return fail(ctx, '❓ Não achei nenhum canal chamado **' + name + '**.');
      if (channels.length <= 1) return fail(ctx, '⚠️ O servidor precisa ter pelo menos um canal.');
      ctx.Channel.delete(target.id);
      if (ctx.io) ctx.io.to('server:' + ctx.serverId).emit('server:channels:update', { serverId: ctx.serverId });
      return '🗑️ Canal **' + target.name + '** apagado.';
    },
  },

  renomearservidor: {
    usage: '/renomearservidor <novo nome>',
    description: 'Renomeia este servidor.',
    category: 'servidor',
    async run(ctx) {
      if (!ctx.ServerModel.canManage(ctx.serverId, ctx.userId)) return fail(ctx, '🔒 Você precisa gerenciar esse servidor pra renomear.');
      const name = String(ctx.args || '').trim().slice(0, 64);
      if (!name) return '✏️ Me diz o novo nome do servidor.';
      const server = ctx.ServerModel.findById(ctx.serverId);
      if (!server) return fail(ctx, '⚠️ Não achei esse servidor.');
      ctx.ServerModel.updateProfile(ctx.serverId, { name, iconUrl: server.icon_url, bannerUrl: server.banner_url, backgroundUrl: server.background_url });
      if (ctx.io) {
        ctx.io.to('server:' + ctx.serverId).emit('server:members:update', { serverId: ctx.serverId });
        ctx.io.to('server:' + ctx.serverId).emit('server:profile:update', { server: ctx.ServerModel.toPublic(ctx.ServerModel.findById(ctx.serverId)) });
      }
      return '✏️ Servidor renomeado pra **' + name + '**.';
    },
  },

  definircargo: {
    usage: '/definircargo @usuário <nome do cargo>',
    description: 'Dá um cargo a alguém do servidor.',
    category: 'servidor',
    async run(ctx) {
      if (!ctx.ServerModel.canManage(ctx.serverId, ctx.userId)) return fail(ctx, '🔒 Você precisa gerenciar esse servidor pra dar cargos.');
      const { user, rest } = splitMentionAndRest(ctx);
      if (!user) return '🏷️ Marca alguém do servidor. Ex.: `/definircargo @fulano Moderador`.';
      if (!rest) return '🏷️ Me diz o nome do cargo. Ex.: `/definircargo @fulano Moderador`.';
      const roles = ctx.ServerModel.listRoles(ctx.serverId);
      const role = ctx.commandEntities?.role || roles.find((r) => r.name.toLowerCase() === rest.toLowerCase());
      if (!role) return fail(ctx, '❓ Não achei o cargo **' + rest + '**. Cargos disponíveis: ' + roles.map((r) => r.name).join(', ') + '.');
      ctx.ServerModel.assignRole(ctx.serverId, user.id, role.id);
      if (ctx.io) ctx.io.to('server:' + ctx.serverId).emit('server:members:update', { serverId: ctx.serverId });
      return '🏷️ **' + (user.display_name || user.username) + '** agora tem o cargo **' + role.name + '**.';
    },
  },

  removercargo: {
    usage: '/removercargo @usuário <nome do cargo>',
    description: 'Tira um cargo de alguém do servidor.',
    category: 'servidor',
    async run(ctx) {
      if (!ctx.ServerModel.canManage(ctx.serverId, ctx.userId)) return fail(ctx, '🔒 Você precisa gerenciar esse servidor pra tirar cargos.');
      const { user, rest } = splitMentionAndRest(ctx);
      if (!user) return '🏷️ Marca alguém do servidor. Ex.: `/removercargo @fulano Moderador`.';
      if (!rest) return '🏷️ Me diz o nome do cargo. Ex.: `/removercargo @fulano Moderador`.';
      const roles = ctx.ServerModel.listRoles(ctx.serverId);
      const role = ctx.commandEntities?.role || roles.find((r) => r.name.toLowerCase() === rest.toLowerCase());
      if (!role) return fail(ctx, '❓ Não achei o cargo **' + rest + '**. Cargos disponíveis: ' + roles.map((r) => r.name).join(', ') + '.');
      ctx.ServerModel.removeRole(ctx.serverId, user.id, role.id);
      if (ctx.io) ctx.io.to('server:' + ctx.serverId).emit('server:members:update', { serverId: ctx.serverId });
      return '🏷️ Tirei o cargo **' + role.name + '** de **' + (user.display_name || user.username) + '**.';
    },
  },

  limpar: {
    usage: '/limpar <quantidade>',
    description: 'Apaga as últimas mensagens deste canal (até 50, contando este comando).',
    category: 'servidor',
    async run(ctx) {
      if (!ctx.ServerModel.canManage(ctx.serverId, ctx.userId)) return fail(ctx, '🔒 Você precisa gerenciar esse servidor pra limpar mensagens.');
      let n = parseInt(String(ctx.args || '').trim(), 10);
      if (!Number.isFinite(n) || n < 1) return '🧹 Me diz quantas mensagens apagar (1 a 50). Ex.: `/limpar 10`.';
      n = Math.min(n, 50);
      const toDelete = ctx.Message.listForChannel(ctx.channel.id, n);
      for (const msg of toDelete) {
        ctx.Message.deleteById(msg.id);
        if (ctx.io) ctx.io.to('channel:' + ctx.channel.id).emit('message:deleted', { messageId: msg.id, channelId: ctx.channel.id, toUserId: null, fromUserId: msg.from_user_id });
      }
      return '🧹 Apaguei ' + toDelete.length + ' mensagem' + (toDelete.length === 1 ? '' : 's') + ' deste canal.';
    },
  },

  fixarultima: {
    usage: '/fixarultima',
    description: 'Fixa a mensagem anterior deste canal.',
    category: 'servidor',
    async run(ctx) {
      if (!ctx.ServerModel.canManage(ctx.serverId, ctx.userId)) return fail(ctx, '🔒 Você precisa gerenciar esse servidor pra fixar mensagens.');
      const recent = ctx.Message.listForChannel(ctx.channel.id, 2);
      const target = recent.length >= 2 ? recent[recent.length - 2] : null;
      if (!target) return '📌 Não achei nenhuma mensagem anterior pra fixar.';
      const updated = ctx.Message.toPublic(ctx.Message.setPinned(target.id, true, ctx.userId));
      if (ctx.io) ctx.io.to('channel:' + ctx.channel.id).emit('message:pin-changed', { messageId: target.id, pinnedAt: updated.pinnedAt, message: updated });
      return '📌 Fixei a mensagem de **' + (target.display_name || target.username) + '**.';
    },
  },

  darpontos: {
    usage: '/darpontos @usuário <quantidade>',
    description: 'Dá (ou tira, com número negativo) pontos pra alguém.',
    category: 'servidor',
    async run(ctx) {
      if (!ctx.ServerModel.canManage(ctx.serverId, ctx.userId)) return fail(ctx, '🔒 Você precisa gerenciar esse servidor pra dar pontos.');
      const { user, rest } = splitMentionAndRest(ctx);
      if (!user) return '✨ Marca alguém do servidor. Ex.: `/darpontos @fulano 50`.';
      const amount = parseInt(rest, 10);
      if (!Number.isFinite(amount) || amount === 0) return '✨ Me diz quantos pontos. Ex.: `/darpontos @fulano 50` (ou -50 pra tirar).';
      if (Math.abs(amount) > 100000) return '✨ Isso é pontos demais de uma vez (máximo 100.000).';
      const updated = ctx.User.addPoints(user.id, amount, 'pingo:/darpontos:' + ctx.userId);
      if (ctx.io) ctx.io.to('user:' + user.id).emit('profile:update', { user: ctx.User.toPublic(updated) });
      return '✨ ' + (amount > 0 ? 'Dei' : 'Tirei') + ' **' + Math.abs(amount) + '** ponto' + (Math.abs(amount) === 1 ? '' : 's') + (amount > 0 ? ' pra' : ' de') + ' **' + (user.display_name || user.username) + '**. Total agora: **' + Number(updated.points || 0).toLocaleString('pt-BR') + '**.';
    },
  },

  transferirservidor: {
    usage: '/transferirservidor @usuário',
    description: 'Transfere a posse do servidor pra outro membro. Só o dono pode usar.',
    category: 'servidor',
    async run(ctx) {
      if (!ctx.ServerModel.isOwner(ctx.serverId, ctx.userId)) return fail(ctx, '🔒 Só o dono do servidor pode transferir a posse.');
      const { user } = splitMentionAndRest(ctx);
      if (!user) return '👑 Marca pra quem transferir. Ex.: `/transferirservidor @fulano`.';
      if (Number(user.id) === Number(ctx.userId)) return '👑 Você já é o dono.';
      const server = ctx.ServerModel.transferOwnership(ctx.serverId, user.id);
      if (!server) return fail(ctx, '⚠️ Não consegui transferir (confere se a pessoa é membro do servidor).');
      if (ctx.io) {
        ctx.io.to('server:' + ctx.serverId).emit('server:members:update', { serverId: ctx.serverId });
        ctx.io.to('server:' + ctx.serverId).emit('server:profile:update', { server: ctx.ServerModel.toPublic(server) });
      }
      return '👑 **' + (user.display_name || user.username) + '** agora é o dono deste servidor.';
    },
  },

  amigo: {
    usage: '/amigo <usuário>',
    description: 'Manda uma solicitação de amizade.',
    category: 'social',
    async run(ctx) {
      const username = String(ctx.args || '').trim().replace(/^@/, '');
      if (!username) return '🤝 Me diz o nome de usuário. Ex.: `/amigo fulano`.';
      let friendship;
      try {
        friendship = Friendship.request(ctx.userId, username);
      } catch (err) {
        return fail(ctx, '⚠️ ' + (err && err.message ? err.message : 'Não consegui mandar a solicitação.'));
      }
      const target = Number(friendship.user_id) === Number(ctx.userId) ? friendship.friend_id : friendship.user_id;
      if (ctx.io) ctx.io.to('user:' + target).emit('friend:request:update');
      return '🤝 Solicitação de amizade enviada pra **' + username + '**!';
    },
  },

  'abraçar': {
    usage: '/abraçar [@usuário]',
    description: 'Manda um abraço — pro servidor ou pra alguém específico.',
    category: 'social',
    async run(ctx) {
      const target = resolveMentionedUser(ctx, false);
      const me = ctx.User.findById(ctx.userId);
      const who = target ? ('em **' + (target.display_name || target.username) + '**') : 'em todo mundo aqui';
      const text = '🤗 **' + (me ? (me.display_name || me.username) : 'Alguém') + '** dá um abraço apertado ' + who + '!';
      // Figurinha oficial "pingo_hug" (ver server/data/pingoStickers.js) —
      // mesma mensagem-sequência de /piada (ver maybeHandleCommand em
      // server/services/pingoBot.js).
      return [text, '__PINGOSTICKER__:pingo_hug'];
    },
  },

  bloquear: {
    usage: '/bloquear @usuário',
    description: 'Bloqueia alguém.',
    category: 'social',
    async run(ctx) {
      const { user } = splitMentionAndRest(ctx);
      if (!user) return '🚫 Marca quem você quer bloquear. Ex.: `/bloquear @fulano`.';
      if (Number(user.id) === Number(ctx.userId)) return '🚫 Você não pode bloquear a si mesmo.';
      Block.block(ctx.userId, user.id);
      return '🚫 **' + (user.display_name || user.username) + '** foi bloqueado.';
    },
  },

  desbloquear: {
    usage: '/desbloquear @usuário',
    description: 'Desbloqueia alguém.',
    category: 'social',
    async run(ctx) {
      const { user } = splitMentionAndRest(ctx);
      if (!user) return '✅ Marca quem você quer desbloquear. Ex.: `/desbloquear @fulano`.';
      Block.unblock(ctx.userId, user.id);
      return '✅ **' + (user.display_name || user.username) + '** foi desbloqueado.';
    },
  },

  denunciar: {
    usage: '/denunciar @usuário <motivo>',
    description: 'Denuncia alguém pra moderação da plataforma.',
    category: 'social',
    async run(ctx) {
      const { user, rest } = splitMentionAndRest(ctx);
      if (!user) return '🚨 Marca quem você quer denunciar. Ex.: `/denunciar @fulano spam`.';
      if (Number(user.id) === Number(ctx.userId)) return '🚨 Você não pode se denunciar.';
      const reason = (rest || 'Sem motivo informado.').slice(0, 500);
      const report = Report.create({
        reporterId: ctx.userId,
        reportedUserId: user.id,
        reason,
        evidenceUrls: [],
        context: { serverId: ctx.serverId, channelId: ctx.channel.id, messageId: null, preview: reason.slice(0, 300) },
      });
      if (ctx.io) {
        ctx.db.prepare("SELECT id FROM users WHERE role = 'admin'").all().forEach((admin) => {
          ctx.io.to('user:' + admin.id).emit('admin:report:new', { reportId: report.id });
        });
      }
      return '🚨 Denúncia registrada. A equipe vai revisar.';
    },
  },

  pingo: {
    usage: '/pingo <dormir|dançar|festa|investigar>',
    description: 'Interage com o Pingo: dormir, dançar, festa ou investigar.',
    category: 'diversao',
    async run(ctx) {
      const sub = String(ctx.args || '').trim().toLowerCase();
      const ACTIONS = {
        dormir: { text: '😴 *Pingo vai tirar uma soneca...*', sticker: 'pingo_sleeping' },
        'dançar': { text: '💃 *Pingo entrou no modo dança!*', sticker: 'pingo_dancing' },
        dancar: { text: '💃 *Pingo entrou no modo dança!*', sticker: 'pingo_dancing' }, // sem acento, por garantia
        festa: { text: '🎉 *É festa!*', sticker: 'pingo_found' },
        investigar: { text: '🔍 *Pingo está investigando...*', sticker: 'pingo_thinking' },
      };
      const action = ACTIONS[sub];
      if (!action) return '🩵 Usa assim: `/pingo dormir`, `/pingo dançar`, `/pingo festa` ou `/pingo investigar`.';
      return [action.text, '__PINGOSTICKER__:' + action.sticker];
    },
  },

  moeda: {
    usage: '/moeda',
    description: 'Joga uma moeda: cara ou coroa.',
    category: 'diversao',
    async run() {
      return Math.random() < 0.5 ? '🪙 Caiu em **cara**!' : '🪙 Caiu em **coroa**!';
    },
  },

  dado: {
    usage: '/dado [NdM]',
    description: 'Rola dados (padrão 1d6; ex.: /dado 2d20).',
    category: 'diversao',
    async run(ctx) {
      const raw = String(ctx.args || '').trim();
      let count = 1, sides = 6;
      if (raw) {
        const m = raw.match(/^(\d{0,2})d(\d{1,4})$/i);
        if (!m) return '🎲 Formato inválido. Usa `/dado` ou `/dado 2d20`.';
        count = m[1] ? parseInt(m[1], 10) : 1;
        sides = parseInt(m[2], 10);
      }
      count = Math.min(Math.max(count, 1), 20);
      sides = Math.min(Math.max(sides, 2), 1000);
      const rolls = Array.from({ length: count }, () => 1 + Math.floor(Math.random() * sides));
      const total = rolls.reduce((a, b) => a + b, 0);
      return '🎲 ' + rolls.join(' + ') + (rolls.length > 1 ? ' = **' + total + '**' : '');
    },
  },

  numero: {
    usage: '/numero <min> <max>',
    description: 'Sorteia um número inteiro entre min e max.',
    category: 'diversao',
    async run(ctx) {
      const parts = String(ctx.args || '').trim().split(/\s+/).map(Number);
      if (parts.length !== 2 || parts.some((n) => !Number.isFinite(n))) return '🔢 Usa assim: `/numero 1 100`.';
      let [min, max] = parts;
      if (min > max) { const tmp = min; min = max; max = tmp; }
      min = Math.ceil(min); max = Math.floor(max);
      const n = min + Math.floor(Math.random() * (max - min + 1));
      return '🔢 Deu **' + n + '**.';
    },
  },

  escolher: {
    usage: '/escolher <opção 1, opção 2, ...>',
    description: 'Escolhe aleatoriamente entre as opções (separadas por vírgula).',
    category: 'diversao',
    async run(ctx) {
      const opts = String(ctx.args || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (opts.length < 2) return '🤔 Me dá pelo menos duas opções separadas por vírgula. Ex.: `/escolher pizza, hambúrguer, sushi`.';
      return '👉 Eu escolho: **' + pick(opts) + '**';
    },
  },

  '8bola': {
    usage: '/8bola <pergunta>',
    description: 'Bola 8 mágica: responde sim, não ou talvez.',
    category: 'diversao',
    async run(ctx) {
      if (!String(ctx.args || '').trim()) return '🎱 Faz uma pergunta primeiro! Ex.: `/8bola vou ser aprovado?`';
      return '🎱 ' + pick(OITO_BOLA);
    },
  },

  ppt: {
    usage: '/ppt <pedra|papel|tesoura>',
    description: 'Joga pedra, papel ou tesoura contra o Pingo.',
    category: 'diversao',
    async run(ctx) {
      const choice = String(ctx.args || '').trim().toLowerCase();
      const options = ['pedra', 'papel', 'tesoura'];
      if (!options.includes(choice)) return '✊✋✌️ Escolhe `pedra`, `papel` ou `tesoura`. Ex.: `/ppt pedra`.';
      const bot = pick(options);
      const emoji = { pedra: '✊', papel: '✋', tesoura: '✌️' };
      let result;
      if (choice === bot) result = 'Empatou! 🤝';
      else if ((choice === 'pedra' && bot === 'tesoura') || (choice === 'papel' && bot === 'pedra') || (choice === 'tesoura' && bot === 'papel')) result = 'Você ganhou! 🎉';
      else result = 'Eu ganhei! 🩵';
      return emoji[choice] + ' vs ' + emoji[bot] + ' — ' + result;
    },
  },

  shipar: {
    usage: '/shipar @usuário1 [@usuário2]',
    description: 'Calcula a compatibilidade entre duas pessoas (ou você e alguém).',
    category: 'diversao',
    async run(ctx) {
      const mentions = [...String(ctx.args || '').matchAll(/@([a-zA-Z0-9_.]{2,32})/g)].map((m) => m[1]);
      let names;
      if (mentions.length >= 2) names = mentions.slice(0, 2);
      else if (mentions.length === 1) {
        const me = ctx.User.findById(ctx.userId);
        names = [me ? me.username : 'você', mentions[0]];
      } else {
        return '💘 Marca uma ou duas pessoas. Ex.: `/shipar @fulano @ciclana`.';
      }
      const key = names.map((n) => n.toLowerCase()).sort().join('+');
      let hash = 0;
      for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
      const pct = hash % 101;
      const filled = Math.round(pct / 10);
      const bar = '█'.repeat(filled) + '░'.repeat(10 - filled);
      return '💘 **' + names[0] + '** + **' + names[1] + '** = **' + pct + '%** compatível\n' + bar;
    },
  },

  piada: {
    usage: '/piada',
    description: 'Conta uma piada aleatória.',
    category: 'diversao',
    async run() {
      // Duas mensagens em sequência (ver maybeHandleCommand em
      // server/services/pingoBot.js, que agora aceita um array): a piada em
      // texto, igual sempre foi, mais a figurinha oficial "pingo_laughing"
      // (ver server/data/pingoStickers.js) — é o que faz o mascote de quem
      // estiver vendo o canal rir de verdade (ver onPingoSticker em
      // client/js/pingo.js), sem perder a piada em texto que já existia.
      return ['😄 ' + pick(PIADAS), '__PINGOSTICKER__:pingo_laughing'];
    },
  },

};
