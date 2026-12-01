import { useEffect, useState } from 'react';
import type { GameSessionTransport, ReactionEvent, RoomSnapshot } from '@boardgames/protocol';

export function useGameSession<TState, TMove, TConfig extends Record<string, unknown>>(
  transport: GameSessionTransport<TState, TMove, TConfig> | null,
) {
  const [snapshot, setSnapshot] = useState<RoomSnapshot<TState, TConfig> | null>(() =>
    transport ? transport.getSnapshot() : null,
  );
  const [lastReaction, setLastReaction] = useState<ReactionEvent | null>(null);

  useEffect(() => {
    if (!transport) {
      setSnapshot(null);
      return;
    }
    const unsubSnap = transport.subscribe((next) => setSnapshot(next));
    const unsubReact = transport.onReaction((ev) => setLastReaction(ev));
    return () => {
      unsubSnap();
      unsubReact();
    };
  }, [transport]);

  return { snapshot, lastReaction };
}
