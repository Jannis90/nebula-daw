import React, { useState, useMemo, useEffect, useRef } from 'react';
import { TrackType } from './types';
import { Mixer } from './components/Mixer';
import { PluginRack } from './components/PluginRack';
import { PianoRoll } from './components/PianoRoll';
import {
  Play, Square, Plus, Mic, Cpu, Disc, Music, Trash2, Piano, Circle,
  Bell, BellOff, PanelBottom, Maximize, Minimize, Palette, Drum, Cable
} from 'lucide-react';
import { useTransport } from './hooks/useTransport';
import { useTrackManager } from './hooks/useTrackManager';
import { useMIDI } from './hooks/useMIDI';
import { usePlayback } from './hooks/usePlayback';
import { PIXELS_PER_BEAT, SYNTH_PRESETS, DRUM_PRESETS } from './constants';

const App: React.FC = () => {
  const [isMixerOpen, setIsMixerOpen] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const trackManager = useTrackManager();
  const { tracks, selectedTrackId, setSelectedTrackId, tracksRef, selectedTrackIdRef } = trackManager;

  const transportHook = useTransport({});
  const { transport, setTransport, totalBeats, setTotalBeats, handlePlay: baseHandlePlay, handleStop, jumpToBar, rulerRef, handleRulerMouseDown, transportRef } = transportHook;

  const { scheduleAllNotes } = usePlayback({ tracksRef, transportRef });

  const handlePlay = async () => {
    await baseHandlePlay();
    if (!transportRef.current.isPlaying) {
      scheduleAllNotes();
    }
  };

  const midi = useMIDI({
    tracksRef,
    selectedTrackIdRef,
    handlePlay,
    handleStop,
    updateTrack: trackManager.updateTrack,
    setTransport,
  });

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true));
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false));
    }
  };

  const selectedTrack = useMemo(
    () => tracks.find(t => t.id === selectedTrackId),
    [tracks, selectedTrackId]
  );

  const playheadRef = useRef<HTMLDivElement>(null);
  const barDisplayRef = useRef<HTMLInputElement>(null);
  const beatDisplayRef = useRef<HTMLSpanElement>(null);

  // Optimized animation: Update playhead and bar/beat display via direct DOM manipulation (no re-render)
  useEffect(() => {
    let rafId: number;
    const updateDisplay = () => {
      const beat = transportHook.transportRef.current.currentBeat;

      // Update playhead position
      if (playheadRef.current) {
        playheadRef.current.style.left = `${beat * PIXELS_PER_BEAT}px`;
      }

      // Update bar/beat display
      if (barDisplayRef.current && beatDisplayRef.current) {
        const bar = Math.floor(beat / transport.timeSignature.numerator) + 1;
        const beatInBar = Math.floor(beat % transport.timeSignature.numerator) + 1;
        barDisplayRef.current.value = bar.toString();
        beatDisplayRef.current.textContent = beatInBar.toString();
      }

      rafId = requestAnimationFrame(updateDisplay);
    };

    if (transport.isPlaying) {
      rafId = requestAnimationFrame(updateDisplay);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [transport.isPlaying, transport.timeSignature]);

  const currentBar = Math.floor(transport.currentBeat / transport.timeSignature.numerator) + 1;
  const currentBeatInBar = Math.floor(transport.currentBeat % transport.timeSignature.numerator) + 1;

  return (
    <div className="flex flex-col h-screen font-sans" style={{ background: 'var(--daw-bg)', color: 'var(--daw-text)' }}>
      <div className="h-14 flex items-center px-4 justify-between shrink-0 shadow-xl z-50" style={{ background: 'var(--daw-panel)', borderBottom: '1px solid var(--daw-border)' }}>
        <div className="flex items-center gap-4">
          <div className="font-mono text-xl font-bold tracking-tight" style={{ color: 'var(--daw-accent)' }}>
            NEBULA<span style={{ color: 'var(--daw-text)' }}>DAW</span>
          </div>
          <div className="w-px h-6" style={{ background: 'var(--daw-border)' }}></div>
          <div className="flex items-center gap-1 p-1 rounded-lg" style={{ background: 'var(--daw-surface)', border: '1px solid var(--daw-border)' }}>
            <button
              onClick={handlePlay}
              className={`p-2.5 rounded-md transition-all ${transport.isPlaying ? 'shadow-lg' : ''}`}
              style={{
                background: transport.isPlaying ? 'var(--daw-success)' : 'transparent',
                color: transport.isPlaying ? '#000' : 'var(--daw-text-secondary)'
              }}
            >
              {transport.isPlaying ? <Square fill="currentColor" size={16} /> : <Play fill="currentColor" size={16} />}
            </button>
            <button
              onClick={handleStop}
              className="p-2.5 rounded-md transition-all hover:bg-opacity-10"
              style={{ color: 'var(--daw-text-secondary)' }}
            >
              <Square size={16} />
            </button>
            <button
              onClick={() => setTransport(prev => ({ ...prev, isRecording: !prev.isRecording }))}
              className={`p-2.5 rounded-md transition-all ${transport.isRecording ? 'animate-pulse' : ''}`}
              style={{
                background: transport.isRecording ? 'var(--daw-danger)' : 'transparent',
                color: transport.isRecording ? '#fff' : 'var(--daw-text-secondary)'
              }}
            >
              <Circle fill={transport.isRecording ? "currentColor" : "none"} size={16} />
            </button>
            <button
              onClick={() => setTransport(prev => ({ ...prev, isMetronomeEnabled: !prev.isMetronomeEnabled }))}
              className="p-2.5 rounded-md transition-all"
              style={{
                background: transport.isMetronomeEnabled ? 'var(--daw-warning)' : 'transparent',
                color: transport.isMetronomeEnabled ? '#000' : 'var(--daw-text-secondary)'
              }}
            >
              {transport.isMetronomeEnabled ? <Bell size={16} /> : <BellOff size={16} />}
            </button>
          </div>
          <div className="flex gap-2">
            <div className="flex flex-col items-center px-3 py-1 rounded-md min-w-[60px]" style={{ background: 'var(--daw-surface)', border: '1px solid var(--daw-border)' }}>
               <span className="text-[9px] font-mono uppercase tracking-wider" style={{ color: 'var(--daw-muted)' }}>BPM</span>
               <input
                 type="number"
                 className="bg-transparent w-full text-center text-sm font-bold focus:outline-none"
                 style={{ color: 'var(--daw-text)' }}
                 value={transport.bpm}
                 onChange={(e) => setTransport({...transport, bpm: parseInt(e.target.value) || 120})}
               />
            </div>
            <div className="flex items-center px-3 py-1 rounded-md min-w-[65px] gap-1" style={{ background: 'var(--daw-surface)', border: '1px solid var(--daw-border)' }}>
               <input
                 type="number"
                 className="bg-transparent w-6 text-center text-sm font-bold focus:outline-none"
                 style={{ color: 'var(--daw-accent)' }}
                 value={transport.timeSignature.numerator}
                 onChange={(e) => setTransport({...transport, timeSignature: { ...transport.timeSignature, numerator: Math.max(1, parseInt(e.target.value) || 4) }})}
               />
               <span style={{ color: 'var(--daw-muted)' }}>/</span>
               <span className="text-sm font-bold" style={{ color: 'var(--daw-text)' }}>{transport.timeSignature.denominator}</span>
            </div>
          </div>
          <div className="flex items-center px-3 py-1.5 rounded-md min-w-[110px] gap-1" style={{ background: 'var(--daw-surface)', border: '1px solid var(--daw-border)' }}>
            <input
              ref={barDisplayRef}
              type="number"
              className="w-12 bg-transparent text-center text-lg font-mono font-bold focus:outline-none rounded px-1"
              style={{ color: 'var(--daw-accent)' }}
              defaultValue={currentBar}
              onChange={(e) => jumpToBar(parseInt(e.target.value) || 1)}
            />
            <span className="text-lg font-mono" style={{ color: 'var(--daw-muted)' }}>:</span>
            <span ref={beatDisplayRef} className="text-lg font-mono font-bold" style={{ color: 'var(--daw-text)' }}>{currentBeatInBar}</span>
          </div>
          <button
            onClick={() => setIsMixerOpen(!isMixerOpen)}
            className={`p-2.5 rounded-md transition-all`}
            style={{
              background: isMixerOpen ? 'var(--daw-accent-dim)' : 'var(--daw-surface)',
              border: `1px solid ${isMixerOpen ? 'var(--daw-accent)' : 'var(--daw-border)'}`,
              color: isMixerOpen ? 'var(--daw-accent)' : 'var(--daw-text-secondary)'
            }}
            title="Toggle Mixer"
          >
            <PanelBottom size={16} />
          </button>
        </div>
        <div className="flex gap-2 items-center">
          {midi.midiConnected && (
            <div className="px-2 py-1 rounded-md flex items-center gap-1.5" style={{ background: 'var(--daw-success)', color: '#000' }}>
              <Cable size={12}/>
              <span className="text-xs font-bold">MIDI</span>
            </div>
          )}
          <button
            onClick={toggleFullscreen}
            className="p-2.5 rounded-md transition-all"
            style={{ background: 'var(--daw-surface)', border: '1px solid var(--daw-border)', color: 'var(--daw-text-secondary)' }}
            title="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        <div className="w-72 flex flex-col shrink-0 shadow-2xl z-10" style={{ background: 'var(--daw-panel)', borderRight: '1px solid var(--daw-border)' }}>
           <div className="p-3 flex flex-col gap-2" style={{ borderBottom: '1px solid var(--daw-border)' }}>
             <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: 'var(--daw-muted)' }}>Add Tracks</span>
             <div className="grid grid-cols-2 gap-1.5">
               <button
                 onClick={() => trackManager.addTrack(TrackType.AUDIO)}
                 className="py-2 px-2 rounded-md text-[10px] flex items-center justify-center gap-1 font-semibold transition-all hover:scale-105"
                 style={{ background: 'var(--daw-cyan)', color: '#000' }}
               >
                 <Mic size={12}/> Audio
               </button>
               <button
                 onClick={() => trackManager.addTrack(TrackType.MIDI)}
                 className="py-2 px-2 rounded-md text-[10px] flex items-center justify-center gap-1 font-semibold transition-all hover:scale-105"
                 style={{ background: 'var(--daw-success)', color: '#000' }}
               >
                 <Plus size={12}/> MIDI
               </button>
               <button
                 onClick={() => trackManager.addTrack(TrackType.INSTRUMENT)}
                 className="py-2 px-2 rounded-md text-[10px] flex items-center justify-center gap-1 font-semibold transition-all hover:scale-105"
                 style={{ background: 'var(--daw-purple)', color: '#fff' }}
               >
                 <Piano size={12}/> Synth
               </button>
               <button
                 onClick={() => trackManager.addTrack(TrackType.DRUM)}
                 className="py-2 px-2 rounded-md text-[10px] flex items-center justify-center gap-1 font-semibold transition-all hover:scale-105"
                 style={{ background: 'var(--daw-orange)', color: '#000' }}
               >
                 <Drum size={12}/> Drums
               </button>
             </div>
           </div>

           <div className="flex-1 overflow-y-auto custom-scrollbar">
             {tracks.map(track => (
               <div
                 key={track.id}
                 onClick={() => setSelectedTrackId(track.id)}
                 className="p-3 cursor-pointer transition-all relative flex flex-col gap-2 group"
                 style={{
                   borderBottom: '1px solid var(--daw-border)',
                   background: selectedTrackId === track.id ? 'var(--daw-surface)' : 'transparent'
                 }}
               >
                 <div
                   className="absolute left-0 top-0 bottom-0 w-2 transition-all"
                   style={{ backgroundColor: track.color }}
                 ></div>
                 <div className="flex items-center justify-between pl-3 gap-2">
                    <input
                      type="text"
                      className="bg-transparent border-none font-semibold text-sm truncate flex-1 rounded px-1 outline-none transition-all"
                      style={{ color: 'var(--daw-text)' }}
                      value={track.name}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => trackManager.updateTrack(track.id, { name: e.target.value })}
                    />
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => { e.stopPropagation(); trackManager.cycleTrackColor(track.id); }}
                        className="p-1 rounded transition-colors"
                        style={{ color: 'var(--daw-muted)' }}
                        title="Change Track Color"
                      >
                        <Palette size={13} />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); trackManager.removeTrack(track.id); }}
                        className="p-1 rounded transition-colors"
                        style={{ color: 'var(--daw-muted)' }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                 </div>

                 {track.type === TrackType.INSTRUMENT && (
                   <div className="pl-3 relative">
                     <select
                       className="w-full text-[10px] rounded px-2 py-1.5 focus:outline-none font-semibold"
                       style={{
                         background: 'var(--daw-surface)',
                         border: '1px solid var(--daw-border)',
                         color: 'var(--daw-accent)'
                       }}
                       value={Object.keys(SYNTH_PRESETS).find(key => JSON.stringify(SYNTH_PRESETS[key]) === JSON.stringify(track.plugins.find(p => p.name === 'NebulaSynth')?.params)) || ''}
                       onChange={(e) => trackManager.handleApplyPreset(track.id, e.target.value)}
                       onClick={(e) => e.stopPropagation()}
                     >
                        <option value="" disabled>Select Preset...</option>
                        {Object.keys(SYNTH_PRESETS).map(name => (
                          <option key={name} value={name}>{name}</option>
                        ))}
                     </select>
                   </div>
                 )}

                 {track.type === TrackType.DRUM && (
                     <div className="pl-3 relative">
                        <select
                          className="w-full text-[10px] rounded px-2 py-1.5 focus:outline-none font-semibold"
                          style={{
                            background: 'var(--daw-surface)',
                            border: '1px solid var(--daw-border)',
                            color: 'var(--daw-orange)'
                          }}
                          value={track.plugins.find(p => p.name === 'DrumMachine')?.params['preset'] || 0}
                          onChange={(e) => trackManager.handleApplyDrumPreset(track.id, parseInt(e.target.value))}
                          onClick={(e) => e.stopPropagation()}
                        >
                            {DRUM_PRESETS.map(p => (
                                <option key={p.value} value={p.value}>{p.name} Kit</option>
                            ))}
                        </select>
                     </div>
                 )}

                 <div className="grid grid-cols-4 gap-1.5 pl-3 mt-1">
                    <button
                      onClick={(e) => { e.stopPropagation(); trackManager.updateTrack(track.id, { muted: !track.muted }); }}
                      className="text-[9px] font-bold rounded-md py-1 transition-all"
                      style={{
                        background: track.muted ? 'var(--daw-warning)' : 'var(--daw-surface)',
                        border: `1px solid ${track.muted ? 'var(--daw-warning)' : 'var(--daw-border)'}`,
                        color: track.muted ? '#000' : 'var(--daw-text-secondary)'
                      }}
                    >
                      M
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); trackManager.updateTrack(track.id, { solo: !track.solo }); }}
                      className="text-[9px] font-bold rounded-md py-1 transition-all"
                      style={{
                        background: track.solo ? 'var(--daw-accent)' : 'var(--daw-surface)',
                        border: `1px solid ${track.solo ? 'var(--daw-accent)' : 'var(--daw-border)'}`,
                        color: track.solo ? '#fff' : 'var(--daw-text-secondary)'
                      }}
                    >
                      S
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); trackManager.updateTrack(track.id, { isRecording: !track.isRecording }); }}
                      className={`text-[9px] font-bold rounded-md py-1 col-span-2 transition-all ${track.isRecording ? 'animate-pulse' : ''}`}
                      style={{
                        background: track.isRecording ? 'var(--daw-danger)' : 'var(--daw-surface)',
                        border: `1px solid ${track.isRecording ? 'var(--daw-danger)' : 'var(--daw-border)'}`,
                        color: track.isRecording ? '#fff' : 'var(--daw-text-secondary)'
                      }}
                    >
                      REC
                    </button>
                 </div>
               </div>
             ))}
           </div>
        </div>

        <div className="flex-1 flex flex-col relative overflow-hidden" style={{ background: 'var(--daw-bg)' }}>
          <div className="flex-1 overflow-auto relative custom-scrollbar">
             <div style={{ minWidth: totalBeats * PIXELS_PER_BEAT, minHeight: '100%' }} className="relative">
                <div
                  ref={rulerRef}
                  className="h-8 sticky top-0 z-20 flex cursor-ew-resize"
                  style={{ background: 'var(--daw-panel)', borderBottom: '1px solid var(--daw-border)' }}
                  onMouseDown={handleRulerMouseDown}
                >
                    {Array.from({ length: totalBeats }).map((_, i) => (
                      <div
                        key={i}
                        className="text-[9px] pl-1 pt-1 select-none pointer-events-none"
                        style={{
                          width: PIXELS_PER_BEAT,
                          borderRight: '1px solid var(--daw-border)',
                          background: i % transport.timeSignature.numerator === 0 ? 'var(--daw-surface)' : 'transparent',
                          color: 'var(--daw-muted)'
                        }}
                      >
                        {i % transport.timeSignature.numerator === 0 ? Math.floor(i / transport.timeSignature.numerator) + 1 : ''}
                      </div>
                    ))}
                    <div
                      ref={playheadRef}
                      className="absolute top-0 bottom-0 w-0.5 z-30 pointer-events-none"
                      style={{ left: 0, background: 'var(--daw-accent)', boxShadow: '0 0 8px var(--daw-accent)' }}
                    >
                        <div className="w-3 h-3 -ml-1.5 rotate-45 transform origin-center -mt-1" style={{ background: 'var(--daw-accent)' }}></div>
                    </div>
                </div>
                <div className="p-4 relative min-h-[500px]">
                   {selectedTrack ? (
                     <div className="space-y-4">
                        <div className="flex justify-between items-center mb-2">
                           <h2 className="text-lg font-bold flex items-center gap-2"><span style={{color: selectedTrack.color}}>●</span> {selectedTrack.name}</h2>
                        </div>
                        {(selectedTrack.type === TrackType.MIDI || selectedTrack.type === TrackType.INSTRUMENT || selectedTrack.type === TrackType.DRUM) ? (
                          <PianoRoll notes={selectedTrack.midiNotes} pixelsPerBeat={PIXELS_PER_BEAT} lengthInBeats={totalBeats} />
                        ) : (
                          <div className="h-48 bg-daw-surface border border-daw-border border-dashed rounded flex flex-col items-center justify-center text-daw-muted p-2" style={{ width: totalBeats * PIXELS_PER_BEAT }}>
                             <Mic size={24} className="mb-2 opacity-50" />
                             <span className="text-[10px]">Audio Track View</span>
                          </div>
                        )}
                        <div className="mt-8 sticky left-4">
                           <div className="flex items-center gap-2 mb-2 text-daw-muted text-xs uppercase font-bold tracking-wider"><Cpu size={14} /> Module Rack</div>
                           <div className="h-48 bg-daw-panel border border-daw-border rounded max-w-[1000px]">
                              <PluginRack plugins={selectedTrack.plugins} onUpdatePlugin={(pid, up) => trackManager.updatePlugin(selectedTrack.id, pid, up)} onRemovePlugin={(pid) => trackManager.removePlugin(selectedTrack.id, pid)} onAddPlugin={(name, type) => trackManager.addPlugin(selectedTrack.id, { id: crypto.randomUUID(), name, type, active: true, params: {} })} />
                           </div>
                        </div>
                     </div>
                   ) : (<div className="h-64 flex items-center justify-center text-daw-muted flex-col gap-2"><Music size={48} className="opacity-20" /><p className="text-sm">Select a track to edit</p></div>)}
                </div>
             </div>
          </div>
        </div>
      </div>

      <div
        className={`flex flex-col shrink-0 z-40 transition-all duration-300 ease-in-out ${isMixerOpen ? 'h-[320px]' : 'h-0 opacity-0 overflow-hidden'}`}
        style={{ borderTop: '1px solid var(--daw-border)', background: 'var(--daw-panel)' }}
      >
         <div className="h-7 px-3 flex items-center justify-between text-[10px] uppercase tracking-wider font-semibold" style={{ background: 'var(--daw-surface)', borderBottom: '1px solid var(--daw-border)', color: 'var(--daw-muted)' }}>
            <span>Mixer Console</span>
            <button onClick={() => setIsMixerOpen(false)} className="transition-colors" style={{ color: 'var(--daw-text-secondary)' }}>Close</button>
         </div>
         <Mixer tracks={tracks} onUpdateTrack={trackManager.updateTrack} />
      </div>
    </div>
  );
};

export default App;
