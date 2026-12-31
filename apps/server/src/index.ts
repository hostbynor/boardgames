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

const ALLOWED_ORIGINS = new Set<string>([
  'https://boardgames.hostbynor.id.vn',
  ...(process.env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
]);

function isAllowedOrigin(origin: string | undefined, requireOriginInProd = false): boolean {
  if (!origin) return requireOriginInProd ? process.env.NODE_ENV !== 'production' : true;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  if (process.env.NODE_ENV !== 'production') {
    try {
      const u = new URL(origin);
      if (
        u.hostname === 'localhost' ||
        u.hostname === '127.0.0.1' ||
        u.hostname.startsWith('192.168.') ||
        u.hostname.startsWith('10.')
      ) {
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}

const roomResolveHits = new Map<string, { count: number; resetAt: number }>();

function checkRoomResolveRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = roomResolveHits.get(ip);
  if (!entry || entry.resetAt <= now) {
    roomResolveHits.set(ip, { count: 1, resetAt: now + 60_000 });
    if (roomResolveHits.size > 2000) {
      for (const [k, v] of roomResolveHits) {
        if (v.resetAt <= now) roomResolveHits.delete(k);
      }
    }
    return true;
  }
  if (entry.count >= 25) return false;
  entry.count += 1;
  return true;
}

const app = express();
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  const isHttps = (process.env.TRUST_PROXY === '1' && proto === 'https') || req.secure;
  if (isHttps) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  const wsProto = process.env.NODE_ENV === 'production' ? "wss://boardgames.hostbynor.id.vn" : "ws: wss:";
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",
      "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: https:",
      `connect-src 'self' ${wsProto} https://cloudflareinsights.com`,
    ].join('; ')
  );
  next();
});
app.use(
  cors({
    origin: (origin, callback) => {
      callback(null, isAllowedOrigin(origin));
    },
    credentials: true,
  })
);
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use('/api/auth', createAuthRouter());

app.get('/api/health', (_req, res) => {
  if (process.env.NODE_ENV === 'production') {
    res.json({ ok: true, time: Date.now() });
    return;
  }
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
  const clientIp =
    (process.env.TRUST_PROXY === '1'
      ? String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim()
      : '') ||
    req.socket.remoteAddress ||
    'unknown';
  if (!checkRoomResolveRateLimit(clientIp)) {
    res.status(429).json({ error: 'Quá nhiều yêu cầu. Vui lòng thử lại sau.' });
    return;
  }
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
  app.use(
    express.static(staticDir, {
      setHeaders: (res, filePath) => {
        const rel = path.relative(staticDir, filePath).replace(/\\/g, '/');
        if (rel === 'index.html' || rel === 'sw.js' || rel === 'registerSW.js') {
          res.setHeader('Cache-Control', 'no-cache');
        } else if (rel.startsWith('assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }),
  );
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/matchmake/')) {
      next();
      return;
    }
    if (/\.[a-z0-9]+$/i.test(req.path)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(staticDir, 'index.html'));
  });
}

const httpServer = http.createServer(app);
const gameServer = new Server({
  transport: new WebSocketTransport({
    server: httpServer,
    pingInterval: 10000,
    pingMaxRetries: 3,
    verifyClient: (info, done) => {
      const allowed = isAllowedOrigin(info.origin, true);
      if (!allowed) {
        done(false, 403, 'Forbidden Origin');
        return;
      }
      done(true);
    },
  }),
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
