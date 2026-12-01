/**
 * Minimalist Architectural SVG Chess Pieces in Nor Style.
 * High-contrast Light & Dark mode safe using CSS tokens.
 */

export type ChessPieceCode = 'P' | 'R' | 'N' | 'B' | 'Q' | 'K';

interface ChessPieceSvgProps {
  type: ChessPieceCode;
  color: 'w' | 'b';
}

export function ChessPieceSvg({ type, color }: ChessPieceSvgProps) {
  const isWhite = color === 'w';
  const fill = isWhite ? 'var(--nga)' : 'var(--noir)';
  const stroke = isWhite ? 'var(--noir)' : 'var(--nga)';
  const detail = isWhite ? 'var(--noir)' : 'var(--nga)';

  return (
    <svg viewBox="0 0 40 40" width="84%" height="84%" aria-hidden="true">
      {type === 'P' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinejoin="miter">
          <circle cx="20" cy="12" r="5" />
          <path d="M14 29 L17 18 H23 L26 29 Z" />
          <rect x="10" y="29" width="20" height="5" />
        </g>
      )}
      {type === 'R' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinejoin="miter">
          <path d="M10 8 H14 V12 H18 V8 H22 V12 H26 V8 H30 V16 H10 Z" />
          <rect x="13" y="16" width="14" height="13" />
          <rect x="9" y="29" width="22" height="5" />
        </g>
      )}
      {type === 'N' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinejoin="miter">
          <path d="M12 29 L15 18 L10 19 L8 15 L15 8 L20 6 L22 9 L27 12 L28 29 Z" />
          <rect x="9" y="29" width="22" height="5" />
          <circle cx="18" cy="12" r="1.4" fill={detail} stroke="none" />
        </g>
      )}
      {type === 'B' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinejoin="miter">
          <circle cx="20" cy="7" r="2.3" />
          <path d="M20 10 L27 19 L24 29 H16 L13 19 Z" />
          <line x1="17" y1="16" x2="23" y2="22" stroke={detail} strokeWidth="1.5" />
          <rect x="9" y="29" width="22" height="5" />
        </g>
      )}
      {type === 'Q' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinejoin="miter">
          <path d="M9 12 L14 22 L20 10 L26 22 L31 12 L27 29 H13 Z" />
          <circle cx="9" cy="10" r="1.8" />
          <circle cx="20" cy="8" r="2" />
          <circle cx="31" cy="10" r="1.8" />
          <rect x="9" y="29" width="22" height="5" />
        </g>
      )}
      {type === 'K' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinejoin="miter">
          <line x1="20" y1="4" x2="20" y2="12" stroke={stroke} strokeWidth="2.2" />
          <line x1="16" y1="7.5" x2="24" y2="7.5" stroke={stroke} strokeWidth="2.2" />
          <path d="M11 14 H29 L26 29 H14 Z" />
          <circle cx="20" cy="21" r="2" fill="var(--rec)" stroke="none" />
          <rect x="9" y="29" width="22" height="5" />
        </g>
      )}
    </svg>
  );
}
