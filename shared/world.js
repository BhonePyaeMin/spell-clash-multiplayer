// Deterministic world definition shared by client (rendering/collision) and server (validation/projectiles).
export const WORLD_R = 62;
export const SPAWNS = [{ x: -7, z: 0, ry: Math.PI / 2 }, { x: 7, z: 0, ry: -Math.PI / 2 }];
export const TREASURE = { x: -47, z: 33 };
export const CASTLE = { x: 0, z: -44, hw: 15, hd: 12 };
export const VILLAGES = [{ x: 38, z: -18 }, { x: -40, z: -30 }];
export const TRAINING = { x: -30, z: -6 };
export const BRIDGES = [-12, 24];
export const WATER_Y = -0.35;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const noise = (x, z) => Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.13) + 0.5 * Math.sin(x * 0.27 + z * 0.21) + 0.25 * Math.cos(x * 0.5 - z * 0.43);

export const riverZ = (x) => 26 + 4 * Math.sin(x * 0.07);
const rectDist = (x, z, cx, cz, hw, hd) => Math.hypot(Math.max(0, Math.abs(x - cx) - hw), Math.max(0, Math.abs(z - cz) - hd));

function flatMask(x, z) {
  let m = smooth(14, 26, Math.hypot(x, z));
  m = Math.min(m, smooth(0, 10, rectDist(x, z, CASTLE.x, CASTLE.z, 20, 16)));
  for (const v of VILLAGES) m = Math.min(m, smooth(10, 22, Math.hypot(x - v.x, z - v.z)));
  m = Math.min(m, smooth(8, 18, Math.hypot(x - TRAINING.x, z - TRAINING.z)));
  m = Math.min(m, smooth(3, 9, Math.hypot(x - TREASURE.x, z - TREASURE.z)));
  return m;
}

export function heightAt(x, z) {
  const r = Math.hypot(x, z);
  const M = flatMask(x, z);
  const hills = 0.9 * (noise(x, z) + 1.6);
  const ridge = 24 + 9 * Math.abs(noise(x * 1.7 + 4, z * 1.7 - 2));
  let h = (hills + smooth(48, 90, r) * ridge) * M;
  const d = Math.abs(z - riverZ(x));
  const w = 1 - smooth(3, 6.5, d);
  if (w > 0 && r < 85) h = h * (1 - w) + -1.1 * w;
  for (const bx of BRIDGES) {
    const ax = Math.abs(x - bx);
    if (ax < 2.7) {
      const deck = 0.4 * (1 - smooth(5.5, 7.5, d)) * (1 - smooth(1.8, 2.7, ax));
      if (deck > h) h = deck;
    }
  }
  return h;
}
export const inWater = (x, z) => heightAt(x, z) < WATER_Y;

// ---- Colliders ----
export const circles = []; // {x,z,r,kind}
export const boxes = []; // {x0,z0,x1,z1,kind}
export const houses = []; // {x,z,w,d,ry}
export const trees = [];
export const rocks = [];
export const pillars = [];
export const dummies = [];

const R = rng(1337);
const rr = (a, b) => a + (b - a) * R();

// Arena pillars
for (let i = 0; i < 12; i++) {
  const a = (i / 12) * Math.PI * 2 + 0.26;
  const p = { x: Math.cos(a) * 16, z: Math.sin(a) * 16 };
  pillars.push(p); circles.push({ x: p.x, z: p.z, r: 0.9, kind: 'pillar' });
}
// Castle: outer walls with front gate, corner towers, keep
{
  const { x, z, hw, hd } = CASTLE; const t = 1;
  const wall = (x0, z0, x1, z1) => boxes.push({ x0, z0, x1, z1, kind: 'wall' });
  wall(x - hw, z - hd - t, x + hw, z - hd + t); // back
  wall(x - hw, z + hd - t, x - 3.5, z + hd + t); // front left
  wall(x + 3.5, z + hd - t, x + hw, z + hd + t); // front right
  wall(x - hw - t, z - hd, x - hw + t, z + hd); // left
  wall(x + hw - t, z - hd, x + hw + t, z + hd); // right
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) circles.push({ x: x + sx * hw, z: z + sz * hd, r: 2.6, kind: 'tower' });
  boxes.push({ x0: x - 4, z0: z - hd + 2, x1: x + 4, z1: z - hd + 10, kind: 'keep' });
}
// Villages
VILLAGES.forEach((v, vi) => {
  const n = vi === 0 ? 5 : 4;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + vi;
    const rad = i === 0 ? 0 : 8;
    const hx = v.x + Math.cos(a) * rad, hz = v.z + Math.sin(a) * rad;
    const w = 5, d = 4.4;
    houses.push({ x: hx, z: hz, w, d, ry: 0 });
    boxes.push({ x0: hx - w / 2, z0: hz - d / 2, x1: hx + w / 2, z1: hz + d / 2, kind: 'house' });
  }
});
// Training dummies
for (let i = 0; i < 4; i++) {
  const d = { x: TRAINING.x - 5 + i * 3.4, z: TRAINING.z - 4 };
  dummies.push(d); circles.push({ x: d.x, z: d.z, r: 0.7, kind: 'dummy' });
}
// Treasure rock ring (opening faces south-east)
for (let i = 0; i < 9; i++) {
  const a = 0.9 + (i / 9) * (Math.PI * 2 - 1.3);
  const rk = { x: TREASURE.x + Math.cos(a) * 4.2, z: TREASURE.z + Math.sin(a) * 4.2, s: rr(1.4, 2.2) };
  rocks.push(rk); circles.push({ x: rk.x, z: rk.z, r: rk.s * 0.85, kind: 'rock' });
}

