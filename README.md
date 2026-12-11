# SPELL CLASH

3D 1v1 spelling-combat game. React + react-three-fiber client, Node + Socket.IO authoritative server.

## Run

```
npm install
npm run build     # builds client/dist
npm start         # http://localhost:3001  (serves the client + websocket server)
```

Dev mode (hot reload): `npm run dev` → client on http://localhost:5173, server on :3001.
Open the game in two browser windows (or two machines on the same network, using `http://<your-ip>:3001`).
Test: with the server running, `npm test` runs a two-socket end-to-end check (rooms, dice, spelling, combat, reconnect, KO).

## Controls
WASD move · Shift sprint · Ctrl walk · Space jump · Q dodge-roll · LMB light attack · E heavy (hold to charge the bow) · RMB block · F open the hidden treasure.
Click the canvas to capture the mouse; Esc releases it.

## Layout
- `shared/rules.js` – categories, exact-spelling answer map, weapon stats (used by server; read by client UI)
- `shared/world.js` – deterministic terrain/colliders used by both sides
- `server/rooms.js` – rooms, dice, spelling validation, projectiles, damage, health, disconnect/reconnect, cleanup
- `client/src/game` – 3D world, characters, items, controller, effects; `client/src/ui` – menus, HUD, overlays

## Deploying later (Vercel client + your own server)
Vercel cannot host the Socket.IO server (no persistent WebSockets), so split it:
1. Run `server/` on any Node host with WebSocket support (your server). It listens on `PORT` (default 3001) and allows any origin.
2. Deploy `client/` to Vercel (root directory `client`, uses `client/vercel.json`) with the env var
   `VITE_SERVER=https://your-server-domain` set at build time. Without it the client connects to the same origin it is served from (what localhost does now).
