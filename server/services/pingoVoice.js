// Motor de voz/música do Pingo: toca áudio (busca no YouTube) dentro de um
// canal de voz, entrando na malha P2P JÁ EXISTENTE de chamada de servidor
// (ver os handlers 'server-call:*' em server/sockets/index.js) como se
// fosse mais um participante — só que, em vez de vir de um navegador, a
// "RTCPeerConnection" roda aqui mesmo no servidor, usando a biblioteca
// werift (WebRTC 100% em JS puro, sem nada pra compilar — importante pro
// deploy continuar sendo só scp + npm install, sem build nativo).
//
// Como funciona, resumido:
//  1. O comando /tocar <busca> (ver pingoCommands.js) chama playInChannel().
//  2. O binário standalone do yt-dlp (server/bin/yt-dlp — baixado sozinho
//     depois de "npm install", ver scripts/postinstall-ytdlp.js) busca no
//     YouTube e devolve a URL direta do áudio (ver searchYouTube() abaixo).
//     ATENÇÃO: isso já foi feito com play-dl antes e trocado pra yt-dlp
//     porque o play-dl (biblioteca JS) ficou preso num "Got 403 from the
//     request" o tempo todo em produção — o YouTube passou a exigir um
//     token mais novo (PO token) que o play-dl 1.9.x não sabe gerar. O
//     yt-dlp é mantido ativamente (lida com essas mudanças do YouTube em
//     questão de dias) e tem bem mais chance de continuar funcionando.
//  3. Essa URL direta é passada pro ffmpeg via "-i <url>" (com flags de
//     reconexão — ele mesmo baixa o áudio), que transcodifica pra Opus e já
//     devolve pacotes RTP prontos, mandados por UDP pra uma porta local
//     (127.0.0.1) — é literalmente o mesmo truque do exemplo oficial do
//     werift (examples/mediachannel/sendonly/ffmpeg.ts no GitHub, só que lá
//     é vídeo de teste em vez de áudio baixado).
//  4. Um socket UDP aqui escuta essa porta: cada pacote que chega é
//     repassado pra track.writeRtp(buffer) de CADA ouvinte humano conectado
//     (um MediaStreamTrack por pessoa, porque a malha é P2P — não existe
//     um "servidor de mídia" central aqui, cada RTCPeerConnection é 1
//     pro 1, igual já era entre dois humanos).
//  5. Pro navegador de cada pessoa, a "ligação" com o Pingo parece
//     idêntica a uma ligação com outro humano: os MESMOS eventos
//     socket.io (server-call:offer/answer/ice) — só que com
//     fromUserId/toUserId sendo o ID do Pingo. Como o Pingo não tem um
//     socket de verdade pra disparar esses eventos "de dentro", é
//     server/sockets/index.js (nos handlers server-call:answer/ice/
//     leave/join) quem detecta isso e chama as funções deste arquivo no
//     lugar do relay normal.
//
// Decisões de design (pra não reabrir essa discussão sem querer depois):
//  - O Pingo só entra de verdade na call quando tem música tocando, e sai
//    (fecha as RTCPeerConnections) quando a música acaba ou quando alguém
//    manda /parar — ele não fica "sentado" silenciosamente numa call o
//    tempo todo. Isso também significa que ele não aparece na listagem de
//    participantes da call (essa lista lê salas de socket.io de verdade —
//    io.sockets.adapter.rooms — e o Pingo não tem socket pra "entrar" numa
//    sala); sua presença visual é publicada por publishVoicePresence().
//  - As RTCPeerConnections usam direction 'sendrecv' (não 'sendonly') de
//    propósito, mesmo o Pingo nunca lendo nada recebido: o cliente, ao
//    responder QUALQUER oferta de chamada de servidor, sempre força os
//    transceptores existentes pra 'sendrecv' antes de gerar a resposta
//    (ver bindFixedTransceivers em client/js/call.js — é o jeito que já
//    existe de corrigir o Chrome criando transceptor em 'recvonly' por
//    padrão ao processar uma oferta). Se a oferta do Pingo viesse como
//    'sendonly', a resposta ficaria incompatível com o que foi oferecido e
//    a negociação SDP quebraria.
//  - CONFIRMADO em produção (2026-10): busca anônima de IP de datacenter
//    (o caso do servidor) leva bloqueio do YouTube sempre ("Sign in to
//    confirm you're not a bot"), não só às vezes — ver searchYouTube()
//    acima, que já usa um cookies.txt em server/data/youtube-cookies.txt
//    quando ele existe. Sem esse arquivo, o /tocar segue falhando contra
//    o YouTube de verdade (mesmo com o binário do yt-dlp funcionando).

