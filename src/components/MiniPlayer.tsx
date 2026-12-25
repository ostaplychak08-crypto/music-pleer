import { motion } from 'framer-motion';
import { Loader2, Pause, Play, SkipForward } from 'lucide-react';
import type { Track } from '../types/music';
import { TrackArtwork } from './TrackArtwork';

interface MiniPlayerProps {
  track: Track;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  onExpand: () => void;
  onTogglePlay: () => void;
  onNext: () => void;
}

export function MiniPlayer({
  track,
  isPlaying,
  isLoading,
  currentTime,
  duration,
  onExpand,
  onTogglePlay,
  onNext,
}: MiniPlayerProps) {
  const progress = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <motion.div
      initial={{ y: 40, opacity: 0, scale: 0.96 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={{ y: 40, opacity: 0, scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 360, damping: 30 }}
      className="liquid-glass-capsule relative overflow-hidden rounded-[22px] lg:rounded-full"
    >
      {/* Subtle tint bloom matching current track cover */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-28 transition-all duration-700"
        style={{
          background: `linear-gradient(90deg, ${track.palette.primary}66 0%, transparent 55%, ${track.palette.secondary}44 100%)`,
        }}
      />

      <div className="relative flex h-[60px] items-center gap-3 pl-2.5 pr-1.5 lg:h-[66px] lg:pl-3 lg:pr-2.5">
        <button
          type="button"
          onClick={onExpand}
          aria-label={`Відкрити екран Зараз грає: ${track.title}`}
          className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 rounded-xl"
        >
          <motion.div
            animate={{ scale: isPlaying ? 1 : 0.92 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            className="shrink-0"
          >
            <TrackArtwork
              src={track.coverUrl}
              alt={track.title}
              palette={track.palette}
              className="h-[42px] w-[42px] rounded-[11px] shadow-md lg:h-[46px] lg:w-[46px] lg:rounded-[12px]"
              iconClassName="h-5 w-5"
            />
          </motion.div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold leading-tight text-white">
              {track.title}
            </p>
            <p className="mt-[2px] truncate text-[12px] text-white/65 leading-tight">
              {track.artist}
            </p>
          </div>
        </button>

        <div className="flex shrink-0 items-center">
          <motion.button
            type="button"
            whileTap={{ scale: 0.86 }}
            onClick={(e) => {
              e.stopPropagation();
              onTogglePlay();
            }}
            aria-label={isPlaying ? 'Пауза' : 'Відтворити'}
            className="flex h-[44px] w-[44px] items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            {isLoading ? (
              <Loader2 className="h-[22px] w-[22px] animate-spin text-white/90" />
            ) : isPlaying ? (
              <Pause className="h-[22px] w-[22px] fill-current" />
            ) : (
              <Play className="ml-[2px] h-[22px] w-[22px] fill-current" />
            )}
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.86 }}
            onClick={(e) => {
              e.stopPropagation();
              onNext();
            }}
            aria-label="Наступний трек"
            className="flex h-[44px] w-[44px] items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <SkipForward className="h-[21px] w-[21px] fill-current" />
          </motion.button>
        </div>
      </div>

      {/* Hairline luminous progress indicator */}
      <div className="pointer-events-none absolute right-3 bottom-0 left-3 h-[2px] overflow-hidden rounded-full bg-white/12 lg:right-6 lg:left-6">
        <div
          className="h-full rounded-full bg-white/85 transition-[width] duration-200 ease-linear"
          style={{ width: `${progress}%` }}
        />
      </div>
    </motion.div>
  );
}
