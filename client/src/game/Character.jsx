import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { runtime } from '../runtime.js';
import { COLORS } from '../../../shared/rules.js';
import { ItemModel, SheepModel } from './Items.jsx';
import { useGame } from '../store.js';

const SKIN = '#f1c9a0';
const easeOut = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
const lerp = (a, b, t) => a + (b - a) * t;

function Helm({ style, color }) {
  if (style === 1) return (
    <group>
      <mesh position={[0, 0.06, 0]} castShadow><sphereGeometry args={[0.31, 12, 8, 0, Math.PI * 2, 0, Math.PI / 1.8]} /><meshStandardMaterial color="#8d949c" metalness={0.8} roughness={0.35} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.3, 0.2, 0]} rotation={[0, 0, -s * 0.7]}><coneGeometry args={[0.07, 0.4, 8]} /><meshStandardMaterial color="#f5ecd6" /></mesh>)}
    </group>
  );
  if (style === 2) return (
    <group>
      <mesh position={[0, 0.2, 0]} rotation={[0, 0, 0]}><cylinderGeometry args={[0.52, 0.52, 0.04, 16]} /><meshStandardMaterial color={color} /></mesh>
      <mesh position={[0.03, 0.55, 0]} rotation={[0, 0, -0.2]} castShadow><coneGeometry args={[0.3, 0.8, 12]} /><meshStandardMaterial color={color} /></mesh>
      <mesh position={[0.08, 0.28, 0.0]}><torusGeometry args={[0.3, 0.04, 6, 16]} /><meshStandardMaterial color="#ffd54f" /></mesh>
    </group>
  );
  return (
    <group>
      <mesh position={[0, 0.06, 0]} castShadow><sphereGeometry args={[0.32, 12, 8, 0, Math.PI * 2, 0, Math.PI / 1.7]} /><meshStandardMaterial color="#b0b8c2" metalness={0.8} roughness={0.3} /></mesh>
      <mesh position={[0, 0.3, 0]}><boxGeometry args={[0.06, 0.26, 0.5]} /><meshStandardMaterial color={color} /></mesh>
    </group>
  );
}

