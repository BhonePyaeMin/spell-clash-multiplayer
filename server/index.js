import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server } from 'socket.io';
import { attach } from './rooms.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: true }, pingInterval: 5000, pingTimeout: 8000 });

app.get('/health', (_req, res) => res.json({ ok: true }));
const dist = path.join(__dirname, '../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}
attach(io);

const PORT = process.env.PORT || 3001;
server.listen(PORT, '0.0.0.0', () => console.log(`SPELL CLASH server on http://localhost:${PORT}`));
