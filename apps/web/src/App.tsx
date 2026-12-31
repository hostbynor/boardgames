import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { FULL_GAME_CATALOG, getGamePlugin, type GamePlugin } from '@boardgames/game-core';
import type { CreateRoomOptions, GameSessionTransport, PresenceSummary } from '@boardgames/protocol';
import { AppShell, type NavRoute } from './components/AppShell';
import { CreateRoomDialog } from './components/CreateRoomDialog';
import { TabletopShell } from './components/tabletop/TabletopShell';
import { getFxEnabled, setFxEnabled, useBoardFx } from './fx/useBoardFx';
import { getGameScreen } from './games/registry';
import { useGameSession } from './hooks/useGameSession';
import {
  ColyseusTransport,
  connectPresence,
  getServerHttpBase,
  type ColyseusTransportCallbacks,
} from './services/ColyseusTransport';
import { fetchSsoConfig, fetchSsoUser, openSsoPopup, type SsoUser } from './services/auth';
import { LocalEngineTransport } from './services/LocalEngineTransport';
import { initNorAudio, norAudio } from './services/norAudio';
import {
  applyDocumentTheme,
  getOrCreateProfile,
  getStoredTheme,
  hasManualThemeOverride,
  listMatchHistory,
  recordMatchHistory,
  saveProfile,
  setStoredTheme,
  type GuestProfile,
  type MatchHistoryRecord,
} from './services/storage';
import { synthKit } from './services/synthKit';
import { getGameSkin } from './skins/registry';

type LobbyGroup = 'all' | 'board' | 'card' | 'party' | 'sport';

const SPORT_IDS = new Set(['bowling', 'bi-a']);
const PARTY_IDS = new Set(['ma-soi', 'noi-tu', 'gian-diep', 'ho-so-mat', 've-doan']);

function getLobbyGroup(gameId: string, category: string): Exclude<LobbyGroup, 'all'> {
  if (SPORT_IDS.has(gameId)) return 'sport';
  if (PARTY_IDS.has(gameId)) return 'party';
  if (category === 'card') return 'card';
  return 'board';
}

