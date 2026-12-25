import type { ColorPalette } from '../types/music';
import { DEFAULT_PALETTE } from '../lib/audioMetadata';

interface DynamicBackdropProps {
  palette?: ColorPalette;
  intensity?: 'ambient' | 'vivid';
  className?: string;
}

export function DynamicBackdrop({
  palette = DEFAULT_PALETTE,
  intensity = 'ambient',
  className = '',
}: DynamicBackdropProps) {
  const isVivid = intensity === 'vivid';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none overflow-hidden ${className}`}
    >
      {/* Base deep atmospheric tone */}
      <div
        className="absolute inset-0 transition-colors duration-[1200ms] ease-out"
        style={{
          backgroundColor: isVivid ? '#0b0a12' : '#08090e',
        }}
      />

      {/* Orb A: Primary dominant hue */}
      <div
        className="animate-orb-a absolute -top-[18%] -left-[18%] h-[68vmax] w-[68vmax] rounded-full blur-[110px] transition-all duration-[1200ms] ease-out"
        style={{
          background: `radial-gradient(circle, ${palette.primary} 0%, transparent 72%)`,
          opacity: isVivid ? 0.62 : 0.38,
        }}
      />

      {/* Orb B: Secondary hue */}
      <div
        className="animate-orb-b absolute -right-[22%] bottom-[4%] h-[72vmax] w-[72vmax] rounded-full blur-[120px] transition-all duration-[1200ms] ease-out"
        style={{
          background: `radial-gradient(circle, ${palette.secondary} 0%, transparent 72%)`,
          opacity: isVivid ? 0.66 : 0.44,
        }}
      />

      {/* Orb C: Accent bloom */}
      <div
        className="animate-orb-c absolute top-[28%] left-[18%] h-[48vmax] w-[48vmax] rounded-full blur-[115px] transition-all duration-[1200ms] ease-out"
        style={{
          background: `radial-gradient(circle, ${palette.accent} 0%, transparent 70%)`,
          opacity: isVivid ? 0.38 : 0.22,
        }}
      />

      {/* Measured scrim for crisp WCAG AA contrast */}
      <div
        className="absolute inset-0"
        style={{
          background: isVivid
            ? 'linear-gradient(180deg, rgba(10,10,16,0.22) 0%, rgba(10,10,16,0.44) 55%, rgba(8,8,14,0.72) 100%)'
            : 'linear-gradient(180deg, rgba(9,10,15,0.42) 0%, rgba(9,10,15,0.62) 50%, rgba(8,9,14,0.82) 100%)',
        }}
      />
    </div>
  );
}
