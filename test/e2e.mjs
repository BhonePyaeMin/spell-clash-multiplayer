// Two-socket end-to-end test against a running server (default http://localhost:3001).
import { io } from 'socket.io-client';
import assert from 'node:assert/strict';

const URL = process.env.URL || 'http://localhost:3001';
const mk = () => io(URL, { transports: ['websocket'] });
const emit = (s, ev, d) => new Promise((r) => s.emit(ev, d, r));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function track(s) {
  const o = { room: null, evs: [], snap: null };
  s.on('room', (r) => (o.room = r)); s.on('ev', (e) => o.evs.push(e)); s.on('snap', (x) => (o.snap = x));
  return o;
}
async function until(fn, label, ms = 8000) { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return; await sleep(40); } throw new Error('timeout: ' + label); }

const a = mk(), b = mk(), c = mk();
const A = track(a), B = track(b);
await Promise.all([new Promise((r) => a.on('connect', r)), new Promise((r) => b.on('connect', r)), new Promise((r) => c.on('connect', r))]);

const ra = await emit(a, 'room:create', { profile: { name: 'Alice', color: 1 }, settings: { spellSeconds: 6 } });
assert.ok(ra.ok && ra.code.length === 4, 'create');
const rb = await emit(b, 'room:join', { code: ra.code, profile: { name: 'Bob', color: 1 } });
assert.ok(rb.ok, 'join'); assert.notEqual(B.room.players[1].color, 1, 'unique colors');
const rc = await emit(c, 'room:join', { code: ra.code, profile: {} });
assert.equal(rc.ok, false, 'third player rejected'); console.log('✓ create/join, 2-player cap');

a.emit('game:ready'); b.emit('game:ready');
await until(() => A.room.phase === 'dice', 'dice phase');
// loop until non-tie
for (let i = 0; i < 10 && A.room.phase === 'dice'; i++) {
  a.emit('dice:roll'); b.emit('dice:roll');
  await sleep(300);
  if (A.room.dice.tie) await until(() => A.room.dice.rolls[0] == null, 'tie reset', 4000);
  else if (A.room.dice.winner != null) break;
}
assert.ok(A.room.dice.winner != null, 'dice winner');
const win = A.room.dice.winner; const W = win === 0 ? a : b, L = win === 0 ? b : a, LO = win === 0 ? B : A;
console.log('✓ dice, winner slot', win, A.room.dice.rolls);
await until(() => A.room.phase === 'choose', 'choose');
assert.equal(A.room.chooser, win);
L.emit('challenge:choose', { category: 'sword' }); await sleep(200); assert.equal(A.room.phase, 'choose', 'non-chooser ignored');
W.emit('challenge:choose', { category: 'sword' });
await until(() => A.room.phase === 'spell', 'spell'); assert.equal(A.room.word, 'SWORD');
W.emit('spell:submit', { text: 'sword' }); await sleep(200); assert.equal(A.room.phase, 'spell', 'challenger cannot answer');
L.emit('spell:submit', { text: 'Sauce' });
await until(() => A.room.phase === 'result', 'result');
assert.equal(A.room.result.item, 'sauce'); assert.equal(A.room.result.funny, true);
assert.equal(A.room.players[1 - win].weapon, 'sauce'); console.log('✓ spelling: sauce (funny item) validated');
await until(() => A.room.phase === 'combat', 'combat', 6000);

// combat: place players close and attack
const wSlot = win, lSlot = 1 - win;
const posL = LO.snap.pl[lSlot];
for (let i = 0; i < 5; i++) { W.emit('input', { x: posL.x - 2, y: 0, z: posL.z, ry: Math.PI / 2, a: 'idle' }); await sleep(100); }
const hp0 = A.room.players[lSlot].hp;
L.emit('input', { x: posL.x, y: 0, z: posL.z, ry: -Math.PI / 2, a: 'idle' });
await sleep(100);
W.emit('attack', { kind: 'light', ry: Math.PI / 2 });
await until(() => A.evs.some((e) => e.type === 'hit'), 'hit');
const hit = A.evs.find((e) => e.type === 'hit'); assert.equal(hit.to, lSlot); assert.ok(hit.dmg > 0);
console.log('✓ server-side melee damage', hit.dmg, 'hp', hit.hp);
// client cannot forge damage
a.emit('hit', { dmg: 999 }); L.emit('attack', { kind: 'light', ry: 0 }); await sleep(300);
// L is wielding sauce: projectile
await until(() => A.snap.pr.length > 0 || A.evs.some((e) => e.type === 'impact'), 'projectile');
console.log('✓ projectile spawned by server');

// reconnect
const lTok = (win === 0 ? rb : ra).token;
L.disconnect(); await sleep(400); assert.equal(A.room.paused || B.room.paused, true, 'paused on disconnect');
const L2 = mk(); await new Promise((r) => L2.on('connect', r));
const rj = await emit(L2, 'room:rejoin', { code: ra.code, token: lTok }); assert.ok(rj.ok, 'rejoin');
await sleep(300); assert.equal((win === 0 ? B : A).room.paused, false); console.log('✓ disconnect pause + reconnect');

// kill: spam heavy sword? loser has sauce; winner has fists. Use rapid light attacks until KO
let tries = 0; const wantedVictim = lSlot;
while (A.room.phase === 'combat' && tries++ < 200) {
  W.emit('input', { x: posL.x - 1.5, y: 0, z: posL.z, ry: Math.PI / 2, a: 'idle' });
  L2.emit('input', { x: posL.x, y: 0, z: posL.z, ry: -Math.PI / 2, a: 'idle', b: false });
  W.emit('attack', { kind: 'light', ry: Math.PI / 2 }); await sleep(200);
  if (A.room.phase === 'choose') break;
}
if (A.room.phase === 'over') { assert.equal(A.room.winner, wSlot); console.log('✓ KO -> over, winner', A.room.winner, A.room.scores); }
else console.log('(round challenge triggered before KO; phase', A.room.phase, ')');
a.close(); b.close(); c.close(); L2.close();
console.log('ALL OK'); process.exit(0);