function normalizeSearch(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export function App() {
  const [route, setRoute] = useState<NavRoute>('lobby');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => getStoredTheme());
  const [soundOn, setSoundOn] = useState<boolean>(() => norAudio.getState().sfxEnabled);
  const [bgmOn, setBgmOn] = useState<boolean>(() => norAudio.getState().bgmEnabled);
  const [fxOn, setFxOn] = useState<boolean>(() => getFxEnabled());
  const [profile, setProfile] = useState<GuestProfile>(() => getOrCreateProfile());
  const [authStatus, setAuthStatus] = useState<'checking' | 'authenticated' | 'unauthenticated'>('checking');
  const [ssoMode, setSsoMode] = useState<'oidc' | 'guest'>('guest');
  const [ssoUser, setSsoUser] = useState<SsoUser | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() => navigator.onLine);
  const [serverReachable, setServerReachable] = useState<boolean>(false);
  const [lanIps, setLanIps] = useState<string[]>([]);
  const [presence, setPresence] = useState<PresenceSummary>({ total: 0, idle: 0, playing: 0, rooms: [] });

  const [categoryTab, setCategoryTab] = useState<LobbyGroup>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [roomStatusTab, setRoomStatusTab] = useState<'waiting' | 'playing'>('waiting');
  const [roomGameFilter, setRoomGameFilter] = useState<string>('all');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const [selectedPlugin, setSelectedPlugin] = useState<GamePlugin<unknown, unknown, Record<string, unknown>> | null>(null);

  const [transport, setTransport] = useState<GameSessionTransport | null>(null);
  const [connectionState, setConnectionState] = useState<'connected' | 'reconnecting'>('connected');
  const inviteAttemptedRef = useRef<string | null>(null);
  const { snapshot, lastReaction } = useGameSession(transport);
  const [passVeilDismissedFor, setPassVeilDismissedFor] = useState<string | null>(null);
  const [history, setHistory] = useState<MatchHistoryRecord[]>([]);
  const { callouts, shaking, pushCallout, triggerShake } = useBoardFx();

  useEffect(() => {
    applyDocumentTheme(theme);
  }, [theme]);

  useEffect(() => {
    initNorAudio();
    const sync = () => {
      const s = norAudio.getState();
      setSoundOn(s.sfxEnabled);
      setBgmOn(s.bgmEnabled);
    };
    sync();
    return norAudio.subscribe(sync);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => {
      if (hasManualThemeOverride()) return;
      setTheme(e.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const refreshSsoState = async () => {
    const [cfg, user] = await Promise.all([fetchSsoConfig(), fetchSsoUser()]);
    setSsoMode(cfg.mode);
    setSsoUser(user);
    setAuthStatus(user ? 'authenticated' : 'unauthenticated');
    if (user) {
      setProfile((prev) => ({
        ...prev,
        id: user.id,
        name: user.name,
        avatarSeed: user.avatarSeed,
      }));
    } else {
      setProfile(getOrCreateProfile());
    }
    return { mode: cfg.mode, user };
  };

  useEffect(() => {
    void refreshSsoState();
  }, []);

  // Re-verify session on tab focus/visibility (picks up Back-Channel Logout without shared cookies)
  useEffect(() => {
    if (authStatus !== 'authenticated') return;
    let lastCheckedAt = 0;
    const recheck = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastCheckedAt < 5000) return;
      lastCheckedAt = now;
      void fetchSsoUser().then((user) => {
        if (!user) {
          setSsoUser(null);
          setAuthStatus('unauthenticated');
          setProfile(getOrCreateProfile());
        }
      });
    };
    const onVis = () => {
      if (document.visibilityState === 'visible') recheck();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', recheck);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', recheck);
    };
  }, [authStatus]);

  const ensureOnlineSso = (onReady: (resolvedUser: SsoUser) => void): boolean => {
    if (ssoMode !== 'oidc' || ssoUser) return true;
    openSsoPopup(
      () => {
        void refreshSsoState().then(({ user }) => {
          if (user) onReady(user);
        });
      },
      (errMsg) => {
        setLobbyError(errMsg);
      }
    );
    return false;
  };

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => {
      setIsOnline(false);
      setServerReachable(false);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (!isOnline) return;
    let cancelled = false;
    let disconnectPresence: (() => void) | null = null;

    const checkHealthAndPresence = async () => {
      try {
        const res = await fetch(`${getServerHttpBase()}/api/health`, { cache: 'no-store' });
        if (!res.ok) throw new Error('offline');
        const info = (await res.json()) as { lanIps?: string[] };
        if (cancelled) return;
        setServerReachable(true);
        setLanIps(info.lanIps ?? []);
        disconnectPresence = connectPresence(
          (summary) => {
            if (!cancelled) setPresence(summary);
          },
          {
            onStatusChange: (connected) => {
              if (!cancelled) setServerReachable(connected);
            },
            onSessionExpired: () => {
              if (!cancelled) {
                void refreshSsoState();
                setLobbyError('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
              }
            },
          },
        );
      } catch {
        if (!cancelled) setServerReachable(false);
      }
    };

    void checkHealthAndPresence();
    return () => {
      cancelled = true;
      disconnectPresence?.();
    };
  }, [isOnline]);

  useEffect(() => {
    if (!serverReachable || authStatus === 'checking' || transport) return;
    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get('room')?.trim().toUpperCase();
    if (!inviteCode || inviteAttemptedRef.current === inviteCode) return;
    inviteAttemptedRef.current = inviteCode;

    if (ssoMode === 'oidc' && !ssoUser) {
      ensureOnlineSso((user) => void joinRoomByCode(inviteCode, user));
      return;
    }
    void joinRoomByCode(inviteCode);
  }, [serverReachable, authStatus, ssoMode, ssoUser, transport]);

  useEffect(() => {
    if (route === 'history') {
      void listMatchHistory().then(setHistory);
    }
  }, [route]);

  useEffect(() => {
    if (!snapshot || snapshot.status !== 'finished' || !snapshot.gameState) return;
    const plugin = getGamePlugin(snapshot.gameId);
    if (!plugin) return;
    const result = plugin.getResult(snapshot.gameState);
    if (!result.finished) return;

    synthKit.win();
    const outcome: 'win' | 'loss' | 'draw' = result.isDraw
      ? 'draw'
      : result.winnerIds.includes(profile.id)
        ? 'win'
        : 'loss';

    void recordMatchHistory({
      id: `${snapshot.roomId}-${Date.now()}`,
      gameId: plugin.id,
      gameName: plugin.name,
      mode: snapshot.mode,
      outcome,
      playedAt: Date.now(),
    });
  }, [snapshot?.status]);

  const groupCounts = useMemo(() => {
    const counts = { all: FULL_GAME_CATALOG.length, board: 0, card: 0, party: 0, sport: 0 };
    for (const g of FULL_GAME_CATALOG) {
      counts[getLobbyGroup(g.id, g.category)] += 1;
    }
    return counts;
  }, []);

  const handleToggleTheme = () =>
    setTheme((t) => {
      const next = t === 'light' ? 'dark' : 'light';
      setStoredTheme(next);
      return next;
    });

  const makeTransportCallbacks = (): ColyseusTransportCallbacks => ({
    onSessionExpired: () => {
      setTransport(null);
      setConnectionState('connected');
      setPassVeilDismissedFor(null);
      void refreshSsoState();
      setLobbyError('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
    },
    onConnectionStateChange: (state, error) => {
      if (state === 'disconnected') {
        setTransport(null);
        setConnectionState('connected');
        setPassVeilDismissedFor(null);
        if (error) setLobbyError(error);
      } else {
        setConnectionState(state);
      }
    },
  });

  const startOnlineCreateRoom = async (options: CreateRoomOptions, authedUser?: SsoUser) => {
    setLobbyError(null);
    setSelectedPlugin(null);
    try {
      const nextOptions: CreateRoomOptions = authedUser
        ? {
            ...options,
            playerId: authedUser.id,
            playerName: authedUser.name,
            avatarSeed: authedUser.avatarSeed,
          }
        : options;
      const t = await ColyseusTransport.createRoom(nextOptions, makeTransportCallbacks());
      setTransport(t);
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'Chưa tạo được phòng. Thử lại nhé.');
    }
  };

  const handleCreateRoom = async (options: CreateRoomOptions) => {
    if (!options.mode.startsWith('online')) {
      setLobbyError(null);
      setSelectedPlugin(null);
      try {
        setTransport(new LocalEngineTransport(options));
      } catch (err) {
        setLobbyError(err instanceof Error ? err.message : 'Chưa tạo được bàn chơi. Thử lại nhé.');
      }
      return;
    }

    if (!ensureOnlineSso((user) => void startOnlineCreateRoom(options, user))) return;
    await startOnlineCreateRoom(options);
  };

  const joinRoomByCode = async (cleaned: string, authedUser?: SsoUser) => {
    setLobbyError(null);
    try {
      const t = await ColyseusTransport.joinRoom(
        {
          code: cleaned,
          playerId: authedUser?.id ?? profile.id,
          playerName: authedUser?.name ?? profile.name,
          avatarSeed: authedUser?.avatarSeed ?? profile.avatarSeed,
        },
        makeTransportCallbacks(),
      );
      setTransport(t);
      setRoomCodeInput('');
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'Không tìm thấy phòng với mã này.');
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = roomCodeInput.trim().toUpperCase();
    if (!cleaned) return;
    if (!serverReachable) {
      setLobbyError('Đang ở chế độ Offline. Kết nối máy chủ để vào phòng bằng mã.');
      return;
    }
    if (!ensureOnlineSso((user) => void joinRoomByCode(cleaned, user))) return;
    await joinRoomByCode(cleaned);
  };

  const joinPublicRoomById = async (roomId: string, authedUser?: SsoUser) => {
    setLobbyError(null);
    try {
      const t = await ColyseusTransport.joinRoom(
        {
          roomId,
          playerId: authedUser?.id ?? profile.id,
          playerName: authedUser?.name ?? profile.name,
          avatarSeed: authedUser?.avatarSeed ?? profile.avatarSeed,
        },
        makeTransportCallbacks(),
      );
      setTransport(t);
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'Không vào được phòng này.');
    }
  };

  const handleJoinPublicRoom = async (roomId: string) => {
    if (!ensureOnlineSso((user) => void joinPublicRoomById(roomId, user))) return;
    await joinPublicRoomById(roomId);
  };

  const handleLeaveRoom = async () => {
    await transport?.leave();
    setTransport(null);
    setConnectionState('connected');
    setPassVeilDismissedFor(null);
    if (window.location.search.includes('room=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  // Full-Viewport 100dvh Tabletop Mode when inside a Room
  if (snapshot && transport) {
    const plugin = getGamePlugin(snapshot.gameId);
    const Screen = getGameScreen(snapshot.gameId);
    if (!plugin || !Screen) {
      return (
        <main className="container section empty">
          <span className="osd rec">Lỗi tải trò chơi</span>
          <button type="button" className="btn" onClick={() => void handleLeaveRoom()}>
            Về sảnh
          </button>
        </main>
      );
    }

    const eligibleIds = snapshot.activeWindow?.eligibleActorIds ?? [];
    const firstEligibleHuman = eligibleIds.find((id) =>
      snapshot.players.some((p) => p.id === id && !p.isBot),
    );

    const activeViewerId =
      snapshot.mode === 'pass-and-play' && firstEligibleHuman ? firstEligibleHuman : profile.id;

    const veilKey = `${activeViewerId}-${snapshot.stateVersion}`;
    const needsPassVeil =
      snapshot.mode === 'pass-and-play' &&
      plugin.hasHiddenInfo &&
      snapshot.status === 'playing' &&
      Boolean(firstEligibleHuman) &&
      passVeilDismissedFor !== veilKey;

    const isMyTurn =
      snapshot.status === 'playing' &&
      eligibleIds.includes(activeViewerId);

    const result =
      snapshot.status === 'finished' && snapshot.gameState
        ? plugin.getResult(snapshot.gameState)
        : null;

    return (
      <TabletopShell
        plugin={plugin}
        snapshot={snapshot}
        transport={transport}
        viewerId={profile.id}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        connectionState={connectionState}
        result={result}
        lastReaction={lastReaction}
        callouts={callouts}
        shaking={shaking}
        onLeave={() => void handleLeaveRoom()}
      >
        {snapshot.gameState !== null && (
          needsPassVeil ? (
            <div className="pass-veil">
              <span className="osd rec">Chế độ chuyền máy · Bảo mật thông tin</span>
              <h3 style={{ margin: 0 }}>
                Chuyền thiết bị cho{' '}
                {snapshot.players.find((p) => p.id === activeViewerId)?.name ?? 'người chơi tiếp theo'}
              </h3>
              <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--muted)' }}>
                Đảm bảo những người khác không nhìn vào màn hình trước khi mở bài.
              </p>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => setPassVeilDismissedFor(veilKey)}
              >
                Tôi đã cầm máy · Hiện bàn
              </button>
            </div>
          ) : (
            <Suspense fallback={<p className="osd">Đang tải bàn chơi…</p>}>
              <Screen
                state={snapshot.gameState}
                players={snapshot.players}
                viewerId={activeViewerId}
                isMyTurn={isMyTurn}
                onMove={(move) => {
                  synthKit.move();
                  void transport.sendMove(move);
                }}
                onFx={(text, shake) => {
                  pushCallout(text);
                  if (shake) triggerShake();
                }}
              />
            </Suspense>
          )
        )}
      </TabletopShell>
    );
  }

  const renderLobby = () => {
    const q = normalizeSearch(searchQuery.trim());
    const filteredGames = FULL_GAME_CATALOG.filter((g) => {
      const groupMatch = categoryTab === 'all' || getLobbyGroup(g.id, g.category) === categoryTab;
      if (!groupMatch) return false;
      if (!q) return true;
      return (
        normalizeSearch(g.name).includes(q) ||
        normalizeSearch(g.shortDescription).includes(q) ||
        g.id.includes(q)
      );
    });

    const visibleRooms = presence.rooms.filter((r) => {
      const statusOk = roomStatusTab === 'waiting' ? r.status === 'waiting' : r.status === 'playing';
      const gameOk = roomGameFilter === 'all' || r.gameId === roomGameFilter;
      return statusOk && gameOk;
    });

    const currentPort = window.location.port ? `:${window.location.port}` : '';

    return (
      <div className="stack">
        <div className="lobby-hero">
          <div>
            <span className="osd">
              {serverReachable
                ? `Online ${presence.total} (Rảnh ${presence.idle} · Đang chơi ${presence.playing})`
                : 'Chế độ Offline · Sẵn sàng đấu máy & chuyền tay'}
            </span>
            <h2 style={{ marginBottom: 0 }}>Đấu trí cùng bạn bè</h2>
          </div>

          <form onSubmit={handleJoinByCode} className="lobby-join-form" aria-label="Vào phòng bằng mã">
            <input
              className="input"
              placeholder="MÃ 6 KÝ TỰ"
              aria-label="Nhập mã phòng 6 ký tự"
              value={roomCodeInput}
              onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              maxLength={6}
            />
            <button type="submit" className="btn btn--primary" disabled={!roomCodeInput.trim()}>
              Vào
            </button>
          </form>
        </div>

        {lanIps.length > 0 && (
          <div className="notice notice--ok">
            Mạng LAN cho điện thoại cùng Wi-Fi: <code>http://{lanIps[0]}{currentPort}</code>
          </div>
        )}

        {lobbyError && (
          <div className="notice notice--danger" role="alert">
            {lobbyError}
          </div>
        )}

        <div className={serverReachable ? 'lobby-panels' : 'stack'}>
          <section className="stack" aria-label="Tất cả trò chơi">
            <div className="lobby-toolbar">
              <div className="lobby-search">
                <input
                  type="search"
                  className="input"
                  placeholder="Tìm nhanh trong 25 trò chơi..."
                  aria-label="Tìm nhanh 25 trò chơi"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="lobby-search__clear"
                    aria-label="Xóa từ khóa tìm kiếm"
                    onClick={() => setSearchQuery('')}
                  >
                    ✕
                  </button>
                )}
              </div>
              <span className="osd">
                Hiển thị {filteredGames.length}/{FULL_GAME_CATALOG.length} trò chơi
              </span>
            </div>

            <div className="lobby-tabs-scroll" role="tablist" aria-label="Nhóm trò chơi">
              {(
                [
                  ['all', `Tất cả (${groupCounts.all})`],
                  ['board', `Bàn cờ (${groupCounts.board})`],
                  ['card', `Bài (${groupCounts.card})`],
                  ['party', `Đảng phái & Trí tuệ (${groupCounts.party})`],
                  ['sport', `Thể thao (${groupCounts.sport})`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  className="tab"
                  aria-selected={categoryTab === id}
                  onClick={() => setCategoryTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>

            {filteredGames.length === 0 ? (
              <div className="empty">
                <span className="osd">Không tìm thấy trò chơi</span>
                <p>Thử xóa bộ lọc hoặc nhập tên trò chơi khác.</p>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setSearchQuery('');
                    setCategoryTab('all');
                  }}
                >
                  Hiện tất cả 25 game
                </button>
              </div>
            ) : (
              <div className="game-tile-grid">
                {filteredGames.map((game) => {
                  const plugin = getGamePlugin(game.id);
                  const Cover = getGameSkin(game.id).Cover;
                  return (
                    <button
                      key={game.id}
                      type="button"
                      className="game-tile"
                      disabled={!plugin}
                      onClick={() => plugin && setSelectedPlugin(plugin)}
                    >
                      <div className="game-tile__cover">
                        <Cover gameId={game.id} title={game.name} />
                        {game.badge && <span className="game-tile__badge">{game.badge}</span>}
                      </div>

                      <div className="game-tile__meta">
                        <div className="game-tile__head">
                          <span className="osd" style={{ fontSize: '0.88rem' }}>
                            {game.minPlayers === game.maxPlayers
                              ? `${game.minPlayers} người`
                              : `${game.minPlayers}–${game.maxPlayers} người`}
                          </span>
                          <span className="osd" style={{ fontSize: '0.8rem' }}>
                            {plugin?.hasHiddenInfo ? 'ẨN' : 'MỞ'}
                          </span>
                        </div>
                        <span className="game-tile__title">{game.name}</span>
                        <span className="game-tile__desc">{game.shortDescription}</span>
                        <div className="game-tile__modes">
                          <span className={`mode-chip ${serverReachable ? 'mode-chip--ok' : ''}`}>
                            Online
                          </span>
                          {plugin?.supportsOfflineBot && <span className="mode-chip">Bot</span>}
                          {plugin?.supportsPassAndPlay && <span className="mode-chip">Chuyền máy</span>}
                          {plugin?.supportsSolo && <span className="mode-chip">Solo</span>}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {serverReachable && (
            <aside className="public-rooms-box" aria-label="Phòng công khai">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="osd rec">Phòng công khai</span>
                <select
                  aria-label="Lọc theo game"
                  className="input"
                  style={{ width: 'auto', minHeight: 38, padding: '2px 8px', fontSize: 'var(--text-xs)' }}
                  value={roomGameFilter}
                  onChange={(e) => setRoomGameFilter(e.target.value)}
                >
                  <option value="all">Tất cả game</option>
                  {FULL_GAME_CATALOG.filter((g) => g.implemented).map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  className="tab"
                  aria-selected={roomStatusTab === 'waiting'}
                  onClick={() => setRoomStatusTab('waiting')}
                >
                  Phòng chờ
                </button>
                <button
                  type="button"
                  role="tab"
                  className="tab"
                  aria-selected={roomStatusTab === 'playing'}
                  onClick={() => setRoomStatusTab('playing')}
                >
                  Đang diễn ra
                </button>
              </div>

              {visibleRooms.length === 0 ? (
                <div className="empty" style={{ padding: 'var(--s5) var(--s3)' }}>
                  <span className="osd">Trống</span>
                  <p style={{ fontSize: 'var(--text-sm)' }}>Chọn một trò chơi để mở phòng mới.</p>
                </div>
              ) : (
                <div>
                  {visibleRooms.map((r) => (
                    <div key={r.roomId} className="public-room-item">
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 500, fontSize: 'var(--text-sm)' }}>{r.gameName}</div>
                        <div className="osd" style={{ fontSize: '0.85rem' }}>
                          {r.hostName} · {r.playerCount}/{r.maxPlayers}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn"
                        disabled={r.status !== 'waiting'}
                        onClick={() => void handleJoinPublicRoom(r.roomId)}
                      >
                        Vào
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </aside>
          )}
        </div>
      </div>
    );
  };

  const renderGuides = () => (
    <div className="stack">
      <h2>Luật chơi · 25 trò chơi</h2>
      <div className="grid">
        {FULL_GAME_CATALOG.map((g) => {
          const Cover = getGameSkin(g.id).Cover;
          const plugin = getGamePlugin(g.id);
          return (
            <article key={g.id} className="card">
              <div className="game-tile__cover">
                <Cover gameId={g.id} title={g.name} />
              </div>
              <span className="osd">
                {g.minPlayers === g.maxPlayers ? `${g.minPlayers} người` : `${g.minPlayers}–${g.maxPlayers} người`} · {g.primitiveGroup}
              </span>
              <h3>{g.name}</h3>
              <p>{g.shortDescription}</p>
              {plugin && (
                <button type="button" className="btn" onClick={() => setSelectedPlugin(plugin)}>
                  Chơi ngay
                </button>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );

  const renderHistory = () => (
    <div className="stack">
      <h2>Lịch sử đấu trên máy này</h2>
      {history.length === 0 ? (
        <div className="empty">
          <span className="osd">Chưa có ván nào</span>
          <p>Các trận bạn chơi (Online và Offline) sẽ tự động lưu tại đây.</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Trò chơi</th>
                <th>Chế độ</th>
                <th>Kết quả</th>
                <th className="num">Thời gian</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.id}>
                  <td>{h.gameName}</td>
                  <td>{h.mode}</td>
                  <td>
                    <span
                      className={`tag ${
                        h.outcome === 'win' ? 'tag--ok' : h.outcome === 'loss' ? 'tag--danger' : ''
                      }`}
                    >
                      {h.outcome === 'win' ? 'Thắng' : h.outcome === 'loss' ? 'Thua' : 'Hòa'}
                    </span>
                  </td>
                  <td className="num game-num">{new Date(h.playedAt).toLocaleString('vi-VN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const renderSettings = () => (
    <div className="stack" style={{ maxWidth: 480 }}>
      <h2>Cài đặt</h2>
      <div className="field">
        <label htmlFor="guest-name">Tên hiển thị</label>
        <input
          id="guest-name"
          className="input"
          value={profile.name}
          readOnly={Boolean(ssoUser)}
          disabled={Boolean(ssoUser)}
          onChange={(e) => {
            if (ssoUser) return;
            const next = { ...profile, name: e.target.value };
            setProfile(next);
            saveProfile(next);
          }}
        />
        {ssoUser && (
          <span className="osd" style={{ fontSize: '0.82rem' }}>
            Tên hiển thị được đồng bộ từ tài khoản HostByNor SSO.
          </span>
        )}
      </div>
      <div className="row">
        <button
          type="button"
          className="btn"
          onClick={() => {
            const next = { ...profile, avatarSeed: Math.random().toString(36).slice(2, 10) };
            setProfile(next);
            saveProfile(next);
          }}
        >
          Đổi avatar ngẫu nhiên
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            norAudio.toggleSfx();
          }}
        >
          Âm thanh SFX: {soundOn ? 'Bật' : 'Tắt'}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            norAudio.toggleBgm();
          }}
        >
          Nhạc nền BGM: {bgmOn ? 'Bật' : 'Tắt'}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            const next = !fxOn;
            setFxOn(next);
            setFxEnabled(next);
          }}
        >
          Hiệu ứng FX: {fxOn ? 'Bật' : 'Tắt'}
        </button>
      </div>
    </div>
  );

  return (
    <AppShell
      route={route}
      onNavigate={(r) => setRoute(r)}
      isOnline={isOnline}
      serverReachable={serverReachable}
      theme={theme}
      onToggleTheme={handleToggleTheme}
      profile={profile}
      inRoom={false}
      authStatus={authStatus}
      ssoMode={ssoMode}
      ssoUser={ssoUser}
      onLoginSso={() => openSsoPopup(() => void refreshSsoState(), (err) => setLobbyError(err))}
      onLogoutSso={() => {
        void fetch('/api/auth/oidc/logout', { method: 'POST', credentials: 'same-origin' })
          .then(async (r) => {
            if (!r.ok) {
              setLobbyError('Không thể đăng xuất lúc này. Vui lòng thử lại.');
              return;
            }
            const d = (await r.json()) as { logoutUrl?: string };
            setSsoUser(null);
            setAuthStatus('unauthenticated');
            setProfile(getOrCreateProfile());
            window.location.assign(d?.logoutUrl || '/');
          })
          .catch(() => setLobbyError('Không thể đăng xuất lúc này. Vui lòng thử lại.'));
      }}
    >
      {route === 'lobby'
        ? renderLobby()
        : route === 'guides'
          ? renderGuides()
          : route === 'history'
            ? renderHistory()
            : renderSettings()}

      <CreateRoomDialog
        plugin={selectedPlugin}
        serverReachable={serverReachable}
        playerId={profile.id}
        playerName={profile.name}
        avatarSeed={profile.avatarSeed}
        onClose={() => setSelectedPlugin(null)}
        onSubmit={(opts) => void handleCreateRoom(opts)}
      />
    </AppShell>
  );
}
