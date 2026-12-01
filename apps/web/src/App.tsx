import { Suspense, useEffect, useState } from 'react';
import { FULL_GAME_CATALOG, getGamePlugin, type GameCategory, type GamePlugin } from '@boardgames/game-core';
import type { CreateRoomOptions, GameSessionTransport, PresenceSummary } from '@boardgames/protocol';
import { AppShell, type NavRoute } from './components/AppShell';
import { CreateRoomDialog } from './components/CreateRoomDialog';
import { TabletopShell } from './components/tabletop/TabletopShell';
import { getFxEnabled, setFxEnabled, useBoardFx } from './fx/useBoardFx';
import { getGameScreen } from './games/registry';
import { useGameSession } from './hooks/useGameSession';
import { ColyseusTransport, connectPresence, getServerHttpBase } from './services/ColyseusTransport';
import { LocalEngineTransport } from './services/LocalEngineTransport';
import {
  getOrCreateProfile,
  getSoundEnabled,
  getStoredTheme,
  listMatchHistory,
  recordMatchHistory,
  saveProfile,
  setSoundEnabled,
  setStoredTheme,
  type GuestProfile,
  type MatchHistoryRecord,
} from './services/storage';
import { synthKit } from './services/synthKit';
import { getGameSkin } from './skins/registry';

