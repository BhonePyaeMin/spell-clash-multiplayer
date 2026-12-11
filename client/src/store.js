import { create } from 'zustand';
import { io } from 'socket.io-client';
import { runtime, applySnap, resetActors, makeActor } from './runtime.js';
import { sfx, setVolume } from './sfx.js';
import { ITEMS } from '../../shared/rules.js';
import { SPAWNS } from '../../shared/world.js';

const load = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch { return d; } };
const sess = () => { try { return JSON.parse(sessionStorage.getItem('sc-session') || 'null'); } catch { return null; } };

export const socket = io(import.meta.env.VITE_SERVER || undefined, { autoConnect: false, transports: ['websocket', 'polling'], reconnectionDelay: 500, reconnectionDelayMax: 3000 });

let toastId = 1;
export const useGame = create((set, get) => ({
  conn: 'connecting', // connecting | online | offline
  screen: 'menu', // menu | game
  menuView: 'main', // main | join | character | settings
  profile: load('sc-profile', { name: 'Warrior', color: 0, style: 0 }),
  settings: load('sc-settings', { volume: 0.6, sens: 1, spellSeconds: 10 }),
  room: null, rcv: 0, slot: 0, code: null,
  hp: [100, 100], toasts: [], floaters: [], paused: false, error: null, locked: false, chestOpen: false,
  hitFlash: 0, fxSelf: [],

  setProfile(p) { const profile = { ...get().profile, ...p }; localStorage.setItem('sc-profile', JSON.stringify(profile)); set({ profile }); },
  setSettings(s) { const settings = { ...get().settings, ...s }; localStorage.setItem('sc-settings', JSON.stringify(settings)); setVolume(settings.volume); set({ settings }); },
  setMenuView: (menuView) => set({ menuView, error: null }),
  setPaused: (paused) => set({ paused }),
  toast(text, kind = 'info') { const id = toastId++; set((s) => ({ toasts: [...s.toasts.slice(-4), { id, text, kind }] })); setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3800); },
  floater(f) { const id = toastId++; set((s) => ({ floaters: [...s.floaters.slice(-8), { id, ...f }] })); setTimeout(() => set((s) => ({ floaters: s.floaters.filter((t) => t.id !== id) })), 1200); },

  enter(res) {
    sessionStorage.setItem('sc-session', JSON.stringify({ code: res.code, token: res.token }));
    resetActors(); runtime.me = res.slot; set({ screen: 'game', slot: res.slot, code: res.code, error: null, paused: false, chestOpen: false });
  },
  fail(error) { set({ error }); },
  createRoom() { socket.emit('room:create', { profile: get().profile, settings: { spellSeconds: get().settings.spellSeconds } }, (r) => (r.ok ? get().enter(r) : get().fail(r.error))); },
  joinRoom(code) { socket.emit('room:join', { code, profile: get().profile }, (r) => (r.ok ? get().enter(r) : get().fail(r.error))); },
  quickPlay() { socket.emit('room:quick', { profile: get().profile, settings: { spellSeconds: get().settings.spellSeconds } }, (r) => (r.ok ? get().enter(r) : get().fail(r.error))); },
  leave() {
    socket.emit('room:leave'); sessionStorage.removeItem('sc-session'); document.exitPointerLock?.();
    set({ screen: 'menu', menuView: 'main', room: null, code: null, paused: false });
  },
  ready: () => socket.emit('game:ready'),
  roll: () => { sfx.dice(); socket.emit('dice:roll'); },
  choose: (category) => socket.emit('challenge:choose', { category }),
  submit: (text) => socket.emit('spell:submit', { text }),
  rematch: () => socket.emit('game:rematch'),
}));

