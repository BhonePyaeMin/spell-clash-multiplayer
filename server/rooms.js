// Authoritative game rooms: dice, spelling validation, combat, damage, health, outcomes.
import { randomBytes } from 'node:crypto';
import {
  MAX_HP, ROUND_MS, CHOOSE_MS, RESULT_MS, DEFAULT_SPELL_SECONDS, PENALTY_HP, MOVE, COLORS, CATEGORIES, REAL_ITEM,
  resolveAnswer, normalizeAnswer, ITEMS, MAX_STEP_SPEED,
} from '../shared/rules.js';
import { SPAWNS, TREASURE, WORLD_R, heightAt, hitsSolid } from '../shared/world.js';

const TICK_MS = 40;
const GRACE_MS = 30000;
const rooms = new Map();
let io = null;
let pidCounter = 1;

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const genCode = () => { let c; do { c = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join(''); } while (rooms.has(c)); return c; };
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);

function cleanProfile(p = {}, takenColor = null) {
  let color = Number.isInteger(p.color) && p.color >= 0 && p.color < COLORS.length ? p.color : 0;
  if (color === takenColor) color = COLORS.findIndex((_, i) => i !== takenColor);
  const style = Number.isInteger(p.style) && p.style >= 0 && p.style < 3 ? p.style : 0;
  const name = String(p.name ?? '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 14) || 'Warrior';
  return { name, color, style };
}

function newPlayer(slot, profile) {
  const sp = SPAWNS[slot];
  return {
    slot, token: randomBytes(12).toString('hex'), sid: null, connected: true, ...profile, ready: false,
    hp: MAX_HP, alive: true, weapon: 'fists', x: sp.x, y: 0, z: sp.z, ry: sp.ry, anim: 'idle', blocking: false,
    nextAtk: 0, combo: 0, lastLight: -9999, invuln: 0, dodgeCd: 0, fx: {}, lastIn: Date.now(),
    stats: { dmg: 0, hits: 0, shots: 0, spellOk: 0, spellBad: 0, taken: 0 },
  };
}

function createRoom(settings = {}, quick = false) {
  const room = {
    code: genCode(), phase: 'waiting', t: 0, players: [null, null], quick,
    settings: { spellSeconds: Math.max(5, Math.min(30, Math.round(num(settings.spellSeconds, DEFAULT_SPELL_SECONDS)))) },
    dice: { rolls: [null, null], winner: null, tie: false }, chooser: null, target: null, category: null, word: null,
    deadline: 0, result: null, winner: null, reason: null, round: 0, nextRoundAt: 0, projectiles: [], sched: [],
    treasureTaken: false, rematch: [false, false], paused: false, graceTimer: null, lastActive: Date.now(), version: 0,
  };
  rooms.set(room.code, room);
  return room;
}

const msLeft = (room) => Math.max(0, room.deadline - room.t);
function publicState(room) {
  return {
    code: room.code, phase: room.phase, paused: room.paused, round: room.round, spellSeconds: room.settings.spellSeconds,
    players: room.players.map((p) => p && ({ slot: p.slot, name: p.name, color: p.color, style: p.style, connected: p.connected, ready: p.ready, hp: p.hp, weapon: p.weapon, stats: p.stats })),
    dice: room.dice, chooser: room.chooser, target: room.target, category: room.category, word: room.word,
    msLeft: ['dice', 'choose', 'spell', 'result'].includes(room.phase) ? msLeft(room) : 0,
    nextRoundMs: room.phase === 'combat' ? Math.max(0, room.nextRoundAt - room.t) : 0,
    result: room.result, winner: room.winner, reason: room.reason, rematch: room.rematch, treasureTaken: room.treasureTaken,
    scores: room.phase === 'over' ? scores(room) : null,
  };
}
const broadcast = (room) => { room.lastActive = Date.now(); io.to(room.code).emit('room', publicState(room)); };
const ev = (room, e) => io.to(room.code).emit('ev', e);
const schedule = (room, ms, fn) => room.sched.push({ at: room.t + ms, fn });

function scores(room) {
  return room.players.map((p) => ({
    slot: p.slot, name: p.name, dmg: p.stats.dmg, hits: p.stats.hits, spellOk: p.stats.spellOk, spellBad: p.stats.spellBad, hp: Math.max(0, p.hp),
    total: Math.round(p.stats.dmg + p.stats.spellOk * 25 + (room.winner === p.slot ? 100 : 0)),
  }));
}

// ---------- phase transitions ----------
function startDice(room) {
  room.phase = 'dice'; room.dice = { rolls: [null, null], winner: null, tie: false };
  room.deadline = room.t + 12000; room.diceSettled = false; broadcast(room);
}
function rollDie(room, slot) {
  if (room.phase !== 'dice' || room.dice.rolls[slot] != null || room.dice.winner != null) return;
  room.dice.rolls[slot] = rint(1, 6);
  const [a, b] = room.dice.rolls;
  if (a != null && b != null) {
    if (a === b) {
      room.dice.tie = true; broadcast(room);
      schedule(room, 2200, () => { if (room.phase === 'dice') { room.dice = { rolls: [null, null], winner: null, tie: false }; room.deadline = room.t + 12000; broadcast(room); } });
      return;
    }
    room.dice.winner = a > b ? 0 : 1; broadcast(room);
    schedule(room, 2600, () => { if (room.phase === 'dice') enterChoose(room, room.dice.winner); });
    return;
  }
  broadcast(room);
}
function enterChoose(room, chooser) {
  room.phase = 'choose'; room.chooser = chooser; room.target = 1 - chooser; room.category = null; room.word = null; room.result = null;
  room.deadline = room.t + CHOOSE_MS; broadcast(room);
}
function startSpell(room, category) {
  room.category = category; room.word = CATEGORIES[category].word; room.phase = 'spell';
  room.deadline = room.t + room.settings.spellSeconds * 1000; broadcast(room);
}
function resolveSpell(room, text, reason) {
  const target = room.players[room.target];
  const key = resolveAnswer(room.category, text);
  const correct = key != null && key === REAL_ITEM[room.category];
  const item = key ?? 'noodle';
  const penalty = key == null;
  if (penalty) { target.hp = Math.max(1, target.hp - PENALTY_HP); target.stats.spellBad++; }
  else if (correct) target.stats.spellOk++; else target.stats.spellBad++;
  target.weapon = item; target.combo = 0;
  room.result = { slot: target.slot, answer: String(text ?? '').slice(0, 30), category: room.category, word: room.word, item, correct, funny: !correct && !penalty, penalty, timeout: reason === 'timeout', hpLoss: penalty ? PENALTY_HP : 0 };
  room.phase = 'result'; room.deadline = room.t + RESULT_MS; broadcast(room);
  ev(room, { type: 'equip', slot: target.slot, item, correct, penalty });
}
function enterCombat(room) {
  room.phase = 'combat'; room.round++; room.nextRoundAt = room.t + ROUND_MS; broadcast(room);
}
function endMatch(room, winner, reason = 'ko') {
  if (room.phase === 'over') return;
  room.phase = 'over'; room.winner = winner; room.reason = reason; room.projectiles = []; room.rematch = [false, false];
  room.players.forEach((p) => { if (p && p.slot !== winner && reason === 'ko') p.alive = false; });
  broadcast(room); ev(room, { type: 'over', winner, reason });
}
function resetMatch(room) {
  room.players.forEach((p) => {
    if (!p) return; const sp = SPAWNS[p.slot];
    Object.assign(p, { hp: MAX_HP, alive: true, weapon: 'fists', x: sp.x, y: 0, z: sp.z, ry: sp.ry, anim: 'idle', blocking: false, combo: 0, fx: {}, invuln: 0, ready: true, nextAtk: 0, dodgeCd: 0 });
    p.stats = { dmg: 0, hits: 0, shots: 0, spellOk: 0, spellBad: 0, taken: 0 };
  });
  room.projectiles = []; room.sched = []; room.winner = null; room.reason = null; room.result = null; room.round = 0; room.treasureTaken = false; room.rematch = [false, false];
  ev(room, { type: 'respawn' }); startDice(room);
}

// ---------- combat ----------
const face = (ry) => ({ x: Math.sin(ry), z: Math.cos(ry) });
function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return Math.abs(d); }