export function App() {
  const [route, setRoute] = useState<NavRoute>('lobby');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => getStoredTheme());
  const [soundOn, setSoundOn] = useState<boolean>(() => getSoundEnabled());
  const [fxOn, setFxOn] = useState<boolean>(() => getFxEnabled());
  const [profile, setProfile] = useState<GuestProfile>(() => getOrCreateProfile());
  const [isOnline, setIsOnline] = useState<boolean>(() => navigator.onLine);
  const [serverReachable, setServerReachable] = useState<boolean>(false);
  const [lanIps, setLanIps] = useState<string[]>([]);
  const [presence, setPresence] = useState<PresenceSummary>({ total: 0, idle: 0, playing: 0, rooms: [] });

  const [categoryTab, setCategoryTab] = useState<'all' | GameCategory>('all');
  const [roomStatusTab, setRoomStatusTab] = useState<'waiting' | 'playing'>('waiting');
  const [roomGameFilter, setRoomGameFilter] = useState<string>('all');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const [selectedPlugin, setSelectedPlugin] = useState<GamePlugin<unknown, unknown, Record<string, unknown>> | null>(null);

  const [transport, setTransport] = useState<GameSessionTransport | null>(null);
  const { snapshot, lastReaction } = useGameSession(transport);
  const [passVeilDismissedFor, setPassVeilDismissedFor] = useState<string | null>(null);
  const [history, setHistory] = useState<MatchHistoryRecord[]>([]);
  const { callouts, shaking, pushCallout, triggerShake } = useBoardFx();

  useEffect(() => {
    setStoredTheme(theme);
  }, [theme]);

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
        const res = await fetch(`${getServerHttpBase()}/api/health`);
        if (!res.ok) throw new Error('offline');
        const info = (await res.json()) as { lanIps?: string[] };
        if (cancelled) return;
        setServerReachable(true);
        setLanIps(info.lanIps ?? []);
        disconnectPresence = await connectPresence((summary) => {
          if (!cancelled) setPresence(summary);
        });

        const params = new URLSearchParams(window.location.search);
        const inviteCode = params.get('room');
        if (inviteCode && !transport) {
          try {
            const joined = await ColyseusTransport.joinRoom({
              code: inviteCode,
              playerId: profile.id,
              playerName: profile.name,
              avatarSeed: profile.avatarSeed,
            });
            if (!cancelled) setTransport(joined);
          } catch {
            // ignore stale invite link
          }
        }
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

  const handleCreateRoom = async (options: CreateRoomOptions) => {
    setLobbyError(null);
    setSelectedPlugin(null);
    try {
      if (options.mode.startsWith('online')) {
        const t = await ColyseusTransport.createRoom(options);
        setTransport(t);
      } else {
        setTransport(new LocalEngineTransport(options));
      }
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'Chưa tạo được phòng. Thử lại nhé.');
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCodeInput.trim()) return;
    setLobbyError(null);
    try {
      const t = await ColyseusTransport.joinRoom({
        code: roomCodeInput.trim().toUpperCase(),
        playerId: profile.id,
        playerName: profile.name,
        avatarSeed: profile.avatarSeed,
      });
      setTransport(t);
      setRoomCodeInput('');
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'Không tìm thấy phòng với mã này.');
    }
  };

  const handleJoinPublicRoom = async (roomId: string) => {
    setLobbyError(null);
    try {
      const t = await ColyseusTransport.joinRoom({
        roomId,
        playerId: profile.id,
        playerName: profile.name,
        avatarSeed: profile.avatarSeed,
      });
      setTransport(t);
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'Không vào được phòng này.');
    }
  };

  const handleLeaveRoom = async () => {
    await transport?.leave();
    setTransport(null);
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
        result={result}
        lastReaction={lastReaction}
        callouts={callouts}
        shaking={shaking}
        onLeave={() => void handleLeaveRoom()}
      >
        {snapshot.gameState !== null && (
          needsPassVeil ? (
            <div className="pass-veil">
              <span className="osd">Chế độ chuyền máy</span>
              <h3>
                Chuyền thiết bị cho{' '}
                {snapshot.players.find((p) => p.id === activeViewerId)?.name ?? 'người chơi tiếp theo'}
              </h3>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => setPassVeilDismissedFor(veilKey)}
              >
                Tôi đã cầm máy · Hiện bài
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
    const filteredGames =
      categoryTab === 'all'
        ? FULL_GAME_CATALOG
        : FULL_GAME_CATALOG.filter((g) => g.category === categoryTab);

    const visibleRooms = presence.rooms.filter((r) => {
      const statusOk = roomStatusTab === 'waiting' ? r.status === 'waiting' : r.status === 'playing';
      const gameOk = roomGameFilter === 'all' || r.gameId === roomGameFilter;
      return statusOk && gameOk;
    });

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

          {serverReachable && (
            <form onSubmit={handleJoinByCode} className="lobby-join-form">
              <input
                className="input"
                placeholder="MÃ PHÒNG"
                aria-label="Nhập mã phòng 6 ký tự"
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                maxLength={6}
              />
              <button type="submit" className="btn btn--primary">
                Vào
              </button>
            </form>
          )}
        </div>

        {lanIps.length > 0 && (
          <div className="notice notice--ok">
            Mạng LAN cho điện thoại cùng Wi-Fi: <code>http://{lanIps[0]}:5173</code>
          </div>
        )}

        {lobbyError && (
          <div className="notice notice--danger" role="alert">
            {lobbyError}
          </div>
        )}

        <div className={serverReachable ? 'lobby-panels' : 'stack'}>
          <section className="stack" aria-label="Tất cả trò chơi">
            <div className="tabs" role="tablist">
              {(
                [
                  ['all', `Tất cả (${FULL_GAME_CATALOG.length})`],
                  ['board', 'Board game'],
                  ['card', 'Bài'],
                  ['other', 'Khác'],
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
                    </div>
                    <div className="stack" style={{ gap: 4 }}>
                      <div className="row" style={{ justifyContent: 'space-between', gap: 4 }}>
                        <span className="osd" style={{ fontSize: '0.85rem' }}>
                          {game.minPlayers === game.maxPlayers
                            ? `${game.minPlayers} người`
                            : `${game.minPlayers}–${game.maxPlayers} người`}
                        </span>
                        {game.implemented ? (
                          <span className="tag tag--ok" style={{ fontSize: '0.78rem' }}>
                            Sẵn sàng
                          </span>
                        ) : (
                          <span className="tag" style={{ fontSize: '0.78rem' }}>
                            Sắp có
                          </span>
                        )}
                      </div>
                      <span className="game-tile__title">{game.name}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {serverReachable && (
            <aside className="public-rooms-box" aria-label="Phòng công khai">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="osd rec">Phòng công khai</span>
                <select
                  aria-label="Lọc theo game"
                  className="input"
                  style={{ width: 'auto', minHeight: 36, padding: '2px 8px', fontSize: 'var(--text-xs)' }}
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
      <h2>Luật chơi</h2>
      <div className="grid">
        {FULL_GAME_CATALOG.map((g) => (
          <article key={g.id} className="card">
            <span className="osd">{g.primitiveGroup}</span>
            <h3>{g.name}</h3>
            <p>{g.shortDescription}</p>
          </article>
        ))}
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
                  <td className="num">{new Date(h.playedAt).toLocaleString('vi-VN')}</td>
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
          onChange={(e) => {
            const next = { ...profile, name: e.target.value };
            setProfile(next);
            saveProfile(next);
          }}
        />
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
            const next = !soundOn;
            setSoundOn(next);
            setSoundEnabled(next);
          }}
        >
          Âm thanh: {soundOn ? 'Bật' : 'Tắt'}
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
      onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
      profile={profile}
      inRoom={false}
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
