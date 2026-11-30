'use strict';
// Casa Pingo — rotas REST. Montada dentro de /api/pingo-life (que já exige login e limita o ritmo).
const express = require('express');
const db = require('../database/db');
const Friendship = require('../models/Friendship');
const { shared } = require('../services/pingoHouse');

const router = express.Router();
const house = shared(db);
const areFriends = (a, b) => { try { return !!Friendship.areFriends(a, b); } catch { return false; } };
const wrap = fn => async (req, res, next) => {
  try { res.json(await fn(req.session.userId, req.body || {}, req)); }
  catch (error) { if (error.status) return res.status(error.status).json({ error: error.message }); next(error); }
};

router.get('/', wrap(async user => { const v = await house.view(user); if (v.house) v.wardrobe = await house.wardrobe(user); return v; }));
router.get('/visit/:id', wrap(async (user, _b, req) => { const id = Number(req.params.id); if (!Number.isInteger(id)) throw Object.assign(new Error('Casa inválida.'), { status: 400 }); return house.visitView(user, id); }));
router.get('/friends', wrap(async user => {
  const mine = house.membership(user);
  const list = Friendship.listFriends(user).filter(f => !house.membership(f.id)).map(f => ({ id: f.id, name: String(f.displayName || f.display_name || f.username || 'Amigo').slice(0, 32) }));
  return { friends: mine ? list : [] };
}));
router.post('/create', wrap((user, b) => house.create(user, b.name)));
router.post('/join', wrap((user, b) => house.join(user, b.code)));
router.post('/invite', wrap((user, b) => house.invite(user, b.userId, areFriends)));
router.post('/invite/answer', wrap((user, b) => house.answer(user, b.inviteId, b.accept === true)));
router.post('/leave', wrap(user => house.leave(user)));
router.post('/kick', wrap((user, b) => house.kick(user, b.userId)));
router.post('/rename', wrap((user, b) => house.rename(user, b.name)));
router.post('/theme', wrap((user, b) => house.setTheme(user, b.theme)));
router.post('/code', wrap(user => house.newInviteCode(user)));
router.post('/furniture/add', wrap((user, b) => house.addItem(user, String(b.itemId || ''), b.x, b.y)));
router.post('/furniture/move', wrap((user, b) => house.moveItem(user, b.id, b.x, b.y)));
router.post('/furniture/remove', wrap((user, b) => house.removeItem(user, b.id)));

module.exports = router;
