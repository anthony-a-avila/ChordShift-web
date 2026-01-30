export type SimpleNote = {
  pitch: number; // chromatic pitch class (0-11)
  startTime: number; // grid column index
  duration: number; // number of columns
};

let audioContext: AudioContext | null = null;
let masterGain: GainNode | null = null;
let activeNodes: { osc: OscillatorNode; gain: GainNode }[] = [];
let stopTimer: number | null = null;
let currentOnStop: (() => void) | null = null;

// Shared playback settings
let volumeDb = -12; // global volume in dB
let globalWaveform: OscillatorType = "sine";
let globalTempoBpm = 100; // 60 / 100 = 0.6s per column
let globalSustainMs = 0; // extra sustain in milliseconds added to each note
let currentKey: string = "C"; // global tonal center for playback helpers

const dbToGain = (db: number): number => {
  if (db <= -60) {
    return 0;
  }
  return Math.pow(10, db / 20);
};

const pitchToFrequency = (pitch: number): number => {
  // Map chromatic pitch class (0 = C, 11 = B) to frequency around middle C
  const baseFrequency = 261.63; // C4
  return baseFrequency * Math.pow(2, pitch / 12);
};

const getAudioContextClass = (): typeof AudioContext | undefined => {
  if (typeof window === "undefined") return undefined;
  return (window as any).AudioContext || (window as any).webkitAudioContext;
};

const ensureAudioContext = (): AudioContext | null => {
  if (audioContext) return audioContext;

  const AudioContextClass = getAudioContextClass();
  if (!AudioContextClass) {
    console.warn("Web Audio API is not supported in this browser.");
    return null;
  }

  const ctx = new AudioContextClass();
  const gain = ctx.createGain();
  gain.gain.value = dbToGain(volumeDb);
  gain.connect(ctx.destination);

  audioContext = ctx;
  masterGain = gain;
  return ctx;
};

export const getVolumeDb = (): number => volumeDb;

export const setVolumeDb = (db: number): void => {
  volumeDb = db;
  if (masterGain) {
    masterGain.gain.value = dbToGain(volumeDb);
  }
};

export const setWaveform = (waveform: OscillatorType): void => {
  globalWaveform = waveform;
};

export const getWaveform = (): OscillatorType => globalWaveform;

export const getTempoBpm = (): number => globalTempoBpm;

export const setTempoBpm = (bpm: number): void => {
  globalTempoBpm = bpm;
};

export const getSustainMs = (): number => globalSustainMs;

export const setSustainMs = (ms: number): void => {
  globalSustainMs = ms;
};

// Keep track of the current key so that other
// components (e.g. analysis column playback)
// can use the same inversion/voicing logic.
export const setCurrentKey = (key: string): void => {
  currentKey = key;
};

export const getCurrentKey = (): string => currentKey;

// Lightweight one-off preview tone for UI interactions (clicking
// on the piano roll or keyboard). This does *not* stop any existing
// playback and does not schedule a global stop callback.
export const playPreviewNote = (
  pitch: number,
  options?: { waveform?: OscillatorType; durationSeconds?: number },
): void => {
  const ctx = ensureAudioContext();
  if (!ctx || !masterGain) return;

  const now = ctx.currentTime;
  const duration = options?.durationSeconds ?? 0.3;
  const waveform = options?.waveform ?? globalWaveform;

  const osc = ctx.createOscillator();
  osc.type = waveform;
  osc.frequency.value = pitchToFrequency(pitch);

  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(masterGain);

  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(1, now + 0.01);
  gain.gain.linearRampToValueAtTime(0, now + duration);

  osc.start(now);
  osc.stop(now + duration + 0.05);
};

const internalStopPlayback = () => {
  if (stopTimer !== null) {
    window.clearTimeout(stopTimer);
    stopTimer = null;
  }

  activeNodes.forEach(({ osc }) => {
    try {
      osc.stop();
    } catch {
      // ignore if already stopped
    }
  });
  activeNodes = [];

  if (currentOnStop) {
    const cb = currentOnStop;
    currentOnStop = null;
    cb();
  }
};

export const stopAllAudio = (): void => {
  const ctx = audioContext;
  if (!ctx) {
    // Nothing to stop
    return;
  }
  internalStopPlayback();
};

export const playNotes = (
  notes: SimpleNote[],
  options?: {
    waveform?: OscillatorType;
    secondsPerColumn?: number;
    sustainMs?: number;
    onStop?: () => void;
  },
): void => {
  if (!notes.length) return;

  const ctx = ensureAudioContext();
  if (!ctx || !masterGain) return;

  // Stop any existing playback
  internalStopPlayback();

  const now = ctx.currentTime + 0.05;
  const secondsPerColumn =
    options?.secondsPerColumn ?? 60 / globalTempoBpm;
  const waveform = options?.waveform ?? globalWaveform;
  const sustainMs = options?.sustainMs ?? globalSustainMs;
  let maxEndTime = 0;

  notes.forEach((note) => {
    const osc = ctx.createOscillator();
    osc.type = waveform;
    osc.frequency.value = pitchToFrequency(note.pitch);

    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(masterGain!);

    const startTime = now + note.startTime * secondsPerColumn;
    const baseDuration = note.duration * secondsPerColumn;
    const totalDuration = baseDuration + sustainMs / 1000;
    const endTime = startTime + totalDuration;

    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(1, startTime + 0.02);
    gain.gain.linearRampToValueAtTime(0, endTime);

    osc.start(startTime);
    osc.stop(endTime + 0.05);

    activeNodes.push({ osc, gain });
    if (endTime > maxEndTime) {
      maxEndTime = endTime;
    }
  });

  currentOnStop = options?.onStop ?? null;

  const totalMs = (maxEndTime - ctx.currentTime + 0.1) * 1000;
  stopTimer = window.setTimeout(() => {
    internalStopPlayback();
  }, totalMs);
};
