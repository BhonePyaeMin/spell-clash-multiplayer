import React, { useEffect, useState } from 'react';
import { useGame } from '../store.js';
import { runtime } from '../runtime.js';
import { COLORS, ITEMS, MAX_HP } from '../../../shared/rules.js';
import { Btn } from './Menu.jsx';
import { ICON, useCountdown } from './Overlays.jsx';

function Bar({ p, hp, align }) {
  if (!p) return <div className={`hpbox ${align}`} />;
  const pct = Math.max(0, (hp / MAX_HP) * 100);
  return (
    <div className={`hpbox ${align}`}>
      <div className="hp-name" style={{ color: COLORS[p.color] }}>{p.name} <span>{ICON[p.weapon]} {ITEMS[p.weapon]?.name}</span></div>
      <div className="hp-track"><div className="hp-fill" style={{ width: `${pct}%`, background: pct < 30 ? '#e53935' : COLORS[p.color] }} /><div className="hp-ghost" style={{ width: `${pct}%` }} /></div>
      <div className="hp-num">{Math.max(0, Math.ceil(hp))} / {MAX_HP}</div>
    </div>
  );
}

function Charge() {
  const [, f] = useState(0);
  useEffect(() => { const i = setInterval(() => f((x) => x + 1), 50); return () => clearInterval(i); }, []);
  if (!runtime.charging) return null;
  const c = Math.min((performance.now() - runtime.charge) / 1250, 1);
  return <div className="charge"><div style={{ width: `${c * 100}%`, background: c > 0.95 ? '#ff5722' : '#ffb300' }} /></div>;
}

export default function HUD() {
  const { room, slot, hp, conn, toasts, fxSelf, nearTreasure, locked, paused, setPaused, leave, hitFlash } = useGame();
  const cd = useCountdown();
  const me = room.players[slot], opp = room.players[1 - slot];
  const modalOpen = ['dice', 'choose', 'spell', 'result', 'over'].includes(room.phase) && !(room.phase === 'choose' && room.chooser !== slot);
  const myWeapon = ITEMS[me?.weapon ?? 'fists'];
  const [flash, setFlash] = useState(false);
  useEffect(() => { if (hitFlash) { setFlash(true); const t = setTimeout(() => setFlash(false), 220); return () => clearTimeout(t); } }, [hitFlash]);
  return (
    <div className="hud">
      {flash && <div className="hitflash" />}
      {fxSelf.includes('blind') && <div className="paper-blind"><div /></div>}
      {fxSelf.includes('sheets') && <div className="sheets-blind">{Array.from({ length: 6 }).map((_, i) => <span key={i} style={{ left: `${(i * 19) % 90}%`, top: `${(i * 31) % 80}%` }}>{['#REF!', '#N/A', '=SUM(???)', '#DIV/0!', 'Loading…', '#VALUE!'][i]}</span>)}</div>}
      <div className="top-bars">
        <Bar p={room.players[0]} hp={hp[0]} align="left" />
        <div className="center-info">
          {room.phase === 'combat' && <><div className="round">ROUND {room.round}</div><div className="muted">Next challenge in {Math.ceil(cd / 1000)}s</div></>}
          {room.phase === 'ready' && <div className="round">GET READY</div>}
          {room.phase === 'dice' && <div className="round">DICE ROLL</div>}
          {['choose', 'spell', 'result'].includes(room.phase) && <div className="round">SPELLING CHALLENGE</div>}
        </div>
        <Bar p={room.players[1]} hp={hp[1]} align="right" />
      </div>
      <div className="top-right">
        <span className={`conn ${conn}`}>{conn === 'online' ? '● Online' : '● Reconnecting…'}</span>
        <button className="pause-btn" onClick={() => { setPaused(true); document.exitPointerLock?.(); }}>⏸ Pause</button>
      </div>
      <div className="toasts">{toasts.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>)}</div>
      {room.paused && <div className="banner">Opponent disconnected — waiting for them to come back (30s)…</div>}
      {conn !== 'online' && <div className="banner">Connection lost — reconnecting…</div>}
      <div className="weapon-card"><span className="ic">{ICON[me?.weapon ?? 'fists']}</span><div><b>{myWeapon.name}</b><div className="muted">{myWeapon.desc}</div></div></div>
      <div className="controls">WASD move · Shift sprint · Ctrl walk · Space jump · Q roll · LMB light · E heavy (hold for bow) · RMB block · F interact</div>
      {nearTreasure && <div className="prompt">Press <kbd>F</kbd> to open the hidden treasure (+30 HP)</div>}
      {!locked && !modalOpen && !paused && room.phase !== 'over' && <div className="prompt click">🖱 Click the game to capture the mouse (Esc to release)</div>}
      {room.phase === 'combat' && <Charge />}
      {paused && (
        <div className="modal"><div className="card">
          <h2>Paused</h2><p className="muted">The online match keeps running — pausing only opens this menu.</p>
          <Btn kind="primary" onClick={() => setPaused(false)}>Resume</Btn>
          <Btn kind="danger" onClick={() => { if (confirm('Leave the match? You will forfeit.')) leave(); }}>Leave match</Btn>
        </div></div>
      )}
    </div>
  );
}
