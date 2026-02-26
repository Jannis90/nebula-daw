import { useState, useRef, useCallback, useEffect } from 'react';
import { TransportState } from '../types';
import { audioEngine } from '../services/audioEngine';
import { PIXELS_PER_BEAT } from '../constants';

interface ExtendedTransportState extends TransportState {
  isRecording: boolean;
  isMetronomeEnabled: boolean;
}

interface UseTransportProps {
  onPlay?: () => void;
  onStop?: () => void;
}

export function useTransport({ onPlay, onStop }: UseTransportProps = {}) {
  const [transport, setTransport] = useState<ExtendedTransportState>({
    isPlaying: false,
    isRecording: false,
    isMetronomeEnabled: false,
    bpm: 120,
    currentTime: 0,
    currentBeat: 0,
    timeSignature: { numerator: 4, denominator: 4 }
  });

  const [totalBeats, setTotalBeats] = useState(64);
  const requestRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const lastMetronomeBeat = useRef<number>(-1);
  const isDraggingPlayhead = useRef<boolean>(false);
  const rulerRef = useRef<HTMLDivElement>(null);
  const transportRef = useRef(transport);
  const currentBeatRef = useRef<number>(0);
  const currentTimeRef = useRef<number>(0);

  // Sync ref with state
  transportRef.current = transport;
  currentBeatRef.current = transport.currentBeat;
  currentTimeRef.current = transport.currentTime;

  const handleStop = useCallback(() => {
    audioEngine.stopAll();
    setTransport(prev => ({ ...prev, isPlaying: false, currentBeat: 0 }));
    lastMetronomeBeat.current = -1;
    onStop?.();
  }, [onStop]);

  const animate = useCallback((time: number) => {
    if (transportRef.current.isPlaying) {
      const audioTime = audioEngine.ctx.currentTime;
      const secondsPerBeat = 60 / transportRef.current.bpm;
      const beat = (audioTime - startTimeRef.current) / secondsPerBeat;

      // Update refs instead of state (no re-render!)
      currentBeatRef.current = beat;
      currentTimeRef.current = audioTime;

      const currentIntBeat = Math.floor(beat);
      if (transportRef.current.isMetronomeEnabled && currentIntBeat > lastMetronomeBeat.current) {
        audioEngine.playClick(currentIntBeat % transportRef.current.timeSignature.numerator === 0);
        lastMetronomeBeat.current = currentIntBeat;
      }

      if (beat > totalBeats) handleStop();
    }
    requestRef.current = requestAnimationFrame(animate);
  }, [totalBeats, handleStop]);

  useEffect(() => {
    if (transport.isPlaying) {
      startTimeRef.current = audioEngine.ctx.currentTime - (transport.currentBeat * (60 / transport.bpm));
      lastMetronomeBeat.current = Math.floor(transport.currentBeat) - 1;
      requestRef.current = requestAnimationFrame(animate);
    } else {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [transport.isPlaying, totalBeats, animate]);

  const handlePlay = useCallback(async () => {
    await audioEngine.resume();
    const isCurrentlyPlaying = transportRef.current.isPlaying;
    if (!isCurrentlyPlaying) {
      onPlay?.();
      setTransport(prev => ({ ...prev, isPlaying: true }));
    } else {
      audioEngine.stopAll();
      setTransport(prev => ({ ...prev, isPlaying: false }));
    }
  }, [onPlay]);

  const jumpToBar = useCallback((bar: number) => {
    const barNum = Math.max(1, bar);
    const targetBeat = (barNum - 1) * transportRef.current.timeSignature.numerator;
    if (targetBeat + transportRef.current.timeSignature.numerator > totalBeats) {
      setTotalBeats(targetBeat + transportRef.current.timeSignature.numerator + 32);
    }
    setTransport(prev => ({ ...prev, currentBeat: targetBeat }));
  }, [totalBeats]);

  const handleRulerMouseDown = useCallback((e: React.MouseEvent) => {
    if (!rulerRef.current) return;
    isDraggingPlayhead.current = true;
    const rect = rulerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const beat = Math.max(0, x / PIXELS_PER_BEAT);
    setTransport(prev => ({ ...prev, currentBeat: beat }));
  }, []);

  return {
    transport,
    setTransport,
    totalBeats,
    setTotalBeats,
    handlePlay,
    handleStop,
    jumpToBar,
    rulerRef,
    handleRulerMouseDown,
    transportRef,
    isDraggingPlayhead,
  };
}
