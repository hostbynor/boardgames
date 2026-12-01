import type { CSSProperties, ReactNode } from 'react';

interface BoardViewportProps {
  aspectWidth?: number;
  aspectHeight?: number;
  maxWidth?: number;
  children: ReactNode;
}

/**
 * Pure CSS Container-Query board sizer.
 * Eliminates ResizeObserver feedback loops and guarantees 0px mount jump or phase-change squish.
 */
export function BoardViewport({
  aspectWidth = 1,
  aspectHeight = 1,
  maxWidth = 540,
  children,
}: BoardViewportProps) {
  const isSquare = aspectWidth === aspectHeight;
  const style = (
    isSquare
      ? { '--board-max': `${maxWidth}px` }
      : { '--w': aspectWidth, '--h': aspectHeight, '--board-max-w': `${maxWidth}px` }
  ) as unknown as CSSProperties;

  return (
    <div className={isSquare ? 'board-square' : 'board-ratio'} style={style}>
      {children}
    </div>
  );
}
