/**
 * Minimalist Architectural Nor SVG Chess Pieces.
 * Matches CoVuaCover aesthetic with sharp plinths, clean silhouettes,
 * and high contrast across both Light and Dark modes using Nor design tokens.
 */

export type ChessPieceCode = 'P' | 'R' | 'N' | 'B' | 'Q' | 'K';

interface ChessPieceSvgProps {
  type: ChessPieceCode;
  color: 'w' | 'b';
}

export function ChessPieceSvg({ type, color }: ChessPieceSvgProps) {
  const isWhite = color === 'w';
  const fill = isWhite ? 'var(--bg)' : 'var(--noir)';
  const stroke = isWhite ? 'var(--noir)' : 'var(--nga)';
  const detail = isWhite ? 'var(--noir)' : 'var(--nga)';

  return (
    <svg
      viewBox="0 0 40 40"
      width="84%"
      height="84%"
      aria-hidden="true"
      style={{ display: 'block' }}
    >
      {type === 'P' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.6" strokeLinejoin="miter">
          <circle cx="20" cy="12" r="5" />
          <path d="M16 17 H24 L27 30 H13 Z" />
          <rect x="10" y="30" width="20" height="4" />
        </g>
      )}

      {type === 'R' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.6" strokeLinejoin="miter">
          <path d="M10 8 H14 V12 H18 V8 H22 V12 H26 V8 H30 V16 H10 Z" />
          <path d="M13 16 H27 L29 30 H11 Z" />
          <rect x="9" y="30" width="22" height="4" />
        </g>
      )}

      {type === 'N' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.6" strokeLinejoin="miter">
          <path d="M11 30 L14 19 L10 17 L8 13 L15 7 L21 7 L28 13 L29 30 Z" />
          <circle cx="16.5" cy="12.5" r="1.3" fill={detail} stroke="none" />
          <rect x="9" y="30" width="22" height="4" />
        </g>
      )}

      {type === 'B' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.6" strokeLinejoin="miter">
          <circle cx="20" cy="7.5" r="2.2" />
          <path d="M20 10 L27 18 L24 30 H16 L13 18 Z" />
          <line x1="20" y1="15" x2="24.5" y2="19.5" stroke={detail} strokeWidth="1.5" />
          <rect x="10" y="30" width="20" height="4" />
        </g>
      )}

      {type === 'Q' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.6" strokeLinejoin="miter">
          <path d="M8 12 L14 21 L20 9 L26 21 L32 12 L28 30 H12 Z" />
          <circle cx="8" cy="10.5" r="1.8" />
          <circle cx="20" cy="7.5" r="2" />
          <circle cx="32" cy="10.5" r="1.8" />
          <rect x="9" y="30" width="22" height="4" />
        </g>
      )}

      {type === 'K' && (
        <g fill={fill} stroke={stroke} strokeWidth="1.6" strokeLinejoin="miter">
          <path d="M18.3 3.5 H21.7 V6.5 H24.7 V9.5 H21.7 V13 H18.3 V9.5 H15.3 V6.5 H18.3 Z" strokeWidth="1.2" />
          <path d="M11 14 H29 L26 30 H14 Z" />
          <circle cx="20" cy="22" r="2.2" fill="var(--rec)" stroke="none" />
          <rect x="9" y="30" width="22" height="4" />
        </g>
      )}
    </svg>
  );
}
