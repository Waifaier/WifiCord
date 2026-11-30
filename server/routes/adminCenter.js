// Central de Comandos do painel de administração. Montado em /api/admin/center por admin.js,
// portanto já protegido por requireAuth + requireAdminMfa.
//   GET  /catalog   → comandos que rodam no painel + referência dos que só rodam no chat
//   POST /run       → executa um comando (mesma lógica e auditoria do chat)
//   GET  /overview  → números e atividade recente para a Visão geral
//   GET  /online    → contas conectadas agora
const express = require('express');
const db = require('../database/db');
const User = require('../models/User');
const ServerModel = require('../models/Server');
const Channel = require('../models/Channel');
const Message = require('../models/Message');
const Commands = require('../services/pingoCommands');
const { onlineIds } = require('../services/commands/kit');

function publicDef(name, c) {
  return {
    id: name, category: c.category, categoryLabel: Commands.CATEGORY_LABELS[c.category] || c.category,
    title: c.title || ('/' + name), description: c.description, usage: c.usage, args: c.args || [],
    confirm: !!c.confirm, panel: !!c.panel, prank: !!c.prank, perm: c.perm || null, duration: c.duration || 0,
  };
}
const count = (sql, ...p) => { try { return db.prepare(sql).get(...p).n; } catch (_) { return null; } };

module.exports = function createAdminCenterRouter() {
  const router = express.Router();

  router.get('/catalog', (req, res) => {
    const list = Object.entries(Commands.COMMANDS).map(([n, c]) => publicDef(n, c));
    res.set('Cache-Control', 'no-store').json({
      categories: Commands.CATEGORY_ORDER.map((id) => ({ id, label: Commands.CATEGORY_LABELS[id], count: list.filter((c) => c.category === id).length })),
      commands: list,
    });
  });

  router.post('/run', async (req, res) => {
    const name = String(req.body?.command || '');
    const def = Object.hasOwn(Commands.COMMANDS, name) ? Commands.COMMANDS[name] : null;
    if (!def || !def.panel) return res.status(404).json({ ok: false, message: 'Comando indisponível no painel.' });
    if (def.confirm && req.body?.confirmed !== true) return res.status(409).json({ ok: false, message: 'Confirme esta ação antes de executar.' });
    const values = req.body?.values && typeof req.body.values === 'object' && !Array.isArray(req.body.values) ? req.body.values : {};
    const ctx = {
      io: req.app.get('io'), User, ServerModel, Channel, Message, db,
      userId: Number(req.session.userId), channel: null, serverId: null,
      adminMfaVerified: req.session.mfaVerified === true, adminAuthenticatedAt: Number(req.session.authenticatedAt || 0),
    };
    try {
      const out = await Commands.runPanel(name, ctx, values);
      res.set('Cache-Control', 'no-store').status(out.ok ? 200 : 400).json(out);
    } catch (e) {
      console.error('Painel /' + name + ':', e);
      res.status(500).json({ ok: false, message: 'Não foi possível executar agora. Nada foi alterado.' });
    }
  });

  router.get('/online', (req, res) => {
    const users = [...onlineIds(req.app.get('io'))].map((id) => User.findById(id)).filter((u) => u && !u.is_bot)
      .map((u) => ({ id: u.id, username: u.username, displayName: u.display_name, avatarUrl: u.avatar_url || null, role: u.role }));
    res.set('Cache-Control', 'no-store').json({ users });
  });

  router.get('/overview', (req, res) => {
    const io = req.app.get('io');
    const actions = (() => { try { return db.prepare('SELECT a.id,a.action,a.created_at,u.username admin,t.username target FROM admin_actions a LEFT JOIN users u ON u.id=a.admin_id LEFT JOIN users t ON t.id=a.target_user_id ORDER BY a.id DESC LIMIT 8').all(); } catch (_) { return []; } })();
    const reports = (() => { try { return db.prepare("SELECT r.id,r.reason,r.created_at,u.username target FROM reports r LEFT JOIN users u ON u.id=r.reported_user_id WHERE r.status='pending' ORDER BY r.id DESC LIMIT 4").all(); } catch (_) { return []; } })();
    res.set('Cache-Control', 'no-store').json({
      stats: {
        users: count('SELECT COUNT(*) n FROM users WHERE is_deleted=0 AND is_bot=0'),
        online: onlineIds(io).size,
        servers: count('SELECT COUNT(*) n FROM servers'),
        messages24h: count("SELECT COUNT(*) n FROM messages WHERE created_at >= datetime('now','-1 day')"),
        newUsers7d: count("SELECT COUNT(*) n FROM users WHERE created_at >= datetime('now','-7 day') AND is_bot=0"),
        reportsPending: count("SELECT COUNT(*) n FROM reports WHERE status='pending'"),
        pranks24h: count("SELECT COUNT(*) n FROM admin_actions WHERE action='prank' AND created_at >= datetime('now','-1 day')"),
        commands: Object.keys(Commands.COMMANDS).length,
      },
      actions, reports,
    });
  });

  return router;
};
