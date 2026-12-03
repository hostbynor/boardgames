/**
 * Nor Audio Engine (SFX + Ambient BGM) with cross-tab & cross-subdomain cookie sync.
 * Replaces the legacy external nor-audio.js script whose BGM toggle called a non-existent
 * `setEnabled` method, causing BGM desync and unhandled TypeErrors.
 */

export interface NorAudioState {
  sfxEnabled: boolean;
  sfxVolume: number;
  bgmEnabled: boolean;
  bgmVolume: number;
  bgmPlaying: boolean;
  bgmDucked: boolean;
}

const KEYS = {
  sfxMuted: 'nor_sfx_muted',
  sfxVol: 'nor_sfx_vol',
  bgmEnabled: 'nor_bgm_enabled',
  bgmVol: 'nor_bgm_vol',
  theme: 'nor_theme',
  lang: 'nor_lang',
  legacySound: 'boardgames:sound:v1',
} as const;

const CHORDS = [
  { name: 'Fmaj7', pad: [174.61, 220, 261.63, 329.63], arp: [349.23, 440, 523.25, 659.25] },
  { name: 'Bbmaj7', pad: [116.54, 233.08, 293.66, 349.23], arp: [440, 349.23, 587.33, 523.25] },
  { name: 'Gm9', pad: [196, 233.08, 293.66, 349.23], arp: [392, 440, 587.33, 466.16] },
  { name: 'C9sus4', pad: [130.81, 233.08, 293.66, 349.23], arp: [349.23, 392, 523.25, 440] },
] as const;

const DEFAULT_BGM_VOL = 0.48;
const DEFAULT_SFX_VOL = 0.78;
const BGM_GAIN_MAX = 0.14;
const STEP_MS = 920;

function clamp01(val: number, fallback: number): number {
  return Number.isFinite(val) ? Math.min(1, Math.max(0, val)) : fallback;
}

function bgmGainCurve(vol: number): number {
  const v = clamp01(vol, DEFAULT_BGM_VOL);
  return v <= 0 ? 1e-4 : Math.max(1e-4, Math.pow(v, 1.55) * BGM_GAIN_MAX);
}

function getCookieDomainAttr(): string {
  if (typeof window === 'undefined') return '';
  const host = window.location.hostname;
  return host === 'hostbynor.id.vn' || host.endsWith('.hostbynor.id.vn')
    ? '; Domain=.hostbynor.id.vn'
    : '';
}

function readPref(key: string): string | null {
  if (typeof document !== 'undefined') {
    const m = document.cookie.match(new RegExp(`(?:^|;\\s*)${key}=([^;]*)`));
    if (m) {
      try {
        return decodeURIComponent(m[1]);
      } catch {
        return m[1];
      }
    }
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writePref(key: string, value: string): void {
  if (typeof document !== 'undefined') {
    document.cookie = `${key}=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; SameSite=Lax${getCookieDomainAttr()}`;
  }
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore storage errors
  }
}

function createAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  try {
    return new Ctx();
  } catch {
    return null;
  }
}

class AmbientBgmSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private tapeNoise: AudioBufferSourceNode | null = null;
  private timerId: ReturnType<typeof setInterval> | null = null;
  private stepIndex = 0;
  private playing = false;
  private volume = DEFAULT_BGM_VOL;
  private onChange: () => void;

  constructor(initialVolume: number, onChange: () => void) {
    this.volume = clamp01(initialVolume, DEFAULT_BGM_VOL);
    this.onChange = onChange;
  }

  isPlaying(): boolean {
    return this.playing;
  }

  setVolume(vol: number): void {
    this.volume = clamp01(vol, DEFAULT_BGM_VOL);
    if (this.ctx && this.masterGain && this.playing) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(1e-4, this.masterGain.gain.value || 1e-4), now);
      this.masterGain.gain.linearRampToValueAtTime(bgmGainCurve(this.volume), now + 0.18);
    }
  }

  private ensureGraph(): AudioContext | null {
    if (!this.ctx) {
      const ctx = createAudioContext();
      if (!ctx) return null;
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.setValueAtTime(1e-4, ctx.currentTime);
      master.connect(ctx.destination);
      this.masterGain = master;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1180, ctx.currentTime);
      lp.Q.setValueAtTime(0.7, ctx.currentTime);
      lp.connect(master);
      this.filterNode = lp;
    }
    return this.ctx;
  }

  private startTapeFloor(ctx: AudioContext): void {
    if (this.tapeNoise || !this.masterGain) return;
    const rate = ctx.sampleRate || 44100;
    const len = Math.max(2048, Math.floor(rate * 2));
    const buf = ctx.createBuffer(1, len, rate);
    const data = buf.getChannelData(0);
    let seed = 4207;
    let prev = 0;
    for (let i = 0; i < len; i++) {
      seed = (seed * 16807) % 2147483647;
      const white = (seed / 2147483647) * 2 - 1;
      prev = prev * 0.88 + white * 0.12;
      data[i] = prev;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620, ctx.currentTime);
    bp.Q.setValueAtTime(0.8, ctx.currentTime);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.032, ctx.currentTime);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(ctx.currentTime);
    this.tapeNoise = src;
  }

  private stopTapeFloor(): void {
    if (!this.tapeNoise) return;
    try {
      this.tapeNoise.stop();
      this.tapeNoise.disconnect();
    } catch {
      // ignore already-stopped buffer source
    }
    this.tapeNoise = null;
  }

  private triggerStep(step: number): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const dest = this.filterNode ?? this.masterGain;
    const now = ctx.currentTime;
    const chord = CHORDS[Math.floor(step / 4) % CHORDS.length];
    const sub = step % 4;

    if (sub === 0) {
      const dur = (STEP_MS * 4) / 1000;
      chord.pad.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.linearRampToValueAtTime(freq * (idx % 2 === 0 ? 1.0014 : 0.9986), now + dur);

        const peak = idx === 0 ? 0.2 : 0.11;
        g.gain.setValueAtTime(1e-4, now);
        g.gain.linearRampToValueAtTime(peak, now + 0.42);
        g.gain.exponentialRampToValueAtTime(peak * 0.58, now + dur * 0.78);
        g.gain.exponentialRampToValueAtTime(1e-4, now + dur + 0.18);

        osc.connect(g);
        g.connect(dest);
        osc.start(now);
        osc.stop(now + dur + 0.22);
      });
    }

    const arpNote = chord.arp[sub];
    const arpDur = 1.45;
    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(arpNote, now);
    g1.gain.setValueAtTime(1e-4, now);
    g1.gain.linearRampToValueAtTime(0.18, now + 0.024);
    g1.gain.exponentialRampToValueAtTime(1e-4, now + arpDur);
    osc1.connect(g1);
    g1.connect(dest);
    osc1.start(now);
    osc1.stop(now + arpDur + 0.04);

    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    const delay = 0.28;
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(arpNote * 2, now + delay);
    g2.gain.setValueAtTime(1e-4, now + delay);
    g2.gain.linearRampToValueAtTime(0.042, now + delay + 0.03);
    g2.gain.exponentialRampToValueAtTime(1e-4, now + delay + 0.9);
    osc2.connect(g2);
    g2.connect(dest);
    osc2.start(now + delay);
    osc2.stop(now + delay + 0.94);
  }

  private beginLoop(): void {
    if (!this.ctx || !this.masterGain || this.playing) return;
    this.playing = true;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(1e-4, now);
    this.masterGain.gain.linearRampToValueAtTime(bgmGainCurve(this.volume), now + 0.75);
    this.startTapeFloor(this.ctx);
    this.triggerStep(this.stepIndex++);
    this.timerId = setInterval(() => {
      if (this.playing) this.triggerStep(this.stepIndex++);
    }, STEP_MS);
    this.onChange();
  }

  start(fromUserGesture = false): void {
    const ctx = this.ensureGraph();
    if (!ctx) return;
    if (ctx.state === 'running') {
      if (!this.playing) this.beginLoop();
      return;
    }
    if (ctx.state === 'suspended' && fromUserGesture) {
      void ctx
        .resume()
        .then(() => {
          if (this.ctx?.state === 'running' && bgmEnabled && !bgmDucked && !isPopup && !this.playing) {
            this.beginLoop();
          }
        })
        .catch(() => {
          // autoplay blocked until next user gesture
        });
    }
  }

  pause(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    const wasPlaying = this.playing;
    this.playing = false;
    if (this.ctx && this.masterGain && wasPlaying) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(1e-4, this.masterGain.gain.value || 1e-4), now);
      this.masterGain.gain.linearRampToValueAtTime(1e-4, now + 0.3);
    }
    this.stopTapeFloor();
    if (wasPlaying) this.onChange();
  }
}

const isPopup = typeof window !== 'undefined' && Boolean(window.opener);

