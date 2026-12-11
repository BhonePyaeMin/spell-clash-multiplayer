import React from 'react';
import { useGame } from './store.js';
import Scene from './game/Scene.jsx';
import Menu from './ui/Menu.jsx';
import HUD from './ui/HUD.jsx';
import { Lobby, ReadyPanel, DiceOverlay, ChooseOverlay, SpellOverlay, ResultOverlay, Victory } from './ui/Overlays.jsx';

export default function App() {
  const screen = useGame((s) => s.screen);
  const room = useGame((s) => s.room);
  if (screen === 'menu' || !room) return <Menu />;
  return (
    <div className="game">
      <Scene />
      <HUD />
      {room.phase === 'waiting' && <Lobby />}
      {room.phase === 'ready' && <ReadyPanel />}
      {room.phase === 'dice' && <DiceOverlay />}
      {room.phase === 'choose' && <ChooseOverlay />}
      {room.phase === 'spell' && <SpellOverlay />}
      {room.phase === 'result' && <ResultOverlay />}
      {room.phase === 'over' && <Victory />}
    </div>
  );
}
