import { useState } from 'react';
import type { ReactionEvent, RoomSnapshot } from '@boardgames/protocol';
import { PixelAvatar } from './NorLogo';

interface RoomSidebarProps {
  snapshot: RoomSnapshot;
  currentTurnPlayerId: string | null;
  lastReaction: ReactionEvent | null;
  onSendChat: (text: string) => void;
  onSendReaction: (emoji: string) => void;
}

const QUICK_EMOJIS = ['👍', '😂', '🔥', '😮', '👏', 'GG'];

export function RoomSidebar({
  snapshot,
  currentTurnPlayerId,
  lastReaction,
  onSendChat,
  onSendReaction,
}: RoomSidebarProps) {
  const [text, setText] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSendChat(text);
    setText('');
  };

  return (
    <aside className="room-side">
      <div className="stack">
        <span className="osd">Người chơi ({snapshot.players.length})</span>
        {snapshot.players.map((p) => (
          <div
            key={p.id}
            className={`seat-card ${currentTurnPlayerId === p.id ? 'seat-card--active' : ''}`}
          >
            <PixelAvatar seed={p.avatarSeed} />
            <div className="seat-card__meta">
              <div className="seat-card__name">
                {p.name} {p.isBot ? '· BOT' : ''}
              </div>
              <span className="osd" style={{ fontSize: '0.85rem' }}>
                {!p.connected ? 'Mất kết nối' : currentTurnPlayerId === p.id ? 'Đang tới lượt' : 'Sẵn sàng'}
              </span>
            </div>
          </div>
        ))}
      </div>

      {lastReaction && (
        <div className="notice notice--ok" role="status">
          <strong>{lastReaction.senderName}:</strong> {lastReaction.emoji}
        </div>
      )}

      <div className="room-reactions" aria-label="Thả cảm xúc nhanh">
        {QUICK_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            className="btn"
            onClick={() => onSendReaction(emoji)}
          >
            {emoji}
          </button>
        ))}
      </div>

      <div className="room-chat">
        <span className="osd">Trò chuyện</span>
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
        <form onSubmit={handleSubmit} className="row">
          <input
            className="input"
            style={{ flex: 1 }}
            placeholder="Nhắn tin (hỗ trợ emoji)..."
            aria-label="Nội dung tin nhắn"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button type="submit" className="btn">
            Gửi
          </button>
        </form>
      </div>
    </aside>
  );
}