function readInitialSfxEnabled(): boolean {
  const norMuted = readPref(KEYS.sfxMuted);
  if (norMuted !== null) return norMuted !== '1';
  try {
    return window.localStorage.getItem(KEYS.legacySound) !== '0';
  } catch {
    return true;
  }
}

let sfxEnabled = typeof window !== 'undefined' ? readInitialSfxEnabled() : true;
let sfxVolume = typeof window !== 'undefined' ? clamp01(Number(readPref(KEYS.sfxVol) ?? DEFAULT_SFX_VOL), DEFAULT_SFX_VOL) : DEFAULT_SFX_VOL;
let bgmEnabled = typeof window !== 'undefined' && !isPopup && readPref(KEYS.bgmEnabled) === '1';
let bgmVolume = typeof window !== 'undefined' ? clamp01(Number(readPref(KEYS.bgmVol) ?? DEFAULT_BGM_VOL), DEFAULT_BGM_VOL) : DEFAULT_BGM_VOL;
let bgmDucked = false;

let uiCtx: AudioContext | null = null;
let lastUiClickMs = 0;
let initialized = false;
let channel: BroadcastChannel | null = null;

const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((fn) => fn());
}

const bgmSynth = new AmbientBgmSynth(bgmVolume, notify);

function syncBgmPlayback(fromUserGesture = false): void {
  if (isPopup || !bgmEnabled || bgmDucked) {
    bgmSynth.pause();
    return;
  }
  bgmSynth.start(fromUserGesture);
}

function playUiTick(): void {
  if (!sfxEnabled) return;
  const nowMs = performance.now();
  if (nowMs - lastUiClickMs < 55) return;
  lastUiClickMs = nowMs;

  if (!uiCtx) uiCtx = createAudioContext();
  if (!uiCtx) return;
  if (uiCtx.state === 'suspended') {
    void uiCtx.resume().catch(() => {});
  }
  if (uiCtx.state !== 'running') return;

  const t = uiCtx.currentTime;
  const osc = uiCtx.createOscillator();
  const gain = uiCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(520, t);
  osc.frequency.exponentialRampToValueAtTime(390, t + 0.036);
  const peak = Math.max(0.002, Math.min(0.05, sfxVolume * 0.035));
  gain.gain.setValueAtTime(1e-4, t);
  gain.gain.linearRampToValueAtTime(peak, t + 0.005);
  gain.gain.exponentialRampToValueAtTime(1e-4, t + 0.04);
  osc.connect(gain);
  gain.connect(uiCtx.destination);
  osc.start(t);
  osc.stop(t + 0.045);
}

