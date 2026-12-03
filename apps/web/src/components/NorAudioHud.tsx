import { useEffect, useState } from 'react';
import { norAudio, type NorAudioState } from '../services/norAudio';

interface NorAudioHudProps {
  /** 'floating' for lobby/pages bottom-right OSD bar; 'inline' for compact tabletop dock buttons */
  variant?: 'floating' | 'inline';
}

export function NorAudioHud({ variant = 'floating' }: NorAudioHudProps) {
  const [audio, setAudio] = useState<NorAudioState>(() => norAudio.getState());

  useEffect(() => {
    setAudio(norAudio.getState());
    return norAudio.subscribe(() => setAudio(norAudio.getState()));
  }, []);

  const bgmDotClass = audio.bgmEnabled
    ? audio.bgmPlaying
      ? 'nor-audio-dot nor-audio-dot--live'
      : 'nor-audio-dot nor-audio-dot--pending'
    : 'nor-audio-dot';

  if (variant === 'inline') {
    return (
      <>
        <button
          type="button"
          className="btn"
          aria-pressed={audio.sfxEnabled}
          aria-label={audio.sfxEnabled ? 'Tắt hiệu ứng âm thanh SFX' : 'Bật hiệu ứng âm thanh SFX'}
          onClick={() => norAudio.toggleSfx()}
        >
          <span
            className={`nor-audio-dot ${audio.sfxEnabled ? 'nor-audio-dot--ok' : ''}`}
            aria-hidden="true"
          />
          SFX:{audio.sfxEnabled ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          className="btn"
          aria-pressed={audio.bgmEnabled}
          aria-label={audio.bgmEnabled ? 'Tắt nhạc nền BGM' : 'Bật nhạc nền BGM'}
          onClick={() => norAudio.toggleBgm()}
        >
          <span className={bgmDotClass} aria-hidden="true" />
          BGM:{audio.bgmEnabled ? 'ON' : 'OFF'}
        </button>
      </>
    );
  }

  return (
    <div className="nor-audio-hud" role="group" aria-label="Điều khiển âm thanh">
      <button
        type="button"
        className={`nor-audio-hud__btn ${audio.sfxEnabled ? 'is-on' : ''}`}
        aria-pressed={audio.sfxEnabled}
        aria-label={audio.sfxEnabled ? 'Tắt hiệu ứng âm thanh SFX' : 'Bật hiệu ứng âm thanh SFX'}
        onClick={() => norAudio.toggleSfx()}
      >
        <span
          className={`nor-audio-dot ${audio.sfxEnabled ? 'nor-audio-dot--ok' : ''}`}
          aria-hidden="true"
        />
        <span>SFX: {audio.sfxEnabled ? 'ON' : 'OFF'}</span>
      </button>
      <span className="nor-audio-hud__sep" aria-hidden="true" />
      <button
        type="button"
        className={`nor-audio-hud__btn ${audio.bgmEnabled ? 'is-on' : ''}`}
        aria-pressed={audio.bgmEnabled}
        aria-label={audio.bgmEnabled ? 'Tắt nhạc nền BGM' : 'Bật nhạc nền BGM'}
        onClick={() => norAudio.toggleBgm()}
      >
        <span className={bgmDotClass} aria-hidden="true" />
        <span>BGM: {audio.bgmEnabled ? 'ON' : 'OFF'}</span>
      </button>
    </div>
  );
}
