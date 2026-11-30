'use strict';
const express = require('express');
const db = require('../database/db');
const { requireAuth } = require('./auth');
const { makeRateLimiter } = require('../utils/rateLimiter');
const { createPingoLife } = require('../services/pingoLife');
const { createPingoLifeEconomy } = require('../services/pingoLifeEconomy');
const { createGarden } = require('../services/pingoLifeGarden');
const { createAvatar } = require('../services/pingoLifeAvatar');
const { createPingoLife2 } = require('../services/pingoLife2');
const router = express.Router();
const game = createPingoLife(db);
const economy = createPingoLifeEconomy(db);
const garden = createGarden(db);
const avatar = createAvatar(db);
const life2 = createPingoLife2(db);
const limiter = makeRateLimiter(60000, 60, { keyFn: req => String(req.session.userId) });
const gardenLimiter=makeRateLimiter(60000,360,{keyFn:req=>String(req.session.userId)});
router.use(requireAuth);
router.use((req,res,next)=>(req.path.startsWith('/garden/')?gardenLimiter:limiter)(req,res,next));
router.get('/state', (req,res) => res.json(game.read(req.session.userId)));
router.post('/action', (req,res,next) => {
  // A reposição gratuita de lanches acabou: comida agora se compra com moedas (v2/buy).
  if (req.body?.kind === 'refill') return res.status(410).json({error:'Os lanches agora são comprados na loja.'});
  try { res.json(game.act(req.session.userId, req.body?.kind, req.body?.actionId, req.body?.food)); }
  catch (error) { if (error.status) return res.status(error.status).json({error:error.message}); next(error); }
});
function endpoint(fn){return (req,res,next)=>{try{res.json(fn(req.session.userId,req.body||{}));}catch(error){if(error.status)return res.status(error.status).json({error:error.message});next(error);}};}
// Versão assíncrona (o Pingo Life 2 carrega os módulos compartilhados sob demanda).
function endpointAsync(fn){return async (req,res,next)=>{try{res.json(await fn(req.session.userId,req.body||{}));}catch(error){if(error.status)return res.status(error.status).json({error:error.message});next(error);}};}
router.get('/economy',endpoint(user=>economy.snapshot(user)));
router.get('/avatar',endpoint(user=>avatar.get(user)));
router.post('/avatar',endpoint((user,body)=>avatar.set(user,body.color,body.badge)));
router.post('/garden/start',endpoint(user=>garden.start(user)));
router.post('/garden/tick',endpoint((user,body)=>garden.tick(user,body.gameId,body.input)));
router.post('/garden/flower',endpoint((user,body)=>garden.flower(user,body.gameId,body.index)));
router.post('/garden/finish',endpoint((user,body)=>garden.finish(user,body.gameId)));
router.post('/minigame/resume',endpoint((user,body)=>economy.resume(user,body.gameId)));
router.post('/room/equip',endpoint((user,body)=>economy.equipSlot(user,body.slot,body.itemId)));
// Observador aposentado: partidas anteriores ainda podem ser retomadas e concluídas.
router.post('/minigame/start',(req,res)=>res.status(410).json({error:'O Pingo Observador foi aposentado.'}));
router.post('/minigame/turn',endpoint((user,body)=>economy.turn(user,body.gameId,body.actionId,body.choices??body.choice,body.step)));
router.post('/minigame/finish',endpoint((user,body)=>economy.finish(user,body.gameId)));
router.post('/shop/buy',endpoint((user,body)=>economy.purchase(user,body.actionId,body.itemId)));
router.post('/room/plant',endpoint((user,body)=>economy.equip(user,body.itemId)));

// ── Pingo Life 2 ──
router.get('/v2/home',endpointAsync(user=>life2.open(user)));
router.post('/v2/care',endpointAsync((user,body)=>life2.care(user,body.kind,body.opId,body.food)));
router.post('/v2/buy',endpointAsync((user,body)=>life2.buy(user,body.opId,body.itemId,body.qty)));
router.post('/v2/equip',endpointAsync((user,body)=>life2.equip(user,body.slot,body.itemId??null)));
router.post('/v2/paint',endpointAsync((user,body)=>life2.paint(user,body.hex)));
router.post('/v2/rename',endpointAsync((user,body)=>life2.rename(user,body.name)));
router.post('/v2/daily',endpointAsync((user,body)=>life2.daily(user,body.opId)));
router.post('/v2/quest/claim',endpointAsync((user,body)=>life2.claimQuest(user,body.opId,body.questId)));
router.post('/v2/run/start',endpointAsync((user,body)=>life2.runStart(user,body.opId,body.game)));
router.post('/v2/run/finish',endpointAsync((user,body)=>life2.runFinish(user,body.opId,body.runId,body.inputs)));
router.post('/v2/redeem',endpointAsync((user,body)=>life2.redeem(user,body.opId,body.code)));
router.post('/v2/secret/start',endpointAsync((user,body)=>life2.secretStart(user,body.id)));
router.post('/v2/secret/complete',endpointAsync((user,body)=>life2.secretComplete(user,body.opId,body.id)));
router.post('/v2/exchange',endpointAsync((user,body)=>life2.exchange(user,body.opId,body.coins)));
router.use('/house', require('./pingoHouse')); // Casa Pingo (casa compartilhada)
router.use('/world', require('./pingoWorld')); // Mundo do Pingo (lado de fora da casa)
module.exports = router;
