import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import cors from 'cors';
import express from 'express';
import { FULL_GAME_CATALOG } from '@boardgames/game-core';
import { createAuthRouter } from './auth.js';
import { GenericGameRoom } from './rooms/GenericGameRoom.js';
import { getPresenceSummary, PresenceRoom, resolveRoomIdByCode } from './rooms/PresenceRoom.js';

const staticDir = process.env.STATIC_DIR ? path.resolve(process.env.STATIC_DIR) : '';
const PORT = Number(process.env.SERVER_PORT ?? (staticDir ? process.env.PORT : undefined) ?? 2567);

function getLanAddresses(): string[] {
  const nets = os.networkInterfaces();
  const ips: string[] = [];
  for (const list of Object.values(nets)) {
    for (const info of list ?? []) {
      if (info.family === 'IPv4' && !info.internal) {
        ips.push(info.address);
      }
    }
  }
  return ips;
}

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use('/api/auth', createAuthRouter());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: Date.now(), lanIps: getLanAddresses(), port: PORT });
});

app.get('/api/online', (_req, res) => {
  const { total, idle, playing } = getPresenceSummary();
  res.json({ total, idle, playing });
});

app.get('/api/rooms', (req, res) => {
  const gameId = typeof req.query.gameId === 'string' ? req.query.gameId : '';
  const { rooms } = getPresenceSummary();
  res.json({
    rooms: gameId ? rooms.filter((r) => r.gameId === gameId) : rooms,
  });
});

app.get('/api/rooms/resolve/:code', (req, res) => {
  const roomId = resolveRoomIdByCode(req.params.code);
  if (!roomId) {
    res.status(404).json({ error: 'Không tìm thấy phòng với mã này.' });
    return;
  }
  res.json({ roomId });
});

app.get('/api/catalog', (_req, res) => {
  res.json({ games: FULL_GAME_CATALOG });
});

app.get('/api/announcement', (_req, res) => {
  res.json({
    id: '2026-12-01-launch',
    message: 'boardgames · Nor: Hỗ trợ chơi Online qua LAN/WebSocket và Offline 100% trên điện thoại & máy tính.',
  });
});

if (staticDir && fs.existsSync(staticDir)) {
  app.use(express.static(staticDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/matchmake/')) {
      next();
      return;
    }
    res.sendFile(path.join(staticDir, 'index.html'));
  });
}

const httpServer = http.createServer(app);
const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer }),
});

gameServer.define('presence', PresenceRoom);
gameServer.define('game_room', GenericGameRoom);

void gameServer.listen(PORT, '0.0.0.0').then(() => {
  const ips = getLanAddresses();
  console.log(`[boardgames/server] listening on http://localhost:${PORT}`);
  for (const ip of ips) {
    console.log(`[boardgames/server] LAN: http://${ip}:${PORT}`);
  }
});
