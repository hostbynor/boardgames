export interface SsoUser {
  id: string;
  username: string;
  name: string;
  avatarSeed: string;
}

export async function fetchSsoConfig(): Promise<{ mode: 'oidc' | 'guest'; loginUrl: string; logoutUrl: string }> {
  try {
    const res = await fetch('/api/auth/config', { credentials: 'same-origin', cache: 'no-store' });
    if (!res.ok) throw new Error('failed');
    return (await res.json()) as { mode: 'oidc' | 'guest'; loginUrl: string; logoutUrl: string };
  } catch {
    return { mode: 'guest', loginUrl: '/api/auth/oidc/login', logoutUrl: '/api/auth/oidc/logout' };
  }
}

export async function fetchSsoUser(): Promise<SsoUser | null> {
  try {
    const res = await fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as { user?: SsoUser | null };
    return data.user ?? null;
  } catch {
    return null;
  }
}

export function openSsoPopup(onSuccess: () => void, onError?: (message: string) => void): void {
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

  let finished = false;
  let bc: BroadcastChannel | null = null;
  let closeTimer: number | null = null;

  const cleanup = () => {
    if (finished) return;
    finished = true;
    window.removeEventListener('message', onMessage);
    bc?.close();
    if (closeTimer !== null) window.clearInterval(closeTimer);
  };

  const handlePayload = (data: unknown) => {
    if (!data || typeof data !== 'object') return;
    const msg = data as { type?: string; error?: string };
    if (msg.type === 'hostbynor-sso-success') {
      cleanup();
      onSuccess();
    } else if (msg.type === 'hostbynor-sso-error') {
      cleanup();
      onError?.(msg.error || 'Đăng nhập SSO thất bại.');
    }
  };

  const onMessage = (event: MessageEvent) => {
    if (event.origin !== window.location.origin) return;
    handlePayload(event.data);
  };
  window.addEventListener('message', onMessage);

  try {
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel('hostbynor-sso');
      bc.onmessage = (event: MessageEvent) => handlePayload(event.data);
    }
  } catch {
    bc = null;
  }

  closeTimer = window.setInterval(() => {
    if (popup.closed) {
      cleanup();
      window.setTimeout(() => {
        void fetchSsoUser().then((user) => {
          if (user) onSuccess();
        });
      }, 250);
    }
  }, 600);
}
