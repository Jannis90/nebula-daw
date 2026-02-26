import React, { useRef, useEffect, useState } from 'react';

interface FaderProps {
  value: number;
  min: number;
  max: number;
  onChange: (val: number) => void;
  height?: number;
  color?: string;
}

export const Fader = React.memo<FaderProps>(({ value, min, max, onChange, height = 150, color = '#10b981' }) => {
  const [dragging, setDragging] = useState(false);
  const faderRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault(); // Prevent text selection/drag behaviors
    setDragging(true);
    updateValue(e.clientY);
  };

  const updateValue = (clientY: number) => {
    if (!faderRef.current) return;
    const rect = faderRef.current.getBoundingClientRect();
    
    // Safety check for zero height to prevent division by zero or bad calc
    if (rect.height === 0) return;

    const relativeY = clientY - rect.top;
    // Calculate percentage from bottom (height - relativeY)
    let percent = 1 - (relativeY / rect.height);
    percent = Math.max(0, Math.min(1, percent));
    const newVal = min + (percent * (max - min));
    onChange(newVal);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!dragging) return;
      e.preventDefault();
      updateValue(e.clientY);
    };

    const handleMouseUp = () => {
      setDragging(false);
    };

    if (dragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragging, min, max, onChange]);

  // Visual percentage
  const percent = (value - min) / (max - min) * 100;

  return (
    <div 
      className="relative w-10 flex justify-center py-2" 
      style={{ height }}
    >
      {/* Track Background */}
      <div 
        ref={faderRef}
        className="w-3 bg-daw-bg rounded-full relative cursor-ns-resize overflow-hidden border border-daw-border/30 h-full"
        onMouseDown={handleMouseDown}
      >
        {/* Fill */}
        <div 
          className="absolute bottom-0 left-0 right-0 transition-all duration-75"
          style={{ height: `${percent}%`, backgroundColor: color, opacity: 0.6 }}
        />
      </div>

      {/* Thumb Handle */}
      <div 
        className="absolute left-1/2 w-8 h-5 bg-daw-panel rounded shadow-xl border border-daw-border pointer-events-none flex items-center justify-center"
        style={{ 
          bottom: `calc(${percent}% - 10px)`, 
          transform: 'translateX(-50%)',
          boxShadow: '0 4px 6px rgba(0,0,0,0.5)'
        }}
      >
        <div className="w-6 h-[2px] bg-daw-text/80 rounded-full"></div>
      </div>
    </div>
  );
});