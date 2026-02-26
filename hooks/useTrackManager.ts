import { useState, useRef, useCallback } from 'react';
import { TrackData, TrackType, PluginType, WebPlugin } from '../types';
import { audioEngine } from '../services/audioEngine';
import { TRACK_COLORS, SYNTH_PRESETS } from '../constants';

export function useTrackManager() {
  const [tracks, setTracks] = useState<TrackData[]>([]);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const tracksRef = useRef<TrackData[]>([]);
  const selectedTrackIdRef = useRef<string | null>(null);

  // Sync refs with state
  tracksRef.current = tracks;
  selectedTrackIdRef.current = selectedTrackId;

  const addTrack = useCallback((type: TrackType) => {
    const id = crypto.randomUUID();
    const isInstrument = type === TrackType.INSTRUMENT;
    const isDrum = type === TrackType.DRUM;

    let initialPlugins: WebPlugin[] = [];

    if (isInstrument) {
      initialPlugins = [{
        id: crypto.randomUUID(),
        name: 'NebulaSynth',
        type: PluginType.INSTRUMENT,
        active: true,
        params: SYNTH_PRESETS['SuperSaw Lead']
      }];
    } else if (isDrum) {
      initialPlugins = [{
        id: crypto.randomUUID(),
        name: 'DrumMachine',
        type: PluginType.INSTRUMENT,
        active: true,
        params: { preset: 0 }
      }];
    }

    const newTrack: TrackData = {
      id,
      name: isDrum ? 'Drum Machine' : `${isInstrument ? 'Synth' : type} ${tracksRef.current.length + 1}`,
      type,
      volume: 0.8,
      pan: 0,
      muted: false,
      solo: false,
      color: TRACK_COLORS[tracksRef.current.length % TRACK_COLORS.length],
      clips: [],
      midiNotes: [],
      plugins: initialPlugins,
      isRecording: false,
      eq: { low: 0, mid: 0, high: 0 }
    };

    audioEngine.createTrack(id);
    if (initialPlugins.length > 0) audioEngine.applyPlugins(id, initialPlugins);
    setTracks(prev => [...prev, newTrack]);
    setSelectedTrackId(id);
  }, []);

  const updateTrack = useCallback((id: string, updates: Partial<TrackData>) => {
    setTracks(prev => prev.map(t => {
      if (t.id !== id) return t;
      if (updates.volume !== undefined) audioEngine.setTrackVolume(id, updates.volume);
      if (updates.pan !== undefined) audioEngine.setTrackPan(id, updates.pan);
      if (updates.eq !== undefined) {
        const eq = { ...t.eq, ...updates.eq };
        audioEngine.setTrackEQ(id, eq.low, eq.mid, eq.high);
      }
      if (updates.plugins !== undefined) audioEngine.applyPlugins(id, updates.plugins);
      return { ...t, ...updates };
    }));
  }, []);

  const removeTrack = useCallback((id: string) => {
    audioEngine.deleteTrack(id);
    setTracks(prev => prev.filter(t => t.id !== id));
    if (selectedTrackIdRef.current === id) setSelectedTrackId(null);
  }, []);

  const cycleTrackColor = useCallback((id: string) => {
    const track = tracksRef.current.find(t => t.id === id);
    if (!track) return;
    const currentIndex = TRACK_COLORS.indexOf(track.color);
    const nextIndex = (currentIndex + 1) % TRACK_COLORS.length;
    updateTrack(id, { color: TRACK_COLORS[nextIndex] });
  }, [updateTrack]);

  const handleApplyPreset = useCallback((trackId: string, presetName: string) => {
    const track = tracksRef.current.find(t => t.id === trackId);
    if (!track) return;
    const newPlugins = track.plugins.map(p => {
      if (p.name === 'NebulaSynth') return { ...p, params: SYNTH_PRESETS[presetName] };
      return p;
    });
    updateTrack(trackId, { plugins: newPlugins });
  }, [updateTrack]);

  const handleApplyDrumPreset = useCallback((trackId: string, presetVal: number) => {
    const track = tracksRef.current.find(t => t.id === trackId);
    if (!track) return;
    const newPlugins = track.plugins.map(p => {
      if (p.name === 'DrumMachine') return { ...p, params: { ...p.params, preset: presetVal } };
      return p;
    });
    updateTrack(trackId, { plugins: newPlugins });
  }, [updateTrack]);

  const addPlugin = useCallback((trackId: string, plugin: WebPlugin) => {
    const track = tracksRef.current.find(t => t.id === trackId);
    if (!track) return;
    updateTrack(trackId, { plugins: [...track.plugins, plugin] });
  }, [updateTrack]);

  const updatePlugin = useCallback((trackId: string, pluginId: string, updates: Partial<WebPlugin>) => {
    const track = tracksRef.current.find(t => t.id === trackId);
    if (!track) return;
    const newPlugins = track.plugins.map(p => p.id === pluginId ? { ...p, ...updates } : p);
    updateTrack(trackId, { plugins: newPlugins });
  }, [updateTrack]);

  const removePlugin = useCallback((trackId: string, pluginId: string) => {
    const track = tracksRef.current.find(t => t.id === trackId);
    if (!track) return;
    updateTrack(trackId, { plugins: track.plugins.filter(p => p.id !== pluginId) });
  }, [updateTrack]);

  return {
    tracks,
    selectedTrackId,
    setSelectedTrackId,
    tracksRef,
    selectedTrackIdRef,
    addTrack,
    removeTrack,
    updateTrack,
    cycleTrackColor,
    handleApplyPreset,
    handleApplyDrumPreset,
    addPlugin,
    updatePlugin,
    removePlugin,
  };
}
