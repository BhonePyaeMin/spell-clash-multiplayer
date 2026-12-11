import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { runtime } from '../runtime.js';
import { useGame, socket } from '../store.js';
import { heightAt, resolveCollisions, inWater, TREASURE, SPAWNS } from '../../../shared/world.js';
import { MOVE, ITEMS } from '../../../shared/rules.js';
import { sfx } from '../sfx.js';

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
function angLerp(a, b, t) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * t; }

export default function Controller() {
  const { gl, camera } = useThree();
  const sendT = useRef(0), rollT = useRef(0), rollDir = useRef({ x: 0, z: 1 }), jumpQueued = useRef(false), camPos = useRef(new THREE.Vector3()), inited = useRef(false);

  useEffect(() => {
    const el = gl.domElement; const R = runtime;
    const typing = (e) => ['INPUT', 'TEXTAREA'].includes(e.target?.tagName);
    const phase = () => useGame.getState().room?.phase;
    const canAct = () => phase() === 'combat' && !useGame.getState().room?.paused && !runtime.actors[R.me].dead;
    const attack = (kind, charge = 0) => {
      const a = R.actors[R.me]; if (!canAct()) return;
      const def = ITEMS[a.weapon]?.[kind]; if (!def) return;
      const nowMs = performance.now(); if (nowMs < R.nextLocalAtk) return;
      R.nextLocalAtk = nowMs + def.cd;
      const opp = R.actors[1 - R.me]; const dx = opp.x - a.x, dz = opp.z - a.z; const d = Math.hypot(dx, dz);
      a.ry = d < 14 && !opp.dead ? Math.atan2(dx, dz) : R.yaw; // soft lock-on
      socket.emit('attack', { kind, charge, ry: a.ry });
    };
    const kd = (e) => {
      if (typing(e)) return; const k = e.code;
      R.keys[k] = true;
      if (k === 'Space') { e.preventDefault(); jumpQueued.current = true; }
      if (k === 'KeyE') { if (!e.repeat) { if (useGame.getState().room && runtime.actors[R.me].weapon === 'bow' && canAct()) { R.charging = true; R.charge = performance.now(); } else attack('heavy'); } }
      if (k === 'KeyQ' && !e.repeat) doRoll();
      if (k === 'KeyF' && !e.repeat) { const a = R.actors[R.me]; if (Math.hypot(a.x - TREASURE.x, a.z - TREASURE.z) < 4) socket.emit('treasure'); }
      if (k === 'Escape') { /* pointer lock exits natively */ }
    };
    const ku = (e) => {
      R.keys[e.code] = false;
      if (e.code === 'KeyE' && R.charging) { const c = performance.now() - R.charge; R.charging = false; if (c > 250) { R.nextLocalAtk = 0; attack('heavy', c); } }
    };
    const mm = (e) => { if (document.pointerLockElement !== el) return; const s = useGame.getState().settings.sens * 0.0024; R.yaw -= e.movementX * s; R.pitch = Math.max(-0.5, Math.min(1.1, R.pitch + e.movementY * s)); };
    const md = (e) => {
      sfx.unlock();
      if (document.pointerLockElement !== el) { if (!useGame.getState().paused && !['choose', 'spell'].includes(phase() ?? '')) el.requestPointerLock?.(); return; }
      if (e.button === 0) attack('light'); if (e.button === 2) R.mouseR = true;
    };
    const mu = (e) => { if (e.button === 2) R.mouseR = false; };
    const plc = () => { R.locked = document.pointerLockElement === el; useGame.setState({ locked: R.locked }); if (!R.locked) { R.mouseR = false; R.charging = false; } };
    const blur = () => { R.keys = {}; R.mouseR = false; R.charging = false; };
    const ctx = (e) => e.preventDefault();
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); document.addEventListener('mousemove', mm);
    el.addEventListener('mousedown', md); window.addEventListener('mouseup', mu); document.addEventListener('pointerlockchange', plc); window.addEventListener('blur', blur); el.addEventListener('contextmenu', ctx);
    function doRoll() {
      const a = R.actors[R.me]; const now = performance.now();
      if (!a || a.dead || now < R.rollCd || rollT.current > 0 || useGame.getState().room?.phase === 'over' || ['choose', 'spell'].includes(phase())) return;
      const f = { x: Math.sin(R.yaw), z: Math.cos(R.yaw) }, r = { x: -Math.cos(R.yaw), z: Math.sin(R.yaw) };
      const ix = (R.keys.KeyD ? 1 : 0) - (R.keys.KeyA ? 1 : 0), iz = (R.keys.KeyW ? 1 : 0) - (R.keys.KeyS ? 1 : 0);
      let dx = f.x * iz + r.x * ix, dz = f.z * iz + r.z * ix; const l = Math.hypot(dx, dz);
      if (l < 0.1) { dx = Math.sin(a.ry); dz = Math.cos(a.ry); } else { dx /= l; dz /= l; }
      rollDir.current = { x: dx, z: dz }; rollT.current = MOVE.ROLL_TIME; R.rollCd = now + MOVE.ROLL_CD; a.rollT = now / 1000; a.ry = Math.atan2(dx, dz);
      socket.emit('dodge'); sfx.dodge();
    }
    return () => {
      window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); document.removeEventListener('mousemove', mm);
      el.removeEventListener('mousedown', md); window.removeEventListener('mouseup', mu); document.removeEventListener('pointerlockchange', plc); window.removeEventListener('blur', blur); el.removeEventListener('contextmenu', ctx);
    };
  }, [gl]);

  useFrame((state, dtRaw) => {
    const R = runtime; const dt = Math.min(dtRaw, 0.05); const me = R.me; const a = R.actors[me]; const opp = R.actors[1 - me];
    const store = useGame.getState(); const room = store.room;
    R.now = performance.now() / 1000;
    if (!inited.current) { inited.current = true; R.yaw = SPAWNS[me].ry; }
    if (R.teleport) { a.x = R.teleport.x; a.z = R.teleport.z ?? a.z; a.y = heightAt(a.x, a.z); R.teleport = null; R.vel = { x: 0, z: 0, y: 0 }; }

    // ---- remote smoothing ----
    for (let i = 0; i < 2; i++) {
      if (i === me) continue; const o = R.actors[i]; const px = o.x, pz = o.z;
      const k = 1 - Math.exp(-16 * dt); o.x += (o.tx - o.x) * k; o.y += (o.ty - o.y) * k; o.z += (o.tz - o.z) * k; o.ry = angLerp(o.ry, o.tr, k);
      o.speed = damp(o.speed, Math.hypot(o.x - px, o.z - pz) / Math.max(dt, 0.001), 10, dt);
    }
    // projectile extrapolation
    for (const p of R.projMap.values()) { if (p.sx !== undefined) { p.x += (p.sx - p.x) * 0.5 + p.vx * dt * 0.5; p.y += (p.sy - p.y) * 0.5; p.z += (p.sz - p.z) * 0.5 + p.vz * dt * 0.5; } }

    // ---- local player ----
    const over = room?.phase === 'over'; const paused = !!room?.paused;
    const fx = a.fx ?? []; a.dead = (store.hp[me] ?? 100) <= 0;
    const modal = ['choose', 'spell'].includes(room?.phase) && room?.target === me;
    if (a.dead || over) { rollT.current = 0; R.vel.x = damp(R.vel.x, 0, 8, dt); R.vel.z = damp(R.vel.z, 0, 8, dt); }
    const typingNow = document.activeElement?.tagName === 'INPUT';
    const K = (a.dead || over || paused || typingNow) ? {} : R.keys;
    const f = { x: Math.sin(R.yaw), z: Math.cos(R.yaw) }, r = { x: -Math.cos(R.yaw), z: Math.sin(R.yaw) };
    const ix = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0), iz = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0);
    let wx = f.x * iz + r.x * ix, wz = f.z * iz + r.z * ix; const wl = Math.hypot(wx, wz); if (wl > 0) { wx /= wl; wz /= wl; }
    const water = inWater(a.x, a.z);
    let speed = K.ShiftLeft || K.ShiftRight ? MOVE.SPRINT : K.ControlLeft ? MOVE.WALK : MOVE.RUN;
    const blocking = !!R.mouseR && !a.dead && !over && room?.phase !== 'choose' && room?.phase !== 'spell';
    if (blocking) speed *= 0.5; if (R.charging) speed *= 0.55; if (fx.includes('distract')) speed *= 0.55; if (water) speed *= 0.6;
    const rooted = fx.includes('root'); const slip = fx.includes('slip');
    if (rooted) speed = 0;
    const grounded = a.y <= heightAt(a.x, a.z) + 0.05 && R.vel.y <= 0;
    if (rollT.current > 0) {
      rollT.current -= dt; R.vel.x = rollDir.current.x * MOVE.ROLL; R.vel.z = rollDir.current.z * MOVE.ROLL; a.rolling = true;
      if (rollT.current <= 0) a.rolling = false;
    } else {
      const accel = slip ? 3.5 : grounded ? 45 : 12; const fric = slip ? 0.4 : 1;
      if (wl > 0) { R.vel.x = damp(R.vel.x, wx * speed, accel * 0.35 * fric, dt); R.vel.z = damp(R.vel.z, wz * speed, accel * 0.35 * fric, dt); }
      else { R.vel.x = damp(R.vel.x, 0, (slip ? 0.8 : 16), dt); R.vel.z = damp(R.vel.z, 0, (slip ? 0.8 : 16), dt); }
      a.rolling = false;
    }
    if (jumpQueued.current) { jumpQueued.current = false; if (grounded && !a.dead && !over && !rooted && !typingNow && rollT.current <= 0) { R.vel.y = 7.8; sfx.tick(); } }
    R.vel.y -= 22 * dt;
    // knockback impulse
    R.vel.x += R.kb.x; R.vel.z += R.kb.z; R.kb.x = 0; R.kb.z = 0;
    let nx = a.x + R.vel.x * dt, nz = a.z + R.vel.z * dt, ny = a.y + R.vel.y * dt;
    const res = resolveCollisions(nx, nz, 0.5); nx = res.x; nz = res.z;
    if (!opp.dead && opp.present) { const dx = nx - opp.x, dz = nz - opp.z, d = Math.hypot(dx, dz); if (d < 1.0 && d > 0.001) { nx = opp.x + (dx / d) * 1.0; nz = opp.z + (dz / d) * 1.0; } }
    const gh = heightAt(nx, nz);
    if (ny <= gh) { ny = a.y > gh && R.vel.y < 0 ? gh : damp(a.y, gh, 25, dt); if (ny < gh) ny = gh; R.vel.y = Math.max(0, R.vel.y); }
    const hs = Math.hypot(nx - a.x, nz - a.z) / Math.max(dt, 0.001);
    a.speed = damp(a.speed, hs, 12, dt); a.x = nx; a.z = nz; a.y = ny; a.grounded = ny <= gh + 0.08;
    a.blocking = blocking;
    // facing
    const combatAction = blocking || R.charging || R.now - a.atkT < 0.45;
    if (!a.dead && rollT.current <= 0) {
      if (combatAction) a.ry = angLerp(a.ry, (!opp.dead && opp.present && Math.hypot(opp.x - a.x, opp.z - a.z) < 14 && (blocking || R.charging)) ? Math.atan2(opp.x - a.x, opp.z - a.z) : R.yaw, Math.min(1, dt * 14));
      else if (wl > 0.1 && !slip) a.ry = angLerp(a.ry, Math.atan2(R.vel.x, R.vel.z), Math.min(1, dt * 12));
    }
    a.anim = a.rolling ? 'roll' : !a.grounded ? 'jump' : slip && hs > 1 ? 'slip' : hs > 8.5 ? 'run' : hs > 0.6 ? 'walk' : 'idle';

    // treasure prompt
    const near = Math.hypot(a.x - TREASURE.x, a.z - TREASURE.z) < 4 && !room?.treasureTaken;
    if (near !== store.nearTreasure) useGame.setState({ nearTreasure: near });

    // ---- network send ----
    sendT.current += dt;
    if (sendT.current > 0.05) { sendT.current = 0; socket.volatile.emit('input', { x: a.x, y: a.y, z: a.z, ry: a.ry, a: a.anim, b: blocking }); }

    // ---- camera ----
    R.shake = Math.max(0, R.shake - dt * 2.5);
    const dist = 6.2 - (R.charging ? 1.6 : 0); const cy = Math.cos(R.pitch), sy = Math.sin(R.pitch);
    const tx = a.x - f.x * dist * cy, tz = a.z - f.z * dist * cy; let ty = a.y + 2.4 + dist * sy;
    const gc = heightAt(tx, tz) + 0.8; if (ty < gc) ty = gc;
    const target = new THREE.Vector3(tx, ty, tz);
    if (!camPos.current.lengthSq()) camPos.current.copy(target);
    camPos.current.lerp(target, 1 - Math.exp(-14 * dt));
    camera.position.copy(camPos.current);
    if (R.shake > 0) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * R.shake * 0.5, (Math.random() - 0.5) * R.shake * 0.5, (Math.random() - 0.5) * R.shake * 0.5));
    camera.lookAt(a.x + f.x * 1.5, a.y + 1.7, a.z + f.z * 1.5);
    const fov = 62 + (R.charging ? -8 : 0) + Math.min(a.speed, 11) * 0.5; camera.fov = damp(camera.fov, fov, 6, dt); camera.updateProjectionMatrix();
  });
  return null;
}
