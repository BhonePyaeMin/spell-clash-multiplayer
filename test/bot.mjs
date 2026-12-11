// Bot opponent for manual testing: node test/bot.mjs ROOMCODE [lose|win]
import { io } from 'socket.io-client';
const code = process.argv[2]; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const s = io(process.env.URL || 'http://localhost:3001', { transports: ['websocket'] });
let room, snap, slot;
s.on('room', (r) => (room = r)); s.on('snap', (x) => (snap = x));
await new Promise((r) => s.on('connect', r));
const j = await new Promise((r) => s.emit('room:join', { code, profile: { name: 'BOT', color: 3 } }, r)); slot = j.slot; console.log('joined', j.ok);
let lastPhase = '';
while (true) {
  await sleep(150);
  if (!room) continue;
  if (room.phase !== lastPhase) { console.log('phase', room.phase); lastPhase = room.phase; }
  if (room.phase === 'ready' && !room.players[slot].ready) s.emit('game:ready');
  if (room.phase === 'dice' && room.dice.rolls[slot] == null) s.emit('dice:roll');
  if (room.phase === 'choose' && room.chooser === slot) s.emit('challenge:choose', { category: 'sword' });
  if (room.phase === 'spell' && room.target === slot) s.emit('spell:submit', { text: 'sword' });
  if (room.phase === 'combat' && snap) {
    const me = snap.pl[slot], foe = snap.pl[1 - slot];
    const ang = Math.atan2(foe.x - me.x, foe.z - me.z);
    const d = Math.hypot(foe.x - me.x, foe.z - me.z);
    const step = Math.min(d - 1.5, 1.2); const nx = me.x + (d > 0 ? ((foe.x - me.x) / d) * Math.max(step, 0) : 0), nz = me.z + (d > 0 ? ((foe.z - me.z) / d) * Math.max(step, 0) : 0);
    s.emit('input', { x: nx, y: foe.y, z: nz, ry: ang, a: 'run' }); s.emit('attack', { kind: 'light', ry: ang });
  }
  if (room.phase === 'over' && !room.rematch[slot]) { await sleep(1500); s.emit('game:rematch'); }
}
