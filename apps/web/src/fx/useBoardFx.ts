import { useCallback, useState } from 'react';

export interface FxCallout {
  id: number;
  text: string;
}

const KEY_FX = 'boardgames:fx:v1';

export function getFxEnabled(): boolean {
  try {
    return localStorage.getItem(KEY_FX) !== '0';
  } catch {
    return true;
  }
}

export function setFxEnabled(enabled: boolean) {
  try {
    localStorage.setItem(KEY_FX, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

export function useBoardFx() {
  const [callouts, setCallouts] = useState<FxCallout[]>([]);
  const [shaking, setShaking] = useState(false);

  const pushCallout = useCallback((text: string) => {
    if (!getFxEnabled()) return;
    const id = Date.now() + Math.random();
    setCallouts((prev) => [...prev.slice(-2), { id, text }]);
    setTimeout(() => {
      setCallouts((prev) => prev.filter((c) => c.id !== id));
    }, 1400);
  }, []);

  const triggerShake = useCallback(() => {
    if (!getFxEnabled()) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    setShaking(true);
    setTimeout(() => setShaking(false), 240);
  }, []);

  return { callouts, shaking, pushCallout, triggerShake };
}
