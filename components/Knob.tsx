import React, { useState, useRef, useEffect } from 'react';

interface KnobProps {
  value: number;
  min: number;
  max: number;
  onChange: (val: number) => void;
  label: string;
  size?: number;
}

export const Knob = React.memo<KnobProps>(({ value, min, max, onChange, label, size = 40 }) => {
  const [dragging, setDragging] = useState(false);
  const startY = useRef<number>(0);
  const startVal = useRef<number>(0);

  const handleMouseDown = (e: React.MouseEvent) => {
    setDragging(true);
    startY.current = e.clientY;
    startVal.current = value;
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!dragging) return;
      const dy = startY.current - e.clientY;
      const range = max - min;
      const diff = (dy / 100) * range; // 100px = full range
      let newVal = startVal.current + diff;
      newVal = Math.max(min, Math.min(max, newVal));
      onChange(newVal);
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
  }, [dragging, min, max, onChange, value]);

  // Calculate rotation (-135 to 135 deg)
  const percent = (value - min) / (max - min);
  const rotation = -135 + (percent * 270);

  return (
    <div className="flex flex-col items-center gap-1 group">
      <div 
        className="relative rounded-full bg-daw-bg border-2 border-daw-border cursor-ns-resize group-hover:border-daw-accent transition-colors"
        style={{ width: size, height: size }}
        onMouseDown={handleMouseDown}
      >
        <div 
          className="absolute w-1 h-1/2 bg-daw-text rounded-full top-1 left-1/2 -translate-x-1/2 origin-bottom"
          style={{ transform: `translateX(-50%) rotate(${rotation}deg)` }}
        />
      </div>
      <span className="text-[10px] uppercase text-daw-muted font-mono">{label}</span>
    </div>
  );
});
