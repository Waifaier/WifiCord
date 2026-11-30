const express = require('express');
const db = require('../database/db');
const User = require('../models/User');
const Friendship = require('../models/Friendship');
const Block = require('../models/Block');
const { normalizeEmail, isNonEmptyString } = require('../utils/validate');
const { makePersistentRateLimiter } = require('../utils/rateLimiter');
const { codeMatches } = require('../utils/adminAuth');
const NotificationProfile = require('../../client/js/notification-profile');
const { createSecurityAudit } = require('../services/securityAudit');
const { revokeOtherSessions } = require('../services/sessionSecurity');
const { createAdminMfa } = require('../services/adminMfa');
const { createRequireAdminMfa } = require('../middleware/requireAdminMfa');
const { validateNewPassword, validatePasswordChange, MIN_PASSWORD_CHARACTERS } = require('../utils/passwordPolicy');
const { createAccountPasswordRecovery } = require('../services/accountPasswordRecovery');
const securityAudit = createSecurityAudit(db);
const adminMfa = createAdminMfa({ db, audit: securityAudit });
const accountPasswordRecovery = createAccountPasswordRecovery({ db, audit: securityAudit });
const { hasFreshAdminMfaSession } = require('../utils/adminMfaAssurance');
const requireFreshAdminMfa = createRequireAdminMfa({ User, adminMfa, audit: securityAudit });

function auditAuthEvent(event) {
  try { securityAudit.record(event); }
  catch (err) { console.error('[security-audit] não foi possível registrar evento de autenticação:', err.message); }
}


