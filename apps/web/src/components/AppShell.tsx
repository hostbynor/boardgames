import { useState, type ReactNode } from 'react';
import type { GuestProfile } from '../services/storage';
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
          <div className="seat-card__name">{profile.name}</div>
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
            onClick={() => {
              onNavigate(item.id);
              setDrawerOpen(false);
            }}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="stack" style={{ marginTop: 'auto' }}>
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
            onClick={() => setDrawerOpen(true)}
          >
            Menu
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
          <span className="osd">/ boardgames</span>
        </div>

        <div className="row">
          <span className={`tag ${isOnline && serverReachable ? 'tag--ok' : 'tag--warn'}`}>
            {isOnline && serverReachable ? 'ONLINE' : 'OFFLINE'}
          </span>
          <a className="btn" href="https://hostbynor.id.vn">
            ← Trang chính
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
              <span className="osd rec">Menu</span>
              <button type="button" className="btn" onClick={() => setDrawerOpen(false)}>
                Đóng
              </button>
            </div>
            {renderSidebarBody()}
          </div>
        </div>
      )}
    </>
  );
}