function applyDamage(room, atk, vic, dmg, { kb = 0, dirx = 0, dirz = 0, effect = null, srcPos = null, kind = 'melee' } = {}) {
  if (room.phase !== 'combat' || !vic.alive) return false;
  const pos = { x: vic.x, y: vic.y + 1.2, z: vic.z };
  if (vic.invuln > room.t) { ev(room, { type: 'dodged', slot: vic.slot, pos }); return false; }
  let blocked = false;
  if (vic.blocking) {
    const sx = srcPos ? srcPos.x - vic.x : atk.x - vic.x, sz = srcPos ? srcPos.z - vic.z : atk.z - vic.z;
    const toSrc = Math.atan2(sx, sz);
    if (angDiff(toSrc, vic.ry) < (75 * Math.PI) / 180) { blocked = true; dmg *= ITEMS[vic.weapon].blockMul; kb *= 0.3; effect = null; }
  }
  dmg = Math.max(blocked ? 0 : 1, Math.round(dmg));
  vic.hp = Math.max(0, vic.hp - dmg);
  atk.stats.dmg += dmg; atk.stats.hits++; vic.stats.taken += dmg;
  if (effect) vic.fx[effect[0]] = room.t + effect[1];
  const len = Math.hypot(dirx, dirz) || 1;
  const kbx = (dirx / len) * kb, kbz = (dirz / len) * kb;
  vic.x += kbx * 0.15; vic.z += kbz * 0.15;
  ev(room, { type: 'hit', from: atk.slot, to: vic.slot, dmg, blocked, pos, kb: { x: kbx, z: kbz }, effect: effect?.[0] ?? null, kind, hp: vic.hp });
  if (vic.hp <= 0) { vic.alive = false; endMatch(room, atk.slot, 'ko'); }
  return true;
}