function cleanProfileCustomization(input) {
  const src = input && typeof input === 'object' ? input : {};
  const out = {};
  const colors = ['primary','secondary','accent','text','nameColor','nameColor2'];
  for (const k of colors) {
    if (typeof src[k] === 'string' && /^#[0-9a-f]{6}$/i.test(src[k])) out[k] = src[k];
  }
  const enums = {
    gradient:['linear','radial'], angle:['135deg','90deg','0deg','225deg'], glow:['none','soft','strong','rainbow'],
    layout:['classic','compact','banner','glass'], nameFont:['modern','elegant','pixel','retro','cyber','gothic','bold','rounded'],
    nameColorMode:['solid','gradient'], nameEffect:['none','neon','glow','shimmer','rainbow','gold','ice','holographic','glitch'],
    nameAnimation:['none','shimmer','pulse','flow','glitch'], nameWeight:['600','700','800'],
    // 'frame' e 'decoration' abaixo: antes aceitavam nomes que não tinham
    // NENHUMA regra de CSS correspondente ('galactic'/'chrome'/
    // 'holographic' pra moldura; 'orbit'/'spark'/'cyber' pra decoração —
    // escolher qualquer um desses no editor gratuito salvava um valor que
    // nunca aparecia visualmente em lugar nenhum) e recusavam valores que
    // TINHAM CSS de verdade ('hearts'/'lightning'/'particles' de
    // decoração, e vários nomes de moldura que a lojinha de pontos já
    // vende). A lista agora é exatamente o conjunto de classes que
    // style.css sabe desenhar — ver client/js/cosmetics-data.js (FRAMES/
    // DECORATIONS), a mesma fonte usada pelo novo seletor em cards.
    frame:['none','neon','cyber','gold','fire','rainbow','void','glitch','aurora','electric','galaxy','hologram','glass','crystal','minimal'],
    decoration:['none','stars','hearts','lightning','snow','particles'],
    badge:['none','star','fire','rocket','crown'], nameplate:['none','minimal','neon','cyber','galaxy','chrome'],
    avatarFx:['none','pirouette','hover-burst','pet-cat','pet-bird'],
    // avatarAura: camada NOVA e independente do efeito de fundo — não
    // existe valor antigo pra migrar (todo usuário existente simplesmente
    // não tinha esse campo), então o default 'none' já é retrocompatível
    // sem precisar de nenhuma migração de dado.
    avatarAura:['none','halo','energy','crystal','shadowwisp','hologram','arc','emberdrift','stardust','prism','wifi-signal','wifi-pulse','wifi-data','wifi-orbit']
  };
  for (const [k, values] of Object.entries(enums)) {
    const v = String(src[k] ?? '');
    if (values.includes(v)) out[k] = v;
  }
  if (Number.isFinite(Number(src.nameSize))) out.nameSize = Math.max(20, Math.min(42, Number(src.nameSize)));
  if (typeof src.pronouns === 'string') out.pronouns = src.pronouns.trim().slice(0,32);
  if (typeof src.serverTag === 'string') out.serverTag = src.serverTag.trim().replace(/[^a-zA-Z0-9_\- ]/g,'').slice(0,16);
  if (src.activity && typeof src.activity === 'object') {
    out.activity = {
      type: ['','game','music','watching','coding','creating','studying','working'].includes(String(src.activity.type||'')) ? String(src.activity.type||'') : '',
      title: String(src.activity.title||'').trim().slice(0,80),
      description: String(src.activity.description||'').trim().slice(0,120)
    };
  }
  if (Array.isArray(src.connections)) {
    out.connections = src.connections.slice(0,3).map(x => ({
      name: String(x?.name||'').trim().slice(0,24),
      url: String(x?.url||'').trim().slice(0,200)
    })).filter(x => x.name && /^https?:\/\//i.test(x.url));
  }
  return out;
}

const router = express.Router();

// Contadores persistentes compartilhados entre processos. O IP não é salvo:
// a tabela recebe apenas HMAC escopado, e buckets expirados são descartados.
const loginLimiter = makePersistentRateLimiter(db, 5 * 60 * 1000, 10, { scope: 'auth.login' });
const registerLimiter = makePersistentRateLimiter(db, 60 * 60 * 1000, 6, { scope: 'auth.register' });
const mfaLoginLimiter = makePersistentRateLimiter(db, 5 * 60 * 1000, 12, { scope: 'auth.mfa.login' });
const passwordChangeLimiter = makePersistentRateLimiter(db, 15 * 60 * 1000, 5, { scope: 'auth.password.change', keyFn: req => 'user:' + Number(req.session?.userId || 0) });
const mfaSetupLimiter = makePersistentRateLimiter(db, 10 * 60 * 1000, 3, { scope: 'auth.mfa.setup', keyFn: req => 'user:' + Number(req.session?.userId || 0) });
const mfaEnrollmentLimiter = makePersistentRateLimiter(db, 15 * 60 * 1000, 8, { scope: 'auth.mfa.enrollment', keyFn: req => 'user:' + Number(req.session?.userId || 0) });
const mfaRecoveryRotateLimiter = makePersistentRateLimiter(db, 15 * 60 * 1000, 5, { scope: 'auth.mfa.recovery.rotate', keyFn: req => 'user:' + Number(req.session?.userId || 0) });
const mfaStepUpLimiter = makePersistentRateLimiter(db, 10 * 60 * 1000, 8, { scope: 'auth.mfa.step_up', keyFn: req => 'user:' + Number(req.session?.userId || 0) });
const recoveryCodeIssueLimiter = makePersistentRateLimiter(db, 60 * 60 * 1000, 3, { scope: 'auth.password_recovery.issue', keyFn: req => 'user:' + Number(req.session?.userId || 0) });
const passwordRecoveryLimiter = makePersistentRateLimiter(db, 15 * 60 * 1000, 8, { scope: 'auth.password_recovery.consume' });

function requireAuth(req, res, next) {
  if (!req.session || !req.session.userId) return res.status(401).json({ error: 'Não autenticado.' });
  const user=User.findById(req.session.userId);
  if(!user) return res.status(401).json({ error:'Não autenticado.' });
  if(User.isBanned(user)) return res.status(403).json({error:user.banned_until===-1?'Sua conta está banida permanentemente.':'Sua conta está banida temporariamente.'});
  next();
}

router.post('/register', registerLimiter, (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');
    const displayName = String(req.body.displayName || username).trim();

    if (!isNonEmptyString(username, 32) || !/^[a-zA-Z0-9_]{3,32}$/.test(username)) {
      return res.status(400).json({ error: 'Nome de usuário inválido (3-32 caracteres, letras/números/_).' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Email inválido.' });
    }
    const passwordCheck = validateNewPassword(password);
    if (!passwordCheck.ok) {
      const error = passwordCheck.reason === 'too_short'
        ? `A senha deve ter pelo menos ${MIN_PASSWORD_CHARACTERS} caracteres.`
        : passwordCheck.reason === 'too_long'
          ? 'A senha pode ter no máximo 72 bytes em UTF-8.'
          : 'Senha inválida.';
      return res.status(400).json({ error });
    }

    if (User.findByEmail(email)) {
      return res.status(409).json({ error: 'Email já cadastrado.' });
    }
    if (User.findByUsername(username)) {
      return res.status(409).json({ error: 'Nome de usuário já em uso.' });
    }

    // ✨ NOVO: Criar usuário com tratamento de erro aprimorado
    let user;
    try {
      user = User.create({ username, email, password, displayName });
    } catch (createErr) {
      console.error('Erro ao criar usuário:', createErr);
      return res.status(500).json({ error: 'Erro ao criar conta. Tente novamente.' });
    }

    // ✨ NOVO: Validação CRÍTICA - garantir que o usuário foi criado
    if (!user || !user.id) {
      console.error(`❌ CRÍTICO: Usuário ${username} não foi criado corretamente`);
      return res.status(500).json({ error: 'Erro ao criar conta. Contate o suporte.' });
    }

    req.session.regenerate((err) => {
      if (err) {
        console.error('Erro ao regenerar sessão:', err);
        return res.status(500).json({ error: 'Erro ao criar sessão.' });
      }
      req.session.userId = user.id;
      req.session.authenticatedAt = Date.now();
      req.session.save((saveErr) => {
        if (saveErr) {
          console.error('Erro ao salvar sessão:', saveErr);
          return res.status(500).json({ error: 'Erro ao criar sessão.' });
        }
        auditAuthEvent({ actorUserId: user.id, action: 'auth.register', outcome: 'success' });
        console.log(`✅ Registro bem-sucedido: ${username} (ID: ${user.id})`);
        res.json({ user: User.toPublic(user) });
      });
    });
  } catch (err) {
    console.error('Erro em /register:', err);
    res.status(500).json({ error: 'Erro interno do servidor.' });
  }
});

router.post('/mfa/login/verify', mfaLoginLimiter, (req, res) => {
  const token = req.session?.adminMfaPending;
  const pendingUntil = Number(req.session?.adminMfaPendingUntil || 0);
  if (!token || pendingUntil < Date.now()) {
    return res.status(401).json({ error: 'A verificação expirou. Entre novamente.' });
  }
  try {
    const result = adminMfa.verifyLoginChallenge(token, req.body?.code);
    if (!result.ok) {
      auditAuthEvent({ actorUserId: null, action: 'auth.mfa.verify', outcome: 'denied', reason: result.reason });
      return res.status(401).json({ error: result.reason === 'invalid_challenge' ? 'A verificação expirou. Entre novamente.' : 'Código inválido ou já utilizado.' });
    }
    const user = User.findById(result.userId);
    if (!user || user.role !== 'admin' || User.isBanned(user)) {
      return res.status(401).json({ error: 'Não foi possível concluir o login.' });
    }
    req.session.regenerate((err) => {
      if (err) return res.status(500).json({ error: 'Erro ao concluir a sessão.' });
      req.session.userId = user.id;
      req.session.mfaVerified = true;
      req.session.authenticatedAt = Date.now();
      req.session.save((saveErr) => {
        if (saveErr) return res.status(500).json({ error: 'Erro ao concluir a sessão.' });
        User.setStatus(user.id, 'online');
        auditAuthEvent({ actorUserId: user.id, action: 'auth.mfa.verify', outcome: 'success' });
        res.set('Cache-Control', 'no-store').json({ user: User.toPublic(user) });
      });
    });
  } catch (error) {
    console.error('[auth-mfa] falha ao verificar desafio:', error.message);
    res.status(503).json({ error: 'Não foi possível verificar o código agora.' });
  }
});

router.post('/mfa/login/cancel', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.set('Cache-Control', 'no-store').json({ ok: true });
  });
});

