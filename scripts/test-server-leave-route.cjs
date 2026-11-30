const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');

const routeModule = path.resolve(__dirname, '../server/routes/serverMembership.js');
const state = { ownerId: 99, member: true, memberships: 1, roles: 2, nicknames: 1, channels: [10, 11], messages: 17, sql: [], roomsLeft: [], emitted: [] };
const serverModel = { findById: async id => Number(id) === 7 ? { id: 7, owner_id: state.ownerId } : null, isMember: () => state.member };
const socket = { data: { serverCall: { serverId: 7, channelId: 10, room: 'server-call:7:10' } }, async leave(room) { state.roomsLeft.push(`socket:${room}`); } };
const io = {
  in(room) {
    return {
      async fetchSockets() { return room === 'user:4' ? [socket] : []; },
      async socketsLeave(target) { state.roomsLeft.push(`${room}:${target}`); }
    };
  },
  to(room) { return { emit(name, payload) { state.emitted.push({ room, name, payload }); } }; }
};
const db = {
  prepare(sql) {
    state.sql.push(sql);
    if (sql.startsWith('SELECT id FROM channels')) return { all: () => state.channels.map(id => ({ id })) };
    return { run() {
      if (sql.startsWith('DELETE FROM server_member_roles')) state.roles = 0;
      if (sql.startsWith('DELETE FROM server_nicknames')) state.nicknames = 0;
      if (sql.startsWith('DELETE FROM server_members')) { const previous = state.memberships; state.memberships = 0; return { changes: previous }; }
      return { changes: 0 };
    } };
  },
  transaction(fn) { return () => fn(); }
};
let handler;
const router = { post(pathname, ...handlers) { assert.equal(pathname, '/:serverId/leave'); handler = handlers.at(-1); } };
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'express') return { Router: () => router };
  if (request === '../database/db' && parent?.filename === routeModule) return db;
  if (request === '../models/Server' && parent?.filename === routeModule) return serverModel;
  if (request === '../services/pingoVoice' && parent?.filename === routeModule) return { handleUserLeft() { state.pingoCleanup = true; } };
  if (request === '../utils/validate' && parent?.filename === routeModule) return { parsePositiveInt: value => Number(value) || null };
  if (request === './auth' && parent?.filename === routeModule) return { requireAuth: (_req, _res, next) => next() };
  return originalLoad.call(this, request, parent, isMain);
};
require(routeModule);
Module._load = originalLoad;

async function invoke(ownerId = 99, member = true) {
  state.ownerId = ownerId; state.member = member;
  let status = 200, body;
  const res = { status(code) { status = code; return this; }, json(value) { body = value; return this; } };
  await handler({ params: { serverId: '7' }, session: { userId: 4 }, app: { get: key => key === 'io' ? io : null } }, res, error => { throw error; });
  return { status, body };
}

(async () => {
  const ok = await invoke();
  assert.equal(ok.status, 200);
  assert.equal(state.memberships, 0);
  assert.equal(state.roles, 0);
  assert.equal(state.nicknames, 0);
  assert.deepEqual(state.channels, [10, 11]);
  assert.equal(state.messages, 17);
  assert.equal(state.sql.some(sql => /DELETE\s+FROM\s+messages/i.test(sql)), false);
  assert(state.roomsLeft.includes('socket:server-call:7:10'));
  assert(state.roomsLeft.includes('user:4:server:7'));
  assert(state.roomsLeft.includes('user:4:channel:10'));
  assert(state.emitted.some(event => event.name === 'server-call:user-left'));
  assert(state.emitted.some(event => event.name === 'server:members:update'));
  assert.equal(state.pingoCleanup, true);

  state.memberships = 1;
  const owner = await invoke(4, true);
  assert.equal(owner.status, 409);
  assert.equal(state.memberships, 1, 'owner guard must not remove membership');
  const nonMember = await invoke(99, false);
  assert.equal(nonMember.status, 404);
  assert.equal(state.memberships, 1, 'non-member request must not touch data');
  console.log('Server leave route fixtures passed: member links only, messages/channels preserved, owner/non-member guards, socket cleanup.');
})().catch(error => { console.error(error); process.exitCode = 1; });