function doAttack(room, p, kind, charge, ry) {
  if (room.phase !== 'combat' || !p.alive || room.paused) return;
  if (room.t < p.nextAtk) return;
  const def = ITEMS[p.weapon]?.[kind === 'heavy' ? 'heavy' : 'light'];
  if (!def) return;
  if (Number.isFinite(ry)) p.ry = ry;
  let frac = 0;
  if (def.chargeable) { frac = Math.max(0, Math.min(1, (num(charge) - 250) / 1250)); if (num(charge) < 250) return; }
  p.nextAtk = room.t + def.cd;
  let comboN = 0;
  if (def.combo) { comboN = room.t - p.lastLight < 1200 ? (p.combo % 3) + 1 : 1; if (kind === 'light') { p.combo = comboN; p.lastLight = room.t; } }
  ev(room, { type: 'atk', slot: p.slot, kind, weapon: p.weapon, charge: frac, combo: comboN });
  const opp = room.players[1 - p.slot];
  if (def.type === 'melee') {
    schedule(room, def.windup, () => {
      if (!opp || !p.alive) return;
      const dx = opp.x - p.x, dz = opp.z - p.z, d = Math.hypot(dx, dz);
      if (d > def.range + 0.5 || Math.abs(opp.y - p.y) > 2.5) { ev(room, { type: 'whiff', slot: p.slot }); return; }
      if (def.arc < 360 && d > 0.6 && angDiff(Math.atan2(dx, dz), p.ry) > ((def.arc / 2 + 12) * Math.PI) / 180) { ev(room, { type: 'whiff', slot: p.slot }); return; }
      let dmg = def.dmg; if (def.combo && comboN === 3) dmg *= 1.6;
      applyDamage(room, p, opp, dmg, { kb: def.kb * (comboN === 3 ? 1.5 : 1), dirx: dx, dirz: dz, kind: 'melee' });
    });
  } else {
    schedule(room, def.windup, () => {
      if (!p.alive || room.phase !== 'combat') return;
      p.stats.shots++;
      const n = def.count || 1;
      for (let i = 0; i < n; i++) {
        const off = n > 1 ? ((i - (n - 1) / 2) * (def.spread * Math.PI)) / 180 : 0;
        spawnProjectile(room, p, opp, def, off, frac);
      }
    });
  }
}

