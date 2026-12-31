import crypto from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Request, Response } from 'express';
import express from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';

interface OidcDiscoveryDoc {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri: string;
  end_session_endpoint?: string;
}

interface OidcTxState {
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
  popup: boolean;
  exp: number;
}

export interface BoardgamesAuthUser {
  id: string;
  sub: string;
  sid?: string;
  username: string;
  name: string;
  avatarSeed: string;
  iat: number;
  exp: number;
}

interface DisconnectableClient {
  leave: (code?: number) => void;
}

const SESSION_TTL_SECONDS = 60 * 60 * 24; // 24 hours (aligned with id_token TTL)
const BACKCHANNEL_LOGOUT_EVENT = 'http://schemas.openid.net/event/backchannel-logout';

let cachedDiscovery: { issuer: string; doc: OidcDiscoveryDoc; fetchedAt: number } | null = null;
let cachedJwks: { uri: string; jwks: ReturnType<typeof createRemoteJWKSet> } | null = null;

// In-memory revocation store for OpenID Connect Back-Channel Logout 1.0
const revokedSids = new Map<string, number>(); // sid -> expiresAtSec
const revokedSubBefore = new Map<string, { revokedAt: number; expiresAt: number }>();
const activeWsClients = new Map<DisconnectableClient, { sub: string; sid?: string }>();

function pruneRevocations(nowSec: number): void {
  for (const [sid, exp] of revokedSids.entries()) {
    if (exp <= nowSec) revokedSids.delete(sid);
  }
  for (const [sub, rec] of revokedSubBefore.entries()) {
    if (rec.expiresAt <= nowSec) revokedSubBefore.delete(sub);
  }
}

export function registerActiveWsClient(client: DisconnectableClient, auth?: BoardgamesAuthUser | null): void {
  if (!auth?.sub) return;
  activeWsClients.set(client, { sub: auth.sub, sid: auth.sid });
}

export function unregisterActiveWsClient(client: DisconnectableClient): void {
  activeWsClients.delete(client);
}

function kickMatchingWsClients(sid?: string, sub?: string): number {
  let kicked = 0;
  for (const [client, meta] of activeWsClients.entries()) {
    const sidMatch = Boolean(sid && meta.sid && meta.sid === sid);
    const subMatch = Boolean(!sid && sub && meta.sub === sub);
    if (sidMatch || subMatch) {
      activeWsClients.delete(client);
      try {
        client.leave(4001);
      } catch {
        // ignore already closed socket
      }
      kicked += 1;
    }
  }
  return kicked;
}

function getOidcConfig() {
  const issuer = (process.env.OIDC_ISSUER_URL || '').trim().replace(/\/+$/, '');
  const clientId = (process.env.OIDC_CLIENT_ID || '').trim();
  const clientSecret = (process.env.OIDC_CLIENT_SECRET || '').trim();
  const redirectUri = (process.env.OIDC_REDIRECT_URI || '').trim();
  const postLogoutUri = (process.env.OIDC_POST_LOGOUT_URI || '/').trim();
  const sessionSecret = (process.env.SESSION_SECRET || '').trim();
  return { issuer, clientId, clientSecret, redirectUri, postLogoutUri, sessionSecret };
}

