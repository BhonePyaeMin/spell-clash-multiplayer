import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const M = (color, extra = {}) => <meshStandardMaterial color={color} roughness={0.6} metalness={0.1} {...extra} />;

function gridTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 192; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 192);
  g.fillStyle = '#0f9d58'; g.fillRect(0, 0, 256, 30);
  g.fillStyle = '#fff'; g.font = 'bold 20px sans-serif'; g.fillText('Spell Sheet  ▦', 8, 22);
  g.strokeStyle = '#9aa'; g.lineWidth = 1;
  for (let x = 0; x <= 256; x += 51) { g.beginPath(); g.moveTo(x, 30); g.lineTo(x, 192); g.stroke(); }
  for (let y = 30; y <= 192; y += 27) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  g.fillStyle = '#c00'; g.font = 'bold 16px monospace'; g.fillText('#REF!', 60, 100); g.fillText('#N/A', 165, 155); g.fillStyle = '#222'; g.fillText('=SUM(🗡)', 6, 58);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function paperTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 160; const g = c.getContext('2d');
  g.fillStyle = '#fdfdf6'; g.fillRect(0, 0, 128, 160); g.strokeStyle = '#7ab'; g.lineWidth = 1;
  for (let y = 20; y < 160; y += 14) { g.beginPath(); g.moveTo(8, y); g.lineTo(120, y); g.stroke(); }
  g.fillStyle = '#c33'; g.fillRect(14, 0, 2, 160);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let _grid, _paper;
const gridTex = () => (_grid ??= gridTexture());
const paperTex = () => (_paper ??= paperTexture());