const dgram = require('dgram');
const fs = require('fs');
const path = require('path');
const { spawn, execFile } = require('child_process');
const ffmpegPath = require('ffmpeg-static');
const { RTCPeerConnection, MediaStreamTrack, RTCRtpCodecParameters } = require('werift');

// server/bin/yt-dlp (ou yt-dlp.exe no Windows) — baixado por
// scripts/postinstall-ytdlp.js logo depois do "npm install".
const YTDLP_PATH = path.join(__dirname, '..', 'bin', process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp');

// Confirmado em produção (2026-10): IP de datacenter leva bloqueio do
// YouTube ("Sign in to confirm you're not a bot") em QUALQUER busca
// anônima — não é intermitente, é sempre. yt-dlp aceita um cookies.txt
// (formato Netscape) exportado de um navegador de verdade, já logado no
// YouTube, via extensão tipo "Get cookies.txt LOCALLY" — se esse arquivo
// existir aqui, usa; se não existir, segue sem (comportamento de antes,
// só que agora sabemos que vai falhar contra o YouTube de verdade sem
// ele). Local esperado: server/data/youtube-cookies.txt — nunca commitado
// no git (são credenciais de sessão de uma conta real), só colocado à mão
// no servidor.
const COOKIES_PATH = path.join(__dirname, '..', 'data', 'youtube-cookies.txt');

// Busca "ytsearch1:<termo>" no YouTube e devolve o primeiro resultado já
// com a URL direta do melhor áudio disponível (campo "url" do JSON que o
// yt-dlp imprime com -j). Essa URL vai direto pro ffmpeg depois (-i <url>),
// sem passar stream nenhum pelo Node.
// URLs assinadas expiram: cache curto e limitado, sem guardar cookies.
const searchCache = new Map();
const SEARCH_CACHE_MS = 2 * 60 * 1000;
const SEARCH_CACHE_MAX = 32;
function searchYouTube(term) {
  const key = term.trim().toLowerCase();
  const now = Date.now();
  for (const [k, v] of searchCache) if (v.until <= now) searchCache.delete(k);
  const cached = searchCache.get(key);
  if (cached) {
    console.info('Pingo voz: busca reutilizada do cache.');
    return Promise.resolve({ ...cached.track });
  }
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const args = [
      'ytsearch1:' + term,
      '-f', 'bestaudio/best',
      // Usa o Node do proprio processo para resolver os desafios do YouTube.
      '--js-runtimes', 'node:' + process.execPath,
      '--no-playlist',
      '-j',
      '--no-warnings',
    ];
    if (fs.existsSync(COOKIES_PATH)) args.push('--cookies', COOKIES_PATH);
    execFile(YTDLP_PATH, args, { timeout: 90000, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        if (err.code === 'ENOENT') {
          return reject(new Error('yt-dlp não está instalado no servidor (rode "node scripts/postinstall-ytdlp.js").'));
        }
        const firstLine = String(stderr || err.message || '').trim().split('\n')[0];
        return reject(new Error(firstLine || 'Erro desconhecido do yt-dlp.'));
      }
      const line = String(stdout || '').trim().split('\n')[0];
      if (!line) return reject(new Error('yt-dlp não devolveu nenhum resultado.'));
      let info;
      try { info = JSON.parse(line); } catch (_) { return reject(new Error('Resposta do yt-dlp não é JSON válido.')); }
      const streamUrl = info.url || (Array.isArray(info.requested_downloads) && info.requested_downloads[0] && info.requested_downloads[0].url);
      if (!streamUrl) return reject(new Error('yt-dlp não devolveu uma URL de áudio.'));
      const result = {
        title: info.title || term,
        streamUrl,
        webpageUrl: info.webpage_url || null,
        durationString: info.duration_string || null,
      };
      if (searchCache.size >= SEARCH_CACHE_MAX) searchCache.delete(searchCache.keys().next().value);
      searchCache.set(key, { until: Date.now() + SEARCH_CACHE_MS, track: result });
      console.info('Pingo voz: busca concluída em ' + (Date.now() - started) + 'ms.');
      resolve(result);
    });
  });
}

