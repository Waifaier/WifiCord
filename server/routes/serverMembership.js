const express = require('express');
const db = require('../database/db');
const ServerModel = require('../models/Server');
const PingoVoice = require('../services/pingoVoice');
const { parsePositiveInt } = require('../utils/validate');
const { requireAuth } = require('./auth');

const router = express.Router();

router.post('/:serverId/leave', requireAuth, async (req, res, next) => {
  const serverId = parsePositiveInt(req.params.serverId);
  const userId = req.session.userId;
  try {
    if (!serverId) return res.status(400).json({ error: 'Servidor inválido.' });
    const server = await ServerModel.findById(serverId);
    if (!server) return res.status(404).json({ error: 'Servidor não encontrado.' });
    if (Number(server.owner_id) === Number(userId)) {
      return res.status(409).json({ error: 'O dono não pode sair. Transfira a propriedade ou apague o servidor nas configurações.' });
    }
    if (!ServerModel.isMember(serverId, userId)) {
      return res.status(404).json({ error: 'Você não participa deste servidor.' });
    }

    const channelIds = db.prepare('SELECT id FROM channels WHERE server_id = ?').all(serverId).map(row => row.id);
    const leave = db.transaction(() => {
      db.prepare('DELETE FROM server_member_roles WHERE server_id = ? AND user_id = ?').run(serverId, userId);
      db.prepare('DELETE FROM server_nicknames WHERE server_id = ? AND user_id = ?').run(serverId, userId);
      return db.prepare('DELETE FROM server_members WHERE server_id = ? AND user_id = ?').run(serverId, userId).changes;
    });
    if (!leave()) return res.status(404).json({ error: 'Você não participa deste servidor.' });

    const io = req.app.get('io');
    if (io) {
      const userRoom = `user:${userId}`;
      const sockets = await io.in(userRoom).fetchSockets();
      const calls = new Map();
      for (const socket of sockets) {
        const call = socket.data?.serverCall;
        if (Number(call?.serverId) !== Number(serverId)) continue;
        calls.set(String(call.channelId), call);
        await socket.leave(call.room);
        socket.data.serverCall = null;
      }
      for (const call of calls.values()) {
        io.to(call.room).emit('server-call:user-left', { userId, serverId, channelId: call.channelId });
        try { PingoVoice.handleUserLeft(serverId, call.channelId, userId); }
        catch (error) { console.error('Pingo voice cleanup after server leave failed:', error); }
      }
      await io.in(userRoom).socketsLeave(`server:${serverId}`);
      for (const channelId of channelIds) await io.in(userRoom).socketsLeave(`channel:${channelId}`);
      io.to(`server:${serverId}`).emit('server:members:update', { serverId });
    }

    return res.json({ ok: true, serverId });
  } catch (error) { return next(error); }
});

module.exports = router;
