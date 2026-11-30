const db = require('../database/db');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const NotificationProfile = require('../../client/js/notification-profile');

const SALT_ROUNDS = 10;

function publicUser(user) {
  if (!user) return null;
  return {
    notificationProfile: NotificationProfile.fromUser(user),
    cosmetics: require('../services/cosmeticStore').createStore(db).loadout(user.id),
    id: user.id,
    createdAt: user.created_at || null,
    username: user.username,
    displayName: user.display_name,
    avatarUrl: user.avatar_url,
    status: user.status,
    bannerUrl: user.banner_url || null,
    bio: user.bio || '',
    customStatusText: user.custom_status_text || '', customStatusEmoji: user.custom_status_emoji || '',
    points: Number(user.points || 0), wfna: !!user.wfna, role: user.role || 'user', superEmojiUses: Number(user.super_emoji_uses || 0), superEmojiRemaining: user.wfna ? null : Math.max(0, 10 - Number(user.super_emoji_uses || 0)),
    decoration: user.decoration || null, frame: user.frame || null, settings: user.settings_json ? (()=>{try{return JSON.parse(user.settings_json)}catch(_){return {}}})() : {},
    isBot: !!user.is_bot,
    authProvider: user.auth_provider || 'local',
    hasGoogleLogin: !!user.google_id, hasFacebookLogin: !!user.facebook_id,
  };
}

