import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { runtime } from '../runtime.js';
import { useGame } from '../store.js';
import { ProjModel } from './Items.jsx';
import { TREASURE, heightAt } from '../../../shared/world.js';

const N = 700;
const KIND_COLOR = { bottle: '#d32f2f', bowl: '#cfe3ff', sheet: '#ffffff', gsheet: '#0f9d58', sheep: '#ffffff', snake: '#ff5fa2', arrow: '#c8a46b' };

function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#fff'); gr.addColorStop(0.5, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c);
}
export function Particles() {
  const dot = useMemo(() => dotTexture(), []);
  const ref = useRef();
  const st = useMemo(() => ({ pos: new Float32Array(N * 3), col: new Float32Array(N * 3), vel: new Float32Array(N * 3), life: new Float32Array(N), max: new Float32Array(N), grav: new Float32Array(N), i: 0 }), []);
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(st.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(st.col, 3)); return g; }, [st]);
  const c = useMemo(() => new THREE.Color(), []);
  const emit = (x, y, z, color, n, speed, life, grav = 9, up = 0) => {
    c.set(color);
    for (let k = 0; k < n; k++) {
      const i = st.i = (st.i + 1) % N; const a = Math.random() * Math.PI * 2, e = Math.random() * 2 - 1, s = speed * (0.4 + Math.random());
      st.pos.set([x, y, z], i * 3); st.vel.set([Math.cos(a) * Math.sqrt(1 - e * e) * s, e * s + up, Math.sin(a) * Math.sqrt(1 - e * e) * s], i * 3);
      st.col.set([c.r, c.g, c.b], i * 3); st.life[i] = st.max[i] = life * (0.6 + Math.random() * 0.6); st.grav[i] = grav;
    }
  };
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    for (const q of runtime.fxQueue.splice(0)) {
      if (q.t === 'hit') { emit(q.x, q.y, q.z, '#ffb300', 22, 6, 0.5); emit(q.x, q.y, q.z, '#ff5722', 12, 4, 0.4); }
      else if (q.t === 'block') { emit(q.x, q.y, q.z, '#9ad7ff', 24, 7, 0.45, 2); emit(q.x, q.y, q.z, '#ffffff', 10, 3, 0.3, 2); }
      else if (q.t === 'impact') emit(q.x, q.y, q.z, KIND_COLOR[q.kind] || '#ddd', 16, 4, 0.5);
      else if (q.t === 'equip') {
        const a = runtime.actors[q.slot]; const col = q.penalty ? '#8b8b8b' : q.funny ? '#ff4fd8' : '#ffd54f';
        emit(a.x, a.y + 1.8, a.z, col, 70, 6, 1.0, -1, 2); emit(a.x, a.y + 1.2, a.z, '#ffffff', 30, 4, 0.8, 0, 1);
      }
      else if (q.t === 'treasure') { const y = heightAt(TREASURE.x, TREASURE.z); emit(TREASURE.x, y + 1.2, TREASURE.z, '#ffd54f', 90, 6, 1.4, 6, 5); }
    }
    for (let i = 0; i < N; i++) {
      if (st.life[i] <= 0) { st.pos[i * 3 + 1] = -999; continue; }
      st.life[i] -= dt; st.vel[i * 3 + 1] -= st.grav[i] * dt;
      st.pos[i * 3] += st.vel[i * 3] * dt; st.pos[i * 3 + 1] += st.vel[i * 3 + 1] * dt; st.pos[i * 3 + 2] += st.vel[i * 3 + 2] * dt;
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
  });
  return <points ref={ref} geometry={geo} frustumCulled={false}><pointsMaterial size={0.3} map={dot} alphaTest={0.05} vertexColors transparent depthWrite={false} sizeAttenuation /></points>;
}

export function Floaters() {
  const floaters = useGame((s) => s.floaters);
  return floaters.map((f) => (
    <Html key={f.id} position={[f.x, f.y, f.z]} center zIndexRange={[20, 10]} style={{ pointerEvents: 'none' }}>
      <div className={`floater ${f.blocked ? 'blocked' : ''}`}>{f.text}</div>
    </Html>
  ));
}

function Proj({ id }) {
  const g = useRef(); const e = runtime.projMap.get(id);
  useFrame(() => {
    const p = runtime.projMap.get(id); if (!p || !g.current) return;
    g.current.position.set(p.x, p.y, p.z);
    const yaw = Math.atan2(p.vx, p.vz); g.current.rotation.y = yaw;
  });
  if (!e) return null;
  return <group ref={g}><ProjModel k={e.k} /></group>;
}
export function Projectiles() {
  const [ids, setIds] = useState([]);
  useEffect(() => { const f = () => setIds([...runtime.projMap.keys()]); runtime.projListeners.add(f); f(); return () => runtime.projListeners.delete(f); }, []);
  return ids.map((id) => <Proj key={id} id={id} />);
}