function Sword() {
  return (
    <group>
      <mesh position={[0, 0.75, 0]} castShadow><boxGeometry args={[0.13, 1.25, 0.035]} />{M('#d9e2ee', { metalness: 0.9, roughness: 0.2 })}</mesh>
      <mesh position={[0, 1.4, 0]} castShadow><coneGeometry args={[0.065, 0.2, 4]} />{M('#d9e2ee', { metalness: 0.9, roughness: 0.2 })}</mesh>
      <mesh position={[0, 0.12, 0]}><boxGeometry args={[0.5, 0.08, 0.1]} />{M('#d4a017', { metalness: 0.8 })}</mesh>
      <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[0.045, 0.045, 0.3, 8]} />{M('#4a2c12')}</mesh>
      <mesh position={[0, -0.28, 0]}><sphereGeometry args={[0.07, 8, 8]} />{M('#d4a017', { metalness: 0.8 })}</mesh>
    </group>
  );
}
function Saw() {
  const r = useRef();
  useFrame((_, dt) => { if (r.current) r.current.rotation.z += dt * 18; });
  return (
    <group position={[0, 0.35, 0]}>
      <mesh position={[0, -0.25, 0]}><boxGeometry args={[0.2, 0.35, 0.22]} />{M('#f57c00')}</mesh>
      <group ref={r} rotation={[0, Math.PI / 2, 0]} position={[0, 0.2, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.5, 0.5, 0.03, 20]} />{M('#b0bec5', { metalness: 0.9, roughness: 0.25 })}</mesh>
        {Array.from({ length: 14 }).map((_, i) => { const a = (i / 14) * Math.PI * 2; return <mesh key={i} position={[Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0]} rotation={[0, 0, a - Math.PI / 2]}><coneGeometry args={[0.06, 0.12, 3]} />{M('#78909c', { metalness: 0.9 })}</mesh>; })}
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.08, 0.08, 0.06, 8]} />{M('#333')}</mesh>
      </group>
    </group>
  );
}
function Sauce() {
  return (
    <group position={[0, 0.3, 0]}>
      <mesh castShadow><cylinderGeometry args={[0.15, 0.17, 0.55, 12]} />{M('#d32f2f', { roughness: 0.3 })}</mesh>
      <mesh position={[0, 0.36, 0]}><cylinderGeometry args={[0.07, 0.15, 0.2, 12]} />{M('#d32f2f', { roughness: 0.3 })}</mesh>
      <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.06, 0.06, 0.1, 10]} />{M('#fff')}</mesh>
      <mesh position={[0, 0.02, 0.155]}><boxGeometry args={[0.2, 0.22, 0.01]} />{M('#ffeb3b')}</mesh>
    </group>
  );
}
export function ShieldModel({ color = '#3b6ea5' }) {
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.55, 0.45, 0.1, 6]} />{M(color, { metalness: 0.4 })}</mesh>
      <mesh position={[0, 0, 0.07]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.46, 0.46, 0.04, 6]} />{M('#e8e8e8', { metalness: 0.8, roughness: 0.3 })}</mesh>
      <mesh position={[0, 0, 0.14]}><sphereGeometry args={[0.14, 12, 8]} />{M('#d4a017', { metalness: 0.8 })}</mesh>
      <mesh position={[0, 0, 0.09]}><boxGeometry args={[0.1, 0.8, 0.03]} />{M('#d4a017', { metalness: 0.8 })}</mesh>
      <mesh position={[0, 0, 0.09]}><boxGeometry args={[0.8, 0.1, 0.03]} />{M('#d4a017', { metalness: 0.8 })}</mesh>
    </group>
  );
}
export function SheepModel({ scale = 1 }) {
  const r = useRef();
  useFrame(({ clock }) => { if (r.current) r.current.position.y = Math.abs(Math.sin(clock.elapsedTime * 6)) * 0.05; });
  return (
    <group ref={r} scale={scale}>
      <mesh position={[0, 0.35, 0]} castShadow><sphereGeometry args={[0.38, 12, 10]} />{M('#f6f6f0', { roughness: 1 })}</mesh>
      {[[-0.22, 0.45, 0.05], [0.22, 0.45, 0.05], [0, 0.6, -0.1], [-0.2, 0.3, -0.2], [0.2, 0.3, -0.2]].map((p, i) => <mesh key={i} position={p}><sphereGeometry args={[0.2, 8, 8]} />{M('#f6f6f0', { roughness: 1 })}</mesh>)}
      <mesh position={[0, 0.42, 0.42]}><sphereGeometry args={[0.16, 10, 8]} />{M('#33302e')}</mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.17, 0.5, 0.45]}><sphereGeometry args={[0.04, 6, 6]} />{M('#fff')}</mesh>)}
      {[-1, 1].map((s) => <mesh key={'e' + s} position={[s * 0.2, 0.52, 0.38]} rotation={[0, 0, s * 0.9]}><capsuleGeometry args={[0.04, 0.1, 4, 6]} />{M('#33302e')}</mesh>)}
      {[[-0.15, 0.1], [0.15, 0.1], [-0.15, -0.15], [0.15, -0.15]].map((p, i) => <mesh key={i} position={[p[0], 0.08, p[1]]}><cylinderGeometry args={[0.04, 0.04, 0.2, 6]} />{M('#33302e')}</mesh>)}
    </group>
  );
}
export function SheetModel() {
  return <mesh position={[0, 0.35, 0]} castShadow><boxGeometry args={[0.55, 0.72, 0.012]} /><meshStandardMaterial map={paperTex()} side={THREE.DoubleSide} roughness={1} /></mesh>;
}
export function GSheetModel() {
  return (
    <group position={[0, 0.5, 0]}>
      <mesh castShadow><boxGeometry args={[1.5, 1.1, 0.04]} /><meshStandardMaterial map={gridTex()} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0, -0.03]}><boxGeometry args={[1.56, 1.16, 0.02]} />{M('#0f9d58')}</mesh>
    </group>
  );
}
function Bow() {
  const arc = useMemo(() => new THREE.TorusGeometry(0.6, 0.035, 8, 24, Math.PI), []);
  return (
    <group position={[0, 0.2, 0]} rotation={[0, 0, 0]}>
      <mesh geometry={arc} rotation={[0, 0, -Math.PI / 2]} castShadow>{M('#6d3d14')}</mesh>
      <mesh position={[0.0, 0, 0]}><boxGeometry args={[0.012, 1.2, 0.012]} />{M('#eee')}</mesh>
      <mesh position={[-0.0, 0, 0]}><cylinderGeometry args={[0.05, 0.05, 0.16, 8]} />{M('#3a2410')}</mesh>
    </group>
  );
}
function Bowl() {
  return (
    <group position={[0, 0.2, 0]}>
      <mesh castShadow rotation={[Math.PI, 0, 0]}><sphereGeometry args={[0.32, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#e8f1fb" side={THREE.DoubleSide} roughness={0.3} /></mesh>
      <mesh position={[0, -0.01, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.32, 0.02, 6, 20]} />{M('#4a7bd0')}</mesh>
    </group>
  );
}
function Boas() {
  const segs = useRef([]);
  useFrame(({ clock }) => { segs.current.forEach((m, i) => { if (m) { m.position.x = Math.sin(clock.elapsedTime * 7 + i * 0.7) * 0.18; } }); });
  return (
    <group position={[0, 0.0, 0]}>
      {Array.from({ length: 9 }).map((_, i) => (
        <mesh key={i} ref={(el) => (segs.current[i] = el)} position={[0, 0.1 + i * 0.12, 0]} castShadow>
          <sphereGeometry args={[0.13 - i * 0.004, 8, 8]} />{M(i % 2 ? '#ff5fa2' : '#ff9acb', { roughness: 1 })}
        </mesh>
      ))}
      <mesh position={[0, 1.22, 0.02]}><sphereGeometry args={[0.15, 10, 8]} />{M('#2e7d32')}</mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.07, 1.27, 0.14]}><sphereGeometry args={[0.035, 6, 6]} />{M('#ffeb3b', { emissive: '#ffeb3b' })}</mesh>)}
      <mesh position={[0, 1.2, 0.17]}><boxGeometry args={[0.02, 0.01, 0.1]} />{M('#d32f2f')}</mesh>
    </group>
  );
}
function Noodle() {
  const segs = useRef([]);
  useFrame(({ clock }) => { segs.current.forEach((m, i) => { if (m) m.rotation.z = Math.sin(clock.elapsedTime * 3 + i) * 0.1 - i * 0.07; }); });
  return (
    <group position={[0, 0.2, 0]}>
      {Array.from({ length: 6 }).map((_, i) => (
        <group key={i} ref={(el) => (segs.current[i] = el)} position={[i * 0.04, i * 0.16, 0]}>
          <mesh position={[0, 0.08, 0]}><cylinderGeometry args={[0.035, 0.035, 0.18, 6]} />{M('#e7cf8a', { roughness: 1 })}</mesh>
        </group>
      ))}
    </group>
  );
}