function spawnProjectile(room, p, opp, def, offset, frac) {
  const ox = p.x + Math.sin(p.ry) * 0.8, oy = p.y + 1.35, oz = p.z + Math.cos(p.ry) * 0.8;
  let yaw = p.ry, speed = def.speed, dmg = def.dmg, life = def.life;
  if (def.chargeable) { speed = def.speed + 25 * frac; dmg = def.dmg + 18 * frac; }
  let vy = 0;
  if (opp && opp.alive) {
    const dx = opp.x - ox, dz = opp.z - oz, dxz = Math.hypot(dx, dz);
    if (angDiff(Math.atan2(dx, dz), p.ry) < (32 * Math.PI) / 180 && dxz < 60 && dxz > 0.5) {
      yaw = Math.atan2(dx, dz); // gentle aim assist toward opponent
      const tt = dxz / speed, dy = opp.y + 1.1 - oy;
      vy = (dy + 0.5 * def.grav * tt * tt) / tt;
    }
  }
  yaw += offset;
  room.projectiles.push({
    id: pidCounter++, owner: p.slot, k: def.proj, x: ox, y: oy, z: oz, vx: Math.sin(yaw) * speed, vy, vz: Math.cos(yaw) * speed,
    grav: def.grav, r: def.radius, dmg, kb: def.kb, life, effect: def.effect ?? null, homing: def.homing ?? 0, speed,
  });
}

function stepProjectiles(room, dt) {
  const keep = [];
  for (const pr of room.projectiles) {
    const owner = room.players[pr.owner], opp = room.players[1 - pr.owner];
    if (pr.homing && opp?.alive) {
      const dx = opp.x - pr.x, dz = opp.z - pr.z, want = Math.atan2(dx, dz), cur = Math.atan2(pr.vx, pr.vz);
      let d = want - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      const na = cur + Math.max(-pr.homing * dt * 3, Math.min(pr.homing * dt * 3, d));
      const sp = Math.hypot(pr.vx, pr.vz); pr.vx = Math.sin(na) * sp; pr.vz = Math.cos(na) * sp;
    }
    pr.x += pr.vx * dt; pr.z += pr.vz * dt; pr.vy -= pr.grav * dt; pr.y += pr.vy * dt; pr.life -= dt;
    if (pr.life <= 0 || pr.y < heightAt(pr.x, pr.z) || Math.hypot(pr.x, pr.z) > WORLD_R + 6 || hitsSolid(pr.x, pr.y, pr.z, 0.15)) { if (pr.life > 0) ev(room, { type: 'impact', k: pr.k, x: pr.x, y: pr.y, z: pr.z }); continue; }
    if (opp && opp.alive && owner) {
      const dx = opp.x - pr.x, dz = opp.z - pr.z;
      if (Math.hypot(dx, dz) < pr.r + 0.5 && pr.y > opp.y - 0.2 && pr.y < opp.y + 2.3) {
        if (opp.invuln > room.t) { keep.push(pr); continue; }
        applyDamage(room, owner, opp, pr.dmg, { kb: pr.kb, dirx: pr.vx, dirz: pr.vz, effect: pr.effect, srcPos: { x: pr.x - pr.vx * 0.3, z: pr.z - pr.vz * 0.3 }, kind: pr.k });
        continue;
      }
    }
    keep.push(pr);
  }
  room.projectiles = keep;
}

