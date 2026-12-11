import React, { useEffect, useRef, useState } from 'react';
import { useGame } from '../store.js';
import { Btn } from './Menu.jsx';
import { COLORS, CATEGORIES, ITEMS } from '../../../shared/rules.js';
import { sfx } from '../sfx.js';

export const ICON = { fists: '👊', sword: '⚔️', saw: '🪚', sauce: '🍾', shield: '🛡️', sheep: '🐑', sheet: '📄', gsheet: '📊', bow: '🏹', bowl: '🥣', boas: '🐍', noodle: '🍜' };

export function useCountdown() {
  const room = useGame((s) => s.room); const rcv = useGame((s) => s.rcv);
  const [, setT] = useState(0);
  useEffect(() => { const i = setInterval(() => setT((x) => x + 1), 100); return () => clearInterval(i); }, []);
  if (!room) return 0;
  const base = room.phase === 'combat' ? room.nextRoundMs : room.msLeft;
  return room.paused ? base : Math.max(0, base - (performance.now() - rcv));
}

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function Die({ value, color, rolled }) {
  const [shown, setShown] = useState(value ?? 0);
  const [spin, setSpin] = useState(false);
  useEffect(() => {
    if (value == null) { setShown(0); setSpin(false); return; }
    setSpin(true); let n = 0; const i = setInterval(() => { n++; setShown(1 + Math.floor(Math.random() * 6)); if (n > 9) { clearInterval(i); setShown(value); setSpin(false); sfx.diceLand(); } }, 80);
    return () => clearInterval(i);
  }, [value]);
  return (
    <div className={`die ${spin ? 'spin' : ''} ${rolled ? 'rolled' : ''}`} style={{ borderColor: color }}>
      {shown === 0 ? <span className="q">?</span> : <div className="pips">{Array.from({ length: 9 }).map((_, i) => <i key={i} className={PIPS[shown].includes(i) ? 'on' : ''} />)}</div>}
    </div>
  );
}

export function Lobby() {
  const { room, code, leave } = useGame();
  const [copied, setCopied] = useState(false);
  return (
    <div className="top-panel">
      <div className="muted">ROOM CODE</div>
      <div className="room-code" onClick={() => { navigator.clipboard?.writeText(code); setCopied(true); sfx.click(); setTimeout(() => setCopied(false), 1500); }}>{code}</div>
      <div className="muted">{copied ? 'Copied!' : 'Click to copy · share with your opponent'}</div>
      <div className="waiting">Waiting for opponent<span className="dots" /></div>
      <div className="muted">Explore the open world while you wait!</div>
      <Btn onClick={leave}>Leave room</Btn>
    </div>
  );
}

export function ReadyPanel() {
  const { room, slot, ready } = useGame();
  const me = room.players[slot]; const opp = room.players[1 - slot];
  return (
    <div className="center-panel">
      <h2>Opponent found!</h2>
      <div className="vs"><b style={{ color: COLORS[me.color] }}>{me.name}</b> <span>VS</span> <b style={{ color: COLORS[opp?.color] }}>{opp?.name}</b></div>
      <Btn kind="primary big pulse" disabled={me.ready} onClick={ready}>{me.ready ? 'Waiting for opponent…' : 'START GAME'}</Btn>
      <div className="muted">{opp?.ready ? `${opp.name} is ready` : `${opp?.name} not ready yet`}</div>
    </div>
  );
}

export function DiceOverlay() {
  const { room, slot, roll } = useGame();
  const d = room.dice; const my = d.rolls[slot]; const them = d.rolls[1 - slot];
  const me = room.players[slot], opp = room.players[1 - slot];
  const cd = useCountdown();
  return (
    <div className="modal">
      <div className="card wide">
        <h2>🎲 ROLL FOR THE FIRST CHALLENGE</h2>
        <p className="muted">Higher roll chooses the spelling challenge. (Winning the roll does not win the fight!)</p>
        <div className="dice-row">
          <div><div className="who-label" style={{ color: COLORS[me.color] }}>{me.name} (you)</div><Die value={my} color={COLORS[me.color]} rolled={my != null} /></div>
          <div><div className="who-label" style={{ color: COLORS[opp.color] }}>{opp.name}</div><Die value={them} color={COLORS[opp.color]} rolled={them != null} /></div>
        </div>
        {my == null && <Btn kind="primary big pulse" onClick={useGame.getState().roll}>ROLL DICE</Btn>}
        {my != null && them == null && <p>Waiting for {opp.name} to roll…</p>}
        {d.tie && <p className="tie">TIE! Rolling again…</p>}
        {d.winner != null && <p className="winner">{room.players[d.winner].name} wins the roll and picks the challenge!</p>}
        {d.winner == null && !d.tie && <p className="muted">Auto-roll in {Math.ceil(cd / 1000)}s</p>}
      </div>
    </div>
  );
}

