import React from 'react';
import { Note } from '../types';

interface PianoRollProps {
  notes: Note[];
  lengthInBeats?: number;
  height?: number;
  pixelsPerBeat?: number;
}

export const PianoRoll = React.memo<PianoRollProps>(({
  notes,
  lengthInBeats = 16,
  height = 200,
  pixelsPerBeat = 40
}) => {
  // Config
  const NOTE_HEIGHT = 12; // px
  
  // Find range
  const minPitch = notes.length ? Math.min(...notes.map(n => n.pitch)) - 2 : 48;
  const maxPitch = notes.length ? Math.max(...notes.map(n => n.pitch)) + 2 : 72;
  const range = maxPitch - minPitch;
  
  const contentHeight = range * NOTE_HEIGHT;

  return (
    <div 
      className="bg-daw-bg border border-daw-border rounded overflow-hidden relative select-none"
      style={{ height, width: '100%' }}
    >
      <div className="overflow-auto h-full relative custom-scrollbar">
        {/* Grid Background */}
        <div 
          className="relative"
          style={{ 
            height: Math.max(height, contentHeight), 
            width: lengthInBeats * pixelsPerBeat 
          }}
        >
          {/* Vertical Grid Lines (Beats) */}
          {Array.from({ length: lengthInBeats }).map((_, i) => (
            <div 
              key={i}
              className={`absolute top-0 bottom-0 border-r ${i % 4 === 0 ? 'border-daw-border' : 'border-daw-border/30'}`}
              style={{ left: i * pixelsPerBeat }}
            />
          ))}

          {/* Horizontal Grid Lines (Notes) */}
          {Array.from({ length: range }).map((_, i) => (
            <div 
              key={i}
              className="absolute left-0 right-0 border-b border-daw-border/20 h-[12px] flex items-center"
              style={{ top: i * NOTE_HEIGHT }}
            >
              <span className="text-[8px] text-daw-muted pl-1">
                {/* Simple pitch label every octave */}
                {(maxPitch - 1 - i) % 12 === 0 ? `C${Math.floor((maxPitch - 1 - i)/12) - 1}` : ''}
              </span>
            </div>
          ))}

          {/* Notes */}
          {notes.map((note, idx) => {
            const top = (maxPitch - 1 - note.pitch) * NOTE_HEIGHT;
            const left = note.startTime * pixelsPerBeat;
            const width = note.duration * pixelsPerBeat;
            
            return (
              <div
                key={idx}
                className="absolute bg-daw-accent/80 border border-daw-accent rounded-sm shadow-sm hover:bg-daw-accent cursor-pointer z-10"
                style={{
                  top,
                  left,
                  width,
                  height: NOTE_HEIGHT - 1,
                }}
                title={`Pitch: ${note.pitch}, Vel: ${note.velocity}`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
});