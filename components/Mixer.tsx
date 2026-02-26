import React from 'react';
import { TrackData } from '../types';
import { Mic, Music, Drum } from 'lucide-react';
import { Fader } from './Fader';
import { GraphicalEQ } from './GraphicalEQ';

interface MixerProps {
  tracks: TrackData[];
  onUpdateTrack: (id: string, updates: Partial<TrackData>) => void;
}

export const Mixer = React.memo<MixerProps>(({ tracks, onUpdateTrack }) => {
  return (
    <div className="flex flex-1 h-full bg-daw-bg p-2 gap-1 overflow-x-auto">
      {tracks.map(track => (
        <div key={track.id} className="w-24 bg-daw-surface border border-daw-border flex flex-col rounded shadow-md relative group shrink-0">
          
          {/* Header */}
          <div 
            className="h-8 border-b border-daw-border flex items-center justify-center gap-1 shrink-0"
            style={{ borderTop: `2px solid ${track.color}`}}
          >
            {track.type === 'AUDIO' ? <Mic size={12} className="text-daw-muted"/> : 
             track.type === 'DRUM' ? <Drum size={12} className="text-daw-muted"/> :
             <Music size={12} className="text-daw-muted"/>}
            <span className="text-[10px] font-bold truncate max-w-[60px]">{track.name}</span>
          </div>

          {/* Graphical EQ Section */}
          <div className="flex flex-col gap-1 p-2 bg-daw-panel/50 border-b border-daw-border items-center">
            <span className="text-[8px] text-daw-muted uppercase font-bold tracking-widest mb-0.5">EQ</span>
            <GraphicalEQ 
              low={track.eq?.low || 0}
              mid={track.eq?.mid || 0}
              high={track.eq?.high || 0}
              onChange={(l, m, h) => onUpdateTrack(track.id, { eq: { low: l, mid: m, high: h } })}
              width={80}
              height={60}
            />
          </div>

          {/* Pan */}
          <div className="h-8 flex items-center justify-center border-b border-daw-border/50 shrink-0">
             <span className="text-[8px] text-daw-muted mr-1">L</span>
             <input 
               type="range" 
               min="-1" max="1" step="0.1" 
               value={track.pan}
               onChange={(e) => onUpdateTrack(track.id, { pan: parseFloat(e.target.value) })}
               className="w-12 h-1 bg-daw-border rounded-lg appearance-none cursor-pointer"
             />
             <span className="text-[8px] text-daw-muted ml-1">R</span>
          </div>

          {/* Fader Area */}
          <div className="flex-1 relative flex justify-center py-2 min-h-[140px]">
            <Fader 
               value={track.volume} 
               min={0} 
               max={1} 
               onChange={(val) => onUpdateTrack(track.id, { volume: val })}
               color={track.color}
               height={140}
            />
          </div>

          {/* Mute/Solo/Rec */}
          <div className="p-2 grid grid-cols-2 gap-1 text-[9px] font-mono shrink-0">
            <button 
              onClick={() => onUpdateTrack(track.id, { muted: !track.muted })}
              className={`border border-daw-border rounded px-1 py-1 transition-colors ${track.muted ? 'bg-daw-warning text-black' : 'text-daw-muted hover:bg-daw-surface'}`}
            >
              M
            </button>
            <button 
              onClick={() => onUpdateTrack(track.id, { solo: !track.solo })}
              className={`border border-daw-border rounded px-1 py-1 transition-colors ${track.solo ? 'bg-daw-accent text-white' : 'text-daw-muted hover:bg-daw-surface'}`}
            >
              S
            </button>
            <button 
              onClick={() => onUpdateTrack(track.id, { isRecording: !track.isRecording })}
              className={`col-span-2 border border-daw-border rounded py-1 transition-all ${track.isRecording ? 'bg-daw-danger text-white animate-pulse shadow-[0_0_10px_rgba(239,68,68,0.5)]' : 'text-daw-muted hover:text-daw-danger'}`}
            >
              REC
            </button>
          </div>
        </div>
      ))}
    </div>
  );
});