router.get('/mfa/status', requireAuth, (req, res) => {
  const user = User.findById(req.session.userId);
  // sessionFresh: a sessão atual já confirmou o autenticador nas últimas 12 h?
  // (a interface usa isso para mostrar o campo "Confirmar código" quando expirou).
  const sessionFresh = hasFreshAdminMfaSession({ verified: req.session.mfaVerified, authenticatedAt: req.session.authenticatedAt });
  res.set('Cache-Control', 'no-store').json({ eligible: user?.role === 'admin', ...adminMfa.status(req.session.userId), sessionFresh });
});

// Reconfirma o autenticador numa sessão JÁ logada (a confirmação vale 12 h). Antes disso só
// dava para confirmar no login, então depois de 12 h o painel travava sem lugar para o código.
// Aceita o código do app (TOTP) ou um código de recuperação; limitado por conta.
router.post('/mfa/step-up', requireAuth, mfaStepUpLimiter, (req, res) => {
  const userId = Number(req.session.userId);
  const user = User.findById(userId);
  if (!user || user.role !== 'admin' || !adminMfa.status(userId).enabled) {
    return res.status(403).json({ error: 'Esta conta não usa autenticador administrativo.' });
  }
  try {
    if (!adminMfa.verifyAndConsumeCode(userId, req.body?.code)) {
      auditAuthEvent({ actorUserId: userId, action: 'auth.mfa.step_up', outcome: 'denied', reason: 'invalid_code' });
      return res.status(401).json({ error: 'Código inválido ou já utilizado.' });
    }
    req.session.mfaVerified = true;
    req.session.authenticatedAt = Date.now();
    req.session.save((saveErr) => {
      if (saveErr) return res.status(500).json({ error: 'Não foi possível confirmar a sessão.' });
      auditAuthEvent({ actorUserId: userId, action: 'auth.mfa.step_up', outcome: 'success' });
      res.set('Cache-Control', 'no-store').json({ ok: true });
    });
  } catch (error) {
    console.error('[auth-mfa] falha ao reconfirmar sessão:', error.message);
    res.status(503).json({ error: 'Não foi possível verificar o código agora.' });
  }
});

router.post('/mfa/recovery-codes/rotate', requireAuth, requireFreshAdminMfa, mfaRecoveryRotateLimiter, (req, res) => {
  const userId = Number(req.session.userId);
  try {
    const result = adminMfa.rotateRecoveryCodes(userId, req.body?.code);
    if (!result.ok) {
      auditAuthEvent({ actorUserId: userId, action: 'auth.mfa.recovery_codes.rotate', outcome: 'denied', reason: result.reason });
      return res.status(result.reason === 'not_enabled' ? 409 : 401).json({ error: result.reason === 'not_enabled' ? 'Ative o autenticador antes de renovar os códigos.' : 'Código TOTP inválido, repetido ou já utilizado. Aguarde o próximo código do autenticador.' });
    }
    res.set('Cache-Control', 'no-store').json({ ok: true, recoveryCodes: result.recoveryCodes, recoveryCodesRemaining: result.recoveryCodes.length });
  } catch (error) {
    console.error('[auth-mfa] falha ao renovar códigos de recuperação:', error.message);
    res.status(503).json({ error: 'Não foi possível renovar os códigos agora.' });
  }
});

router.post('/mfa/setup', requireAuth, mfaSetupLimiter, (req, res) => {
  const user = User.findById(req.session.userId);
  if (user?.role !== 'admin') return res.status(403).json({ error: 'MFA administrativa disponível apenas para administradores.' });
  const recentlyAuthenticated = Date.now() - Number(req.session.authenticatedAt || 0) <= 10 * 60 * 1000;
  if (!recentlyAuthenticated && !User.verifyPassword(user, String(req.body?.password || ''))) {
    return res.status(401).json({ error: 'Confirme sua senha para configurar o autenticador.' });
  }
  try {
    const enrollment = adminMfa.startEnrollment(user.id, user.email);
    auditAuthEvent({ actorUserId: user.id, action: 'auth.mfa.enrollment_started', outcome: 'success' });
    res.set('Cache-Control', 'no-store').json(enrollment);
  } catch (error) {
    console.error('[auth-mfa] não foi possível iniciar cadastro:', error.message);
    res.status(503).json({ error: 'MFA indisponível. A configuração segura do servidor precisa ser verificada.' });
  }
});

