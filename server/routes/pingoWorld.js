'use strict';
// Mundo do Pingo — rotas REST (evoluir a casa, fachada, quem pode visitar, placar da corrida).
const express = require('express');
const router = express.Router();
let world = null;
const wrap = fn => async (req, res, next) => {
  try { if (!world) throw Object.assign(new Error('O mundo ainda está carregando. Tente de novo.'), { status: 503 }); res.json(await fn(req.session.userId, req.body || {})); }
  catch (error) { if (error.status) return res.status(error.status).json({ error: error.message }); next(error); }
};
router.get('/', wrap(user => world.state(user)));
router.get('/board', wrap(() => world.board().then(board => ({ board }))));
router.post('/upgrade', wrap(user => world.upgrade(user)));
router.post('/facade', wrap((user, b) => world.facade(user, b.facade)));
router.post('/visit', wrap((user, b) => world.setVisit(user, b.visit)));
router.attach = w => { world = w; };
module.exports = router;
