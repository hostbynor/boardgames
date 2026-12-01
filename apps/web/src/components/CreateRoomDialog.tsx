import { useEffect, useRef, useState } from 'react';
import type { GamePlugin } from '@boardgames/game-core';
import type { BotLevel, CreateRoomOptions, PlayMode } from '@boardgames/protocol';
import { getGameSkin } from '../skins/registry';

interface CreateRoomDialogProps {
  plugin: GamePlugin<unknown, unknown, Record<string, unknown>> | null;
  serverReachable: boolean;
  playerId: string;
  playerName: string;
  avatarSeed: string;
  onClose: () => void;
  onSubmit: (options: CreateRoomOptions) => void;
}

export function CreateRoomDialog({
  plugin,
  serverReachable,
  playerId,
  playerName,
  avatarSeed,
  onClose,
  onSubmit,
}: CreateRoomDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<PlayMode>('offline-bot');
  const [botLevel, setBotLevel] = useState<BotLevel>('medium');
  const [botCount, setBotCount] = useState<number>(1);
  const [config, setConfig] = useState<Record<string, unknown>>({});

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (plugin) {
      setConfig({ ...plugin.defaultConfig });
      setMode(
        serverReachable
          ? 'online-public'
          : plugin.supportsOfflineBot
            ? 'offline-bot'
            : plugin.supportsPassAndPlay
              ? 'pass-and-play'
              : 'solo',
      );
      setBotCount(Math.max(1, plugin.minPlayers - 1));
      if (!el.open) el.showModal();
    } else if (el.open) {
      el.close();
    }
  }, [plugin, serverReachable]);

  if (!plugin) return null;

  const Cover = getGameSkin(plugin.id).Cover;

  const handleConfirm = () => {
    onSubmit({
      gameId: plugin.id,
      mode,
      isPrivate: mode === 'online-private',
      playerId,
      playerName,
      avatarSeed,
      config,
      botCount,
      botLevel,
    });
  };

  return (
    <dialog
      ref={dialogRef}
      className="dialog"
      aria-labelledby="create-room-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="stack">
        <div className="create-dialog__header">
          <div className="create-dialog__thumb">
            <Cover gameId={plugin.id} title={plugin.name} />
          </div>
          <div style={{ minWidth: 0 }}>
            <span className="osd">
              {plugin.minPlayers === plugin.maxPlayers
                ? `${plugin.minPlayers} người`
                : `${plugin.minPlayers}–${plugin.maxPlayers} người`}
              {plugin.hasHiddenInfo ? ' · Ẩn thông tin' : ' · Công khai'}
            </span>
            <h3 id="create-room-title" style={{ marginBottom: 0 }}>
              {plugin.name}
            </h3>
          </div>
          <button type="button" className="btn" onClick={onClose} aria-label="Đóng hộp thoại">
            ✕
          </button>
        </div>

        <p style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--muted)' }}>
          {plugin.shortDescription}
        </p>

        <div className="field">
          <label htmlFor="play-mode">Chế độ chơi</label>
          <select
            id="play-mode"
            className="input"
            value={mode}
            onChange={(e) => setMode(e.target.value as PlayMode)}
          >
            {serverReachable && <option value="online-public">Online · Phòng công khai</option>}
            {serverReachable && <option value="online-private">Online · Phòng riêng (mã 6 ký tự)</option>}
            {plugin.supportsOfflineBot && <option value="offline-bot">Offline · Đấu với máy (Bot)</option>}
            {plugin.supportsPassAndPlay && <option value="pass-and-play">Offline · Chuyền máy (Pass & Play)</option>}
            {plugin.supportsSolo && <option value="solo">Offline · Chơi một mình (Solo)</option>}
          </select>
        </div>

        {(mode === 'offline-bot' || mode === 'pass-and-play') && (
          <div className="row" style={{ alignItems: 'flex-end' }}>
            {plugin.maxPlayers > 2 && (
              <div className="field" style={{ flex: 1, minWidth: 130 }}>
                <label htmlFor="bot-count">
                  {mode === 'offline-bot' ? 'Số máy đối thủ' : 'Số người cùng chơi'}
                </label>
                <input
                  id="bot-count"
                  className="input game-num"
                  type="number"
                  min={Math.max(1, plugin.minPlayers - 1)}
                  max={plugin.maxPlayers - 1}
                  value={botCount}
                  onChange={(e) => {
                    const min = Math.max(1, plugin.minPlayers - 1);
                    const max = plugin.maxPlayers - 1;
                    const v = Math.min(max, Math.max(min, Number(e.target.value) || min));
                    setBotCount(v);
                  }}
                />
              </div>
            )}
            {mode === 'offline-bot' && (
              <div className="field" style={{ flex: 1, minWidth: 130 }}>
                <label htmlFor="bot-level">Độ khó máy</label>
                <select
                  id="bot-level"
                  className="input"
                  value={botLevel}
                  onChange={(e) => setBotLevel(e.target.value as BotLevel)}
                >
                  <option value="easy">Dễ</option>
                  <option value="medium">Trung bình</option>
                  <option value="hard">Khó</option>
                </select>
              </div>
            )}
          </div>
        )}

        {plugin.configSchema.length > 0 && (
          <div className="stack" style={{ gap: 'var(--s3)', paddingTop: 'var(--s2)', borderTop: 'var(--line) solid var(--border)' }}>
            <span className="osd">Tùy chỉnh luật ván đấu</span>
            {plugin.configSchema.map((field) => (
              <div key={field.key} className="field">
                {field.type !== 'boolean' && <label htmlFor={`cfg-${field.key}`}>{field.label}</label>}
                {field.type === 'boolean' && (
                  <label className="create-dialog__check" htmlFor={`cfg-${field.key}`}>
                    <input
                      id={`cfg-${field.key}`}
                      type="checkbox"
                      checked={Boolean(config[field.key])}
                      onChange={(e) => setConfig({ ...config, [field.key]: e.target.checked })}
                    />
                    <span style={{ fontSize: 'var(--text-sm)' }}>
                      <strong>{field.label}</strong>
                      {field.description ? ` — ${field.description}` : ''}
                    </span>
                  </label>
                )}
                {field.type === 'number' && (
                  <input
                    id={`cfg-${field.key}`}
                    className="input game-num"
                    type="number"
                    min={field.min}
                    max={field.max}
                    step={field.step ?? 1}
                    value={Number(config[field.key] ?? 0)}
                    onChange={(e) => setConfig({ ...config, [field.key]: Number(e.target.value) })}
                  />
                )}
                {field.type === 'select' && (
                  <select
                    id={`cfg-${field.key}`}
                    className="input"
                    value={String(config[field.key] ?? '')}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const opt = field.options?.find((o) => String(o.value) === raw);
                      setConfig({ ...config, [field.key]: opt ? opt.value : raw });
                    }}
                  >
                    {field.options?.map((o) => (
                      <option key={String(o.value)} value={String(o.value)}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="row" style={{ justifyContent: 'flex-end', paddingTop: 'var(--s2)', borderTop: 'var(--line) solid var(--border)' }}>
          <button type="button" className="btn" onClick={onClose}>
            Hủy
          </button>
          <button type="button" className="btn btn--primary" onClick={handleConfirm}>
            {mode.startsWith('online') ? 'Tạo phòng' : 'Bắt đầu ngay'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
