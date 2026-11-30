// Utilidades compartilhadas por todos os módulos de comandos (Remaster).
// Contexto (ctx) de um comando: { content, args, values?, channel, serverId, userId, io,
//   User, ServerModel, Channel, Message, db, panel?, adminMfaVerified, adminAuthenticatedAt }.
// Um comando devolve string | string[] | Promise deles; null = sem resposta.
const crypto = require('crypto');
const PingoVoice = require('../pingoVoice');
const Block = require('../../models/Block');
const Report = require('../../models/Report');
const Friendship = require('../../models/Friendship');
const Announcement = require('../../models/Announcement');
const { sendAnnouncementPush } = require('../push');
const { createSecurityAudit } = require('../securityAudit');
const { hasFreshAdminMfaSession } = require('../../utils/adminMfaAssurance');

const PREFIX = '/';
// Status explícito para o seletor, mantendo exatamente a resposta de texto.
function fail(ctx, message) { ctx.commandError=message; return message; }

function resolveMentionedUser(ctx, fallbackToSelf) {
  const { User, ServerModel } = ctx;
  if (ctx.commandEntities?.user) return ctx.commandEntities.user;
  const m = String(ctx.args || '').match(/@([a-zA-Z0-9_.]{2,32})/);
  if (m) {
    const user = User.findByUsername(m[1]);
    if (user && ServerModel.isMember(ctx.serverId, user.id)) return user;
    return null;
  }
  return fallbackToSelf ? User.findById(ctx.userId) : null;
}

// Separa uma @menção do resto do texto — usado pelos comandos que levam
// "@alguém + mais alguma coisa" (ex.: "/definircargo @fulano Moderador").
// O usuário só volta preenchido se for membro do servidor onde o comando
// rodou (@menção de quem não está no servidor não faz sentido aqui).
function splitMentionAndRest(ctx) {
  const raw = String(ctx.args || '');
  const m = raw.match(/@([a-zA-Z0-9_.]{2,32})/);
  if (!m) return { user: null, rest: raw.trim() };
  const found = ctx.User.findByUsername(m[1]);
  const rest = (raw.slice(0, m.index) + raw.slice(m.index + m[0].length)).trim();
  const user = found && ctx.ServerModel.isMember(ctx.serverId, found.id) ? found : null;
  return { user: ctx.commandEntities?.user || user, rest };
}

function formatPermissions(permissions) {
  const labels = {
    manageServer: 'Gerenciar servidor',
    manageRoles: 'Gerenciar cargos',
    manageMembers: 'Gerenciar membros',
    manageChannels: 'Gerenciar canais',
    manageMessages: 'Gerenciar mensagens',
    manageVoice: 'Gerenciar voz',
    sendMessages: 'Enviar mensagens',
    connectVoice: 'Conectar à voz',
  };
  const active = Object.keys(permissions || {}).filter((k) => permissions[k]);
  if (!active.length) return 'nenhuma';
  return active.map((k) => labels[k] || k).join(', ');
}

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

// Avaliador de expressões aritméticas simples (+ - * / parênteses) pro
// /calc. De propósito NÃO usa eval nem Function(texto do usuário) — é um
// parser recursivo que só entende dígitos e esses 6 símbolos, então não tem
// como virar execução de código arbitrário.
function safeCalc(expr) {
  const s = String(expr || '').replace(/\s+/g, '');
  if (!s || !/^[0-9+\-*/().]+$/.test(s)) throw new Error('invalid');
  let i = 0;
  function peek() { return s[i]; }
  function parseExpr() {
    let v = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = s[i++];
      const rhs = parseTerm();
      v = op === '+' ? v + rhs : v - rhs;
    }
    return v;
  }
  function parseTerm() {
    let v = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = s[i++];
      const rhs = parseFactor();
      if (op === '/') {
        if (rhs === 0) throw new Error('div0');
        v = v / rhs;
      } else v = v * rhs;
    }
    return v;
  }
  function parseFactor() {
    if (peek() === '-') { i++; return -parseFactor(); }
    if (peek() === '+') { i++; return parseFactor(); }
    if (peek() === '(') {
      i++;
      const v = parseExpr();
      if (peek() !== ')') throw new Error('paren');
      i++;
      return v;
    }
    const start = i;
    while (i < s.length && /[0-9.]/.test(s[i])) i++;
    if (start === i) throw new Error('num');
    return parseFloat(s.slice(start, i));
  }
  const result = parseExpr();
  if (i !== s.length) throw new Error('trailing');
  if (!Number.isFinite(result)) throw new Error('nan');
  return result;
}