export function isOidcEnabled(): boolean {
  const cfg = getOidcConfig();
  return Boolean(cfg.issuer && cfg.clientId && cfg.clientSecret && cfg.redirectUri && cfg.sessionSecret);
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isHttpsRequest(req: IncomingMessage): boolean {
  if (process.env.TRUST_PROXY === '1') {
    const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
    if (proto === 'https') return true;
    if (proto === 'http') return false;
  }
  return Boolean((req.socket as { encrypted?: boolean } | undefined)?.encrypted);
}

function isSameOriginPost(req: IncomingMessage): boolean {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
  if (!host) return false;
  const origin = String(req.headers.origin || '').trim();
  if (origin) {
    try {
      return new URL(origin).host.toLowerCase() === host;
    } catch {
      return false;
    }
  }
  const referer = String(req.headers.referer || '').trim();
  if (referer) {
    try {
      return new URL(referer).host.toLowerCase() === host;
    } catch {
      return false;
    }
  }
  return false;
}

const seenLogoutJtis = new Map<string, number>();

export function isSessionRevokedForClient(auth?: BoardgamesAuthUser | null): boolean {
  if (!auth?.sub) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  pruneRevocations(nowSec);
  if (auth.sid) {
    const sidExp = revokedSids.get(auth.sid);
    if (sidExp && sidExp > nowSec) return true;
  }
  const subRev = revokedSubBefore.get(auth.sub);
  if (subRev && subRev.expiresAt > nowSec && auth.iat <= subRev.revokedAt) {
    return true;
  }
  return false;
}

export function isClusterInternalRequest(req: IncomingMessage): boolean {
  const externalProxyHeaders = [
    'cf-connecting-ip',
    'x-forwarded-for',
    'x-forwarded-host',
    'x-real-ip',
    'forwarded',
  ];
  for (const h of externalProxyHeaders) {
    if (req.headers[h]) return false;
  }

  const rawAddr = String(req.socket?.remoteAddress || '').trim();
  if (!rawAddr) return false;
  const ip = rawAddr.startsWith('::ffff:') ? rawAddr.slice(7) : rawAddr;
  if (ip === '127.0.0.1' || ip === '::1') return true;

  const parts = ip.split('.').map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function fromBase64Url(input: string): string {
  const pad = input.length % 4 === 0 ? '' : '='.repeat(4 - (input.length % 4));
  return Buffer.from(input.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64').toString('utf8');
}

function deriveSubKey(secret: string, purpose: string): string {
  return crypto.createHmac('sha256', secret).update(`bg:${purpose}`).digest('hex');
}

function signHmacJson(payload: unknown, secret: string): string {
  const data = toBase64Url(JSON.stringify(payload));
  const sig = toBase64Url(crypto.createHmac('sha256', secret).update(data).digest());
  return `${data}.${sig}`;
}

function verifyHmacJson<T>(token: string, secret: string): T | null {
  if (!token || !secret) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;
  const expected = toBase64Url(crypto.createHmac('sha256', secret).update(data).digest());
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(fromBase64Url(data)) as T;
  } catch {
    return null;
  }
}

export function sanitizeReturnTo(raw: string): string {
  if (!raw || typeof raw !== 'string') return '/';
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return '/';
  if (/[\u0000-\u001f\u007f<>]/.test(raw)) return '/';
  try {
    const parsed = new URL(raw, 'https://invalid.local');
    if (parsed.origin !== 'https://invalid.local') return '/';
    const normalized = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    if (!normalized.startsWith('/') || normalized.startsWith('//')) return '/';
    return normalized;
  } catch {
    return '/';
  }
}

function escapeInlineJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function renderPopupCallbackHtml(opts: { ok: boolean; returnTo?: string; error?: string }): string {
  const safeReturnTo = sanitizeReturnTo(opts.returnTo || '/');
  const payload = opts.ok
    ? { type: 'hostbynor-sso-success' }
    : { type: 'hostbynor-sso-error', error: String(opts.error || 'Đăng nhập SSO thất bại.').slice(0, 200) };
  const messageText = opts.ok
    ? 'Đăng nhập thành công. Đang đóng cửa sổ...'
    : 'Đăng nhập SSO không thành công. Bạn có thể đóng cửa sổ này.';

  return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>HostByNor SSO</title></head><body><p>${messageText}</p><script>
(function () {
  var msg = ${escapeInlineJson(payload)};
  var fallback = ${escapeInlineJson(safeReturnTo)};
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      var bc = new BroadcastChannel('hostbynor-sso');
      bc.postMessage(msg);
      bc.close();
    }
  } catch (e) {}
  try {
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage(msg, window.location.origin);
    }
  } catch (e) {}
  try {
    window.close();
  } catch (e) {}
  if (msg.type === 'hostbynor-sso-success') {
    window.setTimeout(function () {
      window.location.replace(fallback);
    }, 350);
  }
})();
</script></body></html>`;
}

function isAbsoluteHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

async function getDiscovery(issuer: string): Promise<OidcDiscoveryDoc> {
  const now = Date.now();
  if (cachedDiscovery && cachedDiscovery.issuer === issuer && now - cachedDiscovery.fetchedAt < 300_000) {
    return cachedDiscovery.doc;
  }
  const res = await fetch(`${issuer}/.well-known/openid-configuration`);
  if (!res.ok) throw new Error(`OIDC discovery failed (${res.status})`);
  const doc = (await res.json()) as OidcDiscoveryDoc;
  cachedDiscovery = { issuer, doc, fetchedAt: now };
  return doc;
}

function getJwks(jwksUri: string) {
  if (!cachedJwks || cachedJwks.uri !== jwksUri) {
    cachedJwks = { uri: jwksUri, jwks: createRemoteJWKSet(new URL(jwksUri)) };
  }
  return cachedJwks.jwks;
}

export function verifySessionFromCookieHeader(cookieHeader: string | undefined): BoardgamesAuthUser | null {
  const { sessionSecret } = getOidcConfig();
  if (!sessionSecret) return null;
  const cookies = parseCookieHeader(cookieHeader);
  const token = cookies.bg_session || '';
  const user = verifyHmacJson<BoardgamesAuthUser>(token, deriveSubKey(sessionSecret, 'session'));
  const nowSec = Math.floor(Date.now() / 1000);
  if (!user || user.exp <= nowSec || !user.id) return null;

  pruneRevocations(nowSec);
  if (user.sid && revokedSids.has(user.sid)) {
    return null;
  }
  if (user.sub) {
    const subRev = revokedSubBefore.get(user.sub);
    if (subRev && subRev.revokedAt >= (user.iat || 0)) {
      return null;
    }
  }
  return user;
}

export function createAuthRouter(): express.Router {
  const router = express.Router();

  router.get('/config', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      mode: isOidcEnabled() ? 'oidc' : 'guest',
      loginUrl: '/api/auth/oidc/login',
      logoutUrl: '/api/auth/oidc/logout',
    });
  });

  router.get('/me', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const user = verifySessionFromCookieHeader(req.headers.cookie);
    if (!user) {
      const cookies = parseCookieHeader(req.headers.cookie);
      if (cookies.bg_session || cookies.bg_id_token) {
        const secureFlag = isHttpsRequest(req) ? '; Secure' : '';
        res.setHeader('Set-Cookie', [
          `bg_session=; Path=/; HttpOnly; SameSite=Lax${secureFlag}; Max-Age=0`,
          `bg_id_token=; Path=/; HttpOnly; SameSite=Lax${secureFlag}; Max-Age=0`,
        ]);
      }
      res.status(401).json({ user: null });
      return;
    }
    res.json({ user: { id: user.id, username: user.username, name: user.name, avatarSeed: user.avatarSeed } });
  });

  router.get('/oidc/login', async (req: Request, res: Response) => {
    if (!isOidcEnabled()) {
      res.status(404).json({ error: 'OIDC chưa được cấu hình.' });
      return;
    }
    try {
      const cfg = getOidcConfig();
      const doc = await getDiscovery(cfg.issuer);
      const returnTo = sanitizeReturnTo(typeof req.query.returnTo === 'string' ? req.query.returnTo : '/');
      const popup = req.query.popup === '1';

      const state = toBase64Url(crypto.randomBytes(24));
      const nonce = toBase64Url(crypto.randomBytes(24));
      const codeVerifier = toBase64Url(crypto.randomBytes(32));
      const codeChallenge = toBase64Url(crypto.createHash('sha256').update(codeVerifier).digest());

      const tx: OidcTxState = {
        state,
        nonce,
        codeVerifier,
        returnTo,
        popup,
        exp: Math.floor(Date.now() / 1000) + 600,
      };

      const authUrl = new URL(doc.authorization_endpoint);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('client_id', cfg.clientId);
      authUrl.searchParams.set('redirect_uri', cfg.redirectUri);
      authUrl.searchParams.set('scope', 'openid profile email');
      authUrl.searchParams.set('state', state);
      authUrl.searchParams.set('nonce', nonce);
      authUrl.searchParams.set('code_challenge', codeChallenge);
      authUrl.searchParams.set('code_challenge_method', 'S256');
      if (popup) {
        authUrl.searchParams.set('display', 'popup');
      }

      const secureFlag = isHttpsRequest(req) ? '; Secure' : '';
      res.setHeader(
        'Set-Cookie',
        `bg_oidc_tx=${encodeURIComponent(signHmacJson(tx, deriveSubKey(cfg.sessionSecret, 'oidc_tx')))}; Path=/; HttpOnly; SameSite=Lax${secureFlag}; Max-Age=600`
      );
      res.redirect(302, authUrl.toString());
    } catch (err: any) {
      res.status(500).send(err?.message || 'Không thể khởi tạo đăng nhập SSO.');
    }
  });

  router.get('/oidc/callback', async (req: Request, res: Response) => {
    if (!isOidcEnabled()) {
      res.status(404).send('OIDC chưa được cấu hình.');
      return;
    }
    const cfg = getOidcConfig();
    const secureFlag = isHttpsRequest(req) ? '; Secure' : '';
    const cookies = parseCookieHeader(req.headers.cookie);
    const oidcError = typeof req.query.error === 'string' ? req.query.error : '';
    const oidcErrorDesc = typeof req.query.error_description === 'string' ? req.query.error_description : '';
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const tx = verifyHmacJson<OidcTxState>(cookies.bg_oidc_tx || '', deriveSubKey(cfg.sessionSecret, 'oidc_tx'));

    if (oidcError) {
      res.setHeader('Set-Cookie', `bg_oidc_tx=; Path=/; HttpOnly; SameSite=Lax${secureFlag}; Max-Age=0`);
      const errMsg = oidcErrorDesc || `Đăng nhập SSO bị hủy (${oidcError}).`;
      if (tx?.popup) {
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; base-uri 'none'");
        res.status(200).type('html').send(renderPopupCallbackHtml({ ok: false, error: errMsg }));
        return;
      }
      res.redirect(302, '/');
      return;
    }

    if (!tx || tx.exp < Math.floor(Date.now() / 1000) || tx.state !== state || !code) {
      res.setHeader('Set-Cookie', `bg_oidc_tx=; Path=/; HttpOnly; SameSite=Lax${secureFlag}; Max-Age=0`);
      const errMsg = 'Phiên xác thực SSO không hợp lệ hoặc đã hết hạn.';
      if (tx?.popup) {
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; base-uri 'none'");
        res.status(400).type('html').send(renderPopupCallbackHtml({ ok: false, error: errMsg }));
        return;
      }
      res.status(400).send(errMsg);
      return;
    }

    try {
      const doc = await getDiscovery(cfg.issuer);
      const body = new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: cfg.redirectUri,
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        code_verifier: tx.codeVerifier,
      });

      const tokenRes = await fetch(doc.token_endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });
      if (!tokenRes.ok) throw new Error(`OIDC token exchange failed (${tokenRes.status})`);
      const tokenJson = (await tokenRes.json()) as { id_token?: string };
      if (!tokenJson.id_token) throw new Error('Missing id_token');

      const { payload } = await jwtVerify(tokenJson.id_token, getJwks(doc.jwks_uri), {
        issuer: doc.issuer,
        audience: cfg.clientId,
      });
      if (payload.nonce !== tx.nonce) throw new Error('OIDC nonce mismatch');

      const sub = String(payload.sub || '').trim();
      if (!sub) throw new Error('Missing sub claim');
      const sid = typeof payload.sid === 'string' && payload.sid.trim() ? payload.sid.trim() : undefined;

      const username = String(payload.preferred_username || payload.nickname || payload.email || sub)
        .trim()
        .slice(0, 40);
      const name = String(payload.name || payload.preferred_username || username).trim().slice(0, 60);

      const nowSec = Math.floor(Date.now() / 1000);
      const sessionUser: BoardgamesAuthUser = {
        id: `sso_${sub.slice(0, 24)}`,
        sub,
        sid,
        username,
        name,
        avatarSeed: sub,
        iat: nowSec,
        exp: nowSec + SESSION_TTL_SECONDS,
      };

      res.setHeader('Set-Cookie', [
        `bg_oidc_tx=; Path=/; HttpOnly; SameSite=Lax${secureFlag}; Max-Age=0`,
        `bg_session=${encodeURIComponent(signHmacJson(sessionUser, deriveSubKey(cfg.sessionSecret, 'session')))}; Path=/; HttpOnly; SameSite=Lax${secureFlag}; Max-Age=${SESSION_TTL_SECONDS}`,
        `bg_id_token=${encodeURIComponent(tokenJson.id_token)}; Path=/; HttpOnly; SameSite=Lax${secureFlag}; Max-Age=${SESSION_TTL_SECONDS}`,
      ]);

      const safeReturnTo = sanitizeReturnTo(tx.returnTo);
      if (tx.popup) {
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; base-uri 'none'");
        res.status(200).type('html').send(renderPopupCallbackHtml({ ok: true, returnTo: safeReturnTo }));
        return;
      }

      res.redirect(302, safeReturnTo);
    } catch (err: any) {
      res.setHeader('Set-Cookie', `bg_oidc_tx=; Path=/; HttpOnly; SameSite=Lax${secureFlag}; Max-Age=0`);
      const errMsg = err?.message || 'Đăng nhập SSO thất bại.';
      if (tx.popup) {
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; base-uri 'none'");
        res.status(400).type('html').send(renderPopupCallbackHtml({ ok: false, error: errMsg }));
        return;
      }
      res.status(400).send(errMsg);
    }
  });

  // OpenID Connect Back-Channel Logout 1.0 (cluster-internal K3s only)
  router.post('/oidc/backchannel-logout', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!isClusterInternalRequest(req)) {
      console.warn('[Boardgames][Back-Channel Logout] Rejected non-cluster request');
      res.status(403).json({ error: 'Forbidden: cluster-internal endpoint only.' });
      return;
    }
    if (!isOidcEnabled()) {
      res.status(404).json({ error: 'OIDC chưa được cấu hình.' });
      return;
    }
    try {
      const logoutToken = typeof req.body?.logout_token === 'string' ? req.body.logout_token : '';
      if (!logoutToken || logoutToken.length > 8192) {
        throw new Error('Missing or invalid logout_token');
      }
      const cfg = getOidcConfig();
      const doc = await getDiscovery(cfg.issuer);
      const { payload } = await jwtVerify(logoutToken, getJwks(doc.jwks_uri), {
        issuer: doc.issuer,
        audience: cfg.clientId,
      });

      if (payload.nonce !== undefined) {
        throw new Error('logout_token MUST NOT contain nonce');
      }
      const events = payload.events as Record<string, unknown> | undefined;
      if (!events || typeof events !== 'object' || !(BACKCHANNEL_LOGOUT_EVENT in events)) {
        throw new Error('logout_token missing backchannel-logout event');
      }

      const sid = typeof payload.sid === 'string' && payload.sid.trim() ? payload.sid.trim() : undefined;
      const sub = typeof payload.sub === 'string' && payload.sub.trim() ? payload.sub.trim() : undefined;
      if (!sid && !sub) {
        throw new Error('logout_token must contain sid or sub');
      }

      const nowSec = Math.floor(Date.now() / 1000);
      const jti = typeof payload.jti === 'string' && payload.jti.trim() ? payload.jti.trim() : undefined;
      if (jti) {
        for (const [seenJti, expSec] of seenLogoutJtis) {
          if (expSec <= nowSec) seenLogoutJtis.delete(seenJti);
        }
        if (seenLogoutJtis.has(jti)) {
          throw new Error('Replayed logout_token jti');
        }
        const exp = typeof payload.exp === 'number' && payload.exp > nowSec ? payload.exp : nowSec + 300;
        seenLogoutJtis.set(jti, exp);
        if (seenLogoutJtis.size > 5000) {
          const oldest = seenLogoutJtis.keys().next().value;
          if (oldest) seenLogoutJtis.delete(oldest);
        }
      }
      const expiresAt = nowSec + SESSION_TTL_SECONDS + 3600;
      pruneRevocations(nowSec);
      if (sid) {
        revokedSids.set(sid, expiresAt);
      } else if (sub) {
        revokedSubBefore.set(sub, { revokedAt: nowSec, expiresAt });
      }
      const kicked = kickMatchingWsClients(sid, sub);
      console.info(
        `[Boardgames][Back-Channel Logout] Revoked sid=${sid ?? '-'} sub=${sub ?? '-'} kickedWs=${kicked}`
      );
      res.status(200).json({ ok: true });
    } catch (err: any) {
      console.warn('[Boardgames][Back-Channel Logout] Invalid logout_token:', err?.message);
      res.status(400).json({ error: err?.message || 'Invalid logout_token' });
    }
  });

  router.post('/oidc/logout', async (req: Request, res: Response) => {
    if (!isSameOriginPost(req)) {
      res.status(403).json({ error: 'Invalid origin for logout request.' });
      return;
    }
    const cfg = getOidcConfig();
    const secureFlag = isHttpsRequest(req) ? '; Secure' : '';
    const cookies = parseCookieHeader(req.headers.cookie);
    const idTokenHint = cookies.bg_id_token || '';
    const user = verifySessionFromCookieHeader(req.headers.cookie);
    if (user) {
      const nowSec = Math.floor(Date.now() / 1000);
      const expiresAt = Math.max(user.exp, nowSec + 60);
      pruneRevocations(nowSec);
      if (user.sid) {
        revokedSids.set(user.sid, expiresAt);
      } else if (user.sub) {
        revokedSubBefore.set(user.sub, { revokedAt: nowSec, expiresAt });
      }
      kickMatchingWsClients(user.sid, user.sub);
    }
    res.setHeader('Set-Cookie', [
      `bg_session=; Path=/; HttpOnly; SameSite=Lax${secureFlag}; Max-Age=0`,
      `bg_id_token=; Path=/; HttpOnly; SameSite=Lax${secureFlag}; Max-Age=0`,
    ]);
    if (!isOidcEnabled()) {
      res.json({ ok: true, logoutUrl: '/' });
      return;
    }
    try {
      const doc = await getDiscovery(cfg.issuer);
      if (!doc.end_session_endpoint) {
        res.json({ ok: true, logoutUrl: cfg.postLogoutUri });
        return;
      }
      const endUrl = new URL(doc.end_session_endpoint);
      if (idTokenHint) endUrl.searchParams.set('id_token_hint', idTokenHint);
      if (isAbsoluteHttpUrl(cfg.postLogoutUri)) {
        endUrl.searchParams.set('post_logout_redirect_uri', cfg.postLogoutUri);
      }
      res.json({ ok: true, logoutUrl: endUrl.toString() });
    } catch {
      res.json({ ok: true, logoutUrl: cfg.postLogoutUri });
    }
  });

  return router;
}
