import { useEffect, useState, type ReactNode } from 'react';
import type { GamePlugin, GameResult } from '@boardgames/game-core';
import type { BotLevel, GameSessionTransport, ReactionEvent, RoomSnapshot } from '@boardgames/protocol';
import { FxOverlay } from '../../fx/FxOverlay';
import { getFxEnabled, setFxEnabled, type FxCallout } from '../../fx/useBoardFx';
import { getGameSkin } from '../../skins/registry';
import { NorAudioHud } from '../NorAudioHud';
import { PixelAvatar } from '../NorLogo';

interface TabletopShellProps {
  plugin: GamePlugin<unknown, unknown, Record<string, unknown>>;
  snapshot: RoomSnapshot;
  transport: GameSessionTransport;
  viewerId: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  connectionState?: 'connected' | 'reconnecting';
  result: GameResult | null;
  lastReaction: ReactionEvent | null;
  callouts: FxCallout[];
  shaking: boolean;
  onLeave: () => void;
  children: ReactNode;
}

const QUICK_EMOJIS = ['👍', '😂', '🔥', '😮', '👏', '❤️'];
const TEAM_GLYPHS = ['▲', '●', '■', '◆'] as const;

function formatMs(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function TabletopShell({
  plugin,
  snapshot,
  transport,
  viewerId,
  theme,
  onToggleTheme,
  connectionState = 'connected',
  result,
  lastReaction,
  callouts,
  shaking,
  onLeave,
  children,
}: TabletopShellProps) {
  const [chatOpen, setChatOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);
  const [chatInput, setChatInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [fxOn, setFxOn] = useState(() => getFxEnabled());
  const [botLevelToAdd, setBotLevelToAdd] = useState<BotLevel>('medium');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeBubble, setActiveBubble] = useState<ReactionEvent | null>(null);
  const darkTheme = theme === 'dark';

  const isHost = snapshot.hostId === viewerId;
  const publicActiveIds = snapshot.activeWindow?.publicActiveActorIds ?? [];
  const Cover = getGameSkin(plugin.id).Cover;

  useEffect(() => {
    if (!chatOpen && snapshot.chat.length > 0) {
      setUnreadChat((c) => c + 1);
    }
  }, [snapshot.chat.length]);

  useEffect(() => {
    if (chatOpen) setUnreadChat(0);
  }, [chatOpen]);

  useEffect(() => {
    if (!lastReaction) return;
    setActiveBubble(lastReaction);
    const t = setTimeout(() => setActiveBubble(null), 2400);
    return () => clearTimeout(t);
  }, [lastReaction]);

  useEffect(() => {
    if (snapshot.status !== 'playing') return;
    const id = setInterval(() => setNowMs(Date.now()), 300);
    return () => clearInterval(id);
  }, [snapshot.status]);

  const handleCopyInvite = async () => {
    try {
      const shareUrl = `${window.location.origin}/?room=${snapshot.code}`;
      await navigator.clipboard?.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    void transport.sendChat(chatInput);
    setChatInput('');
  };

  const secondsLeft =
    snapshot.turnDeadlineMs && snapshot.status === 'playing'
      ? Math.max(0, Math.ceil((snapshot.turnDeadlineMs - nowMs) / 1000))
      : null;

  const rankedPlayers = result?.scores
    ? [...snapshot.players].sort((a, b) => (result.scores?.[b.id] ?? 0) - (result.scores?.[a.id] ?? 0))
    : snapshot.players;

  return (
    <div className="tabletop-shell">
      {/* Top HUD: Fixed-height Seat Strip + Clocks */}
      <header className="tabletop-hud">
        <div className="tabletop-seats" aria-label="Người chơi trong bàn">
          {snapshot.players.map((p, idx) => {
            const isPublicTurn = snapshot.status === 'playing' && publicActiveIds.includes(p.id);
            const playerClock = snapshot.clocks?.[p.id];
            const bubble = activeBubble?.senderId === p.id ? activeBubble.emoji : null;
            const glyph = TEAM_GLYPHS[idx % 4];
            const isUrgent =
              (playerClock && playerClock.remainingMs < 15000) ||
              (isPublicTurn && secondsLeft !== null && secondsLeft <= 5);

            let subText = `Ghế ${idx + 1}`;
            if (!p.connected) subText = 'Mất mạng';
            else if (snapshot.status === 'waiting') subText = p.ready ? 'Sẵn sàng' : 'Đang chờ';
            else if (playerClock) {
              subText = formatMs(playerClock.remainingMs);
            } else if (isPublicTurn) {
              subText = secondsLeft !== null ? `Lượt · ${secondsLeft}s` : 'Đang đi';
            }

            return (
              <div
                key={p.id}
                className={`seat-pill ${isPublicTurn ? 'seat-pill--active' : ''} ${!p.connected ? 'seat-pill--offline' : ''} team-${(idx % 4) + 1}`}
                aria-current={isPublicTurn ? 'true' : undefined}
              >
                <PixelAvatar seed={p.avatarSeed} size={28} />
                <div className="seat-pill__body">
                  <div className="seat-pill__name">
                    <span className="seat-pill__glyph" aria-hidden="true">{glyph}</span>
                    {p.name}
                    {p.isBot ? ' · BOT' : ''}
                  </div>
                  <div className={`osd seat-pill__clock ${isUrgent ? 'seat-pill__clock--urgent' : ''}`}>
                    {bubble ? `${bubble} ${subText}` : subText}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {snapshot.mode.startsWith('online') ? (
          <button
            type="button"
            className="btn hud-code-btn"
            onClick={() => void handleCopyInvite()}
            aria-label="Chép mã mời phòng"
          >
            {copied ? 'ĐÃ CHÉP' : snapshot.code}
          </button>
        ) : (
          <span className="tag" style={{ flexShrink: 0 }}>
            {snapshot.mode === 'pass-and-play' ? 'CHUYỀN MÁY' : snapshot.mode === 'solo' ? 'SOLO' : 'BOT'}
          </span>
        )}
      </header>

      {/* Center Stage: overflow: hidden + inner shake wrapper */}
      <main className="tabletop-stage">
        <FxOverlay callouts={callouts} />

        {activeBubble && (
          <div className="reaction-float" aria-live="polite">
            <span>{activeBubble.emoji}</span>
            <span>{snapshot.players.find((p) => p.id === activeBubble.senderId)?.name ?? ''}</span>
          </div>
        )}

        {connectionState === 'reconnecting' && (
          <div
            className="notice notice--warn"
            role="status"
            style={{ position: 'absolute', top: 8, left: 12, right: 12, zIndex: 33, background: 'var(--bg)' }}
          >
            Mất kết nối tạm thời · Đang kết nối lại với phòng chơi...
          </div>
        )}

        {snapshot.lastError && (
          <div
            className="notice notice--danger"
            role="alert"
            style={{ position: 'absolute', top: 8, left: 12, right: 12, zIndex: 32, background: 'var(--bg)' }}
          >
            {snapshot.lastError}
          </div>
        )}

        {snapshot.pendingDrawOffer && snapshot.pendingDrawOffer.fromId !== viewerId && (
          <div
            className="notice notice--warn row"
            style={{ position: 'absolute', top: 8, left: 12, right: 12, zIndex: 31, background: 'var(--bg)', justifyContent: 'space-between' }}
          >
            <span>Đối thủ đề nghị cầu hòa.</span>
            <div className="row">
              <button type="button" className="btn btn--primary" onClick={() => void transport.respondDraw(true)}>Đồng ý</button>
              <button type="button" className="btn" onClick={() => void transport.respondDraw(false)}>Từ chối</button>
            </div>
          </div>
        )}

        {snapshot.pendingUndoRequest && snapshot.pendingUndoRequest.fromId !== viewerId && (
          <div
            className="notice notice--warn row"
            style={{ position: 'absolute', top: 8, left: 12, right: 12, zIndex: 31, background: 'var(--bg)', justifyContent: 'space-between' }}
          >
            <span>Đối thủ xin đi lại nước vừa rồi.</span>
            <div className="row">
              <button type="button" className="btn btn--primary" onClick={() => void transport.respondUndo(true)}>Cho phép</button>
              <button type="button" className="btn" onClick={() => void transport.respondUndo(false)}>Từ chối</button>
            </div>
          </div>
        )}

        <div className={`tabletop-stage__inner ${shaking ? 'fx-shake' : ''}`}>
          <div className="game-board">{children}</div>
        </div>

        {/* Waiting Room Overlay */}
        {snapshot.status === 'waiting' && (
          <div className="stage-overlay">
            <div className="stage-overlay__card">
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <span className="osd rec">
                    {snapshot.isPrivate ? 'Phòng riêng tư' : 'Phòng công khai'} · {snapshot.players.length}/{plugin.maxPlayers}
                  </span>
                  <h2 style={{ marginBottom: 0 }}>{plugin.name}</h2>
                </div>
                {snapshot.mode.startsWith('online') && (
                  <button type="button" className="btn" onClick={() => void handleCopyInvite()}>
                    {copied ? 'Đã chép link' : `Mã: ${snapshot.code}`}
                  </button>
                )}
              </div>

              <div className="stack" style={{ gap: 'var(--s2)' }}>
                {snapshot.players.map((p, idx) => (
                  <div key={p.id} className="waiting-seat-row">
                    <div className="row" style={{ gap: 'var(--s2)', minWidth: 0 }}>
                      <PixelAvatar seed={p.avatarSeed} size={28} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 500, fontSize: 'var(--text-sm)' }}>
                          <span className={`team-${(idx % 4) + 1}`} style={{ marginRight: 5 }} aria-hidden="true">
                            {TEAM_GLYPHS[idx % 4]}
                          </span>
                          {p.name}
                        </div>
                        <div className="osd" style={{ fontSize: '0.82rem' }}>
                          {p.id === snapshot.hostId ? 'Chủ phòng' : p.isBot ? 'Máy (Bot)' : 'Người chơi'}
                        </div>
                      </div>
                    </div>
                    <div className="row" style={{ gap: 'var(--s2)' }}>
                      <span className={`tag ${p.ready ? 'tag--ok' : ''}`}>
                        {p.ready ? 'Sẵn sàng' : 'Đang chờ'}
                      </span>
                      {isHost && p.isBot && (
                        <button
                          type="button"
                          className="btn btn--danger"
                          style={{ padding: '4px 10px' }}
                          onClick={() => void transport.removeBot(p.id)}
                          aria-label={`Xóa máy ${p.name}`}
                        >
                          Xóa
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {isHost && plugin.supportsOfflineBot && snapshot.players.length < plugin.maxPlayers && (
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <select
                    aria-label="Chọn độ khó máy thêm vào"
                    className="input"
                    style={{ width: 'auto', flex: 1 }}
                    value={botLevelToAdd}
                    onChange={(e) => setBotLevelToAdd(e.target.value as BotLevel)}
                  >
                    <option value="easy">Bot Dễ</option>
                    <option value="medium">Bot Trung bình</option>
                    <option value="hard">Bot Khó</option>
                  </select>
                  <button type="button" className="btn" onClick={() => void transport.addBot(botLevelToAdd)}>
                    + Thêm máy
                  </button>
                </div>
              )}

              <div className="row" style={{ justifyContent: 'space-between', paddingTop: 'var(--s2)', borderTop: 'var(--line) solid var(--border)' }}>
                <button type="button" className="btn" onClick={onLeave}>
                  Về sảnh
                </button>
                {isHost ? (
                  <button
                    type="button"
                    className="btn btn--primary"
                    disabled={snapshot.players.length < plugin.minPlayers}
                    onClick={() => void transport.startGame()}
                  >
                    {snapshot.players.length < plugin.minPlayers
                      ? `Cần thêm ${plugin.minPlayers - snapshot.players.length} người`
                      : 'Bắt đầu ván'}
                  </button>
                ) : (
                  <button type="button" className="btn btn--primary" onClick={() => void transport.toggleReady()}>
                    Sẵn sàng
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Result Overlay */}
        {result?.finished && (
          <div className="stage-overlay">
            <div className="stage-overlay__card">
              <span className="osd rec">Kết thúc ván đấu · {plugin.name}</span>
              <h2 style={{ marginBottom: 0 }}>
                {result.isDraw
                  ? 'Hòa nhau!'
                  : `Thắng: ${
                      snapshot.players
                        .filter((p) => result.winnerIds.includes(p.id))
                        .map((p) => p.name)
                        .join(', ') || 'Hoàn thành'
                    }`}
              </h2>
              {result.reason && <p style={{ margin: 0, color: 'var(--muted)' }}>{result.reason}</p>}
              {result.scores && (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Hạng</th>
                        <th>Người chơi</th>
                        <th className="num">Điểm</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rankedPlayers.map((p, rank) => {
                        const isWinner = result.winnerIds.includes(p.id);
                        return (
                          <tr key={p.id}>
                            <td className="osd">#{rank + 1}</td>
                            <td>
                              {isWinner ? '★ ' : ''}
                              <strong>{p.name}</strong>
                            </td>
                            <td className="num game-num">{result.scores?.[p.id] ?? 0}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="row" style={{ justifyContent: 'flex-end', paddingTop: 'var(--s2)', borderTop: 'var(--line) solid var(--border)' }}>
                {isHost && (
                  <>
                    <button type="button" className="btn btn--primary" onClick={() => void transport.requestRematch()}>
                      Chơi lại
                    </button>
                    <button type="button" className="btn" onClick={() => void transport.returnToLobby()}>
                      Đổi luật
                    </button>
                  </>
                )}
                <button type="button" className="btn" onClick={onLeave}>
                  Về sảnh
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Bottom Dock */}
      <footer className="tabletop-dock">
        <div className="tabletop-dock__group">
          <button type="button" className="btn btn--danger" onClick={onLeave}>
            Rời
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setChatOpen(true)}
            aria-label="Mở trò chuyện"
          >
            Chat
            {unreadChat > 0 && <span className="dock-unread-badge">{unreadChat}</span>}
          </button>
        </div>

        <div className="tabletop-dock__group">
          {snapshot.status === 'playing' && plugin.supportsUndo && (
            <button type="button" className="btn" onClick={() => void transport.requestUndo()}>
              Đi lại
            </button>
          )}
          {snapshot.status === 'playing' && plugin.supportsDrawOffer && (
            <button type="button" className="btn" onClick={() => void transport.offerDraw()}>
              Cầu hòa
            </button>
          )}
          {snapshot.status === 'playing' && plugin.supportsResign && (
            <button type="button" className="btn btn--danger" onClick={() => void transport.resign()}>
              Đầu hàng
            </button>
          )}
          <button type="button" className="btn" onClick={() => setGuideOpen((v) => !v)}>
            Luật
          </button>
          <button
            type="button"
            className="btn"
            aria-label={darkTheme ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
            onClick={onToggleTheme}
          >
            {darkTheme ? '☀ Sáng' : '◐ Tối'}
          </button>
          <NorAudioHud variant="inline" />
          <button
            type="button"
            className="btn"
            aria-pressed={fxOn}
            onClick={() => {
              const next = !fxOn;
              setFxOn(next);
              setFxEnabled(next);
            }}
          >
            FX:{fxOn ? 'ON' : 'OFF'}
          </button>
        </div>
      </footer>

      {/* Chat & Emoji Reactions Slide-Over Drawer */}
      {chatOpen && (
        <div className="chat-drawer-backdrop" onClick={() => setChatOpen(false)}>
          <div className="chat-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="osd rec">Trò chuyện · {plugin.name}</span>
              <button type="button" className="btn" onClick={() => setChatOpen(false)}>
                Đóng
              </button>
            </div>

            <div className="room-reactions" aria-label="Thả cảm xúc nhanh">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className="btn"
                  aria-label={`Thả cảm xúc ${emoji}`}
                  onClick={() => void transport.sendReaction(emoji)}
                >
                  {emoji}
                </button>
              ))}
            </div>

            <div className="room-chat">
              <div className="room-chat__log" aria-live="polite">
                {snapshot.chat.length === 0 && (
                  <span className="osd" style={{ fontSize: '0.9rem' }}>
                    Chưa có tin nhắn. Nhắn chào hoặc thả cảm xúc nhanh!
                  </span>
                )}
                {snapshot.chat.map((msg) => (
                  <div key={msg.id}>
                    {msg.kind === 'system' ? (
                      <span className="osd" style={{ fontSize: '0.9rem' }}>
                        [{msg.text}]
                      </span>
                    ) : (
                      <>
                        <strong>{msg.senderName}:</strong> {msg.text}
                      </>
                    )}
                  </div>
                ))}
              </div>
              <form onSubmit={handleSendChat} className="row" style={{ flexWrap: 'nowrap' }}>
                <input
                  className="input"
                  style={{ flex: 1, minWidth: 0 }}
                  placeholder="Nhắn tin..."
                  aria-label="Nội dung tin nhắn"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                />
                <button type="submit" className="btn btn--primary">
                  Gửi
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Quick Rules Sheet */}
      {guideOpen && (
        <div className="stage-overlay" style={{ zIndex: 58 }} onClick={() => setGuideOpen(false)}>
          <div className="stage-overlay__card" onClick={(e) => e.stopPropagation()}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h3 style={{ margin: 0 }}>Luật chơi · {plugin.name}</h3>
              <button type="button" className="btn" onClick={() => setGuideOpen(false)}>
                Đóng
              </button>
            </div>
            <div className="game-tile__cover" style={{ maxHeight: 120 }}>
              <Cover gameId={plugin.id} title={plugin.name} />
            </div>
            <p style={{ margin: 0 }}>{plugin.shortDescription}</p>
            <div className="row" style={{ gap: 'var(--s2)' }}>
              <span className="tag">
                {plugin.minPlayers === plugin.maxPlayers
                  ? `${plugin.minPlayers} người`
                  : `${plugin.minPlayers}–${plugin.maxPlayers} người`}
              </span>
              <span className="tag">{plugin.hasHiddenInfo ? 'Thông tin ẩn' : 'Thông tin mở'}</span>
              <span className="tag">{plugin.primitiveGroup}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
