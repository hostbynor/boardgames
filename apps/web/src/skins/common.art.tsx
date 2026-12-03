import { useEffect, useRef, useState } from 'react';
import { CardIllustrationSvg, SuitIconSvg } from './cardArt.svg';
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
  { symbol: string; colorClass: string; kind: 'playing' | 'color' | 'special'; colorTone?: string }
> = {
  spades: { symbol: '♠', colorClass: '', kind: 'playing' },
  clubs: { symbol: '♣', colorClass: '', kind: 'playing' },
  hearts: { symbol: '♥', colorClass: 'team-1', kind: 'playing' },
  diamonds: { symbol: '♦', colorClass: 'team-1', kind: 'playing' },
  red: { symbol: '▲', colorClass: 'team-1', kind: 'color', colorTone: 'red' },
  blue: { symbol: '●', colorClass: 'team-2', kind: 'color', colorTone: 'blue' },
  yellow: { symbol: '■', colorClass: 'team-3', kind: 'color', colorTone: 'yellow' },
  green: { symbol: '◆', colorClass: 'team-4', kind: 'color', colorTone: 'green' },
  wild: { symbol: '★', colorClass: '', kind: 'color', colorTone: 'wild' },
  special: { symbol: '✦', colorClass: 'team-3', kind: 'special' },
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
        aria-label={label ?? 'Lá bài úp'}
      >
        <span className="skin-card__back-seal">NOR</span>
      </button>
    );
  }

  const meta = SUIT_META[suit];
  const isPlaying = meta.kind === 'playing';
  const isColorCard = meta.kind === 'color';
  const aria = label ? `${rank} · ${label}` : `${rank} ${meta.symbol}`;
  const footerText = label ?? (isPlaying ? '' : `${rank}`);

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`skin-card ${
        isPlaying
          ? 'skin-card--playing'
          : isColorCard
            ? `skin-card--color skin-card--tone-${meta.colorTone}`
            : 'skin-card--action'
      } ${meta.colorClass} ${selected ? 'skin-card--selected' : ''}`}
      aria-pressed={selected}
      aria-label={aria}
    >
      <span className="skin-card__corner skin-card__corner--tl">
        <span className="skin-card__rank">{rank}</span>
        <span className="skin-card__mini-suit" aria-hidden="true">
          <SuitIconSvg suit={suit} size={12} />
        </span>
      </span>

      <span className="skin-card__art" aria-hidden="true">
        <CardIllustrationSvg rank={rank} suit={suit} label={label} />
      </span>

      {footerText ? (
        <span className="skin-card__footer">{footerText}</span>
      ) : (
        <span className="skin-card__corner skin-card__corner--br" aria-hidden="true">
          <span className="skin-card__mini-suit">
            <SuitIconSvg suit={suit} size={11} />
          </span>
          <span className="skin-card__rank">{rank}</span>
        </span>
      )}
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
  const prevValRef = useRef(safeVal);
  const [tumble, setTumble] = useState(false);

  useEffect(() => {
    if (prevValRef.current !== safeVal) {
      prevValRef.current = safeVal;
      setTumble(true);
      const t = setTimeout(() => setTumble(false), 320);
      return () => clearTimeout(t);
    }
  }, [safeVal]);

  return (
    <div
      className={`skin-dice ${rolling ? 'skin-dice--rolling' : ''} ${tumble ? 'skin-dice--tumble' : ''}`}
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
