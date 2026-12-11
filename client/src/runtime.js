// Mutable per-frame game state (kept outside React for performance).
import { SPAWNS } from '../../shared/world.js';

export const makeActor = (slot)=>mk(slot);
const mk = (slot) => ({
  x: SPAWNS[slot].x, y: 0, z: SPAWNS[slot].z, ry: SPAWNS[slot].ry, tx: SPAWNS[slot].x, ty: 0, tz: SPAWNS[slot].z, tr: SPAWNS[slot].ry,
  anim: 'idle', speed: 0, grounded: true, rolling: false, blocking: false, fx: [], hp: 100, weapon: 'fists', iv: false,
  atkT: -99, atkKind: 'light', atkCombo: 0, atkCharge: 0, hitT: -99, equipT: -99, dead: false, win: false, rollT: -99, present: false,
});

export const runtime = {
  me: 0, actors: [mk(0), mk(1)], projMap: new Map(), snapAt: 0,
  yaw: 0, pitch: 0.25, vel: { x: 0, z: 0, y: 0 }, kb: { x: 0, z: 0 }, shake: 0, teleport: null, charge: 0, charging: false,
  nextLocalAtk: 0, rollCd: 0, locked: false, keys: {}, mouseL: false, mouseR: false, now: 0, chestOpen: false,
  fxQueue: [], projListeners: new Set(),
};

export function resetActors() {
  runtime.actors = [mk(0), mk(1)]; runtime.projMap.clear(); runtime.vel = { x: 0, z: 0, y: 0 }; runtime.kb = { x: 0, z: 0 };
  runtime.charging = false; runtime.chestOpen = false;
}

export function applySnap(snap) {
  runtime.snapAt = performance.now();
  for (const p of snap.pl) {
    if (!p) continue;
    const a = runtime.actors[p.s]; a.present = true;
    a.tx = p.x; a.ty = p.y; a.tz = p.z; a.tr = p.r; a.hp = p.hp; a.weapon = p.w; a.fx = p.fx; a.iv = p.iv;
    if (p.s !== runtime.me) { a.anim = p.a; a.blocking = p.b; a.rolling = p.a === 'roll'; a.grounded = p.a !== 'jump'; }
    a.dead = p.hp <= 0;
  }
  let changed = false; const seen = new Set();
  for (const q of snap.pr) {
    seen.add(q.id);
    let e = runtime.projMap.get(q.id);
    if (!e) { e = { id: q.id, k: q.k, x: q.x, y: q.y, z: q.z, vx: q.vx, vz: q.vz, born: performance.now() }; runtime.projMap.set(q.id, e); changed = true; }
    e.sx = q.x; e.sy = q.y; e.sz = q.z; e.vx = q.vx; e.vz = q.vz;
  }
  for (const id of runtime.projMap.keys()) if (!seen.has(id)) { runtime.projMap.delete(id); changed = true; }
  if (changed) runtime.projListeners.forEach((f) => f());
}
