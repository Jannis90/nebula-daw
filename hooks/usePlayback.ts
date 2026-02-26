import { useCallback } from 'react';
import { TrackData, TrackType, TransportState } from '../types';
import { audioEngine } from '../services/audioEngine';

interface UsePlaybackProps {
  tracksRef: React.MutableRefObject<TrackData[]>;
  transportRef: React.MutableRefObject<TransportState & { isRecording: boolean; isMetronomeEnabled: boolean }>;
}

export function usePlayback({ tracksRef, transportRef }: UsePlaybackProps) {
  const scheduleAllNotes = useCallback(() => {
    const startBeat = transportRef.current.currentBeat;
    const secondsPerBeat = 60 / transportRef.current.bpm;

    tracksRef.current.forEach(track => {
      if ((track.type === TrackType.MIDI || track.type === TrackType.INSTRUMENT || track.type === TrackType.DRUM) && !track.muted) {
        track.midiNotes.forEach(note => {
          if (note.startTime >= startBeat) {
            audioEngine.playNote(track.id, note, transportRef.current.bpm, startBeat * secondsPerBeat);
          }
        });
      }
    });
  }, [tracksRef, transportRef]);

  return { scheduleAllNotes };
}