export function initNet() {
  const S = useGame;
  setVolume(S.getState().settings.volume);
  socket.on('connect', () => {
    const ss = sess();
    if (ss) {
      socket.emit('room:rejoin', ss, (r) => {
        if (r.ok) { resetActorsKeep(r); S.getState().enter({ ...r, token: ss.token }); S.setState({ conn: 'online' }); S.getState().toast('Reconnected!', 'good'); }
        else { sessionStorage.removeItem('sc-session'); S.setState({ conn: 'online', screen: 'menu', room: null, error: r.error }); }
      });
    }
    S.setState({ conn: 'online' });
  });
  socket.on('disconnect', () => S.setState({ conn: 'offline' }));
  socket.on('connect_error', () => S.setState({ conn: 'offline' }));
  socket.on('room:closed', () => { sessionStorage.removeItem('sc-session'); S.setState({ screen: 'menu', room: null, error: 'Room was closed' }); });
  socket.on('room', (room) => {
    const prev = S.getState().room;
    if (prev && prev.phase !== room.phase) {
      if (room.phase === 'dice') sfx.notify();
      if (room.phase === 'result') { room.result?.penalty ? sfx.wrong() : room.result?.correct ? sfx.equip() : sfx.funny(); }
      if (room.phase === 'over') (room.winner === S.getState().slot ? sfx.win() : sfx.lose());
      if (room.phase === 'choose' || room.phase === 'spell') document.exitPointerLock?.();
    }
    if (prev?.paused !== room.paused && room.paused) S.getState().toast('Opponent disconnected — waiting up to 30s…', 'warn');
    if (prev?.paused && !room.paused) S.getState().toast('Opponent reconnected', 'good');
    if (prev && !prev.players[1]?.connected === false && room.players[1] && prev.players[1]?.name !== room.players[1].name) S.getState().toast(`${room.players[1].name} joined`, 'good');
    S.setState({ room, rcv: performance.now(), chestOpen: room.treasureTaken });
    runtime.chestOpen = room.treasureTaken;
    room.players.forEach((p, i) => p && (runtime.actors[i].weapon = p.weapon));
  });
  socket.on('snap', (snap) => {
    applySnap(snap);
    const hp = snap.pl.map((p, i) => (p ? p.hp : S.getState().hp[i]));
    const cur = S.getState().hp;
    const me = S.getState().slot;
    if (hp[0] !== cur[0] || hp[1] !== cur[1] || JSON.stringify(snap.pl[me]?.fx) !== JSON.stringify(S.getState().fxSelf)) S.setState({ hp, fxSelf: snap.pl[me]?.fx ?? [] });
  });
  socket.on('ev', (e) => handleEvent(e));
  socket.connect();
}
function resetActorsKeep(r) { resetActors(); runtime.me = r.slot; if (r.pos) { const a = runtime.actors[r.slot]; Object.assign(a, { x: r.pos.x, y: r.pos.y, z: r.pos.z, ry: r.pos.ry }); runtime.teleport = { x: r.pos.x, z: r.pos.z }; } }

function handleEvent(e) {
  const S = useGame.getState(); const me = S.slot; const A = runtime.actors; const now = performance.now() / 1000;
  switch (e.type) {
    case 'atk': {
      const a = A[e.slot]; a.atkT = now; a.atkKind = e.kind; a.atkCombo = e.combo; a.atkCharge = e.charge; a.weapon = e.weapon;
      const def = ITEMS[e.weapon]?.[e.kind === 'heavy' ? 'heavy' : 'light'];
      if (e.slot !== me || true) (def?.type === 'proj' ? (e.weapon === 'bow' ? sfx.shoot() : sfx.throw()) : sfx.swing());
      break;
    }
    case 'hit': {
      const v = A[e.to]; v.hitT = now; v.hp = e.hp;
      runtime.fxQueue.push({ t: e.blocked ? 'block' : 'hit', x: e.pos.x, y: e.pos.y, z: e.pos.z, kind: e.kind });
      S.floater({ id: e.to, text: e.blocked ? `🛡 ${e.dmg}` : `-${e.dmg}`, x: e.pos.x, y: e.pos.y + 1, z: e.pos.z, blocked: e.blocked });
      e.blocked ? sfx.block() : sfx.hit();
      if (e.to === me) { runtime.kb.x += e.kb.x * 1.3; runtime.kb.z += e.kb.z * 1.3; runtime.shake = Math.min(1, 0.3 + e.dmg / 25); sfx.hurt(); useGame.setState({ hitFlash: now }); }
      if (e.effect && e.to === me) S.toast({ slip: 'You are slippery!', blind: 'Paper in your face!', distract: 'A sheep distracts you!', root: 'Snakes coil around your legs!', sheets: '#REF! — spreadsheet overload!' }[e.effect], 'warn');
      break;
    }
    case 'whiff': break;
    case 'dodged': S.floater({ id: 9, text: 'DODGE!', x: e.pos.x, y: e.pos.y + 1, z: e.pos.z, blocked: true }); break;
    case 'dodge': A[e.slot].rollT = now; if (e.slot !== me) sfx.dodge(); break;
    case 'impact': runtime.fxQueue.push({ t: 'impact', x: e.x, y: e.y, z: e.z, kind: e.k }); break;
    case 'equip': {
      const a = A[e.slot]; a.equipT = now; a.weapon = e.item;
      runtime.fxQueue.push({ t: 'equip', slot: e.slot, funny: !e.correct, penalty: e.penalty });
      break;
    }
    case 'treasure': runtime.fxQueue.push({ t: 'treasure' }); sfx.treasure(); S.toast(`${S.room?.players[e.slot]?.name} found the hidden treasure! +30 HP`, 'good'); break;
    case 'correct': runtime.teleport = { x: e.x, z: e.z }; break;
    case 'respawn': runtime.teleport = { ...SPAWNS[me] }; A.forEach((a, i) => { a.dead = false; a.win = false; a.hp = 100; a.weapon = 'fists'; a.hitT = -99; a.x = a.tx = SPAWNS[i].x; a.z = a.tz = SPAWNS[i].z; }); runtime.kb = { x: 0, z: 0 }; runtime.vel = { x: 0, z: 0, y: 0 }; break;
    case 'over': A[e.winner].win = true; break;
    case 'opponent_left': S.toast('Opponent left the room', 'warn'); break;
    case 'slot': { const old = S.slot; if (old !== e.slot) { runtime.actors[e.slot] = runtime.actors[old]; runtime.actors[old] = makeActor(old); } useGame.setState({ slot: e.slot }); runtime.me = e.slot; break; }
    default: break;
  }
}