function persistSfx(enabled: boolean): void {
  writePref(KEYS.sfxMuted, enabled ? '0' : '1');
  try {
    window.localStorage.setItem(KEYS.legacySound, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

function broadcastSync(): void {
  try {
    channel?.postMessage({
      type: 'sync',
      sfxEnabled,
      sfxVolume,
      bgmEnabled,
      bgmVolume,
    });
  } catch {
    // ignore closed channel
  }
}

function reloadFromPrefs(fromUserGesture = false): void {
  const nextSfx = readInitialSfxEnabled();
  const nextBgm = !isPopup && readPref(KEYS.bgmEnabled) === '1';
  const nextSfxVol = clamp01(Number(readPref(KEYS.sfxVol) ?? sfxVolume), sfxVolume);
  const nextBgmVol = clamp01(Number(readPref(KEYS.bgmVol) ?? bgmVolume), bgmVolume);

  const changed =
    nextSfx !== sfxEnabled ||
    nextBgm !== bgmEnabled ||
    nextSfxVol !== sfxVolume ||
    nextBgmVol !== bgmVolume;

  sfxEnabled = nextSfx;
  bgmEnabled = nextBgm;
  sfxVolume = nextSfxVol;
  bgmVolume = nextBgmVol;
  bgmSynth.setVolume(bgmVolume);
  syncBgmPlayback(fromUserGesture);
  if (changed) notify();
}

export const norAudio = {
  getState(): NorAudioState {
    return {
      sfxEnabled,
      sfxVolume,
      bgmEnabled,
      bgmVolume,
      bgmPlaying: bgmSynth.isPlaying(),
      bgmDucked,
    };
  },

  setSfxEnabled(enabled: boolean): boolean {
    sfxEnabled = enabled;
    persistSfx(enabled);
    if (enabled) playUiTick();
    broadcastSync();
    notify();
    return sfxEnabled;
  },

  toggleSfx(): boolean {
    return this.setSfxEnabled(!sfxEnabled);
  },

  setBgmEnabled(enabled: boolean, fromUserGesture = true): boolean {
    bgmEnabled = !isPopup && enabled;
    writePref(KEYS.bgmEnabled, bgmEnabled ? '1' : '0');
    syncBgmPlayback(fromUserGesture);
    broadcastSync();
    notify();
    return bgmEnabled;
  },

  toggleBgm(): boolean {
    return this.setBgmEnabled(!bgmEnabled, true);
  },

  setSfxVolume(vol: number): void {
    sfxVolume = clamp01(vol, DEFAULT_SFX_VOL);
    writePref(KEYS.sfxVol, String(sfxVolume));
    broadcastSync();
    notify();
  },

  setBgmVolume(vol: number): void {
    bgmVolume = clamp01(vol, DEFAULT_BGM_VOL);
    writePref(KEYS.bgmVol, String(bgmVolume));
    bgmSynth.setVolume(bgmVolume);
    broadcastSync();
    notify();
  },

  duckBgm(duck: boolean): void {
    bgmDucked = duck;
    syncBgmPlayback(false);
    notify();
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export function initNorAudio(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  // Ensure legacy localStorage key is immediately aligned with shared Nor preference
  persistSfx(sfxEnabled);

  // Cross-tab BroadcastChannel sync
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      channel = new BroadcastChannel('nor-audio-sync');
      channel.onmessage = (ev) => {
        if (ev.data?.type !== 'sync') return;
        sfxEnabled = Boolean(ev.data.sfxEnabled);
        bgmEnabled = !isPopup && Boolean(ev.data.bgmEnabled);
        sfxVolume = clamp01(Number(ev.data.sfxVolume), sfxVolume);
        bgmVolume = clamp01(Number(ev.data.bgmVolume), bgmVolume);
        bgmSynth.setVolume(bgmVolume);
        syncBgmPlayback(false);
        notify();
      };
    } catch {
      channel = null;
    }
  }

  // Fallback cross-tab localStorage sync
  window.addEventListener('storage', (ev) => {
    if (
      ev.key === KEYS.sfxMuted ||
      ev.key === KEYS.bgmEnabled ||
      ev.key === KEYS.sfxVol ||
      ev.key === KEYS.bgmVol ||
      ev.key === KEYS.legacySound
    ) {
      reloadFromPrefs(false);
    }
  });

  // Cross-subdomain cookie resync on focus / tab return
  const resync = () => {
    if (document.visibilityState === 'visible') {
      reloadFromPrefs(false);
    }
  };
  document.addEventListener('visibilitychange', resync);
  window.addEventListener('focus', () => reloadFromPrefs(false));

  // Unlock BGM on first gesture if user had BGM enabled, and subtle click feedback for UI controls
  document.addEventListener(
    'pointerdown',
    (ev) => {
      if (bgmEnabled && !bgmDucked && !bgmSynth.isPlaying()) {
        syncBgmPlayback(true);
      }
      const target = ev.target as Element | null;
      if (target?.closest('button, a, [role="button"], [role="tab"]')) {
        playUiTick();
      }
    },
    { passive: true },
  );

  // Expose compatible window.NorAudio / window.NorPrefs globals
  const win = window as unknown as Record<string, unknown>;
  win.NorAudio = {
    play: () => playUiTick(),
    toggleSfx: () => norAudio.toggleSfx(),
    setSfxVolume: (v: number) => norAudio.setSfxVolume(v),
    toggleBgm: () => norAudio.toggleBgm(),
    setBgmVolume: (v: number) => norAudio.setBgmVolume(v),
    duckBgm: (d: boolean) => norAudio.duckBgm(d),
    getState: () => ({
      sfxMuted: !sfxEnabled,
      sfxVolume,
      bgmEnabled,
      bgmVolume,
      bgmDucked,
      bgmPlaying: bgmSynth.isPlaying(),
    }),
  };
  win.NorPrefs = {
    getTheme: () => (readPref(KEYS.theme) === 'dark' ? 'dark' : 'light'),
    setTheme: (theme: 'light' | 'dark') => {
      writePref(KEYS.theme, theme);
      window.dispatchEvent(new CustomEvent('nor-theme-change', { detail: theme }));
    },
    getLang: () => (readPref(KEYS.lang) === 'en' ? 'en' : 'vi'),
    setLang: (lang: string) => {
      writePref(KEYS.lang, lang);
      window.dispatchEvent(new CustomEvent('nor-lang-change', { detail: lang }));
    },
  };

  // Attempt silent start if audio context is already unlocked
  syncBgmPlayback(false);
}
