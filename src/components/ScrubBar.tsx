import { useRef, useState } from 'react';
import { formatTime } from '../lib/audioMetadata';

interface ScrubBarProps {
  currentTime: number;
  duration: number;
  onSeek: (seconds: number) => void;
}

export function ScrubBar({ currentTime, duration, onSeek }: ScrubBarProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragRatio, setDragRatio] = useState(0);

  const safeDuration = duration > 0 ? duration : 0;
  const activeRatio = isDragging
    ? dragRatio
    : safeDuration > 0
      ? Math.min(1, Math.max(0, currentTime / safeDuration))
      : 0;

  const displayedElapsed = isDragging ? activeRatio * safeDuration : currentTime;
  const displayedRemaining = Math.max(0, safeDuration - displayedElapsed);

  const ratioFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (safeDuration <= 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const ratio = ratioFromClientX(e.clientX);
    setIsDragging(true);
    setDragRatio(ratio);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setDragRatio(ratioFromClientX(e.clientX));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const ratio = ratioFromClientX(e.clientX);
    setIsDragging(false);
    onSeek(ratio * safeDuration);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div className="w-full select-none">
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Позиція відтворення"
        aria-valuemin={0}
        aria-valuemax={Math.round(safeDuration)}
        aria-valuenow={Math.round(displayedElapsed)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') onSeek(currentTime + 5);
          if (e.key === 'ArrowLeft') onSeek(currentTime - 5);
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="group relative flex h-[34px] w-full cursor-pointer touch-none items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 rounded-full"
      >
        <div
          className={`relative w-full overflow-hidden rounded-full bg-white/22 transition-[height] duration-150 ease-out ${
            isDragging ? 'h-[12px]' : 'h-[7px] group-hover:h-[9px]'
          }`}
        >
          <div
            className="h-full rounded-full bg-white/95 shadow-[0_0_12px_rgba(255,255,255,0.45)]"
            style={{ width: `${activeRatio * 100}%` }}
          />
        </div>
      </div>

      <div className="mt-1 flex items-center justify-between text-[12px] font-semibold tracking-tight text-white/60 tabular-nums">
        <span className={isDragging ? 'text-white' : ''}>
          {formatTime(displayedElapsed)}
        </span>
        <span className={isDragging ? 'text-white' : ''}>
          -{formatTime(displayedRemaining)}
        </span>
      </div>
    </div>
  );
}
