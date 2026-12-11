import React from 'react';
import { Canvas } from '@react-three/fiber';
import World from './World.jsx';
import Character from './Character.jsx';
import Controller from './Controller.jsx';
import { Particles, Floaters, Projectiles } from './Effects.jsx';
import { useGame } from '../store.js';

export default function Scene() {
  const players = useGame((s) => s.room?.players);
  return (
    <Canvas shadows dpr={[1, 1.75]} camera={{ fov: 62, near: 0.1, far: 600, position: [0, 6, -10] }} gl={{ antialias: true, powerPreference: 'high-performance' }} onCreated={({ gl }) => { gl.setClearColor('#bfd6ea'); }}>
      <World />
      <Controller />
      {[0, 1].map((i) => (players?.[i] || i === 0) && <Character key={i} slot={i} />)}
      <Projectiles />
      <Particles />
      <Floaters />
    </Canvas>
  );
}