const blocked = (x, z) => {
  if (Math.hypot(x, z) < 29) return true;
  if (Math.abs(z - riverZ(x)) < 8) return true;
  if (rectDist(x, z, CASTLE.x, CASTLE.z, 22, 18) < 1) return true;
  if (Math.hypot(x - TRAINING.x, z - TRAINING.z) < 12) return true;
  if (Math.hypot(x - TREASURE.x, z - TREASURE.z) < 7.5) return true;
  for (const v of VILLAGES) if (Math.hypot(x - v.x, z - v.z) < 15) return true;
  return false;
};
// Forest (west) + scattered trees
const addTree = (x, z) => { const s = rr(0.8, 1.5); trees.push({ x, z, s }); circles.push({ x, z, r: 0.55 * s, kind: 'tree' }); };
for (let n = 0, placed = 0; placed < 170 && n < 3000; n++) {
  const x = rr(-60, -24), z = rr(-22, 56);
  if (Math.hypot(x, z) > 58 || blocked(x, z)) continue;
  addTree(x, z); placed++;
}
for (let n = 0, placed = 0; placed < 70 && n < 3000; n++) {
  const x = rr(-58, 58), z = rr(-58, 58);
  if (Math.hypot(x, z) > 56 || blocked(x, z)) continue;
  addTree(x, z); placed++;
}
for (let n = 0, placed = 0; placed < 45 && n < 3000; n++) {
  const a = rr(0, Math.PI * 2), rad = rr(36, 61);
  const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
  if (blocked(x, z)) continue;
  const s = rr(1, 2.6); rocks.push({ x, z, s }); circles.push({ x, z, r: s * 0.85, kind: 'rock' }); placed++;
}

export function resolveCollisions(x, z, rad = 0.5) {
  for (let it = 0; it < 2; it++) {
    for (const c of circles) {
      const dx = x - c.x, dz = z - c.z; const m = c.r + rad; const d2 = dx * dx + dz * dz;
      if (d2 < m * m) { const d = Math.sqrt(d2) || 0.0001; x = c.x + (dx / d) * m; z = c.z + (dz / d) * m; }
    }
    for (const b of boxes) {
      const cx = Math.max(b.x0, Math.min(x, b.x1)), cz = Math.max(b.z0, Math.min(z, b.z1));
      const dx = x - cx, dz = z - cz; const d2 = dx * dx + dz * dz;
      if (d2 < rad * rad) {
        if (d2 < 1e-8) { // inside box: push out along shortest axis
          const l = x - b.x0, r = b.x1 - x, t = z - b.z0, bt = b.z1 - z; const m = Math.min(l, r, t, bt);
          if (m === l) x = b.x0 - rad; else if (m === r) x = b.x1 + rad; else if (m === t) z = b.z0 - rad; else z = b.z1 + rad;
        } else { const d = Math.sqrt(d2); x = cx + (dx / d) * rad; z = cz + (dz / d) * rad; }
      }
    }
  }
  const r = Math.hypot(x, z);
  if (r > WORLD_R) { x *= WORLD_R / r; z *= WORLD_R / r; }
  return { x, z };
}

// Point test for projectiles (solid things taller than the projectile height)
export function hitsSolid(x, y, z, rad = 0.2) {
  for (const c of circles) { if (c.kind === 'dummy' && y > 2.2) continue; const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < (c.r + rad) ** 2) return true; }
  for (const b of boxes) if (x > b.x0 - rad && x < b.x1 + rad && z > b.z0 - rad && z < b.z1 + rad && y < 6) return true;
  return false;
}