const User = {
  create({ username, email, password, displayName }) {
    try {
      const hash = bcrypt.hashSync(password, SALT_ROUNDS);
      const stmt = db.prepare(`
        INSERT INTO users (username, email, password_hash, display_name, status, is_deleted, deleted_at)
        VALUES (?, ?, ?, ?, 'online', 0, NULL)
      `);
      const info = stmt.run(username, email, hash, displayName || username);
      
      // Validação crítica: garantir que o usuário foi criado
      if (!info.lastInsertRowid) {
        throw new Error('Falha ao criar usuário: ID não gerado');
      }
      
      const newUser = User.findById(info.lastInsertRowid);
      if (!newUser || newUser.is_deleted) {
        throw new Error('Falha ao criar usuário: não conseguiu recuperar dados');
      }
      
      console.log(`✅ Usuário criado com sucesso: ${username} (ID: ${info.lastInsertRowid})`);
      return newUser;
    } catch (err) {
      console.error(`❌ Erro ao criar usuário ${username}:`, err.message);
      throw err;
    }
  },

  findById(id) {
    // NÃO retornar usuários deletados
    return db.prepare('SELECT * FROM users WHERE id = ? AND is_deleted = 0').get(id);
  },

  findByEmail(email) {
    // NÃO retornar usuários deletados
    return db.prepare('SELECT * FROM users WHERE email = ? AND is_deleted = 0').get(email);
  },

  findByUsername(username) {
    // NÃO retornar usuários deletados
    return db.prepare('SELECT * FROM users WHERE username = ? AND is_deleted = 0').get(username);
  },

  findByGoogleId(googleId) {
    return db.prepare('SELECT * FROM users WHERE google_id = ? AND is_deleted = 0').get(googleId);
  },

  findByFacebookId(facebookId) {
    return db.prepare('SELECT * FROM users WHERE facebook_id = ? AND is_deleted = 0').get(facebookId);
  },

  // Gera um @usuario livre a partir do nome/email que o provedor OAuth
  // mandou, respeitando a mesma regra do cadastro normal (3-32 chars,
  // letras/números/_). Tenta o nome "limpo" primeiro e só cai pra sufixo
  // numérico se já estiver em uso.
  generateUniqueUsername(seed) {
    let base = String(seed || 'usuario')
      .normalize('NFD').replace(/[̀-ͯ]/g, '') // remove acentos
      .toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24);
    if (base.length < 3) base = (base + 'usuario').slice(0, 24);
    let candidate = base;
    let attempts = 0;
    while (User.findByUsername(candidate)) {
      attempts += 1;
      candidate = `${base}${Math.floor(1000 + Math.random() * 9000)}`.slice(0, 32);
      if (attempts > 25) { candidate = `${base}${Date.now()}`.slice(0, 32); break; }
    }
    return candidate;
  },

  // Vincula um login social a uma conta JÁ existente (mesmo email de uma
  // conta criada por senha, por exemplo) — assim a pessoa pode entrar tanto
  // pela senha quanto pelo Google/Facebook na mesma conta.
  linkOAuth(id, provider, providerId) {
    const col = provider === 'google' ? 'google_id' : 'facebook_id';
    db.prepare(`UPDATE users SET ${col} = ? WHERE id = ? AND is_deleted = 0`).run(providerId, id);
    return User.findById(id);
  },

  // Cria uma conta nova a partir de um login Google/Facebook. Nunca tem
  // senha de verdade — mesmo truque já usado pra conta do bot Pingo
  // (ver server/services/pingoBot.js): um hash de um valor aleatório que
  // nunca é mostrado nem aceito de volta, só pra satisfazer a coluna
  // password_hash NOT NULL sem abrir uma conta "sem segurança nenhuma".
  createFromOAuth({ provider, providerId, email, displayName }) {
    const col = provider === 'google' ? 'google_id' : 'facebook_id';
    const randomPassword = crypto.randomBytes(24).toString('hex');
    const hash = bcrypt.hashSync(randomPassword, SALT_ROUNDS);
    const username = User.generateUniqueUsername(displayName || (email || '').split('@')[0] || provider);
    const finalDisplayName = String(displayName || username).trim().slice(0, 64) || username;
    const stmt = db.prepare(`
      INSERT INTO users (username, email, password_hash, display_name, status, is_deleted, deleted_at, auth_provider, ${col})
      VALUES (?, ?, ?, ?, 'online', 0, NULL, ?, ?)
    `);
    const info = stmt.run(username, email, hash, finalDisplayName, provider, providerId);
    if (!info.lastInsertRowid) throw new Error(`Falha ao criar conta via ${provider}: ID não gerado`);
    const newUser = User.findById(info.lastInsertRowid);
    if (!newUser) throw new Error(`Falha ao criar conta via ${provider}: não conseguiu recuperar dados`);
    return newUser;
  },

  verifyPassword(user, password) {
    return user && bcrypt.compareSync(password, user.password_hash);
  },

  hashPassword(password) {
    return bcrypt.hashSync(password, SALT_ROUNDS);
  },

  setPassword(id, password) {
    const hash = User.hashPassword(password);
    const result = db.prepare('UPDATE users SET password_hash=? WHERE id=? AND is_deleted=0').run(hash, Number(id));
    return result.changes === 1;
  },

  setStatus(id, status) { 
    db.prepare('UPDATE users SET status = ? WHERE id = ? AND is_deleted = 0').run(status, id); 
  },

  setCustomStatus(id, status, text, emoji) {
    db.prepare('UPDATE users SET status=?, custom_status_text=?, custom_status_emoji=? WHERE id=? AND is_deleted = 0').run(status, text || '', emoji || '', id);
    return User.findById(id);
  },

  consumeSuperEmoji(id) {
    const user = User.findById(id);
    if (!user) throw new Error('Usuário não encontrado.');
    if (user.wfna) return { allowed: true, remaining: null };
    const used = Number(user.super_emoji_uses || 0);
    if (used >= 10) return { allowed: false, remaining: 0 };
    db.prepare('UPDATE users SET super_emoji_uses=super_emoji_uses+1 WHERE id=? AND is_deleted = 0').run(id);
    return { allowed: true, remaining: Math.max(0, 9 - used) };
  },

  resetSuperEmojiUses(id) { 
    db.prepare('UPDATE users SET super_emoji_uses=0 WHERE id=? AND is_deleted = 0').run(id); 
    return User.findById(id); 
  },

  addPoints(id, amount, reason) {
    const tx=db.transaction(()=>{ 
      db.prepare('UPDATE users SET points=MAX(0, points + ?) WHERE id=? AND is_deleted = 0').run(amount,id); 
      db.prepare('INSERT INTO point_events(user_id,amount,reason) VALUES (?,?,?)').run(id,amount,reason); 
      return User.findById(id); 
    }); 
    return tx();
  },

  setPoints(id, points) { 
    db.prepare('UPDATE users SET points=MAX(0,?) WHERE id=? AND is_deleted = 0').run(points,id); 
    return User.findById(id); 
  },

  setWFNA(id, value) { 
    db.prepare('UPDATE users SET wfna=? WHERE id=? AND is_deleted = 0').run(value?1:0,id); 
    // foto animada: congela (PNG) sem WFNA e volta ao GIF quando o WFNA volta — ver services/wfnaPerks.js
    require('../services/wfnaPerks').onWfnaChanged(id, !!value);
    return User.findById(id); 
  },

  setRole(id, role) { 
    db.prepare('UPDATE users SET role=? WHERE id=? AND is_deleted = 0').run(role,id); 
    return User.findById(id); 
  },

  setModeration(id, field, value) { 
    const allowed={
      bannedUntil:'banned_until',
      chatMutedUntil:'chat_muted_until',
      voiceMutedUntil:'voice_muted_until',
      punishedUntil:'punished_until',
      punishmentReason:'punishment_reason',
      rainbowUntil:'rainbow_until'
    }; 
    const col=allowed[field]; 
    if(!col) throw new Error('Campo de moderação inválido.'); 
    db.prepare(`UPDATE users SET ${col}=? WHERE id=? AND is_deleted = 0`).run(value ?? null,id); 
    return User.findById(id); 
  },

  clearModeration(id) { 
    db.prepare('UPDATE users SET banned_until=NULL,chat_muted_until=NULL,voice_muted_until=NULL,punished_until=NULL,punishment_reason=NULL,rainbow_until=NULL WHERE id=? AND is_deleted = 0').run(id); 
    return User.findById(id); 
  },

  isBanned(user) { 
    return !!user && !user.is_deleted && (Number(user.banned_until) === -1 || (user.banned_until != null && Number(user.banned_until) > Date.now())); 
  },

  isChatMuted(user) { 
    return !!user && !user.is_deleted && (Number(user.chat_muted_until) === -1 || (user.chat_muted_until != null && Number(user.chat_muted_until) > Date.now()) || Number(user.punished_until) === -1 || (user.punished_until != null && Number(user.punished_until) > Date.now())); 
  },

  isVoiceMuted(user) { 
    return !!user && !user.is_deleted && (Number(user.voice_muted_until) === -1 || (user.voice_muted_until != null && Number(user.voice_muted_until) > Date.now()) || Number(user.punished_until) === -1 || (user.punished_until != null && Number(user.punished_until) > Date.now())); 
  },

  updateSettings(id, settings) { 
    const current=User.findById(id); 
    let merged={}; 
    try{merged=current?.settings_json?JSON.parse(current.settings_json):{}}catch(_){ } 
    merged={...merged,...(settings||{})}; 
    db.prepare('UPDATE users SET settings_json=? WHERE id=? AND is_deleted = 0').run(JSON.stringify(merged),id); 
    return User.findById(id); 
  },

  setAvatar(id, avatarUrl) { 
    db.prepare('UPDATE users SET avatar_url = ?, avatar_gif_url = NULL WHERE id = ? AND is_deleted = 0').run(avatarUrl || null, id); 
    require('../services/wfnaPerks').onWfnaChanged(id, !!(db.prepare('SELECT wfna FROM users WHERE id = ?').get(id)||{}).wfna); // sem WFNA, foto animada já entra parada
  },

  updateProfile(id, { displayName, avatarUrl, bannerUrl, bio }) {
    // avatar_gif_url (o GIF guardado de quem está sem WFNA) só é descartado se a foto realmente mudou
    db.prepare("UPDATE users SET display_name = ?, avatar_gif_url = CASE WHEN COALESCE(avatar_url,'') = COALESCE(?,'') THEN avatar_gif_url ELSE NULL END, avatar_url = ?, banner_url = ?, bio = ? WHERE id = ? AND is_deleted = 0").run(displayName, avatarUrl || null, avatarUrl || null, bannerUrl || null, bio || '', id);
    require('../services/wfnaPerks').onWfnaChanged(id, !!(db.prepare('SELECT wfna FROM users WHERE id = ?').get(id)||{}).wfna); // sem WFNA, foto animada já entra parada
    return User.findById(id);
  },

  // ✨ NOVO: Soft delete - marca como deletado em vez de remover
  softDelete(id) {
    try {
      const user = User.findById(id);
      if (!user) throw new Error('Usuário não encontrado.');
      
      db.prepare('UPDATE users SET is_deleted = 1, deleted_at = datetime("now") WHERE id = ?').run(id);
      console.log(`📌 Usuário ${user.username} marcado como deletado (soft delete)`);
      return true;
    } catch (err) {
      console.error(`❌ Erro ao marcar usuário como deletado:`, err.message);
      throw err;
    }
  },

  // ✨ NOVO: Recuperar usuário deletado
  undelete(id) {
    try {
      db.prepare('UPDATE users SET is_deleted = 0, deleted_at = NULL WHERE id = ?').run(id);
      const user = User.findById(id);
      console.log(`♻️ Usuário ${user?.username} recuperado do soft delete`);
      return user;
    } catch (err) {
      console.error(`❌ Erro ao recuperar usuário:`, err.message);
      throw err;
    }
  },

  // ✨ NOVO: Verificar se uma conta ainda existe
  exists(id) {
    const user = User.findById(id);
    return !!user && !user.is_deleted;
  },

  toPublic: publicUser,
};

module.exports = User;
