import React, { useMemo, useRef, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sky } from '@react-three/drei';
import * as THREE from 'three';
import {
  heightAt, trees, rocks, houses, boxes, circles, pillars, dummies, CASTLE, TREASURE, TRAINING, BRIDGES, riverZ, WATER_Y, VILLAGES, SPAWNS,
} from '../../../shared/world.js';
import { runtime } from '../runtime.js';
import { ItemModel } from './Items.jsx';

const SIZE = 260, SEG = 200;
function Terrain() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position; const col = new Float32Array(pos.count * 3); const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i); const h = heightAt(x, z); pos.setY(i, h);
      const e = 0.8; const slope = Math.hypot(heightAt(x + e, z) - heightAt(x - e, z), heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
      const n = (Math.sin(x * 0.7) * Math.cos(z * 0.9) + 1) * 0.04;
      if (h < -0.2) c.set('#c9b27c');
      else if (h > 22) c.set('#f1f4f8');
      else if (slope > 0.9 || h > 14) c.set('#7a766f');
      else if (slope > 0.45) c.set('#6d7a52');
      else c.setHSL(0.27 + n, 0.42, 0.34 + n);
      if (h > 12 && h <= 22 && slope <= 0.9) c.lerp(new THREE.Color('#7a766f'), (h - 12) / 10);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  }, []);
  return <mesh geometry={geo} receiveShadow><meshStandardMaterial vertexColors roughness={0.95} /></mesh>;
}

function Water() {
  const m = useRef();
  useFrame(({ clock }) => { if (m.current) { m.current.opacity = 0.78 + Math.sin(clock.elapsedTime * 1.5) * 0.04; } });
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, WATER_Y, 0]}><planeGeometry args={[SIZE, SIZE]} /><meshStandardMaterial ref={m} color="#2d86c4" transparent opacity={0.8} roughness={0.15} metalness={0.3} /></mesh>;
}