// ---------- tick ----------
function tick(room, dt) {
  if (room.paused) return;
  room.t += dt * 1000;
  const due = room.sched.filter((s) => s.at <= room.t);
  if (due.length) { room.sched = room.sched.filter((s) => s.at > room.t); due.forEach((s) => s.fn()); }
  switch (room.phase) {
    case 'dice':
      if (room.t > room.deadline && room.dice.winner == null && !room.dice.tie) { room.dice.rolls.forEach((r, i) => r == null && rollDie(room, i)); }
      break;
    case 'choose':
      if (room.t >= room.deadline) startSpell(room, Object.keys(CATEGORIES)[rint(0, 2)]);
      break;
    case 'spell':
      if (room.t >= room.deadline) resolveSpell(room, '', 'timeout');
      break;
    case 'result':
      if (room.t >= room.deadline) enterCombat(room);
      break;
    case 'combat':
      stepProjectiles(room, dt);
      for (const p of room.players) for (const k of Object.keys(p.fx)) if (p.fx[k] <= room.t) delete p.fx[k];
      if (room.t >= room.nextRoundAt) enterChoose(room, room.target); // chooser alternates: last target now picks
      break;
  }
  if (room.phase !== 'waiting') {
    io.to(room.code).volatile.emit('snap', {
      pl: room.players.map((p) => p && { s: p.slot, x: p.x, y: p.y, z: p.z, r: p.ry, a: p.anim, hp: p.hp, w: p.weapon, b: p.blocking, fx: Object.keys(p.fx), iv: p.invuln > room.t }),
      pr: room.projectiles.map((q) => ({ id: q.id, k: q.k, x: q.x, y: q.y, z: q.z, vx: q.vx, vz: q.vz })),
    });
  } else {
    io.to(room.code).volatile.emit('snap', { pl: room.players.map((p) => p && { s: p.slot, x: p.x, y: p.y, z: p.z, r: p.ry, a: p.anim, hp: p.hp, w: p.weapon, b: p.blocking, fx: [], iv: false }), pr: [] });
  }
}

// ---------- lifecycle helpers ----------
function playerOf(socket) {
  const { code, slot } = socket.data;
  const room = rooms.get(code);
  const p = room?.players[slot];
  if (!room || !p || p.sid !== socket.id) return {};
  return { room, p };
}
function deleteRoom(room) { clearTimeout(room.graceTimer); rooms.delete(room.code); io.to(room.code).emit('room:closed'); }
function addPlayer(room, socket, profile) {
  const slot = room.players[0] ? 1 : 0;
  const taken = room.players[1 - slot]?.color ?? null;
  const p = newPlayer(slot, cleanProfile(profile, taken));
  p.sid = socket.id; room.players[slot] = p;
  socket.data = { code: room.code, slot }; socket.join(room.code);
  if (room.players[0] && room.players[1]) { room.phase = 'ready'; room.players.forEach((q) => (q.ready = false)); }
  broadcast(room);
  return { ok: true, code: room.code, slot, token: p.token };
}
function leavePlayer(room, slot, explicit) {
  const p = room.players[slot]; if (!p) return;
  if (room.phase === 'waiting' || room.phase === 'ready') {
    room.players[slot] = null;
    const rest = room.players[1 - slot];
    if (!rest) return deleteRoom(room);
    room.players = [rest, null]; rest.slot = 0; rest.ready = false; rest.x = SPAWNS[0].x; rest.z = SPAWNS[0].z;
    room.phase = 'waiting';
    const sock = io.sockets.sockets.get(rest.sid); if (sock) { sock.data = { code: room.code, slot: 0 }; sock.emit('ev', { type: 'slot', slot: 0 }); }
    ev(room, { type: 'opponent_left' }); broadcast(room);
  } else if (room.phase === 'over') {
    p.connected = false; room.players[slot] = p; p.sid = null;
    if (!room.players.some((q) => q?.connected)) deleteRoom(room); else { room.rematch = [false, false]; ev(room, { type: 'opponent_left' }); broadcast(room); }
  } else {
    p.connected = false; p.sid = null;
    if (explicit) { room.paused = false; endMatch(room, 1 - slot, 'forfeit'); } else { room.paused = true; broadcast(room); }
  }
}