router.post('/mfa/enable', requireAuth, mfaEnrollmentLimiter, (req, res) => {
  const user = User.findById(req.session.userId);
  if (user?.role !== 'admin') return res.status(403).json({ error: 'MFA administrativa disponível apenas para administradores.' });
  try {
    const result = adminMfa.enable(user.id, req.body?.code);
    if (!result.ok) return res.status(400).json({ error: result.reason === 'enrollment_expired' ? 'A configuração expirou. Gere um novo segredo.' : 'Código inválido. Confira o horário do autenticador e tente novamente.' });
    req.session.mfaVerified = true;
    req.session.authenticatedAt = Date.now();
    req.session.save((saveErr) => {
      if (saveErr) return res.status(500).json({ error: 'MFA foi ativado, mas não foi possível atualizar a sessão. Entre novamente.' });
      auditAuthEvent({ actorUserId: user.id, action: 'auth.mfa.enabled', outcome: 'success' });
      res.set('Cache-Control', 'no-store').json({ ok: true, recoveryCodes: result.recoveryCodes });
    });
  } catch (error) {
    console.error('[auth-mfa] falha ao ativar:', error.message);
    res.status(503).json({ error: 'Não foi possível ativar MFA agora.' });
  }
});

router.post('/login', loginLimiter, (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');

    const user = User.findByEmail(email);
    if (!user || !User.verifyPassword(user, password)) {
      auditAuthEvent({ actorUserId: null, action: 'auth.login', outcome: 'failure', reason: 'invalid_credentials' });
      return res.status(401).json({ error: 'Email ou senha inválidos.' });
    }
    // Conta do bot Pingo: nunca faz login de verdade (a senha é um valor
    // aleatório gerado no servidor, nem exibido) — essa checagem é só uma
    // segunda trava caso isso mude um dia.
    if (user.is_bot) {
      auditAuthEvent({ actorUserId: user.id, action: 'auth.login', outcome: 'denied', reason: 'reserved_account' });
      return res.status(401).json({ error: 'Email ou senha inválidos.' });
    }

    // ✨ NOVO: Validação adicional
    if (!user.id) {
      return res.status(401).json({ error: 'Erro ao recuperar dados do usuário.' });
    }

    if (User.isBanned(user)) {
      auditAuthEvent({ actorUserId: user.id, action: 'auth.login', outcome: 'denied', reason: 'account_banned' });
      return res.status(403).json({ error: user.banned_until === -1 ? 'Sua conta está banida permanentemente.' : 'Sua conta está banida temporariamente.' });
    }

    req.session.regenerate((err) => {
      if (err) {
        console.error('Erro ao regenerar sessão:', err);
        return res.status(500).json({ error: 'Erro ao criar sessão.' });
      }
      if (user.role === 'admin' && adminMfa.status(user.id).enabled) {
        const challenge = adminMfa.createLoginChallenge(user.id);
        req.session.adminMfaPending = challenge.token;
        req.session.adminMfaPendingUntil = challenge.expiresAt;
        return req.session.save((saveErr) => {
          if (saveErr) return res.status(500).json({ error: 'Erro ao iniciar verificação adicional.' });
          auditAuthEvent({ actorUserId: user.id, action: 'auth.mfa.challenge', outcome: 'success' });
          res.set('Cache-Control', 'no-store').json({ mfaRequired: true });
        });
      }
      req.session.userId = user.id;
      req.session.authenticatedAt = Date.now();
      req.session.save((saveErr) => {
        if (saveErr) {
          console.error('Erro ao salvar sessão:', saveErr);
          return res.status(500).json({ error: 'Erro ao criar sessão.' });
        }
        User.setStatus(user.id, 'online');
        auditAuthEvent({ actorUserId: user.id, action: 'auth.login', outcome: 'success' });
        console.log(`✅ Login bem-sucedido: ${user.username} (ID: ${user.id})`);
        res.json({ user: User.toPublic(user) });
      });
    });
  } catch (err) {
    console.error('Erro em /login:', err);
    res.status(500).json({ error: 'Erro interno do servidor.' });
  }
});

router.post('/logout', (req, res) => {
  const userId = req.session && req.session.userId;
  if (userId) {
    User.setStatus(userId, 'offline');
    auditAuthEvent({ actorUserId: userId, action: 'auth.logout', outcome: 'success' });
  }
  req.session.destroy(() => {
    if (userId) req.app.get('io')?.in('user:' + Number(userId)).disconnectSockets(true);
    res.clearCookie('connect.sid');
    res.json({ ok: true });
  });
});

router.post('/sessions/revoke-others', requireAuth, (req, res) => {
  const userId = Number(req.session.userId);
  const sessionId = String(req.sessionID || '');
  if (!sessionId) return res.status(500).json({ error: 'Não foi possível identificar esta sessão.' });
  try {
    const revoked = revokeOtherSessions(db, userId, sessionId);
    auditAuthEvent({ actorUserId: userId, action: 'auth.sessions.revoke_others', outcome: 'success', metadata: { revokedCount: revoked } });
    // Sockets dos outros dispositivos ainda autenticados são encerrados. O
    // navegador atual reconecta usando a sessão que foi preservada.
    req.app.get('io')?.in('user:' + userId).disconnectSockets(true);
    res.set('Cache-Control', 'no-store').json({ ok: true, revoked });
  } catch (err) {
    console.error('[security] falha ao revogar outras sessões:', err.message);
    res.status(500).json({ error: 'Não foi possível encerrar as outras sessões.' });
  }
});

