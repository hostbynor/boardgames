import crypto from 'node:crypto';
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
  username: string;
  name: string;
  avatarSeed: string;
  exp: number;
}

let cachedDiscovery: { issuer: string; doc: OidcDiscoveryDoc; fetchedAt: number } | null = null;
let cachedJwks: { uri: string; jwks: ReturnType<typeof createRemoteJWKSet> } | null = null;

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

function sanitizeReturnTo(raw: string): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return '/';
  return raw;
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
  const user = verifyHmacJson<BoardgamesAuthUser>(token, sessionSecret);
  if (!user || user.exp < Math.floor(Date.now() / 1000) || !user.id) return null;
  return user;
}

export function createAuthRouter(): express.Router {
  const router = express.Router();
  router.use((_req: Request, res: Response, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  router.get('/config', (_req: Request, res: Response) => {
    res.json({
      mode: isOidcEnabled() ? 'oidc' : 'guest',
      loginUrl: '/api/auth/oidc/login',
      logoutUrl: '/api/auth/oidc/logout',
    });
  });

  router.get('/me', (req: Request, res: Response) => {
    const user = verifySessionFromCookieHeader(req.headers.cookie);
    if (!user) {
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

      res.setHeader(
        'Set-Cookie',
        `bg_oidc_tx=${encodeURIComponent(signHmacJson(tx, cfg.sessionSecret))}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=600`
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
    const cookies = parseCookieHeader(req.headers.cookie);
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const tx = verifyHmacJson<OidcTxState>(cookies.bg_oidc_tx || '', cfg.sessionSecret);

    if (!tx || tx.exp < Math.floor(Date.now() / 1000) || tx.state !== state || !code) {
      res.status(400).send('Phiên xác thực SSO không hợp lệ hoặc đã hết hạn.');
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

      const username = String(payload.preferred_username || payload.nickname || payload.email || sub)
        .trim()
        .slice(0, 40);
      const name = String(payload.name || payload.preferred_username || username).trim().slice(0, 60);

      const sessionUser: BoardgamesAuthUser = {
        id: `sso_${sub.slice(0, 24)}`,
        username,
        name,
        avatarSeed: sub,
        exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 14,
      };

      res.setHeader('Set-Cookie', [
        `bg_oidc_tx=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0`,
        `bg_session=${encodeURIComponent(signHmacJson(sessionUser, cfg.sessionSecret))}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=${60 * 60 * 24 * 14}`,
        `bg_id_token=${encodeURIComponent(tokenJson.id_token)}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=${60 * 60 * 24}`,
      ]);

      if (tx.popup) {
        res.status(200).type('html').send(`<!DOCTYPE html><html><body><script>
if (window.opener) {
  window.opener.postMessage({ type: 'hostbynor-sso-success' }, window.location.origin);
  window.close();
} else {
  window.location.replace(${JSON.stringify(tx.returnTo)});
}
</script><p>Đăng nhập thành công. Đang đóng cửa sổ...</p></body></html>`);
        return;
      }

      res.redirect(302, tx.returnTo);
    } catch (err: any) {
      res.status(400).send(err?.message || 'Đăng nhập SSO thất bại.');
    }
  });

  router.get('/oidc/logout', async (req: Request, res: Response) => {
    const cfg = getOidcConfig();
    const cookies = parseCookieHeader(req.headers.cookie);
    const idTokenHint = cookies.bg_id_token || '';
    res.setHeader('Set-Cookie', [
      `bg_session=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0`,
      `bg_id_token=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0`,
    ]);
    if (!isOidcEnabled()) {
      res.redirect(302, '/');
      return;
    }
    try {
      const doc = await getDiscovery(cfg.issuer);
      if (!doc.end_session_endpoint) {
        res.redirect(302, cfg.postLogoutUri);
        return;
      }
      const endUrl = new URL(doc.end_session_endpoint);
      if (idTokenHint) endUrl.searchParams.set('id_token_hint', idTokenHint);
      endUrl.searchParams.set('post_logout_redirect_uri', cfg.postLogoutUri);
      res.redirect(302, endUrl.toString());
    } catch {
      res.redirect(302, cfg.postLogoutUri);
    }
  });

  return router;
}