export function ChooseOverlay() {
  const { room, slot, choose } = useGame();
  const cd = useCountdown(); const chooser = room.players[room.chooser], target = room.players[room.target];
  if (room.chooser !== slot) return (
    <div className="center-panel"><h2>{chooser.name} is choosing your challenge…</h2><p className="muted">Get ready to SPELL! ({Math.ceil(cd / 1000)}s)</p></div>
  );
  return (
    <div className="modal">
      <div className="card wide">
        <h2>Choose a weapon for {target.name} to spell</h2>
        <div className="cat-row">
          {Object.entries(CATEGORIES).map(([k, c]) => (
            <button key={k} className="cat" onClick={() => { sfx.click(); choose(k); }}><span className="big-ic">{c.icon}</span><b>{c.label}</b></button>
          ))}
        </div>
        <p className="muted">Random pick in {Math.ceil(cd / 1000)}s</p>
      </div>
    </div>
  );
}

export function SpellOverlay() {
  const { room, slot, submit } = useGame();
  const cd = useCountdown(); const [text, setText] = useState(''); const ref = useRef();
  const isTarget = room.target === slot; const total = room.spellSeconds * 1000;
  useEffect(() => { setText(''); if (isTarget) setTimeout(() => ref.current?.focus(), 50); }, [room.phase, room.category, isTarget]);
  useEffect(() => { if (cd > 0 && cd < 4000 && Math.ceil(cd / 1000) !== Math.ceil((cd + 100) / 1000)) sfx.tick(); }, [Math.ceil(cd / 1000)]);
  const frac = Math.max(0, cd / total);
  const target = room.players[room.target];
  return (
    <div className="modal">
      <div className="card wide">
        {isTarget ? <h2 className="shout">SPELL THIS WEAPON!</h2> : <h2>{target.name} must spell this weapon…</h2>}
        <div className="letters">{room.word.split('').map((c, i) => <span key={i} style={{ animationDelay: `${i * 0.08}s` }}>{c}</span>)}</div>
        <div className="timer"><div style={{ width: `${frac * 100}%`, background: frac < 0.3 ? '#e53935' : '#ffb300' }} /></div>
        <div className="secs">{(cd / 1000).toFixed(1)}s</div>
        {isTarget ? (
          <form onSubmit={(e) => { e.preventDefault(); submit(text); }}>
            <input ref={ref} className="spell-input" value={text} maxLength={24} autoComplete="off" spellCheck={false} placeholder="type the spelling…" onChange={(e) => setText(e.target.value)} />
            <Btn kind="primary big" onClick={() => submit(text)}>SUBMIT</Btn>
          </form>
        ) : <p className="muted">Waiting for their answer…</p>}
      </div>
    </div>
  );
}

export function ResultOverlay() {
  const { room, slot } = useGame(); const r = room.result; if (!r) return null;
  const who = room.players[r.slot]; const item = ITEMS[r.item];
  const you = r.slot === slot;
  const title = r.correct ? 'PERFECT SPELLING!' : r.penalty ? (r.timeout ? "TIME'S UP!" : 'WRONG SPELLING!') : 'OOPS… A FUNNY OBJECT!';
  return (
    <div className="modal pass">
      <div className={`card result ${r.correct ? 'good' : 'bad'}`}>
        <h2>{title}</h2>
        <p>{who.name} {r.timeout ? 'did not answer' : <>typed “<b>{r.answer || '…'}</b>”</>} (challenge: <b>{r.word}</b>)</p>
        <div className="item-pop">{ICON[r.item]}</div>
        <h3>{who.name}{you ? ' (you)' : ''} now holds: {item.name}</h3>
        <p className="muted">{item.desc}</p>
        {r.penalty && <p className="err">Penalty: −{r.hpLoss} HP and a sad noodle.</p>}
      </div>
    </div>
  );
}

export function Victory() {
  const { room, slot, rematch, leave } = useGame();
  const w = room.winner; const won = w === slot; const sc = room.scores ?? [];
  const opp = room.players[1 - slot];
  return (
    <div className="modal">
      <div className={`card wide victory ${won ? 'good' : 'bad'}`}>
        <h1>{won ? '🏆 VICTORY!' : '💀 DEFEAT'}</h1>
        <h2>{room.players[w]?.name} wins{room.reason === 'forfeit' ? ' (opponent left)' : ''}!</h2>
        <table className="scores"><thead><tr><th>Player</th><th>Damage</th><th>Hits</th><th>Spells ✓</th><th>HP left</th><th>Score</th></tr></thead>
          <tbody>{sc.map((p) => <tr key={p.slot} className={p.slot === w ? 'win' : ''}><td style={{ color: COLORS[room.players[p.slot].color] }}>{p.name}</td><td>{p.dmg}</td><td>{p.hits}</td><td>{p.spellOk}</td><td>{p.hp}</td><td><b>{p.total}</b></td></tr>)}</tbody></table>
        <div className="row">
          <Btn kind="primary big" disabled={room.rematch[slot] || !opp?.connected} onClick={rematch}>{room.rematch[slot] ? 'Waiting for opponent…' : 'Play Again'}</Btn>
          <Btn onClick={leave}>Return to Lobby</Btn>
        </div>
        {room.rematch[1 - slot] && !room.rematch[slot] && <p className="muted">{opp.name} wants a rematch!</p>}
        {!opp?.connected && <p className="err">Opponent has left.</p>}
      </div>
    </div>
  );
}