router.post('/password/change', requireAuth, passwordChangeLimiter, (req, res) => {
  const userId = Number(req.session.userId);
  const user = User.findById(userId);
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  const confirmation = String(req.body?.confirmation || '');
  const policy = validatePasswordChange({ currentPassword, newPassword, confirmation });
  if (!policy.ok) {
    if (policy.reason === 'confirmation_mismatch') return res.status(400).json({ error: 'A confirmação não corresponde à nova senha.' });
    if (policy.reason === 'same_password') return res.status(400).json({ error: 'Escolha uma senha diferente da atual.' });
    if (policy.reason === 'too_short') return res.status(400).json({ error: `A nova senha deve ter pelo menos ${MIN_PASSWORD_CHARACTERS} caracteres.` });
    if (policy.reason === 'too_long') return res.status(400).json({ error: 'A nova senha pode ter no máximo 72 bytes em UTF-8.' });
    return res.status(400).json({ error: 'Preencha a senha atual e a nova senha.' });
  }
  if (!user || !User.verifyPassword(user, currentPassword)) {
    auditAuthEvent({ actorUserId: userId, action: 'auth.password.change', outcome: 'denied', reason: 'invalid_current_password' });
    return res.status(401).json({ error: 'A senha atual está incorreta.' });
  }
  if (User.verifyPassword(user, newPassword)) return res.status(400).json({ error: 'Escolha uma senha diferente da atual.' });
  if (!String(req.sessionID || '')) return res.status(500).json({ error: 'Não foi possível identificar a sessão atual.' });

  try {
    if (!User.setPassword(userId, newPassword)) return res.status(404).json({ error: 'Conta não encontrada.' });
    const revoked = revokeOtherSessions(db, userId, String(req.sessionID || ''));
    const mfaVerified = req.session.mfaVerified === true;
    req.session.regenerate((error) => {
      if (error) return res.status(500).json({ error: 'A senha foi alterada, mas não foi possível renovar a sessão. Entre novamente.' });
      req.session.userId = userId;
      req.session.mfaVerified = mfaVerified;
      req.session.authenticatedAt = Date.now();
      req.session.save((saveError) => {
        if (saveError) return res.status(500).json({ error: 'A senha foi alterada, mas não foi possível renovar a sessão. Entre novamente.' });
        auditAuthEvent({ actorUserId: userId, action: 'auth.password.change', outcome: 'success', metadata: { revokedSessions: revoked } });
        req.app.get('io')?.in('user:' + userId).disconnectSockets(true);
        res.set('Cache-Control', 'no-store').json({ ok: true, revokedSessions: revoked });
      });
    });
  } catch (error) {
    console.error('[security] falha ao alterar senha:', error.message);
    res.status(500).json({ error: 'Não foi possível alterar a senha agora.' });
  }
});

router.get('/password/recovery-codes/status', requireAuth, (req, res) => {
  res.set('Cache-Control', 'no-store').json({ count: accountPasswordRecovery.count(req.session.userId) });
});

router.post('/password/recovery-codes', requireAuth, recoveryCodeIssueLimiter, (req, res) => {
  const userId = Number(req.session.userId);
  const user = User.findById(userId);
  if (!user || !User.verifyPassword(user, String(req.body?.password || ''))) {
    auditAuthEvent({ actorUserId: userId, action: 'auth.password_recovery_codes.rotate', outcome: 'denied', reason: 'invalid_current_password' });
    return res.status(401).json({ error: 'A senha atual está incorreta.' });
  }
  try {
    const codes = accountPasswordRecovery.generate(userId);
    if (!codes) return res.status(404).json({ error: 'Conta não encontrada.' });
    res.set('Cache-Control', 'no-store').json({ ok: true, codes, count: codes.length });
  } catch (error) {
    console.error('[security] falha ao gerar códigos de recuperação:', error.message);
    res.status(503).json({ error: 'Não foi possível gerar os códigos agora.' });
  }
});

router.post('/password/recover', passwordRecoveryLimiter, (req, res) => {
  const code = String(req.body?.code || '');
  const password = String(req.body?.newPassword || '');
  const confirmation = String(req.body?.confirmation || '');
  const policy = validateNewPassword(password);
  if (!policy.ok) {
    if (policy.reason === 'too_short') return res.status(400).json({ error: `A nova senha deve ter pelo menos ${MIN_PASSWORD_CHARACTERS} caracteres.` });
    if (policy.reason === 'too_long') return res.status(400).json({ error: 'A nova senha pode ter no máximo 72 bytes em UTF-8.' });
    return res.status(400).json({ error: 'Senha inválida.' });
  }
  if (password !== confirmation) return res.status(400).json({ error: 'A confirmação não corresponde à nova senha.' });
  if (!/^[a-f0-9]{48}$/i.test(code.trim())) {
    auditAuthEvent({ actorUserId: null, action: 'auth.password_recovery.complete', outcome: 'denied', reason: 'invalid_or_used_code' });
    return res.status(400).json({ error: 'Código inválido ou já utilizado. Sem um código salvo ou provedor vinculado, não há recuperação automática; procure o canal oficial de suporte, se disponível.' });
  }
  try {
    const result = accountPasswordRecovery.consume({ code, passwordHash: User.hashPassword(password) });
    if (!result) {
      auditAuthEvent({ actorUserId: null, action: 'auth.password_recovery.complete', outcome: 'denied', reason: 'invalid_or_used_code' });
      return res.status(400).json({ error: 'Código inválido ou já utilizado. Sem um código salvo ou provedor vinculado, não há recuperação automática; procure o canal oficial de suporte, se disponível.' });
    }
    req.app.get('io')?.in('user:' + result.userId).disconnectSockets(true);
    res.set('Cache-Control', 'no-store').json({ ok: true });
  } catch (error) {
    console.error('[security] falha na recuperação de senha:', error.message);
    res.status(503).json({ error: 'Não foi possível recuperar a conta agora.' });
  }
});

