import { getSoundEnabled } from './storage';

let ctx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined' || !getSoundEnabled()) return null;
  if (!ctx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) ctx = new AudioCtx();
  }
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume();
  }
  return ctx;
}

function playTone(freq: number, durationSec: number, type: OscillatorType = 'triangle', gainPeak = 0.08) {
  const audio = getAudioContext();
  if (!audio) return;
  const now = audio.currentTime;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function triggerHaptic(ms = 14) {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(ms);
    }
  } catch {
    // ignore unsupported environments
  }
}

export const synthKit = {
  move() {
    playTone(440, 0.06, 'triangle', 0.07);
    triggerHaptic(10);
  },
  card() {
    playTone(540, 0.05, 'sine', 0.06);
    triggerHaptic(8);
  },
  dice() {
    playTone(320, 0.04, 'square', 0.04);
    setTimeout(() => playTone(480, 0.05, 'square', 0.04), 50);
    setTimeout(() => playTone(620, 0.06, 'triangle', 0.06), 110);
    triggerHaptic(18);
  },
  capture() {
    playTone(260, 0.08, 'sawtooth', 0.07);
    setTimeout(() => playTone(520, 0.12, 'triangle', 0.08), 65);
    triggerHaptic(22);
  },
  turn() {
    playTone(587, 0.08, 'sine', 0.05);
  },
  win() {
    playTone(523.25, 0.12, 'triangle', 0.08);
    setTimeout(() => playTone(659.25, 0.12, 'triangle', 0.08), 110);
    setTimeout(() => playTone(783.99, 0.22, 'triangle', 0.09), 220);
    triggerHaptic(30);
  },
  error() {
    playTone(196, 0.12, 'sawtooth', 0.05);
  },
};
