import type { CSSProperties, ReactNode } from 'react';

interface TabletopFrameProps {
  top?: ReactNode;
  stage: ReactNode;
  dock?: ReactNode;
  popover?: ReactNode;
  dockHeight?: number;
}

/**
 * Locked 3-row viewport frame inside .tabletop-stage.
 * Top and Dock have fixed heights so dynamic text or buttons never squish or shift the center stage.
 * Contextual popovers (promotion, color picker, vote, auction, nope) float over the bottom of the stage.
 */
export function TabletopFrame({ top, stage, dock, popover, dockHeight = 56 }: TabletopFrameProps) {
  const style = {
    '--slot-top': top ? '40px' : '0px',
    '--slot-dock': dock ? `${dockHeight}px` : '0px',
  } as CSSProperties;

  return (
    <div className="board-frame" style={style}>
      {top ? <div className="board-frame__top">{top}</div> : <div />}
      <div className="board-frame__stage">
        {stage}
        {popover && <div className="board-frame__popover">{popover}</div>}
      </div>
      {dock ? <div className="board-frame__dock">{dock}</div> : <div />}
    </div>
  );
}