function userRoom(userId) {
  return 'user:' + userId;
}

function opusCodec() {
  return new RTCRtpCodecParameters({ mimeType: 'audio/opus', clockRate: 48000, channels: 2 });
}

// Mesma lista de STUN (+ TURN, se configurado) que server/routes/webrtc.js
// já devolve pro cliente — assim o Pingo negocia ICE do mesmo jeito que
// qualquer outro participante da chamada.
function iceServers() {
  const servers = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ];
  const urls = String(process.env.TURN_URLS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (urls.length) {
    const server = { urls };
    if (process.env.TURN_USERNAME) server.username = process.env.TURN_USERNAME;
    if (process.env.TURN_CREDENTIAL) server.credential = process.env.TURN_CREDENTIAL;
    servers.push(server);
  }
  return servers;
}

// "serverId:channelId" -> sessão ativa (só existe sessão enquanto o Pingo
// está mesmo conectado a algum canal de voz tocando alguma coisa).
const sessions = new Map();
function sessionKey(serverId, channelId) {
  return serverId + ':' + channelId;
}
function getSession(serverId, channelId) {
  return sessions.get(sessionKey(serverId, channelId)) || null;
}
function getOrCreateSession(serverId, channelId) {
  const existing = getSession(serverId, channelId);
  if (existing) return existing;
  const session = {
    serverId,
    channelId,
    peers: new Map(), // userId -> { pc, track, closed }
    udp: null,
    udpPort: null,
    ffmpeg: null,
    current: null, // { title, url }
    io: null, // usado para publicar entrada/saída visual do bot
    visible: false,
    textChannelId: null, // onde avisar quando a música acabar sozinha
  };
  sessions.set(sessionKey(serverId, channelId), session);
  return session;
}

// O bot não tem socket: a presença dele vem da sessão de reprodução.
// A lista de peers para negociar chamadas continua contendo só humanos;
// isto só complementa a presença visual e os snapshots da barra lateral.
function getBotParticipantIds(serverId, channelId) {
  const session = getSession(serverId, channelId);
  return session && session.current ? [Number(require('./pingoBot').getPingoId())] : [];
}
function getMusicState(serverId, channelId) {
  const session=getSession(serverId,channelId);
  if(!session?.current)return null;
  return { userId:Number(require('./pingoBot').getPingoId()),title:session.current.title,status:session.ffmpeg?'playing':'preparing' };
}
function publishVoicePresence(session, active) {
  if (!session.io) return;
  const changed=session.visible!==active;
  session.visible = active;
  const userId = Number(require('./pingoBot').getPingoId());
  const data = { userId, serverId: session.serverId, channelId: session.channelId };
  if(changed)session.io.to('server-call:' + session.serverId + ':' + session.channelId)
    .emit(active ? 'server-call:user-joined' : 'server-call:user-left', data);
  const userIds = listChannelOccupants(session.io, session.serverId, session.channelId);
  if (active) userIds.push(userId);
  session.io.to('server:' + session.serverId).emit('server-call:presence', {
    serverId:session.serverId, channelId: session.channelId, userIds: [...new Set(userIds)],
    music: active?getMusicState(session.serverId,session.channelId):null,
  });
}