router.get('/me', (req, res) => {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ error: 'Não autenticado.' });
  }
  const user = User.findById(req.session.userId);
  if (!user) return res.status(401).json({ error: 'Não autenticado.' });
  res.json({ user: User.toPublic(user) });
});


router.post('/avatar', requireAuth, (req, res) => {
  const avatar = typeof req.body.avatar === 'string' ? req.body.avatar : '';
  const match = avatar.match(/^data:(image\/(?:png|jpeg|jpg|gif|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return res.status(400).json({ error: 'Envie uma imagem PNG, JPG, GIF ou WebP.' });

  const mime = match[1].toLowerCase();
  const normalized = match[2].replace(/\s/g, '');
  let bytes;
  try {
    bytes = Buffer.from(normalized, 'base64');
  } catch (_) {
    return res.status(400).json({ error: 'Imagem inválida.' });
  }

  if (!bytes.length || bytes.length > 2 * 1024 * 1024) {
    return res.status(400).json({ error: 'A imagem deve ter no máximo 2 MB.' });
  }

  // Checagem simples de assinatura para evitar salvar dados que não são imagem.
  const signatures = {
    'image/png': bytes.slice(0, 8).toString('hex') === '89504e470d0a1a0a',
    'image/jpeg': bytes.slice(0, 3).toString('hex') === 'ffd8ff',
    'image/jpg': bytes.slice(0, 3).toString('hex') === 'ffd8ff',
    'image/gif': bytes.slice(0, 3).toString('ascii') === 'GIF',
    'image/webp': bytes.slice(0, 4).toString('ascii') === 'RIFF' && bytes.slice(8, 12).toString('ascii') === 'WEBP',
  };
  if (!signatures[mime]) return res.status(400).json({ error: 'O arquivo não parece ser uma imagem válida.' });

  const owner=User.findById(req.session.userId); if(mime==='image/gif' && !owner?.wfna) return res.status(403).json({error:'Avatar animado exige WFNA.'});
  const dataUrl = `data:${mime === 'image/jpg' ? 'image/jpeg' : mime};base64,${normalized}`;
  const user = User.findById(req.session.userId);
  if (!user) return res.status(401).json({ error: 'Não autenticado.' });

  User.setAvatar(req.session.userId, dataUrl);
  const publicUser = User.toPublic(User.findById(req.session.userId));

  const io = req.app.get('io');
  if (io) {
    io.to('user:' + req.session.userId).emit('profile:update', { user: publicUser });
    Friendship.listFriends(req.session.userId).forEach(friend => {
      io.to('user:' + friend.id).emit('profile:update', { user: publicUser });
    });
  }

  res.json({ user: publicUser });
});


router.put('/profile', requireAuth, (req, res) => {
  const current = User.findById(req.session.userId);
  if (!current) return res.status(401).json({ error: 'Não autenticado.' });
  const displayName = String(req.body.displayName ?? current.display_name ?? '').trim().slice(0,64) || current.display_name;
  const bio = String(req.body.bio ?? current.bio ?? '').trim().slice(0,190);

  function image(v) {
    if (v == null || v === '') return null;
    if (typeof v !== 'string' || !/^data:image\/(png|jpeg|jpg|gif|webp);base64,/i.test(v) || v.length > 2800000) {
      throw new Error('Imagem inválida ou muito grande. Escolha uma imagem menor.');
    }
    return v;
  }

  try {
    // Só valida uma imagem quando ela realmente foi enviada.
    // Isso evita que uma imagem antiga grande impeça salvar apenas nome/bio/tema.
    const avatarUrl = Object.prototype.hasOwnProperty.call(req.body, 'avatarUrl') ? image(req.body.avatarUrl) : current.avatar_url;
    const bannerUrl = Object.prototype.hasOwnProperty.call(req.body, 'bannerUrl') ? image(req.body.bannerUrl) : current.banner_url;

    if (Object.prototype.hasOwnProperty.call(req.body, 'avatarUrl') && avatarUrl && /^data:image\/gif;base64,/i.test(avatarUrl) && !current.wfna) {
      throw new Error('Avatar animado exige WFNA.');
    }

    const user = User.updateProfile(req.session.userId, { displayName, avatarUrl, bannerUrl, bio });
    const publicUser = User.toPublic(user);
    const io = req.app.get('io');
    if (io) {
      io.to('user:' + user.id).emit('profile:update', { user: publicUser });
      Friendship.listFriends(user.id).forEach(friend => io.to('user:' + friend.id).emit('profile:update', { user: publicUser }));
    }
    res.json({ user: publicUser });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Não foi possível salvar o perfil.' });
  }
});

router.put('/status', requireAuth, (req,res)=>{
 const status=['online','away','offline'].includes(req.body.status)?req.body.status:'online';
 const text=String(req.body.text||'').slice(0,128); const emoji=String(req.body.emoji||'').slice(0,16);
 const user=User.setCustomStatus(req.session.userId,status,text,emoji); const publicUser=User.toPublic(user); const io=req.app.get('io'); if(io){io.emit('presence:update',{userId:user.id,status});io.to('user:'+user.id).emit('profile:update',{user:publicUser});}
 res.json({user:publicUser});
});

const { createMemory, createRouter: createMemoryRouter } = require('../services/appearanceMemory');
const appearanceMemory = createMemory(db);
router.use('/appearance-memory', requireAuth, createMemoryRouter(appearanceMemory));

router.put('/settings', requireAuth, (req,res)=>{
  // cosmeticsQuality: preferência PESSOAL de quem está vendo (não afeta o
  // que os outros veem de você) — quanto motor de aura/partícula rodar
  // no seu próprio cliente. Ver client/js/identity.js (syncPerfTier) e
  // particle-engine.js (perfCount).
  const allowed=['accent','compact','reduceMotion','notifications','sound','messageSound','privacy','theme','fontSize','chatDensity','showTimestamps','showMemberList','animations','autoplayMedia','showEmbeds','desktopNotifications','mentionNotifications','friendRequests','voiceInputSensitivity','echoCancellation','noiseSuppression','autoGainControl','inputVolume','outputVolume','overlayEffects','stickerAnimations','superEmojiEffects','localNicknames','language','profileEffect','profileEffectSpeed','profileEffectEnabled','profileColor','profileLayout','profileGlow','profileBadge','animatedProfile','inlineMedia','autoDownload','mediaQuality','profileCustomization','cosmeticsQuality'];
  const incoming=req.body && typeof req.body==='object'?req.body:{};
  const clean={};
  // O tema especial exige concessão privada, independentemente do cliente.
  if (Object.prototype.hasOwnProperty.call(incoming, 'theme')) {
    const themes = ['escuro','claro','cyber','sunset','floresta','meianoite','quartzo','mono','aero'];
    if (typeof incoming.theme !== 'string' || !themes.includes(incoming.theme)) return res.status(400).json({error:'Tema inválido.'});
    if (incoming.theme === 'aero' && !appearanceMemory.canUse(req.session.userId)) return res.status(403).json({error:'Esse tema ainda não está disponível para esta conta.'});
  }
  if (Object.prototype.hasOwnProperty.call(incoming, 'aeroScene')) {
    if (!appearanceMemory.canUse(req.session.userId)) return res.status(403).json({error:'Ambiente indisponível para esta conta.'});
    if (!['sol','luar','neutro'].includes(incoming.aeroScene)) return res.status(400).json({error:'Ambiente inválido.'});
    clean.aeroScene = incoming.aeroScene;
  }

  if (Object.prototype.hasOwnProperty.call(incoming, 'notificationProfile')) {
    if (!User.findById(req.session.userId)?.wfna) return res.status(403).json({ error: 'Personalizar a notificação enviada exige WFNA.' });
    clean.notificationProfile = NotificationProfile.clean(incoming.notificationProfile);
  }
  if (typeof incoming.allowCustomNotifications === 'boolean') clean.allowCustomNotifications = incoming.allowCustomNotifications;
  for(const key of allowed) if(Object.prototype.hasOwnProperty.call(incoming,key)) clean[key]=key==='profileCustomization'?cleanProfileCustomization(incoming[key]):incoming[key];
  const user=User.updateSettings(req.session.userId,clean);
  res.json({user:User.toPublic(user)});
});

router.get('/profile/:id', requireAuth, (req,res)=>{
  const id=Number(req.params.id);
  const user=User.findById(id);
  if(!user) return res.status(404).json({error:'Usuário não encontrado.'});

  // "settings" mistura DOIS tipos de coisa bem diferentes: preferências
  // pessoais (idioma, sensibilidade do microfone, densidade do chat...)
  // que realmente não deveriam vazar pra quem visita o perfil de outra
  // pessoa, e a identidade visual (profileCustomization e os campos
  // antigos de efeito de perfil) que é exatamente o contrário — TEM que
  // aparecer pra quem visita, ou a pessoa nunca vê a personalização de
  // ninguém além da própria. O código antigo apagava "settings" inteiro
  // pra quem não era o dono, o que também apagava a parte pública —
  // era por isso que nenhum efeito/aura/cor de perfil aparecia pra
  // ninguém além do próprio dono, em lugar nenhum do app (a causa raiz
  // do "funciona só na minha tela" que motivou esse arquivo inteiro a
  // ser revisado). Agora só as chaves genuinamente pessoais somem.
  const PRIVATE_SETTINGS_KEYS = ['accent','compact','reduceMotion','notifications','sound','messageSound','chatDensity','showTimestamps','showMemberList','animations','autoplayMedia','showEmbeds','desktopNotifications','mentionNotifications','friendRequests','voiceInputSensitivity','echoCancellation','noiseSuppression','autoGainControl','inputVolume','outputVolume','overlayEffects','stickerAnimations','superEmojiEffects','localNicknames','language','inlineMedia','autoDownload','mediaQuality','cosmeticsQuality','allowCustomNotifications'];
  const publicUser = User.toPublic(user);
  if (id !== Number(req.session.userId) && publicUser.settings) {
    const s = { ...publicUser.settings };
    for (const k of PRIVATE_SETTINGS_KEYS) delete s[k];
    publicUser.settings = s;
  }

  const commonServers = db.prepare(`
    SELECT s.id,s.name,s.icon_url,s.owner_id
    FROM servers s
    JOIN server_members mine ON mine.server_id=s.id AND mine.user_id=?
    JOIN server_members target ON target.server_id=s.id AND target.user_id=?
    ORDER BY s.name COLLATE NOCASE
    LIMIT 12
  `).all(req.session.userId,id);

  const roles=[];
  for(const s of commonServers){
    const rows=db.prepare(`
      SELECT r.id,r.name,r.color,r.position
      FROM server_member_roles smr
      JOIN server_roles r ON r.id=smr.role_id
      WHERE smr.server_id=? AND smr.user_id=?
      ORDER BY r.position DESC,r.id ASC
    `).all(s.id,id);
    rows.forEach(r=>roles.push({...r,serverId:s.id,serverName:s.name}));
  }

  // Status de amizade/bloqueio entre quem está vendo e quem está sendo
  // visto — o cliente usa isso pra decidir quais botões mostrar no cartão de
  // perfil (Adicionar/Remover amigo, Bloquear/Desbloquear, Denunciar).
  let relationship = { status: 'self', isBlockedByMe: false, hasBlockedMe: false };
  if (id !== Number(req.session.userId)) {
    const f = Friendship.findBetween(req.session.userId, id);
    let status = 'none';
    if (f) {
      if (f.status === 'accepted') status = 'friends';
      else if (f.status === 'pending') status = Number(f.requester_id) === Number(req.session.userId) ? 'pending_sent' : 'pending_received';
    }
    relationship = {
      status,
      isBlockedByMe: Block.blockedByMe(req.session.userId, id),
      hasBlockedMe: Block.blockedByMe(id, req.session.userId),
    };
  }

  res.json({
    user:publicUser,
    profileContext:{
      commonServers:commonServers.map(s=>({id:s.id,name:s.name,iconUrl:s.icon_url||null,isOwner:s.owner_id===id})),
      roles:roles.slice(0,12),
      relationship
    }
  });
});


router.get('/rtc-config', requireAuth, (req, res) => {
  const iceServers = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ];
  const urls = String(process.env.TURN_URLS || '').split(',').map(x => x.trim()).filter(Boolean);
  const username = String(process.env.TURN_USERNAME || '');
  const credential = String(process.env.TURN_CREDENTIAL || '');
  if (urls.length && username && credential) iceServers.push({ urls: urls.length === 1 ? urls[0] : urls, username, credential });
  res.set('Cache-Control', 'no-store');
  res.json({ iceServers });
});

// ---------------------------------------------------------------------
// Ativação do primeiro administrador ("Ativar administrador" nas config).
//
// Propositalmente NÃO usa nenhum código embutido no client-side: o valor
// só existe em ADMIN_CLAIM_CODE, uma variável de ambiente do servidor
// (Render → Environment). O endpoint só funciona enquanto NÃO existir
// nenhum administrador no banco — assim que o primeiro é criado, essa
// via fica permanentemente desativada (mesma trava de segurança usada em
// scripts/admin-setup.js), então não vira uma porta aberta pra sempre.
// ---------------------------------------------------------------------

function hasAnyAdmin() {
  return !!db.prepare("SELECT 1 FROM users WHERE role='admin' LIMIT 1").get();
}

// codeMatches (comparação de tempo constante) vem de
// server/utils/adminAuth.js — testada em test/adminAuth.test.js.

// A tentativa de reivindicação de administrador é limitada no SQLite para
// que reiniciar o app não zere a proteção durante o bootstrap inicial.
const adminClaimLimiter = makePersistentRateLimiter(db, 15 * 60 * 1000, 5, {
  scope: 'auth.admin.claim', keyFn: req => 'user:' + Number(req.session?.userId || 0),
});

router.get('/admin-claim-available', requireAuth, (req, res) => {
  const configured = !!String(process.env.ADMIN_CLAIM_CODE || '').trim();
  res.json({ available: configured && !hasAnyAdmin() });
});

router.post('/claim-admin', requireAuth, (req, res, next) => {
  if (hasAnyAdmin()) return res.status(400).json({ error: 'Já existe um administrador configurado.' });
  if (!String(process.env.ADMIN_CLAIM_CODE || '').trim()) return res.status(404).json({ error: 'Recurso não disponível.' });
  next();
}, adminClaimLimiter, (req, res) => {
  const code = String(req.body?.code || '');
  if (!codeMatches(code, process.env.ADMIN_CLAIM_CODE)) return res.status(400).json({ error: 'Código incorreto.' });
  let updated;
  db.exec('BEGIN IMMEDIATE');
  try {
    // Recheck under the write lock: two valid claim requests must never both
    // race past the one-time bootstrap condition.
    if (hasAnyAdmin()) {
      db.exec('ROLLBACK');
      return res.status(400).json({ error: 'Já existe um administrador configurado.' });
    }
    const changed = db.prepare("UPDATE users SET role='admin' WHERE id=? AND is_deleted=0").run(Number(req.session.userId)).changes;
    if (!changed) {
      db.exec('ROLLBACK');
      return res.status(404).json({ error: 'Conta não encontrada.' });
    }
    updated = User.findById(req.session.userId);
    securityAudit.recordInTransaction({ actorUserId: req.session.userId, action: 'auth.admin.claim', outcome: 'success' });
    db.exec('COMMIT');
  } catch (error) {
    try { db.exec('ROLLBACK'); } catch (_) {}
    console.error('[admin-claim] transação falhou:', error.message);
    return res.status(500).json({ error: 'Não foi possível configurar o administrador.' });
  }
  res.json({ ok: true, user: User.toPublic(updated) });
});

module.exports = { router, requireAuth };

