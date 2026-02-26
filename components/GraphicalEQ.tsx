import React, { useRef, useEffect, useState } from 'react';

interface GraphicalEQProps {
  low: number;
  mid: number;
  high: number;
  onChange: (low: number, mid: number, high: number) => void;
  width?: number;
  height?: number;
}

export const GraphicalEQ = React.memo<GraphicalEQProps>(({ low, mid, high, onChange, width = 80, height = 60 }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dragging, setDragging] = useState<'low' | 'mid' | 'high' | null>(null);

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear
    ctx.clearRect(0, 0, width, height);

    // Grid
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2); // Center line (0dB)
    ctx.stroke();

    // Map Gain (-12 to 12) to Y (height to 0)
    const getY = (db: number) => {
      const norm = (db + 12) / 24; // 0 to 1
      return height - (norm * height);
    };

    const yLow = getY(low);
    const yMid = getY(mid);
    const yHigh = getY(high);

    // Draw Curve approximation
    ctx.strokeStyle = '#7c3aed';
    ctx.lineWidth = 2;
    ctx.beginPath();
    
    // Bezier curve through points
    const xLow = width * 0.15;
    const xMid = width * 0.5;
    const xHigh = width * 0.85;

    ctx.moveTo(0, yLow);
    ctx.quadraticCurveTo(xLow, yLow, (xLow + xMid) / 2, (yLow + yMid) / 2);
    ctx.quadraticCurveTo(xMid, yMid, (xMid + xHigh) / 2, (yMid + yHigh) / 2);
    ctx.quadraticCurveTo(xHigh, yHigh, width, yHigh);
    
    ctx.stroke();

    // Draw Points
    const drawPoint = (x: number, y: number, active: boolean) => {
       ctx.fillStyle = active ? '#ffffff' : '#a1a1aa';
       ctx.beginPath();
       ctx.arc(x, y, 3, 0, Math.PI * 2);
       ctx.fill();
    };

    drawPoint(xLow, yLow, dragging === 'low');
    drawPoint(xMid, yMid, dragging === 'mid');
    drawPoint(xHigh, yHigh, dragging === 'high');
  };

  useEffect(() => {
    draw();
  }, [low, mid, high, dragging]);

  const handleInteraction = (clientX: number, clientY: number, type: 'start' | 'move') => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    if (type === 'start') {
      if (x < width * 0.33) setDragging('low');
      else if (x < width * 0.66) setDragging('mid');
      else setDragging('high');
    } 
    else if (dragging) {
       // Calc new DB value
       // Y is from 0 (top, +12dB) to height (bottom, -12dB)
       const percent = 1 - (y / height);
       const db = (percent * 24) - 12;
       const clampedDb = Math.max(-12, Math.min(12, db));
       
       if (dragging === 'low') onChange(clampedDb, mid, high);
       if (dragging === 'mid') onChange(low, clampedDb, high);
       if (dragging === 'high') onChange(low, mid, clampedDb);
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => handleInteraction(e.clientX, e.clientY, 'start');
  
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
        if (dragging) handleInteraction(e.clientX, e.clientY, 'move');
    };
    const handleMouseUp = () => setDragging(null);

    if (dragging) {
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragging, low, mid, high]);

  return (
    <div className="bg-daw-bg border border-daw-border rounded overflow-hidden cursor-crosshair">
      <canvas ref={canvasRef} width={width} height={height} onMouseDown={handleMouseDown} />
    </div>
  );
});