export function attach(ioServer) {
  io = ioServer;
  let last = Date.now();
  setInterval(() => {
    const now = Date.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    for (const room of rooms.values()) { try { tick(room, dt); } catch (e) { console.error('tick error', e); } }
    for (const room of rooms.values()) if (now - room.lastActive > 15 * 60 * 1000) deleteRoom(room);
  }, TICK_MS);

  io.on('connection', (socket) => {
    const reply = (ack, data) => typeof ack === 'function' && ack(data);
    socket.on('room:create', (data, ack) => {
      try { if (socket.data?.code) return reply(ack, { ok: false, error: 'Already in a room' }); const room = createRoom(data?.settings); reply(ack, addPlayer(room, socket, data?.profile)); } catch (e) { reply(ack, { ok: false, error: 'Server error' }); }
    });
    socket.on('room:join', (data, ack) => {
      const room = rooms.get(String(data?.code ?? '').toUpperCase().trim());
      if (socket.data?.code) return reply(ack, { ok: false, error: 'Already in a room' });
      if (!room) return reply(ack, { ok: false, error: 'Room not found' });
      if (room.players[0] && room.players[1]) return reply(ack, { ok: false, error: 'Room is full (2 players max)' });
      if (room.phase !== 'waiting') return reply(ack, { ok: false, error: 'Match already running' });
      reply(ack, addPlayer(room, socket, data?.profile));
    });
    socket.on('room:quick', (data, ack) => {
      if (socket.data?.code) return reply(ack, { ok: false, error: 'Already in a room' });
      let room = [...rooms.values()].find((r) => r.quick && r.phase === 'waiting' && !(r.players[0] && r.players[1]) && r.players.some(Boolean));
      if (!room) room = createRoom(data?.settings, true);
      reply(ack, addPlayer(room, socket, data?.profile));
    });
    socket.on('room:rejoin', (data, ack) => {
      const room = rooms.get(String(data?.code ?? '').toUpperCase());
      const p = room?.players.find((q) => q && q.token === data?.token);
      if (!room || !p) return reply(ack, { ok: false, error: 'Session expired' });
      const old = p.sid && io.sockets.sockets.get(p.sid); if (old && old.id !== socket.id) { old.data = {}; old.disconnect(true); }
      p.sid = socket.id; p.connected = true; socket.data = { code: room.code, slot: p.slot }; socket.join(room.code);
      if (room.players.every((q) => q?.connected)) { room.paused = false; clearTimeout(room.graceTimer); }
      reply(ack, { ok: true, code: room.code, slot: p.slot, token: p.token, pos: { x: p.x, y: p.y, z: p.z, ry: p.ry } });
      broadcast(room);
    });
    socket.on('room:leave', () => {
      const { room, p } = playerOf(socket); if (!room) return;
      socket.leave(room.code); socket.data = {};
      leavePlayer(room, p.slot, true);
    });
    socket.on('game:ready', () => {
      const { room, p } = playerOf(socket); if (!room || room.phase !== 'ready') return;
      p.ready = true; broadcast(room);
      if (room.players.every((q) => q?.ready)) startDice(room);
    });
    socket.on('dice:roll', () => { const { room, p } = playerOf(socket); if (room && !room.paused) rollDie(room, p.slot); });
    socket.on('challenge:choose', (data) => {
      const { room, p } = playerOf(socket);
      if (!room || room.phase !== 'choose' || room.chooser !== p.slot || !CATEGORIES[data?.category]) return;
      startSpell(room, data.category);
    });
    socket.on('spell:submit', (data, ack) => {
      const { room, p } = playerOf(socket);
      if (!room || room.phase !== 'spell' || room.target !== p.slot || room.paused) return reply(ack, { ok: false });
      resolveSpell(room, typeof data?.text === 'string' ? data.text : '', 'submit'); reply(ack, { ok: true });
    });
    socket.on('input', (d) => {
      const { room, p } = playerOf(socket); if (!room || !p.alive || room.paused || !d) return;
      const now = Date.now(), dtm = Math.max(0.03, (now - p.lastIn) / 1000); p.lastIn = now;
      let nx = num(d.x, p.x), nz = num(d.z, p.z); const ny = Math.max(-3, Math.min(40, num(d.y, p.y)));
      const dist = Math.hypot(nx - p.x, nz - p.z), allow = MAX_STEP_SPEED * dtm + 1.5;
      if (dist > allow) { const k = allow / dist; nx = p.x + (nx - p.x) * k; nz = p.z + (nz - p.z) * k; socket.emit('ev', { type: 'correct', x: nx, z: nz }); }
      const r = Math.hypot(nx, nz); if (r > WORLD_R) { nx *= WORLD_R / r; nz *= WORLD_R / r; }
      p.x = nx; p.z = nz; p.y = ny; p.ry = num(d.ry, p.ry); p.blocking = !!d.b && room.phase !== 'over';
      p.anim = ['idle', 'walk', 'run', 'jump', 'roll', 'slip'].includes(d.a) ? d.a : 'idle';
    });
    socket.on('attack', (d) => { const { room, p } = playerOf(socket); if (room && d) doAttack(room, p, d.kind, d.charge, d.ry); });
    socket.on('dodge', () => {
      const { room, p } = playerOf(socket); if (!room || room.phase === 'over' || !p.alive || room.t < p.dodgeCd) return;
      p.dodgeCd = room.t + MOVE.ROLL_CD; p.invuln = room.t + MOVE.IFRAME; ev(room, { type: 'dodge', slot: p.slot });
    });
    socket.on('treasure', () => {
      const { room, p } = playerOf(socket); if (!room || room.treasureTaken || !p.alive || room.phase === 'over') return;
      if (Math.hypot(p.x - TREASURE.x, p.z - TREASURE.z) > 4) return;
      room.treasureTaken = true; p.hp = Math.min(MAX_HP, p.hp + 30);
      ev(room, { type: 'treasure', slot: p.slot, hp: p.hp }); broadcast(room);
    });
    socket.on('game:rematch', () => {
      const { room, p } = playerOf(socket); if (!room || room.phase !== 'over') return;
      room.rematch[p.slot] = true; broadcast(room);
      if (room.players.every((q) => q) && room.rematch[0] && room.rematch[1]) resetMatch(room);
    });
    socket.on('disconnect', () => {
      const { room, p } = playerOf(socket); if (!room) return;
      if (room.phase === 'waiting' || room.phase === 'ready' || room.phase === 'over') {
        p.connected = false; p.sid = null; broadcast(room);
        clearTimeout(room.graceTimer);
        room.graceTimer = setTimeout(() => { if (!p.connected) leavePlayer(room, p.slot, true); }, GRACE_MS);
        return;
      }
      leavePlayer(room, p.slot, false);
      clearTimeout(room.graceTimer);
      room.graceTimer = setTimeout(() => {
        if (!rooms.has(room.code)) return;
        const alive = room.players.filter((q) => q?.connected);
        if (alive.length === 0) deleteRoom(room); else { room.paused = false; endMatch(room, alive[0].slot, 'forfeit'); }
      }, GRACE_MS);
    });
  });
}
export const _rooms = rooms; // for tests