const PIADAS = [
  'Por que o computador foi ao médico? Porque estava com vírus. 🤧',
  'O que o pato disse pra pata? Vem quá! 🦆',
  'Por que o livro de matemática ficou triste? Porque tinha muitos problemas. 📐',
  'O que é um boomerang que não volta? Um pau. 🪃',
  'Por que o esqueleto não brigou com ninguém? Porque não tinha estômago pra isso. 💀',
  'O que o zero disse pro oito? Que cinto maneiro! 0️⃣',
  'Por que o Wi-Fi terminou o namoro? Falta de conexão. 📶',
  'Qual é o cúmulo da sorte? Ser atropelado por uma ambulância e já sair curado. 🚑',
  'O que uma impressora disse pra outra? Essa folha é sua ou é impressão minha? 🖨️',
  'Por que o café foi preso? Porque tava muito forte. ☕',
];

const FATOS = [
  '🧠 O cérebro humano usa cerca de 20% da energia do corpo, mesmo pesando só uns 2% do peso total.',
  '🐙 Polvos têm três corações e sangue azul.',
  '🍯 Mel não estraga — arqueólogos já encontraram potes de mel comestível com milhares de anos.',
  '🌕 A Lua está se afastando da Terra cerca de 3,8 cm por ano.',
  '🦒 Girafas dormem muito pouco, às vezes menos de 2 horas por dia.',
  '🐌 Alguns caracóis conseguem ficar anos em um tipo de hibernação durante períodos de seca.',
  '🎹 Um piano padrão tem 88 teclas: 52 brancas e 36 pretas.',
  '🦷 O esmalte dos dentes é o tecido mais duro do corpo humano.',
  '🌍 Mais da metade do oxigênio da Terra vem do oceano, não das florestas.',
  '🦴 Bebês nascem com cerca de 300 ossos; adultos têm 206, porque vários se fundem com o crescimento.',
];

const CITACOES = [
  '✨ Todo progresso começa com um passo que parece pequeno demais pra importar.',
  '✨ Constância vence intensidade quase sempre.',
  '✨ Errar faz parte do caminho, não é desvio dele.',
  '✨ O que é difícil hoje fica rotina amanhã, se você continuar.',
  '✨ Comparar o capítulo 3 de alguém com o seu capítulo 1 não é justo com você.',
  '✨ Feito é melhor que perfeito — dá pra melhorar depois.',
  '✨ Descansar também é parte do trabalho, não o oposto dele.',
  '✨ Pequenas vitórias, somadas, viram grandes mudanças.',
  '✨ Ninguém começa sabendo — todo mundo começa tentando.',
  '✨ O dia de hoje só se repete uma vez. Aproveita.',
];

const OITO_BOLA = [
  'Com certeza.', 'Sem dúvida.', 'Sim, definitivamente.', 'Provavelmente sim.',
  'As perspectivas são boas.', 'Sim.', 'Resposta nebulosa, tenta de novo.',
  'Pergunte novamente mais tarde.', 'Melhor não te contar agora.', 'Não consigo prever agora.',
  'Não conte com isso.', 'Minha resposta é não.', 'Minhas fontes dizem que não.',
  'As perspectivas não são tão boas.', 'Muito duvidoso.',
];

const EMOJIS_ALEATORIOS = ['😀','😂','🥳','😎','🤯','🥶','🤠','👻','🤖','👽','🐱','🐶','🦊','🐼','🐸','🦄','🍕','🍔','🍩','🎮','⚡','🔥','🌈','🎲','🏆','🚀','🎸','⚽','🍀','💎'];


module.exports = {
  crypto, PingoVoice, Block, Report, Friendship, Announcement, sendAnnouncementPush, createSecurityAudit,
  hasFreshAdminMfaSession, PREFIX, fail, resolveMentionedUser, splitMentionAndRest, formatPermissions,
  pick, safeCalc, PIADAS, FATOS, CITACOES, OITO_BOLA, EMOJIS_ALEATORIOS,
};
