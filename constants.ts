export const TRACK_COLORS = [
  '#ef4444', '#f59e0b', '#10b981', '#3b82f6',
  '#8b5cf6', '#ec4899', '#06b6d4', '#f43f5e'
];

export const PIXELS_PER_BEAT = 40;

export const SYNTH_PRESETS: Record<string, Record<string, number>> = {
  'SuperSaw Lead': { waveform: 0.66, attack: 0.01, decay: 0.1, sustain: 0.6, release: 0.1, cutoff: 0.8, resonance: 0.3, detune: 0.8 },
  'Deep Moog Bass': { waveform: 0.33, attack: 0.02, decay: 0.2, sustain: 0.4, release: 0.1, cutoff: 0.2, resonance: 0.5, detune: 0.5 },
  'Dreamy Pad': { waveform: 0.99, attack: 0.4, decay: 0.5, sustain: 0.8, release: 0.6, cutoff: 0.4, resonance: 0.1, detune: 0.6 },
  'Plucky Sine': { waveform: 0.01, attack: 0.001, decay: 0.15, sustain: 0.0, release: 0.1, cutoff: 0.6, resonance: 0.2, detune: 0.5 },
  'Acid Squeltch': { waveform: 0.33, attack: 0.01, decay: 0.1, sustain: 0.3, release: 0.1, cutoff: 0.3, resonance: 0.9, detune: 0.5 },
  'Electric Piano': { waveform: 0.0, attack: 0.01, decay: 0.4, sustain: 0.2, release: 0.4, cutoff: 0.5, resonance: 0.1, detune: 0.5 },
  'Retro Square': { waveform: 0.33, attack: 0.01, decay: 0.1, sustain: 0.7, release: 0.1, cutoff: 0.9, resonance: 0.0, detune: 0.5 }
};

export const DRUM_PRESETS = [
  { name: 'Electronic', value: 0 },
  { name: 'Analog', value: 1 },
  { name: 'Lo-Fi', value: 2 }
];
