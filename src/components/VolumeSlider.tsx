import { useRef, useState } from 'react';
import { Volume1, Volume2, VolumeX } from 'lucide-react';

interface VolumeSliderProps {
  volume: number;
  onChange: (volume: number) => void;
}

export function VolumeSlider({ volume, onChange }: VolumeSliderProps) {
  const barRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const ratioFromClientX = (clientX: number) => {
    const el = barRef.current;
    if (!el) return volume;
    const rect = el.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    onChange(ratioFromClientX(e.clientX));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    onChange(ratioFromClientX(e.clientX));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const pct = Math.round(volume * 100);

  return (
    <div className="flex w-full items-center gap-3.5 select-none">
      <button
        type="button"
        onClick={() => onChange(volume > 0 ? 0 : 0.75)}
        aria-label={volume === 0 ? 'Увімкнути звук' : 'Вимкнути звук'}
        className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full text-white/60 transition hover:text-white active:scale-90"
      >
        {volume === 0 ? (
          <VolumeX className="h-[18px] w-[18px]" />
        ) : (
          <Volume1 className="h-[18px] w-[18px]" />
        )}
      </button>

      {/* Thick iOS-style Liquid Glass volume track — no knob */}
      <div
        ref={barRef}
        role="slider"
        tabIndex={0}
        aria-label="Гучність"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') onChange(Math.min(1, volume + 0.05));
          if (e.key === 'ArrowLeft') onChange(Math.max(0, volume - 0.05));
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative flex h-[38px] flex-1 cursor-pointer touch-none items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 rounded-full"
      >
        <div
          className={`relative w-full overflow-hidden rounded-full bg-white/18 shadow-[inset_0_1px_2px_rgba(0,0,0,0.28),inset_0_0_0_1px_rgba(255,255,255,0.16)] transition-transform duration-150 ${
            isDragging ? 'h-[14px] scale-y-[1.08]' : 'h-[10px]'
          }`}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-white/85 to-white shadow-[0_0_14px_rgba(255,255,255,0.35)]"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={() => onChange(1)}
        aria-label="Максимальна гучність"
        className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full text-white/60 transition hover:text-white active:scale-90"
      >
        <Volume2 className="h-[18px] w-[18px]" />
      </button>
    </div>
  );
}
