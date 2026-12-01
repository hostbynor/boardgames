import { GAME_COVERS } from './covers.art';
import type { CardArtProps, DiceArtProps, GameCoverProps } from './types';

export function DefaultGameCover(props: GameCoverProps) {
  const Specific = GAME_COVERS[props.gameId];
  if (Specific) {
    return <Specific {...props} />;
  }
  return (
    <svg viewBox="0 0 160 90" width="100%" height="100%" aria-hidden="true">
      <rect x="28" y="18" width="104" height="54" fill="var(--surface)" stroke="currentColor" strokeWidth="1.3" />
      <line x1="44" y1="36" x2="116" y2="36" stroke="currentColor" strokeWidth="1.2" />
      <line x1="44" y1="50" x2="96" y2="50" stroke="var(--rec)" strokeWidth="1.6" />
    </svg>
  );
}

const SUIT_META: Record<
  NonNullable<CardArtProps['suit']>,
  { symbol: string; colorClass: string; kind: 'playing' | 'action' }
> = {
  spades: { symbol: '♠', colorClass: '', kind: 'playing' },
  clubs: { symbol: '♣', colorClass: '', kind: 'playing' },
  hearts: { symbol: '♥', colorClass: 'team-1', kind: 'playing' },
  diamonds: { symbol: '♦', colorClass: 'team-1', kind: 'playing' },
  red: { symbol: '▲', colorClass: 'team-1', kind: 'action' },
  blue: { symbol: '●', colorClass: 'team-2', kind: 'action' },
  yellow: { symbol: '■', colorClass: 'team-3', kind: 'action' },
  green: { symbol: '◆', colorClass: 'team-4', kind: 'action' },
  wild: { symbol: '★', colorClass: '', kind: 'action' },
  special: { symbol: '✦', colorClass: 'team-3', kind: 'action' },
};

export function DefaultCardArt({
  rank,
  suit = 'spades',
  faceDown,
  selected,
  disabled,
  label,
  onClick,
}: CardArtProps) {
  if (faceDown) {
    return (
      <button
        type="button"
        className="skin-card skin-card--back"
        disabled
        aria-label="Lá bài úp"
      >
        <span className="skin-card__back-seal">NOR</span>
      </button>
    );
  }

  const meta = SUIT_META[suit];
  const isPlaying = meta.kind === 'playing';
  const aria = label ?? `${rank} ${meta.symbol}`;

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`skin-card ${isPlaying ? 'skin-card--playing' : 'skin-card--action'} ${meta.colorClass} ${
        selected ? 'skin-card--selected' : ''
      }`}
      aria-pressed={selected}
      aria-label={aria}
    >
      <span className="skin-card__corner skin-card__corner--tl">
        <span>{rank}</span>
        <span className="skin-card__mini-suit" aria-hidden="true">{meta.symbol}</span>
      </span>

      <span className="skin-card__center" aria-hidden="true">
        {meta.symbol}
      </span>

      <span className="skin-card__footer">
        {label && label !== aria ? label : `${rank}${meta.symbol}`}
      </span>
    </button>
  );
}

const PIP_LAYOUT: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};

export function DefaultDiceArt({ value, size = 44, rolling }: DiceArtProps) {
  const safeVal = Math.min(6, Math.max(1, Math.round(value) || 1));
  const pips = PIP_LAYOUT[safeVal] ?? PIP_LAYOUT[1];
  return (
    <div
      className={`skin-dice ${rolling ? 'skin-dice--rolling' : ''}`}
      style={{ width: size, height: size }}
      aria-label={`Xúc xắc ${safeVal}`}
    >
      <svg viewBox="0 0 100 100" width={size - 4} height={size - 4} aria-hidden="true">
        <path
          d="M8 18 V8 H18 M82 8 H92 V18 M8 82 V92 H18 M82 92 H92 V82"
          stroke="var(--border-strong)"
          strokeWidth="3"
          fill="none"
        />
        {pips.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={safeVal === 1 ? 13 : 9}
            fill={safeVal === 1 ? 'var(--rec)' : 'currentColor'}
          />
        ))}
      </svg>
    </div>
  );
}