export const ItemModel = React.memo(function ItemModel({ id, color }) {
  switch (id) {
    case 'sword': return <Sword />;
    case 'saw': return <Saw />;
    case 'sauce': return <Sauce />;
    case 'shield': return <ShieldModel color={color} />;
    case 'sheep': return <group position={[0, 0.05, 0.2]}><SheepModel scale={0.9} /></group>;
    case 'sheet': return <SheetModel />;
    case 'gsheet': return <GSheetModel />;
    case 'bow': return <Bow />;
    case 'bowl': return <Bowl />;
    case 'boas': return <Boas />;
    case 'noodle': return <Noodle />;
    default: return null;
  }
});

// Projectile models (origin = center)
export const ProjModel = React.memo(function ProjModel({ k }) {
  const r = useRef();
  useFrame((_, dt) => { if (r.current && ['bottle', 'bowl', 'sheet'].includes(k)) r.current.rotation.x += dt * 14; });
  switch (k) {
    case 'arrow': return <group rotation={[Math.PI / 2, 0, 0]}><mesh><cylinderGeometry args={[0.02, 0.02, 0.9, 6]} />{M('#8d6e63')}</mesh><mesh position={[0, 0.5, 0]}><coneGeometry args={[0.05, 0.14, 6]} />{M('#cfd8dc', { metalness: 0.8 })}</mesh><mesh position={[0, -0.42, 0]}><boxGeometry args={[0.14, 0.12, 0.01]} />{M('#e53935')}</mesh></group>;
    case 'bottle': return <group ref={r}><group scale={0.8}><Sauce /></group></group>;
    case 'bowl': return <group ref={r}><Bowl /></group>;
    case 'sheet': return <group ref={r}><SheetModel /></group>;
    case 'gsheet': return <group><GSheetModel /></group>;
    case 'sheep': return <group scale={1.1}><SheepModel /></group>;
    case 'snake': return <group rotation={[Math.PI / 2, 0, 0]} scale={0.8}><Boas /></group>;
    default: return <mesh><sphereGeometry args={[0.2]} /><meshBasicMaterial color="#fff" /></mesh>;
  }
});
