import { useEffect, useState, type ReactNode } from 'react';
import type { GamePlugin, GameResult } from '@boardgames/game-core';
import type { GameSessionTransport, ReactionEvent, RoomSnapshot } from '@boardgames/protocol';
import { FxOverlay } from '../../fx/FxOverlay';
import { getFxEnabled, setFxEnabled, type FxCallout } from '../../fx/useBoardFx';
import { PixelAvatar } from '../NorLogo';

interface TabletopShellProps {
  plugin: GamePlugin<unknown, unknown, Record<string, unknown>>;
  snapshot: RoomSnapshot;
  transport: GameSessionTransport;
  viewerId: string;
  result: GameResult | null;
  lastReaction: ReactionEvent | null;
  callouts: FxCallout[];
  shaking: boolean;
  onLeave: () => void;
  children: ReactNode;
}

const QUICK_EMOJIS = ['👍', '😂', '🔥', '😮', '👏', '❤️'];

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
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeBubble, setActiveBubble] = useState<ReactionEvent | null>(null);

  const isHost = snapshot.hostId === viewerId;
  const publicActiveIds = snapshot.activeWindow?.publicActiveActorIds ?? [];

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
    const t = setTimeout(() => setActiveBubble(null), 2200);
    return () => clearTimeout(t);
  }, [lastReaction]);

  useEffect(() => {
    if (snapshot.status !== 'playing') return;
    const id = setInterval(() => setNowMs(Date.now()), 400);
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

  return (
    <div className="tabletop-shell">
      {/* Top HUD: Fixed-height Seat Strip + Clocks */}
      <header className="tabletop-hud">
        <div className="tabletop-seats" aria-label="Người chơi trong bàn">
          {snapshot.players.map((p, idx) => {
            const isPublicTurn = snapshot.status === 'playing' && publicActiveIds.includes(p.id);
            const playerClock = snapshot.clocks?.[p.id];
            const bubble = activeBubble?.senderId === p.id ? activeBubble.emoji : null;

            let subText = `Ghế ${idx + 1}`;
            if (!p.connected) subText = 'Mất mạng';
            else if (snapshot.status === 'waiting') subText = p.ready ? 'Sẵn sàng' : 'Chờ';
            else if (playerClock) {
              subText = formatMs(playerClock.remainingMs);
            } else if (isPublicTurn) {
              subText = secondsLeft !== null ? `Lượt · ${secondsLeft}s` : 'Đang đi';
            }

            return (
              <div
                key={p.id}
                className={`seat-pill ${isPublicTurn ? 'seat-pill--active' : ''} team-${(idx % 4) + 1}`}
              >
                <PixelAvatar seed={p.avatarSeed} size={28} />
                <div style={{ minWidth: 0 }}>
                  <div className="seat-pill__name">
                    {p.name}
                    {p.isBot ? ' · BOT' : ''}
                  </div>
                  <div className="osd seat-pill__clock" style={{ fontSize: '0.8rem', lineHeight: 1 }}>
                    {bubble ? `${bubble} ${subText}` : subText}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <span className="tag" style={{ flexShrink: 0 }}>
          {snapshot.mode.startsWith('online') ? snapshot.code : 'OFFLINE'}
        </span>
      </header>

      {/* Center Stage: overflow: hidden + inner shake wrapper */}
      <main className="tabletop-stage">
        <FxOverlay callouts={callouts} />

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
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div>
                  <span className="osd rec">
                    {snapshot.isPrivate ? 'Phòng riêng tư' : 'Phòng công khai'} · {snapshot.players.length}/{plugin.maxPlayers}
                  </span>
                  <h2 style={{ marginBottom: 0 }}>{plugin.name}</h2>
                </div>
                {snapshot.mode.startsWith('online') && (
                  <button type="button" className="btn" onClick={() => void handleCopyInvite()}>
                    {copied ? 'Đã chép' : `Mã: ${snapshot.code}`}
                  </button>
                )}
              </div>

              <div className="stack" style={{ gap: 'var(--s2)' }}>
                {snapshot.players.map((p) => (
                  <div key={p.id} className="row" style={{ justifyContent: 'space-between', borderBottom: 'var(--line) solid var(--border)', paddingBottom: 6 }}>
                    <span>
                      <strong>{p.name}</strong> {p.id === snapshot.hostId ? '(Chủ phòng)' : ''} {p.isBot ? '· Máy' : ''}
                    </span>
                    <div className="row">
                      <span className={`tag ${p.ready ? 'tag--ok' : ''}`}>
                        {p.ready ? 'Sẵn sàng' : 'Đang chờ'}
                      </span>
                      {isHost && p.isBot && (
                        <button type="button" className="btn" onClick={() => void transport.removeBot(p.id)}>
                          Xóa
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="row">
                {isHost && plugin.supportsOfflineBot && snapshot.players.length < plugin.maxPlayers && (
                  <button type="button" className="btn" onClick={() => void transport.addBot('medium')}>
                    + Thêm máy
                  </button>
                )}
                {isHost ? (
                  <button
                    type="button"
                    className="btn btn--primary"
                    disabled={snapshot.players.length < plugin.minPlayers}
                    onClick={() => void transport.startGame()}
                  >
                    {snapshot.players.length < plugin.minPlayers
                      ? `Chờ ${plugin.minPlayers - snapshot.players.length} người`
                      : 'Bắt đầu'}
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
              <span className="osd rec">Kết thúc ván đấu</span>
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
              {result.reason && <p style={{ margin: 0 }}>{result.reason}</p>}
              {result.scores && (
                <div className="table-wrap">
                  <table className="table">
                    <tbody>
                      {snapshot.players.map((p) => (
                        <tr key={p.id}>
                          <td>{p.name}</td>
                          <td className="num">{result.scores?.[p.id] ?? 0} điểm</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="row">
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
            Chat{unreadChat > 0 ? ` (${unreadChat})` : ''}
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
            onClick={() => {
              const next = !fxOn;
              setFxOn(next);
              setFxEnabled(next);
            }}
          >
            FX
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
                  onClick={() => void transport.sendReaction(emoji)}
                >
                  {emoji}
                </button>
              ))}
            </div>

            <div className="room-chat">
              <div className="room-chat__log" aria-live="polite">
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
              <form onSubmit={handleSendChat} className="row">
                <input
                  className="input"
                  style={{ flex: 1 }}
                  placeholder="Nhắn tin (hỗ trợ emoji)..."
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
            <p style={{ margin: 0 }}>{plugin.shortDescription}</p>
            <span className="osd">
              {plugin.minPlayers}–{plugin.maxPlayers} người · Nhóm {plugin.primitiveGroup}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