export default function Character({ slot }) {
  const colorIdx = useGame((s) => s.room?.players[slot]?.color ?? slot);
  const style = useGame((s) => s.room?.players[slot]?.style ?? 0);
  const name = useGame((s) => s.room?.players[slot]?.name ?? '');
  const weapon = useGame((s) => s.room?.players[slot]?.weapon ?? 'fists');
  const color = COLORS[colorIdx] ?? '#888';
  const root = useRef(), body = useRef(), head = useRef(), lArm = useRef(), rArm = useRef(), lLeg = useRef(), rLeg = useRef(), itemRef = useRef(), shieldRef = useRef(), hpRef = useRef(), flash = useRef(), orbit = useRef(), rootFx = useRef(), ring = useRef();
  const phase = useRef(0);
  const matBody = useMemo(() => new THREE.MeshStandardMaterial({ color, roughness: 0.7 }), [color]);
  const isShield = weapon === 'shield';
  const prevWeapon = useRef(weapon);
  const popT = useRef(-9);
  if (prevWeapon.current !== weapon) { prevWeapon.current = weapon; popT.current = performance.now() / 1000; }

  useFrame((_, dtRaw) => {
    const a = runtime.actors[slot]; const g = root.current; if (!g || !a) return;
    const dt = Math.min(dtRaw, 0.05); const now = performance.now() / 1000; const t = now;
    g.visible = a.present || slot === runtime.me;
    g.position.set(a.x, a.y, a.z); g.rotation.y = a.ry;
    const sp = a.speed; const moving = a.grounded && sp > 0.6;
    phase.current += dt * (2 + sp * 1.25);
    const amp = Math.min(sp / 6, 1) * 0.9;
    let lax = moving ? -Math.sin(phase.current) * amp : Math.sin(t * 1.6) * 0.04;
    let rax = -lax; let rz = 0, lz = 0, lLx = moving ? Math.sin(phase.current) * amp : 0, rLx = -lLx;
    let bodyX = moving ? Math.min(sp / 11, 0.35) : 0, bodyY = 0, bodyZ = 0, yOff = moving ? Math.abs(Math.sin(phase.current)) * 0.06 : Math.sin(t * 1.6) * 0.012;
    let rotX = 0, rotY = 0;
    const def = a.weapon;
    // item hold pose (right hand)
    let itemRotX = -0.1, shieldRot = 0;
    // attack pose
    const since = now - a.atkT; const heavy = a.atkKind === 'heavy';
    const dur = heavy ? 0.65 : 0.38;
    const ranged = ['bow', 'sauce', 'bowl', 'boas'].includes(def) || (heavy && ['sheep', 'sheet', 'gsheet'].includes(def));
    const attacking = since >= 0 && since < dur;
    if (!a.dead) {
      if (slot === runtime.me && runtime.charging && def === 'bow') {
        const c = Math.min((performance.now() - runtime.charge) / 1250, 1);
        rax = -1.45; lax = -1.55; rz = 0.1; itemRotX = Math.PI / 2 - 0.1; bodyY = -0.35; rotY = 0; yOff -= c * 0.03;
      } else if (attacking) {
        const p = since / dur;
        if (def === 'saw' && heavy) { rotY = p * Math.PI * 2; rax = -1.4; lax = -1.4; }
        else if (ranged) { const th = easeOut(p * 1.6); rax = lerp(-2.6, -0.5, th); bodyX = 0.1; if (def === 'bow') { rax = -1.5; lax = -1.5; itemRotX = Math.PI / 2 - 0.1; bodyY = -0.35; } }
        else if (heavy) { rax = p < 0.45 ? lerp(0, -3.0, p / 0.45) : lerp(-3.0, 0.7, easeOut((p - 0.45) / 0.55)); bodyX = p < 0.45 ? -0.2 : 0.4; }
        else { const side = a.atkCombo === 2 ? -1 : 1; rax = lerp(-2.3, 0.5, easeOut(p * 1.3)); rz = side * lerp(0.5, -0.2, p); rotY = side * lerp(0.5, -0.5, easeOut(p)); bodyX = 0.15; }
        if (def === 'shield') { shieldRot = 1; lax = lerp(-1.2, -1.7, p); }
      }
      if (a.blocking && !attacking) { lax = -1.25; rax = -1.0; lz = 0.1; bodyX = 0.1; yOff -= 0.12; if (!isShield) rz = -0.3; }
      if (!a.grounded && !a.rolling) { lax = -2.4; rax = -2.4; lLx = -0.6; rLx = 0.4; bodyX = -0.05; }
      if (now - a.hitT < 0.28) { const k = 1 - (now - a.hitT) / 0.28; bodyX = -0.5 * k; yOff -= 0.05 * k; lax = rax = -0.8 * k; }
    }
    // roll
    let rollRot = 0;
    if (a.rolling) { const rp = (now - a.rollT) / 0.45; rollRot = Math.min(rp, 1) * Math.PI * 2; if (slot === runtime.me) rollRot = ((now - a.rollT) / 0.45) * Math.PI * 2; yOff += 0.5 - Math.abs(Math.sin(Math.min(rp, 1) * Math.PI)) * 0.0; }
    // death / victory
    let deathTilt = 0;
    if (a.dead) { const dp = Math.min((now - Math.max(a.hitT, 0)) / 0.9, 1); deathTilt = -easeOut(dp) * 1.5; yOff -= easeOut(dp) * 0.1; lax = rax = -2.5 * (1 - dp) ; lLx = rLx = 0; }
    if (a.win) { yOff += Math.abs(Math.sin(t * 5)) * 0.35; lax = rax = -3.0 + Math.sin(t * 10) * 0.3; lz = 0.4; rz = -0.4; }

    const gx = body.current; gx.position.y = 1.3 + yOff;
    gx.rotation.set(rollRot ? rollRot : bodyX + deathTilt, rotY + bodyY, bodyZ);
    lArm.current.rotation.set(lax, 0, 0.12 + lz); rArm.current.rotation.set(rax, 0, -0.12 + rz);
    lLeg.current.rotation.x = lLx; rLeg.current.rotation.x = rLx;
    head.current.rotation.x = a.dead ? 0.6 : 0;
    if (itemRef.current) { itemRef.current.rotation.x = itemRotX; const pt = now - popT.current; const s = pt < 0.7 ? 1 + Math.sin(pt / 0.7 * Math.PI) * 0.9 : 1; itemRef.current.scale.setScalar(s); itemRef.current.rotation.z = pt < 0.7 ? pt * 12 * (1 - pt / 0.7) : 0; }
    if (shieldRef.current) shieldRef.current.rotation.set(0, shieldRot ? lerp(0, 0, 0) : 0, 0);
    // flash on hit
    const fl = Math.max(0, 1 - (now - a.hitT) / 0.18); matBody.emissive.setRGB(fl * 0.9, fl * 0.1, fl * 0.05);
    if (a.iv) matBody.opacity = 0.45, matBody.transparent = true; else matBody.opacity = 1, matBody.transparent = false;
    // effects
    if (orbit.current) { orbit.current.visible = a.fx.includes('distract'); orbit.current.rotation.y = t * 3; }
    if (rootFx.current) { rootFx.current.visible = a.fx.includes('root'); rootFx.current.rotation.y = t * 2; }
    if (ring.current) { ring.current.rotation.z = t; }
    if (hpRef.current) hpRef.current.style.width = `${Math.max(0, a.hp)}%`;
  });

  return (
    <group ref={root}>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}><ringGeometry args={[0.75, 0.9, 24]} /><meshBasicMaterial color={color} transparent opacity={0.7} /></mesh>
      <group ref={body}>
        <group position={[0, -0.4, 0]}>
          {/* torso */}
          <mesh position={[0, 0.5, 0]} castShadow material={matBody}><boxGeometry args={[0.7, 0.85, 0.4]} /></mesh>
          <mesh position={[0, 0.12, 0]}><boxGeometry args={[0.74, 0.12, 0.44]} /><meshStandardMaterial color="#4a3320" /></mesh>
          <mesh position={[0, 0.48, -0.24]} castShadow rotation={[0.12, 0, 0]}><boxGeometry args={[0.6, 0.9, 0.04]} /><meshStandardMaterial color={color} side={THREE.DoubleSide} /></mesh>
          {/* head */}
          <group ref={head} position={[0, 1.13, 0]}>
            <mesh castShadow><sphereGeometry args={[0.27, 14, 12]} /><meshStandardMaterial color={SKIN} /></mesh>
            {[-1, 1].map((s) => <mesh key={s} position={[s * 0.1, 0.03, 0.24]}><sphereGeometry args={[0.04, 6, 6]} /><meshBasicMaterial color="#222" /></mesh>)}
            <Helm style={style} color={color} />
          </group>
          {/* arms */}
          <group ref={lArm} position={[-0.48, 0.85, 0]}>
            <mesh position={[0, -0.35, 0]} castShadow material={matBody}><boxGeometry args={[0.2, 0.7, 0.22]} /></mesh>
            <mesh position={[0, -0.75, 0]}><sphereGeometry args={[0.13, 8, 8]} /><meshStandardMaterial color={SKIN} /></mesh>
            {isShield && <group ref={shieldRef} position={[-0.1, -0.5, 0.25]} rotation={[0, Math.PI / 2, 0]}><ItemModel id="shield" color={color} /></group>}
          </group>
          <group ref={rArm} position={[0.48, 0.85, 0]}>
            <mesh position={[0, -0.35, 0]} castShadow material={matBody}><boxGeometry args={[0.2, 0.7, 0.22]} /></mesh>
            <mesh position={[0, -0.75, 0]}><sphereGeometry args={[0.13, 8, 8]} /><meshStandardMaterial color={SKIN} /></mesh>
            <group ref={itemRef} position={[0, -0.75, 0.15]} rotation={[-0.1, 0, 0]}>
              {!isShield && weapon !== 'fists' && <ItemModel id={weapon} color={color} />}
            </group>
          </group>
        </group>
      </group>
      {/* legs */}
      <group ref={lLeg} position={[-0.2, 0.9, 0]}><mesh position={[0, -0.42, 0]} castShadow><boxGeometry args={[0.28, 0.85, 0.3]} /><meshStandardMaterial color="#3d3a4a" /></mesh><mesh position={[0, -0.85, 0.05]}><boxGeometry args={[0.3, 0.14, 0.4]} /><meshStandardMaterial color="#2a1c10" /></mesh></group>
      <group ref={rLeg} position={[0.2, 0.9, 0]}><mesh position={[0, -0.42, 0]} castShadow><boxGeometry args={[0.28, 0.85, 0.3]} /><meshStandardMaterial color="#3d3a4a" /></mesh><mesh position={[0, -0.85, 0.05]}><boxGeometry args={[0.3, 0.14, 0.4]} /><meshStandardMaterial color="#2a1c10" /></mesh></group>
      {/* status effects */}
      <group ref={orbit} visible={false}>{[0, 1, 2].map((i) => <group key={i} position={[Math.cos((i * Math.PI * 2) / 3) * 1.4, 0, Math.sin((i * Math.PI * 2) / 3) * 1.4]}><SheepModel scale={0.55} /></group>)}</group>
      <group ref={rootFx} visible={false}>{[0, 1].map((i) => <mesh key={i} position={[0, 0.25 + i * 0.3, 0]} rotation={[Math.PI / 2, 0, i]}><torusGeometry args={[0.45, 0.08, 6, 14]} /><meshStandardMaterial color={i ? '#ff5fa2' : '#2e7d32'} /></mesh>)}</group>
      <Html position={[0, 3.35, 0]} center distanceFactor={26} style={{ pointerEvents: 'none' }} zIndexRange={[5, 0]}>
        <div className="nametag" style={{ borderColor: color }}>
          <span style={{ color }}>●</span> {name}
          <div className="mini-hp"><div ref={hpRef} style={{ width: '100%', background: color }} /></div>
        </div>
      </Html>
    </group>
  );
}
