import { useState, type ReactNode } from 'react';
import type { SsoUser } from '../services/auth';
import type { GuestProfile } from '../services/storage';
import { NorAudioHud } from './NorAudioHud';
import { NorLogo, PixelAvatar } from './NorLogo';

export type NavRoute = 'lobby' | 'guides' | 'history' | 'settings';

interface AppShellProps {
  route: NavRoute;
  onNavigate: (route: NavRoute) => void;
  isOnline: boolean;
  serverReachable: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  profile: GuestProfile;
  inRoom: boolean;
  authStatus?: 'checking' | 'authenticated' | 'unauthenticated';
  ssoMode?: 'oidc' | 'guest';
  ssoUser?: SsoUser | null;
  onLoginSso?: () => void;
  onLogoutSso?: () => void;
  children: ReactNode;
}

export function AppShell({
  route,
  onNavigate,
  isOnline,
  serverReachable,
  theme,
  onToggleTheme,
  profile,
  inRoom,
  authStatus = 'unauthenticated',
  ssoMode = 'guest',
  ssoUser = null,
  onLoginSso,
  onLogoutSso,
  children,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navItems: { id: NavRoute; label: string }[] = [
    { id: 'lobby', label: 'Sảnh chơi' },
    { id: 'guides', label: 'Luật chơi' },
    { id: 'history', label: 'Lịch sử' },
    { id: 'settings', label: 'Cài đặt' },
  ];

  const renderSidebarBody = () => (
    <>
      <div className="seat-card">
        <PixelAvatar seed={profile.avatarSeed} />
        <div className="seat-card__meta">
          <div className="seat-card__name">
            {authStatus === 'checking' ? '...' : profile.name}
          </div>
          <span className="osd" style={{ fontSize: '0.9rem' }}>
            {isOnline && serverReachable ? 'Trực tuyến' : 'Ngoại tuyến'}
          </span>
        </div>
      </div>

      <nav className="app-sidebar__nav" aria-label="Điều hướng chính">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`btn ${route === item.id && !inRoom ? 'btn--primary' : ''}`}
            aria-current={route === item.id && !inRoom ? 'page' : undefined}
            onClick={() => {
              onNavigate(item.id);
              setDrawerOpen(false);
            }}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="stack" style={{ marginTop: 'auto', gap: 'var(--s2)' }}>
        {authStatus !== 'checking' && ssoMode === 'oidc' && (
          ssoUser ? (
            <button type="button" className="btn" onClick={onLogoutSso}>
              Đăng xuất ({ssoUser.username})
            </button>
          ) : (
            <button type="button" className="btn btn--primary" onClick={onLoginSso}>
              Đăng nhập HostByNor
            </button>
          )
        )}
        <button type="button" className="btn" onClick={onToggleTheme}>
          Giao diện: {theme === 'light' ? 'Sáng' : 'Tối'}
        </button>
        <a className="btn" href="https://hostbynor.id.vn">
          ← Trang chính
        </a>
      </div>
    </>
  );

  return (
    <>
      <header className="nor-bar">
        <div className="nor-bar__brand">
          <button
            type="button"
            className="btn mobile-only"
            aria-label="Mở menu"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
            style={{ padding: 'var(--s1) var(--s3)' }}
          >
            ☰
          </button>
          <a
            href="#/"
            aria-label="Về trang chủ boardgames"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('lobby');
            }}
          >
            <NorLogo />
          </a>
          <span className="osd desktop-only">/ boardgames</span>
        </div>

        <div className="nor-bar__actions">
          <span className={`tag ${isOnline && serverReachable ? 'tag--ok' : 'tag--warn'}`}>
            {isOnline && serverReachable ? 'ONLINE' : 'OFFLINE'}
          </span>
          <button
            type="button"
            className="btn nor-bar__theme-btn"
            onClick={onToggleTheme}
            aria-label={theme === 'light' ? 'Chuyển sang giao diện Tối' : 'Chuyển sang giao diện Sáng'}
          >
            {theme === 'light' ? '◐ Tối' : '◑ Sáng'}
          </button>
          <a className="btn desktop-only nor-bar__ext-link" href="https://hostbynor.id.vn">
            ← Nor
          </a>
        </div>
      </header>

      <div className="app-layout">
        <aside className="app-sidebar">{renderSidebarBody()}</aside>
        <main className="app-main">
          <div className="container" style={{ paddingInline: 0 }}>
            {children}
          </div>
        </main>
      </div>

      {drawerOpen && (
        <div className="mobile-drawer" onClick={() => setDrawerOpen(false)}>
          <div className="mobile-drawer__panel" onClick={(e) => e.stopPropagation()}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="osd rec">Menu · boardgames</span>
              <button type="button" className="btn" onClick={() => setDrawerOpen(false)}>
                Đóng
              </button>
            </div>
            {renderSidebarBody()}
          </div>
        </div>
      )}
      {!inRoom && <NorAudioHud variant="floating" />}
    </>
  );
}
