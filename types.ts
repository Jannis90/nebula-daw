export enum TrackType {
  AUDIO = 'AUDIO',
  MIDI = 'MIDI',
  INSTRUMENT = 'INSTRUMENT',
  DRUM = 'DRUM'
}

export enum PluginType {
  INSTRUMENT = 'INSTRUMENT',
  EFFECT = 'EFFECT'
}

export enum InstrumentPreset {
  BASIC_SAW = 'Basic Saw',
  RETRO_SQUARE = 'Retro Square',
  SOFT_PAD = 'Soft Pad',
  PLUCK_SYNTH = 'Pluck Synth',
  DEEP_BASS = 'Deep Bass'
}

export enum DrumPreset {
  ELECTRONIC = 'Electronic',
  ANALOG = 'Analog',
  LOFI = 'Lo-Fi'
}

export interface Note {
  pitch: number; // MIDI note number
  startTime: number; // In beats
  duration: number; // In beats
  velocity: number; // 0-1
}

export interface WebPlugin {
  id: string;
  name: string;
  type: PluginType;
  params: Record<string, number>;
  active: boolean;
}

export interface TrackData {
  id: string;
  name: string;
  type: TrackType;
  volume: number;
  pan: number;
  muted: boolean;
  solo: boolean;
  color: string;
  clips: AudioClip[];
  midiNotes: Note[];
  plugins: WebPlugin[];
  isRecording: boolean;
  audioBuffer?: AudioBuffer | null;
  eq: {
    low: number;
    mid: number;
    high: number;
  };
}

export interface AudioClip {
  id: string;
  startTime: number;
  duration: number;
  buffer?: AudioBuffer;
}

export interface TransportState {
  isPlaying: boolean;
  bpm: number;
  currentTime: number;
  currentBeat: number;
  timeSignature: {
    numerator: number;
    denominator: number;
  };
}