// Quem está, agora mesmo, dentro da chamada de voz desse canal (lendo as
// salas de socket.io de verdade — mesma lógica de voiceRoomOccupants em
// server/sockets/index.js, duplicada aqui de propósito pra este arquivo
// não precisar importar nada de lá).
function listChannelOccupants(io, serverId, channelId) {
  const room = 'server-call:' + serverId + ':' + channelId;
  const roomSet = io.sockets.adapter.rooms.get(room);
  const ids = [];
  if (roomSet) {
    for (const sid of roomSet) {
      const sock = io.sockets.sockets.get(sid);
      if (sock && sock.userId) ids.push(Number(sock.userId));
    }
  }
  return [...new Set(ids)];
}

// Em qual canal de voz (deste servidor) esse usuário está conectado agora,
// se estiver em algum — usado pelo /tocar e /parar pra saber onde entrar
// sem precisar que a pessoa informe o canal na mão.
function findUserVoiceChannel(io, serverId, userId) {
  for (const [, sock] of io.sockets.sockets) {
    const sc = sock.data && sock.data.serverCall;
    if (Number(sock.userId) === Number(userId) && sc && Number(sc.serverId) === Number(serverId)) {
      return Number(sc.channelId);
    }
  }
  return null;
}

function ensureUdpSocket(session) {
  if (session.udp) return Promise.resolve(session.udp);
  return new Promise((resolve) => {
    const sock = dgram.createSocket('udp4');
    sock.on('error', (err) => {
      console.error('Pingo voz: erro no socket UDP da sessão ' + sessionKey(session.serverId, session.channelId) + ':', err.message);
    });
    sock.on('message', (msg) => {
      for (const peer of session.peers.values()) {
        if (peer.closed || peer.pc.connectionState !== 'connected') continue;
        try { peer.track.writeRtp(msg); } catch (_) { /* pacote ocasional perdido não é motivo pra derrubar ninguém */ }
      }
    });
    sock.bind(0, '127.0.0.1', () => {
      session.udp = sock;
      session.udpPort = sock.address().port;
      resolve(sock);
    });
  });
}

function disconnectUser(session, userId) {
  const peer = session.peers.get(userId);
  if (!peer || peer.closed) return;
  peer.closed = true;
  try { peer.pc.close(); } catch (_) {}
  session.peers.delete(userId);
}

function stopFfmpeg(session) {
  if (session.ffmpeg) {
    try { session.ffmpeg.kill('SIGKILL'); } catch (_) {}
    session.ffmpeg = null;
  }
}

// Fecha tudo (todas as RTCPeerConnections + o socket UDP) e tira a sessão
// do mapa — é o que acontece quando a música acaba, quando alguém manda
// /parar, ou quando o canal fica vazio.
function teardownSession(session) {
  stopFfmpeg(session);
  for (const peer of session.peers.values()) {
    if (!peer.closed) { peer.closed = true; try { peer.pc.close(); } catch (_) {} }
  }
  session.peers.clear();
  if (session.udp) { try { session.udp.close(); } catch (_) {} session.udp = null; }
  sessions.delete(sessionKey(session.serverId, session.channelId));
  publishVoicePresence(session, false);
}

// Cria (se ainda não existir) a RTCPeerConnection + o MediaStreamTrack de
// áudio desse ouvinte, e manda a oferta pelos MESMOS eventos socket.io que
// dois humanos trocariam entre si — só que emitida direto pro quarto da
// pessoa (io.to(userRoom(...))), já que o Pingo não tem um socket próprio
// de onde disparar o evento "de dentro".
async function connectToUser(io, session, userId) {
  const existing = session.peers.get(userId);
  if (existing) return existing;

  // require tardio (só dentro da função) de propósito: pingoBot.js exige
  // pingoCommands.js, que exige este arquivo — se este arquivo exigisse
  // pingoBot.js lá no topo, formaria um ciclo. Fazendo o require aqui
  // dentro, só roda quando a função já está sendo chamada (depois que
  // todos os módulos já terminaram de carregar), o que é seguro.
  const PingoBot = require('./pingoBot');
  const pingoId = PingoBot.getPingoId();

  const pc = new RTCPeerConnection({ iceServers: iceServers(), codecs: { audio: [opusCodec()], video: [] } });
  const track = new MediaStreamTrack({ kind: 'audio' });
  const peer = { pc, track, closed: false };
  session.peers.set(userId, peer);

  pc.onicecandidate = (e) => {
    if (e.candidate) {
      io.to(userRoom(userId)).emit('server-call:ice', {
        fromUserId: pingoId, serverId: session.serverId, channelId: session.channelId, candidate: e.candidate,
      });
    }
  };
  pc.connectionStateChange.subscribe((state) => {
    if (state === 'failed' || state === 'closed') disconnectUser(session, userId);
  });

  // Ver o comentário grande lá em cima sobre por que 'sendrecv' (não
  // 'sendonly') — tem a ver com como o cliente sempre responde a ofertas
  // de chamada de servidor.
  pc.addTransceiver(track, { direction: 'sendrecv' });

  try {
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    io.to(userRoom(userId)).emit('server-call:offer', {
      fromUserId: pingoId, serverId: session.serverId, channelId: session.channelId,
      sdp: pc.localDescription, callType: 'audio',
      participant:{id:pingoId,username:'pingo',displayName:'Pingo',isBot:true,avatarUrl:PingoBot.ensurePingoUser().avatar_url||null},
      music:getMusicState(session.serverId,session.channelId),
    });
  } catch (err) {
    disconnectUser(session, userId);
    throw err;
  }
  return peer;
}

