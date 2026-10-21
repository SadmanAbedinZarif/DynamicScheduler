import { Platform } from 'react-native';
import { RingtoneOption } from '../types';

export const AVAILABLE_RINGTONES: RingtoneOption[] = [
  {
    id: 'gentle-chime',
    name: 'Gentle Chime',
    description: 'Calm harmonic bells for a relaxed morning start',
    category: 'calm',
  },
  {
    id: 'radar-pulse',
    name: 'Radar Pulse',
    description: 'Modern syncopated pulse for urgent traffic',
    category: 'modern',
  },
  {
    id: 'digital-classic',
    name: 'Digital Classic',
    description: 'Crisp energetic wake-up alarm sequence',
    category: 'classic',
  },
  {
    id: 'breeze-melody',
    name: 'Breeze Melody',
    description: 'Acoustic pentatonic progression',
    category: 'ambient',
  },
];

let activeAudioCtx: any = null;
let activeIntervalId: any = null;
let previewTimeoutId: any = null;

const getAudioContext = (): any => {
  if (typeof window === 'undefined') return null;
  const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!activeAudioCtx || activeAudioCtx.state === 'closed') {
    activeAudioCtx = new AudioCtx();
  }
  if (activeAudioCtx.state === 'suspended') {
    activeAudioCtx.resume().catch(() => {});
  }
  return activeAudioCtx;
};

/**
 * Synthesizes a tone at a given frequency, duration, type, and volume
 */
const playTone = (
  ctx: any,
  freq: number,
  startTime: number,
  duration: number,
  type: OscillatorType = 'sine',
  peakVolume: number = 0.25
) => {
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(peakVolume, startTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  } catch (err) {
    console.warn('Tone synthesis warning:', err);
  }
};

/**
 * Plays one pattern loop of the selected ringtone
 */
const playPattern = (ctx: any, ringtoneId: string, baseTime: number) => {
  switch (ringtoneId) {
    case 'gentle-chime': {
      // E5 (659Hz), G#5 (830Hz), B5 (987Hz), E6 (1318Hz)
      const notes = [659.25, 830.61, 987.77, 1318.51];
      notes.forEach((freq, i) => {
        playTone(ctx, freq, baseTime + i * 0.22, 0.55, 'sine', 0.28);
      });
      break;
    }

    case 'radar-pulse': {
      // Crisp 880Hz -> 1760Hz double blip
      playTone(ctx, 880, baseTime, 0.12, 'triangle', 0.35);
      playTone(ctx, 1760, baseTime + 0.14, 0.14, 'triangle', 0.35);

      playTone(ctx, 880, baseTime + 0.5, 0.12, 'triangle', 0.35);
      playTone(ctx, 1760, baseTime + 0.64, 0.14, 'triangle', 0.35);
      break;
    }

    case 'digital-classic': {
      // Fast arpeggiated beep sequence: C5, E5, G5, C6
      const seq = [523.25, 659.25, 783.99, 1046.5];
      seq.forEach((freq, idx) => {
        playTone(ctx, freq, baseTime + idx * 0.14, 0.12, 'square', 0.18);
      });
      break;
    }

    case 'breeze-melody':
    default: {
      // A4, C5, D5, E5, G5 progression
      const melody = [440.0, 523.25, 587.33, 659.25, 783.99];
      melody.forEach((freq, idx) => {
        playTone(ctx, freq, baseTime + idx * 0.18, 0.4, 'sine', 0.22);
      });
      break;
    }
  }
};

/**
 * Starts continuous looping alarm sound
 */
export const startAlarmSound = (ringtoneId: string = 'gentle-chime') => {
  stopAlarmSound();

  const ctx = getAudioContext();
  if (!ctx) return;

  const loopDurationMs = ringtoneId === 'radar-pulse' ? 1200 : ringtoneId === 'digital-classic' ? 1000 : 1600;

  playPattern(ctx, ringtoneId, ctx.currentTime);

  activeIntervalId = setInterval(() => {
    if (activeAudioCtx && activeAudioCtx.state === 'running') {
      playPattern(activeAudioCtx, ringtoneId, activeAudioCtx.currentTime);
    }
  }, loopDurationMs);
};

/**
 * Plays a quick 2.5-second preview of the ringtone
 */
export const playRingtonePreview = (ringtoneId: string = 'gentle-chime') => {
  stopAlarmSound();

  const ctx = getAudioContext();
  if (!ctx) return;

  playPattern(ctx, ringtoneId, ctx.currentTime);

  // Play a second loop during preview
  const loopOffset = ringtoneId === 'radar-pulse' ? 1.0 : ringtoneId === 'digital-classic' ? 0.8 : 1.2;
  playPattern(ctx, ringtoneId, ctx.currentTime + loopOffset);

  previewTimeoutId = setTimeout(() => {
    stopAlarmSound();
  }, 2600);
};

/**
 * Stops all active alarm sounds or previews
 */
export const stopAlarmSound = () => {
  if (activeIntervalId) {
    clearInterval(activeIntervalId);
    activeIntervalId = null;
  }
  if (previewTimeoutId) {
    clearTimeout(previewTimeoutId);
    previewTimeoutId = null;
  }
  if (activeAudioCtx) {
    try {
      activeAudioCtx.close().catch(() => {});
    } catch {}
    activeAudioCtx = null;
  }
};
