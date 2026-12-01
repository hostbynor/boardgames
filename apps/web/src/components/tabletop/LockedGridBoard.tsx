import type { CSSProperties, ReactNode } from 'react';

export interface LockedGridCell {
  key: string;
  ariaLabel: string;
  disabled?: boolean;
  selected?: boolean;
  highlight?: boolean;
  background?: string;
  color?: string;
  style?: CSSProperties;
  onClick?: () => void;
  content: ReactNode;
}

interface LockedGridBoardProps {
  rows: number;
  cols: number;
  cells: LockedGridCell[];
  ariaLabel?: string;
}

/**
 * Immutable CSS Grid board:
 * - Both grid-template-columns and grid-template-rows use repeat(N, minmax(0, 1fr))
 * - Cell content is positioned absolutely inside each cell so glyphs/dots never alter row/col sizes.
 * - Active/selected state uses inset box-shadow instead of border-width changes.
 */
export function LockedGridBoard({ rows, cols, cells, ariaLabel }: LockedGridBoardProps) {
  const style = {
    '--cols': cols,
    '--rows': rows,
  } as CSSProperties;

  return (
    <div className="locked-grid" style={style} role="grid" aria-label={ariaLabel}>
      {cells.map((cell) => (
        <button
          key={cell.key}
          type="button"
          aria-label={cell.ariaLabel}
          disabled={cell.disabled}
          onClick={cell.onClick}
          className={`locked-grid__cell ${cell.selected ? 'locked-grid__cell--selected' : ''} ${
            cell.highlight ? 'locked-grid__cell--highlight' : ''
          }`}
          style={{
            background: cell.background,
            color: cell.color,
            cursor: cell.disabled ? 'default' : 'pointer',
            ...cell.style,
          }}
        >
          <span className="locked-grid__content">{cell.content}</span>
        </button>
      ))}
    </div>
  );
}