// ---- API chamada pelos comandos (/tocar, /parar) ----

async function playInChannel({ io, serverId, channelId, textChannelId, query }) {
  const term = String(query || '').trim();
  if (!term) return '🎵 Me diz o que tocar! Ex.: `/tocar lofi hip hop`.';

  let track;
  try {
    track = await searchYouTube(term);
  } catch (err) {
    console.error('Pingo voz: erro buscando/pegando áudio no YouTube:', err.message);
    return '⚠️ Não consegui achar ou pegar o áudio de "' + term + '" no YouTube agora. Tenta de novo ou com outra busca.';
  }

  const session = getOrCreateSession(serverId, channelId);
  session.io = io;
  session.textChannelId = textChannelId || session.textChannelId;
  await ensureUdpSocket(session);

  // Conecta com todo mundo que já está no canal agora (quem entrar depois
  // é pego pelo hook de server-call:join — ver handleUserJoined).
  const occupants = listChannelOccupants(io, serverId, channelId);
  await Promise.all(occupants.map((uid) => connectToUser(io, session, uid).catch((err) => {
    console.error('Pingo voz: erro conectando com o usuário ' + uid + ':', err.message);
  })));

  if (session.peers.size === 0) {
    teardownSession(session);
    return '🔇 Não tem ninguém na call pra ouvir — entra no canal de voz primeiro.';
  }

  // Troca de música: mata o ffmpeg antigo (SIGKILL — o handler de 'exit'
  // reconhece esse sinal e não manda aviso de "terminou" por causa dele)
  // mas MANTÉM as conexões com quem já está ouvindo, só troca o som.
  stopFfmpeg(session);
  session.current = { title: track.title, url: track.webpageUrl || term };

  // "-i <url>" direto (sem passar nenhum stream pelo Node): o próprio
  // ffmpeg baixa o áudio da URL que o yt-dlp devolveu. As flags de
  // reconexão ajudam em soluços de rede no meio da música.
  const ff = spawn(ffmpegPath, [
    '-loglevel', 'error',
    // O arquivo remoto não é uma fonte ao vivo: sem -re, vários segundos
    // de áudio saem em rajadas e estouram o buffer de quem está ouvindo.
    '-re',
    '-reconnect', '1', '-reconnect_streamed', '1', '-reconnect_delay_max', '4',
    '-i', track.streamUrl,
    '-vn', '-ac', '2', '-ar', '48000',
    // Perfil de música estéreo, com pacotes de 20ms para o WebRTC.
    '-c:a', 'libopus', '-b:a', '128k', '-application', 'audio', '-frame_duration', '20',
    '-f', 'rtp', 'rtp://127.0.0.1:' + session.udpPort,
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  session.ffmpeg = ff;
  publishVoicePresence(session, true);

  ff.on('error',err=>{
    if(session.ffmpeg!==ff)return;
    console.error('Pingo voz: não foi possível iniciar o transmissor:',err.code||err.name);
    session.current=null;teardownSession(session);
  });
  let stderrTail = '';
  ff.stderr.on('data', (d) => { stderrTail = (stderrTail + d.toString()).slice(-800); });
  ff.on('exit', (code, signal) => {
    // Um processo antigo não pode encerrar uma faixa que o substituiu.
    if (session.ffmpeg !== ff) return;
    session.ffmpeg = null;
    if (signal === 'SIGKILL') return; // foi trocado por /tocar de novo, ou parado por /parar — já tratado em quem matou
    if (code && code !== 0) console.error('Pingo voz: ffmpeg saiu com erro (' + code + '):', stderrTail);
    const finished = session.current;
    session.current = null;
    if (finished) {
      teardownSession(session);
      try {
        const PingoBot = require('./pingoBot');
        if (session.textChannelId) PingoBot.reply(io, session.textChannelId, '🎵 Terminou de tocar: **' + finished.title + '**');
      } catch (err) { console.error('Pingo voz: erro avisando fim da música:', err.message); }
    }
  });

  return '🎶 Tocando agora: **' + track.title + '**' + (track.durationString ? ' (' + track.durationString + ')' : '') + '.';
}

function stopInChannel(serverId, channelId) {
  const session = getSession(serverId, channelId);
  if (!session || (!session.ffmpeg && !session.current)) return '🔇 Não tem nada tocando aqui agora.';
  const title = session.current && session.current.title;
  session.current = null;
  teardownSession(session);
  return title ? ('⏹️ Parei: **' + title + '**.') : '⏹️ Parado.';
}

// Usado pelo comando de texto /tocando — só lê o estado da sessão (se
// existir), não mexe em nada.
function nowPlaying(serverId, channelId) {
  const session = getSession(serverId, channelId);
  if (!session || !session.current) return null;
  return { title: session.current.title, url: session.current.url, listeners: session.peers ? session.peers.size : 0 };
}

// ---- API chamada pelos handlers server-call:* em server/sockets/index.js ----

function handleAnswer(serverId, channelId, userId, sdp) {
  const session = getSession(serverId, channelId);
  const peer = session && session.peers.get(userId);
  if (!peer || peer.closed) return;
  peer.pc.setRemoteDescription(sdp).catch((err) => console.error('Pingo voz: erro aplicando resposta SDP de ' + userId + ':', err.message));
}

function handleIce(serverId, channelId, userId, candidate) {
  const session = getSession(serverId, channelId);
  const peer = session && session.peers.get(userId);
  if (!peer || peer.closed) return;
  peer.pc.addIceCandidate(candidate).catch(() => {});
}

function handleUserLeft(serverId, channelId, userId) {
  const session = getSession(serverId, channelId);
  if (!session) return;
  disconnectUser(session, userId);
  // Ninguém mais ouvindo = sem motivo pro Pingo continuar tocando sozinho.
  if (session.peers.size === 0) teardownSession(session);
}

function handleUserReconnect(io,serverId,channelId,userId) {
  const session=getSession(serverId,channelId);
  if(!session?.current)return;
  const peer=session.peers.get(userId);
  if(peer?.pc.connectionState==='connected')return;
  const now=Date.now();session.reconnectAt ||= new Map();
  if(now-(session.reconnectAt.get(userId)||0)<3000)return;
  session.reconnectAt.set(userId,now);disconnectUser(session,userId);
  connectToUser(io,session,userId).catch(err=>console.error('Pingo voz: erro reconectando participante:',err.message));
}
function handleUserJoined(io, serverId, channelId, userId) {
  const session = getSession(serverId, channelId);
  if (!session || !session.current) return; // só conecta se tiver música tocando agora
  connectToUser(io, session, userId).catch((err) => {
    console.error('Pingo voz: erro conectando novo participante ' + userId + ':', err.message);
  });
}

module.exports = {
  getBotParticipantIds, getMusicState, handleUserReconnect,
  findUserVoiceChannel,
  playInChannel,
  stopInChannel,
  nowPlaying,
  handleAnswer,
  handleIce,
  handleUserLeft,
  handleUserJoined,
};
