export interface SsoUser {
  id: string;
  username: string;
  name: string;
  avatarSeed: string;
}

export async function fetchSsoConfig(): Promise<{ mode: 'oidc' | 'guest'; loginUrl: string; logoutUrl: string }> {
  try {
    const res = await fetch('/api/auth/config', { credentials: 'same-origin' });
    if (!res.ok) throw new Error('failed');
    return (await res.json()) as { mode: 'oidc' | 'guest'; loginUrl: string; logoutUrl: string };
  } catch {
    return { mode: 'guest', loginUrl: '/api/auth/oidc/login', logoutUrl: '/api/auth/oidc/logout' };
  }
}

export async function fetchSsoUser(): Promise<SsoUser | null> {
  try {
    const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
    if (!res.ok) return null;
    const data = (await res.json()) as { user?: SsoUser | null };
    return data.user ?? null;
  } catch {
    return null;
  }
}

export function openSsoPopup(onSuccess: () => void): void {
  const returnTo = encodeURIComponent(window.location.pathname + window.location.search);
  const url = `/api/auth/oidc/login?popup=1&returnTo=${returnTo}`;
  const w = 480;
  const h = 700;
  const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - w) / 2));
  const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - h) / 2));
  const popup = window.open(url, 'hostbynor-sso', `width=${w},height=${h},left=${left},top=${top},popup=yes`);
  if (!popup) {
    window.location.assign(`/api/auth/oidc/login?returnTo=${returnTo}`);
    return;
  }
  let closedTimer: number | null = null;
  const cleanup = () => {
    window.removeEventListener('message', handler);
    if (closedTimer !== null) {
      window.clearInterval(closedTimer);
      closedTimer = null;
    }
  };
  const handler = (event: MessageEvent) => {
    if (event.origin !== window.location.origin) return;
    if (event.source !== popup) return;
    if (event.data?.type !== 'hostbynor-sso-success') return;
    cleanup();
    onSuccess();
  };
  window.addEventListener('message', handler);
  closedTimer = window.setInterval(() => {
    if (popup.closed) cleanup();
  }, 500);
}
