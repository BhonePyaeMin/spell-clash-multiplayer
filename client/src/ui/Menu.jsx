import React, { useState } from 'react';
import { useGame } from '../store.js';
import { COLORS, COLOR_NAMES, STYLES } from '../../../shared/rules.js';
import { sfx } from '../sfx.js';

function Btn({ children, onClick, kind = '', disabled }) {
  return <button className={`btn ${kind}`} disabled={disabled} onClick={() => { sfx.click(); onClick?.(); }}>{children}</button>;
}
export { Btn };

function Preview({ color, style }) {
  const c = COLORS[color];
  return (
    <svg viewBox="0 0 120 150" className="preview" aria-label="character preview">
      <ellipse cx="60" cy="140" rx="34" ry="7" fill="rgba(0,0,0,.3)" />
      <rect x="38" y="62" width="44" height="52" rx="6" fill={c} />
      <rect x="40" y="108" width="16" height="30" fill="#3d3a4a" /><rect x="64" y="108" width="16" height="30" fill="#3d3a4a" />
      <rect x="24" y="64" width="14" height="42" rx="5" fill={c} /><rect x="82" y="64" width="14" height="42" rx="5" fill={c} />
      <circle cx="60" cy="44" r="19" fill="#f1c9a0" />
      <circle cx="53" cy="46" r="2.5" fill="#222" /><circle cx="67" cy="46" r="2.5" fill="#222" />
      {style === 0 && <><path d="M40 44a20 20 0 0 1 40 0z" fill="#b0b8c2" /><rect x="57" y="18" width="6" height="18" fill={c} /></>}
      {style === 1 && <><path d="M40 44a20 20 0 0 1 40 0z" fill="#8d949c" /><path d="M38 40 28 18 46 34z" fill="#f5ecd6" /><path d="M82 40 92 18 74 34z" fill="#f5ecd6" /></>}
      {style === 2 && <><ellipse cx="60" cy="32" rx="32" ry="6" fill={c} /><path d="M44 32 66 -4 78 32z" fill={c} /><rect x="46" y="27" width="30" height="5" fill="#ffd54f" /></>}
    </svg>
  );
}

function CharacterSelect() {
  const { profile, setProfile, setMenuView } = useGame();
  return (
    <div className="panel">
      <h2>Character Selection</h2>
      <div className="char-grid">
        <Preview color={profile.color} style={profile.style} />
        <div>
          <label>Name<input maxLength={14} value={profile.name} onChange={(e) => setProfile({ name: e.target.value })} /></label>
          <label>Color: {COLOR_NAMES[profile.color]}</label>
          <div className="swatches">{COLORS.map((c, i) => <button key={c} aria-label={COLOR_NAMES[i]} className={`swatch ${profile.color === i ? 'on' : ''}`} style={{ background: c }} onClick={() => { sfx.click(); setProfile({ color: i }); }} />)}</div>
          <label>Helmet: {STYLES[profile.style]}</label>
          <div className="row">{STYLES.map((s, i) => <button key={s} className={`chip ${profile.style === i ? 'on' : ''}`} onClick={() => { sfx.click(); setProfile({ style: i }); }}>{s}</button>)}</div>
        </div>
      </div>
      <Btn onClick={() => setMenuView('main')}>Back</Btn>
    </div>
  );
}

function Settings() {
  const { settings, setSettings, setMenuView } = useGame();
  return (
    <div className="panel">
      <h2>Settings</h2>
      <label>Volume {Math.round(settings.volume * 100)}%<input type="range" min="0" max="1" step="0.05" value={settings.volume} onChange={(e) => setSettings({ volume: +e.target.value })} /></label>
      <label>Mouse sensitivity {settings.sens.toFixed(1)}<input type="range" min="0.3" max="2.5" step="0.1" value={settings.sens} onChange={(e) => setSettings({ sens: +e.target.value })} /></label>
      <label>Spelling countdown (for rooms you create): {settings.spellSeconds}s<input type="range" min="5" max="30" step="1" value={settings.spellSeconds} onChange={(e) => setSettings({ spellSeconds: +e.target.value })} /></label>
      <Btn onClick={() => setMenuView('main')}>Back</Btn>
    </div>
  );
}

function Join() {
  const { joinRoom, setMenuView, error } = useGame();
  const [code, setCode] = useState('');
  return (
    <div className="panel">
      <h2>Join Room</h2>
      <label>Room code<input className="code-input" autoFocus maxLength={4} value={code} placeholder="ABCD" onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} onKeyDown={(e) => e.key === 'Enter' && code.length === 4 && joinRoom(code)} /></label>
      {error && <p className="err">{error}</p>}
      <div className="row"><Btn kind="primary" disabled={code.length !== 4} onClick={() => joinRoom(code)}>Join</Btn><Btn onClick={() => setMenuView('main')}>Back</Btn></div>
    </div>
  );
}

export default function Menu() {
  const { menuView, setMenuView, quickPlay, createRoom, profile, conn, error } = useGame();
  const online = conn === 'online';
  return (
    <div className="menu-bg">
      <div className="menu">
        <h1 className="logo"><span>SPELL</span> <em>CLASH</em></h1>
        <p className="tag">Roll the dice. Spell the weapon. Fight!</p>
        {menuView === 'main' && (
          <div className="panel">
            <div className="who"><span className="dot" style={{ background: COLORS[profile.color] }} /> {profile.name}</div>
            <Btn kind="primary big" disabled={!online} onClick={quickPlay}>▶ Play Game</Btn>
            <Btn disabled={!online} onClick={createRoom}>Create Room</Btn>
            <Btn disabled={!online} onClick={() => setMenuView('join')}>Join Room</Btn>
            <Btn onClick={() => setMenuView('character')}>Character Selection</Btn>
            <Btn onClick={() => setMenuView('settings')}>Settings</Btn>
            {error && <p className="err">{error}</p>}
            <p className={`conn ${conn}`}>{online ? '● Connected to server' : conn === 'connecting' ? '… Connecting' : '● Server unreachable — retrying'}</p>
          </div>
        )}
        {menuView === 'join' && <Join />}
        {menuView === 'character' && <CharacterSelect />}
        {menuView === 'settings' && <Settings />}
        <div className="help">
          <b>How to play:</b> two players, dice decide who picks a weapon category; the other must <i>spell</i> it correctly — typos give you silly items!
        </div>
      </div>
    </div>
  );
}
