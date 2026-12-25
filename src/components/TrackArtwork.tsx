import { useState } from 'react';
import { Music } from 'lucide-react';
import type { ColorPalette } from '../types/music';

interface TrackArtworkProps {
  src?: string;
  alt: string;
  palette: ColorPalette;
  className?: string;
  iconClassName?: string;
  isPlaying?: boolean;
  showEqualizer?: boolean;
}

export function TrackArtwork({
  src,
  alt,
  palette,
  className = '',
  iconClassName = 'w-1/3 h-1/3',
  isPlaying = false,
  showEqualizer = false,
}: TrackArtworkProps) {
  const [imgError, setImgError] = useState(false);

  const showImg = Boolean(src) && !imgError;

  return (
    <div
      className={`relative overflow-hidden select-none shrink-0 ${className}`}
      style={{
        background: `linear-gradient(145deg, ${palette.primary} 0%, ${palette.secondary} 62%, #13141f 100%)`,
      }}
    >
      {showImg ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="relative flex h-full w-full items-center justify-center">
          <div
            className="absolute inset-0 opacity-60"
            style={{
              background: `radial-gradient(circle at 75% 22%, ${palette.accent}aa 0%, transparent 62%)`,
            }}
          />
          <Music
            className={`relative text-white/90 drop-shadow-sm ${iconClassName}`}
            strokeWidth={1.75}
          />
        </div>
      )}

      {/* Subtle glass specular sheen on top edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit]"
        style={{
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22), inset 0 0 0 1px rgba(255,255,255,0.08)',
        }}
      />

      {showEqualizer && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/45">
          <div className="flex h-4 items-end gap-[3px]">
            <span
              className={`w-[3px] rounded-full bg-white ${
                isPlaying ? 'h-full eq-bar-1' : 'h-[35%]'
              }`}
            />
            <span
              className={`w-[3px] rounded-full bg-white ${
                isPlaying ? 'h-full eq-bar-2' : 'h-[65%]'
              }`}
            />
            <span
              className={`w-[3px] rounded-full bg-white ${
                isPlaying ? 'h-full eq-bar-3' : 'h-[45%]'
              }`}
            />
          </div>
        </div>
      )}
    </div>
  );
}
