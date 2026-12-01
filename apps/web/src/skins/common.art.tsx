import type { CardArtProps, DiceArtProps, GameCoverProps } from './types';

export function DefaultGameCover({ gameId }: GameCoverProps) {
  return (
    <svg viewBox="0 0 160 90" width="100%" height="100%" aria-hidden="true">
      <rect x="0" y="0" width="160" height="90" fill="none" />
      {gameId === 'caro' || gameId === 'co-vua' || gameId === 'co-tuong' || gameId === 'ban-tau' || gameId === 'lanh-dia' ? (
        <g stroke="currentColor" strokeWidth="1.2" fill="none" opacity="0.85">
          <rect x="44" y="13" width="72" height="64" />
          <line x1="68" y1="13" x2="68" y2="77" />
          <line x1="92" y1="13" x2="92" y2="77" />
          <line x1="44" y1="34" x2="116" y2="34" />
          <line x1="44" y1="56" x2="116" y2="56" />
          <circle cx="80" cy="45" r="7" stroke="#E5372B" strokeWidth="2" />
          <path d="M51 20 L61 28 M61 20 L51 28" strokeWidth="2" />
        </g>
      ) : gameId === 'uno' || gameId === 'tien-len' || gameId === 'poker' || gameId === 'bai-bip' || gameId === 'meo-no' || gameId === 'loan-trieu' || gameId === 'dao-chinh' || gameId === 'scoundrel' ? (
        <g stroke="currentColor" strokeWidth="1.3" fill="var(--surface)">
          <rect x="44" y="18" width="36" height="52" transform="rotate(-8 62 44)" />
          <rect x="64" y="16" width="36" height="52" />
          <rect x="84" y="20" width="36" height="52" transform="rotate(8 102 46)" />
          <circle cx="82" cy="42" r="6" fill="#E5372B" stroke="none" />
        </g>
      ) : gameId === 'co-ca-ngua' || gameId === 'co-ty-phu' || gameId === 'khai-hoang' || gameId === 'domino' || gameId === 'o-an-quan' ? (
        <g stroke="currentColor" strokeWidth="1.4" fill="var(--surface)">
          <rect x="44" y="26" width="32" height="32" />
          <rect x="84" y="26" width="32" height="32" />
          <circle cx="60" cy="42" r="3" fill="currentColor" />
          <circle cx="94" cy="36" r="2.5" fill="#E5372B" stroke="none" />
          <circle cx="106" cy="48" r="2.5" fill="#E5372B" stroke="none" />
        </g>
      ) : gameId === 'bowling' || gameId === 'bi-a' ? (
        <g stroke="currentColor" strokeWidth="1.4" fill="none">
          <line x1="25" y1="68" x2="135" y2="68" />
          <circle cx="54" cy="52" r="14" fill="#E5372B" stroke="none" />
          <circle cx="108" cy="56" r="10" />
          <circle cx="122" cy="38" r="10" />
        </g>
      ) : (
        <g stroke="currentColor" strokeWidth="1.4" fill="none">
          <rect x="34" y="22" width="92" height="44" />
          <line x1="46" y1="38" x2="114" y2="38" />
          <line x1="46" y1="50" x2="94" y2="50" stroke="#E5372B" />
        </g>
      )}
    </svg>
  );
}

const SUIT_META: Record<
  NonNullable<CardArtProps['suit']>,
  { symbol: string; colorClass: string }
> = {
  spades: { symbol: '♠', colorClass: '' },
  clubs: { symbol: '♣', colorClass: '' },
  hearts: { symbol: '♥', colorClass: 'team-1' },
  diamonds: { symbol: '♦', colorClass: 'team-1' },
  red: { symbol: '▲', colorClass: 'team-1' },
  blue: { symbol: '●', colorClass: 'team-2' },
  yellow: { symbol: '■', colorClass: 'team-3' },
  green: { symbol: '◆', colorClass: 'team-4' },
  wild: { symbol: '★', colorClass: '' },
  special: { symbol: '✦', colorClass: 'team-3' },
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
        <span className="osd" style={{ fontSize: '0.8rem' }}>NOR</span>
      </button>
    );
  }

  const meta = SUIT_META[suit];
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`skin-card ${meta.colorClass} ${selected ? 'skin-card--selected' : ''}`}
      aria-pressed={selected}
      aria-label={label ?? `${rank} ${meta.symbol}`}
    >
      <span style={{ alignSelf: 'flex-start', fontSize: '1.1rem', lineHeight: 1 }}>
        {rank}
      </span>
      <span style={{ fontSize: '1.35rem', lineHeight: 1 }}>{meta.symbol}</span>
      <span style={{ alignSelf: 'flex-end', fontSize: '0.85rem', lineHeight: 1 }}>
        {label ?? meta.symbol}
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
  const pips = PIP_LAYOUT[value] ?? PIP_LAYOUT[1];
  return (
    <div
      className={`skin-dice ${rolling ? 'skin-dice--rolling' : ''}`}
      style={{ width: size, height: size }}
      aria-label={`Xúc xắc ${value}`}
    >
      <svg viewBox="0 0 100 100" width={size - 6} height={size - 6} aria-hidden="true">
        {pips.map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={value === 1 ? 12 : 9}
            fill={value === 1 ? '#E5372B' : 'currentColor'}
          />
        ))}
      </svg>
    </div>
  );
}
