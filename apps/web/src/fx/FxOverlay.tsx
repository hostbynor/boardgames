import type { FxCallout } from './useBoardFx';

export function FxOverlay({ callouts }: { callouts: FxCallout[] }) {
  if (callouts.length === 0) return null;
  return (
    <div className="fx-callout-stack" aria-live="polite">
      {callouts.map((c) => (
        <div key={c.id} className="fx-callout">
          {c.text}
        </div>
      ))}
    </div>
  );
}