function Inst({ items, geo, mat, y = 0, scale = (s) => s, cast = true, rot = false }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const d = new THREE.Object3D();
    items.forEach((it, i) => {
      const s = scale(it.s ?? 1); d.position.set(it.x, heightAt(it.x, it.z) + y * s, it.z); d.scale.setScalar(s); d.rotation.set(rot ? (i % 3) * 0.5 : 0, i * 1.7, 0); d.updateMatrix(); ref.current.setMatrixAt(i, d.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  }, [items, y, scale, rot]);
  return <instancedMesh ref={ref} args={[geo, mat, items.length]} castShadow={cast} receiveShadow />;
}

function Forest() {
  const trunk = useMemo(() => new THREE.CylinderGeometry(0.2, 0.3, 2.4, 6), []);
  const leaf1 = useMemo(() => new THREE.ConeGeometry(1.6, 3, 7), []);
  const leaf2 = useMemo(() => new THREE.ConeGeometry(1.2, 2.4, 7), []);
  const mT = useMemo(() => new THREE.MeshStandardMaterial({ color: '#5b3a1e', roughness: 1 }), []);
  const mL = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2f6b35', roughness: 0.9, flatShading: true }), []);
  const mL2 = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3b8541', roughness: 0.9, flatShading: true }), []);
  return (<>
    <Inst items={trees} geo={trunk} mat={mT} y={1.2} />
    <Inst items={trees} geo={leaf1} mat={mL} y={3.4} />
    <Inst items={trees} geo={leaf2} mat={mL2} y={5.1} />
  </>);
}
function Rocks() {
  const geo = useMemo(() => new THREE.DodecahedronGeometry(1, 0), []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#8a8a86', roughness: 1, flatShading: true }), []);
  return <Inst items={rocks} geo={geo} mat={mat} y={0.4} scale={(s) => s * 0.95} rot />;
}

const stone = '#9a9690', dark = '#6f6b66';
function Torch({ position, light = true }) {
  const f = useRef(); const l = useRef();
  useFrame(({ clock }) => { const t = clock.elapsedTime; if (f.current) f.current.scale.y = 1 + Math.sin(t * 12 + position[0]) * 0.2; if (l.current) l.current.intensity = 6 + Math.sin(t * 9 + position[2]) * 1.5; });
  return (
    <group position={position}>
      <mesh><cylinderGeometry args={[0.07, 0.1, 0.8, 6]} /><meshStandardMaterial color="#4a2c12" /></mesh>
      <mesh ref={f} position={[0, 0.55, 0]}><coneGeometry args={[0.16, 0.45, 6]} /><meshBasicMaterial color="#ffb347" /></mesh>
      {light && <pointLight ref={l} position={[0, 0.8, 0]} color="#ff9a3c" intensity={6} distance={14} decay={2} />}
    </group>
  );
}

function ArenaTexture() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
    g.fillStyle = '#8f8a82'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${60 + Math.random() * 60},${60 + Math.random() * 60},${55 + Math.random() * 50},0.18)`; g.fillRect(Math.random() * 512, Math.random() * 512, 6 + Math.random() * 20, 6 + Math.random() * 20); }
    g.strokeStyle = '#5a5650'; g.lineWidth = 3;
    for (const r of [60, 120, 180, 240]) { g.beginPath(); g.arc(256, 256, r, 0, Math.PI * 2); g.stroke(); }
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; g.beginPath(); g.moveTo(256 + Math.cos(a) * 60, 256 + Math.sin(a) * 60); g.lineTo(256 + Math.cos(a) * 240, 256 + Math.sin(a) * 240); g.stroke(); }
    g.fillStyle = '#c9a227'; g.beginPath(); g.arc(256, 256, 22, 0, Math.PI * 2); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, []);
  return <meshStandardMaterial map={tex} roughness={0.9} />;
}

function Arena() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]} receiveShadow><circleGeometry args={[14.5, 48]} /><ArenaTexture /></mesh>
      {pillars.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]}>
          <mesh position={[0, 3, 0]} castShadow receiveShadow><cylinderGeometry args={[0.65, 0.8, 6, 10]} /><meshStandardMaterial color={stone} roughness={0.9} /></mesh>
          <mesh position={[0, 6.15, 0]} castShadow><boxGeometry args={[1.8, 0.3, 1.8]} /><meshStandardMaterial color={dark} /></mesh>
          {i % 3 === 0 && <Torch position={[Math.cos(Math.atan2(p.z, p.x)) * -1.1, 3.4, Math.sin(Math.atan2(p.z, p.x)) * -1.1]} light={i % 6 === 0} />}
        </group>
      ))}
      {SPAWNS.map((s, i) => <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[s.x, 0.07, s.z]}><ringGeometry args={[1, 1.4, 24]} /><meshBasicMaterial color={['#e53935', '#1e88e5'][i]} transparent opacity={0.6} /></mesh>)}
    </group>
  );
}

function Castle() {
  const { x, z, hw, hd } = CASTLE;
  const walls = boxes.filter((b) => b.kind === 'wall'); const keep = boxes.find((b) => b.kind === 'keep');
  const towers = circles.filter((c) => c.kind === 'tower');
  const merlons = useMemo(() => {
    const out = [];
    for (const b of walls) { const w = b.x1 - b.x0, d = b.z1 - b.z0; const along = w > d; const len = along ? w : d; const n = Math.floor(len / 1.8); for (let i = 0; i <= n; i++) { const f = i / n; out.push({ x: along ? b.x0 + f * w : (b.x0 + b.x1) / 2, z: along ? (b.z0 + b.z1) / 2 : b.z0 + f * d, s: 1 }); } }
    return out;
  }, []);
  const mg = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const mm = useMemo(() => new THREE.MeshStandardMaterial({ color: stone, roughness: 0.9 }), []);
  const ref = useRef();
  useLayoutEffect(() => { const d = new THREE.Object3D(); merlons.forEach((m, i) => { d.position.set(m.x, 6.5, m.z); d.scale.set(1, 1, 1); d.updateMatrix(); ref.current.setMatrixAt(i, d.matrix); }); ref.current.instanceMatrix.needsUpdate = true; }, [merlons]);
  return (
    <group>
      {walls.map((b, i) => <mesh key={i} position={[(b.x0 + b.x1) / 2, 1.5, (b.z0 + b.z1) / 2]} castShadow receiveShadow><boxGeometry args={[b.x1 - b.x0, 11, b.z1 - b.z0]} /><meshStandardMaterial color={stone} roughness={0.95} /></mesh>)}
      <instancedMesh ref={ref} args={[mg, mm, merlons.length]} castShadow />
      {towers.map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]}>
          <mesh position={[0, 4, 0]} castShadow receiveShadow><cylinderGeometry args={[2.4, 2.8, 14, 12]} /><meshStandardMaterial color="#a39e97" roughness={0.9} /></mesh>
          <mesh position={[0, 13.5, 0]} castShadow><coneGeometry args={[3.2, 4.5, 12]} /><meshStandardMaterial color="#8b2c2c" /></mesh>
          <mesh position={[0, 16.2, 0]}><boxGeometry args={[0.05, 1.4, 0.05]} /><meshStandardMaterial color="#555" /></mesh>
          <mesh position={[0.5, 16.5, 0]}><boxGeometry args={[1, 0.6, 0.04]} /><meshStandardMaterial color="#c62828" /></mesh>
        </group>
      ))}
      {keep && <group position={[(keep.x0 + keep.x1) / 2, 0, (keep.z0 + keep.z1) / 2]}>
        <mesh position={[0, 6, 0]} castShadow receiveShadow><boxGeometry args={[8, 14, 8]} /><meshStandardMaterial color="#aaa49c" roughness={0.9} /></mesh>
        <mesh position={[0, 15.5, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[7, 5, 4]} /><meshStandardMaterial color="#7d2323" /></mesh>
        {[-2, 2].map((o) => <mesh key={o} position={[o, 8, 4.05]}><boxGeometry args={[0.9, 1.8, 0.1]} /><meshBasicMaterial color="#ffd27f" /></mesh>)}
        <mesh position={[0, 2, 4.05]}><boxGeometry args={[2.2, 4, 0.2]} /><meshStandardMaterial color="#3a2410" /></mesh>
      </group>}
      {/* gate lintel + banners */}
      <mesh position={[x, 8.5, z + hd]} castShadow><boxGeometry args={[7.4, 3.2, 2]} /><meshStandardMaterial color={stone} /></mesh>
      {[-2.8, 2.8].map((o) => <mesh key={o} position={[x + o, 5.5, z + hd + 1.1]}><boxGeometry args={[1.2, 3.2, 0.06]} /><meshStandardMaterial color="#b71c1c" side={THREE.DoubleSide} /></mesh>)}
      <Torch position={[x - 4.5, 1.5, z + hd + 1.6]} /><Torch position={[x + 4.5, 1.5, z + hd + 1.6]} />
      <pointLight position={[x, 6, z]} color="#ffcc88" intensity={25} distance={30} decay={2} />
      {/* courtyard floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.05, z + 2]}><planeGeometry args={[hw * 2 - 3, hd * 2 - 3]} /><meshStandardMaterial color="#8d8a80" roughness={1} /></mesh>
    </group>
  );
}

function Houses() {
  return (
    <group>
      {houses.map((h, i) => (
        <group key={i} position={[h.x, 0, h.z]}>
          <mesh position={[0, 1.5, 0]} castShadow receiveShadow><boxGeometry args={[h.w, 3, h.d]} /><meshStandardMaterial color={i % 2 ? '#d9c8a0' : '#cdb48a'} roughness={1} /></mesh>
          <mesh position={[0, 4.1, 0]} rotation={[0, Math.PI / 4, 0]} castShadow scale={[1, 1, h.d / h.w + 0.1]}><coneGeometry args={[h.w * 0.85, 2.4, 4]} /><meshStandardMaterial color={i % 3 ? '#a8432c' : '#6b4a2b'} roughness={0.9} /></mesh>
          <mesh position={[0, 1, h.d / 2 + 0.03]}><boxGeometry args={[0.9, 2, 0.08]} /><meshStandardMaterial color="#4a2c12" /></mesh>
          {[-1.5, 1.5].map((o) => <mesh key={o} position={[o, 1.8, h.d / 2 + 0.03]}><boxGeometry args={[0.6, 0.6, 0.08]} /><meshBasicMaterial color="#ffd27f" /></mesh>)}
          <mesh position={[1.4, 3.8, -0.5]}><boxGeometry args={[0.5, 1.4, 0.5]} /><meshStandardMaterial color="#6f6b66" /></mesh>
        </group>
      ))}
      {VILLAGES.map((v, i) => <group key={i} position={[v.x + 4, 0, v.z + 11]}>
        <mesh position={[0, 0.7, 0]} castShadow><cylinderGeometry args={[0.9, 0.9, 1.4, 10]} /><meshStandardMaterial color="#7d7a73" /></mesh>
        <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.7, 0.7, 1.45, 10]} /><meshStandardMaterial color="#1c5f8e" /></mesh>
        {[-1, 1].map((s) => <mesh key={s} position={[s * 0.9, 2, 0]}><boxGeometry args={[0.1, 2, 0.1]} /><meshStandardMaterial color="#4a2c12" /></mesh>)}
        <mesh position={[0, 3.1, 0]}><boxGeometry args={[2.4, 0.15, 1.4]} /><meshStandardMaterial color="#6b4a2b" /></mesh>
      </group>)}
    </group>
  );
}

function Bridges() {
  return (
    <group>
      {BRIDGES.map((bx) => {
        const z = riverZ(bx);
        return (
          <group key={bx} position={[bx, 0, z]}>
            <mesh position={[0, 0.3, 0]} receiveShadow castShadow><boxGeometry args={[4.6, 0.25, 14.5]} /><meshStandardMaterial color="#8a5a2b" roughness={1} /></mesh>
            {[-1, 1].map((s) => <mesh key={s} position={[s * 2.2, 1.0, 0]}><boxGeometry args={[0.15, 0.14, 14.5]} /><meshStandardMaterial color="#5b3a1e" /></mesh>)}
            {[-6, -3, 0, 3, 6].flatMap((o) => [-1, 1].map((s) => <mesh key={o + ':' + s} position={[s * 2.2, 0.6, o]} castShadow><boxGeometry args={[0.18, 0.9, 0.18]} /><meshStandardMaterial color="#5b3a1e" /></mesh>))}
            {[-4, -2, 0, 2, 4].flatMap((o) => [-1, 1].map((s) => <mesh key={'p' + o + s} position={[s * 2.2 * 0, -0.5, o * 1.5]}><boxGeometry args={[0.4, 1.4, 0.4]} /><meshStandardMaterial color="#4a2c12" /></mesh>))}
          </group>
        );
      })}
    </group>
  );
}

function Training() {
  return (
    <group position={[TRAINING.x, 0, TRAINING.z]}>
      {dummies.map((d, i) => (
        <group key={i} position={[d.x - TRAINING.x, 0, d.z - TRAINING.z]} rotation={[0, 0.3 * i, 0]}>
          <mesh position={[0, 1, 0]} castShadow><cylinderGeometry args={[0.1, 0.12, 2, 6]} /><meshStandardMaterial color="#6b4a2b" /></mesh>
          <mesh position={[0, 1.5, 0]} castShadow><boxGeometry args={[1.2, 0.15, 0.15]} /><meshStandardMaterial color="#6b4a2b" /></mesh>
          <mesh position={[0, 1.1, 0]} castShadow><cylinderGeometry args={[0.38, 0.32, 0.9, 8]} /><meshStandardMaterial color="#d8bf7a" roughness={1} /></mesh>
          <mesh position={[0, 2.0, 0]} castShadow><sphereGeometry args={[0.28, 8, 8]} /><meshStandardMaterial color="#e2cd8c" roughness={1} /></mesh>
        </group>
      ))}
      <mesh position={[3, 1.4, 5]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[1, 1, 0.1, 16]} /><meshStandardMaterial color="#c62828" /></mesh>
      {[[-6, 3], [-5, 4.2], [6, -2], [5.2, -3]].map((p, i) => <mesh key={i} position={[p[0], 0.45, p[1]]} castShadow><cylinderGeometry args={[0.7, 0.7, 0.9, 10]} /><meshStandardMaterial color="#d4b85a" roughness={1} /></mesh>)}
      <mesh position={[0, 3.2, 8]}><boxGeometry args={[3.2, 0.7, 0.1]} /><meshStandardMaterial color="#4a2c12" /></mesh>
      <mesh position={[-1.3, 1.6, 8]}><boxGeometry args={[0.15, 3.2, 0.15]} /><meshStandardMaterial color="#4a2c12" /></mesh>
      <mesh position={[1.3, 1.6, 8]}><boxGeometry args={[0.15, 3.2, 0.15]} /><meshStandardMaterial color="#4a2c12" /></mesh>
    </group>
  );
}

function WeaponRacks() {
  const refs = useRef([]);
  useFrame(({ clock }) => refs.current.forEach((r, i) => { if (r) { r.rotation.y = clock.elapsedTime * 0.8 + i; r.position.y = 1.9 + Math.sin(clock.elapsedTime * 1.4 + i) * 0.1; } }));
  const items = [['sword', -8], ['shield', 0], ['bow', 8]];
  return (
    <group>
      {items.map(([id, x], i) => {
        const y = heightAt(x, -21);
        return (
          <group key={id} position={[x, y, -21]}>
            <mesh position={[0, 0.5, 0]} castShadow><cylinderGeometry args={[0.9, 1.1, 1, 8]} /><meshStandardMaterial color="#7d7a73" /></mesh>
            <mesh position={[0, 1.05, 0]}><cylinderGeometry args={[0.95, 0.95, 0.1, 8]} /><meshStandardMaterial color="#c9a227" metalness={0.7} roughness={0.3} /></mesh>
            <group ref={(el) => (refs.current[i] = el)} position={[0, 1.9, 0]} scale={0.9}><group position={[0, -0.4, 0]}><ItemModel id={id} color="#3b6ea5" /></group></group>
            <pointLight position={[0, 2.5, 0]} color="#ffe9a8" intensity={4} distance={6} />
          </group>
        );
      })}
    </group>
  );
}

function Treasure() {
  const lid = useRef(); const glow = useRef();
  useFrame(({ clock }) => {
    const open = runtime.chestOpen;
    if (lid.current) lid.current.rotation.x += ((open ? -1.9 : 0) - lid.current.rotation.x) * 0.1;
    if (glow.current) glow.current.intensity = open ? 0 : 3 + Math.sin(clock.elapsedTime * 3) * 1.2;
  });
  const y = heightAt(TREASURE.x, TREASURE.z);
  return (
    <group position={[TREASURE.x, y, TREASURE.z]} rotation={[0, 0.8, 0]}>
      <mesh position={[0, 0.45, 0]} castShadow><boxGeometry args={[1.5, 0.9, 1]} /><meshStandardMaterial color="#6b3e14" roughness={0.8} /></mesh>
      <mesh position={[0, 0.5, 0.01]}><boxGeometry args={[1.56, 0.12, 1.06]} /><meshStandardMaterial color="#c9a227" metalness={0.8} roughness={0.3} /></mesh>
      <group ref={lid} position={[0, 0.9, -0.5]}><mesh position={[0, 0.15, 0.5]} castShadow><boxGeometry args={[1.5, 0.3, 1]} /><meshStandardMaterial color="#7b4818" /></mesh></group>
      <pointLight ref={glow} position={[0, 1.2, 0.2]} color="#ffd54f" intensity={3} distance={9} />
    </group>
  );
}

function Clouds() {
  const g = useRef();
  const list = useMemo(() => Array.from({ length: 12 }, (_, i) => ({ x: Math.cos(i * 2.4) * (50 + (i % 4) * 25), z: Math.sin(i * 2.4) * (50 + (i % 5) * 20), y: 55 + (i % 3) * 8, s: 8 + (i % 4) * 3 })), []);
  useFrame((_, dt) => { if (g.current) g.current.rotation.y += dt * 0.004; });
  return <group ref={g}>{list.map((c, i) => <group key={i} position={[c.x, c.y, c.z]} scale={[c.s, c.s * 0.35, c.s * 0.6]}>{[[0, 0, 0], [0.8, -0.1, 0.2], [-0.8, -0.05, -0.1]].map((p, j) => <mesh key={j} position={p}><sphereGeometry args={[0.7, 8, 6]} /><meshStandardMaterial color="#fff" emissive="#ffffff" emissiveIntensity={0.5} transparent opacity={0.85} /></mesh>)}</group>)}</group>;
}

export function Sun() {
  const l = useRef();
  useFrame(() => {
    const a = runtime.actors[runtime.me]; if (!l.current || !a) return;
    l.current.position.set(a.x + 35, 55, a.z + 25); l.current.target.position.set(a.x, 0, a.z); l.current.target.updateMatrixWorld();
  });
  return <directionalLight ref={l} intensity={2.4} color="#fff2d8" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-34} shadow-camera-right={34} shadow-camera-top={34} shadow-camera-bottom={-34} shadow-camera-near={1} shadow-camera-far={140} shadow-bias={-0.0004} />;
}

export default function World() {
  return (
    <group>
      <Sky distance={4500} sunPosition={[35, 55, 25]} turbidity={5} rayleigh={1.6} mieCoefficient={0.004} />
      <fog attach="fog" args={['#bfd6ea', 70, 190]} />
      <ambientLight intensity={0.55} color="#dfe9ff" />
      <hemisphereLight args={['#bfe3ff', '#4d6b3a', 0.7]} />
      <Sun />
      <Terrain /><Water /><Forest /><Rocks /><Arena /><Castle /><Houses /><Bridges /><Training /><WeaponRacks /><Treasure /><Clouds />
    </group>
  );
}
