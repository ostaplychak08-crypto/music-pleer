import { useState } from 'react';
import { AnimatePresence, motion, type PanInfo } from 'framer-motion';
import {
  Heart,
  ListMusic,
  Loader2,
  MoreHorizontal,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import type { RepeatMode, Track } from '../types/music';
import { DynamicBackdrop } from './DynamicBackdrop';
import { ScrubBar } from './ScrubBar';
import { TrackArtwork } from './TrackArtwork';
import { UpNextQueue } from './UpNextQueue';
import { VolumeSlider } from './VolumeSlider';

interface NowPlayingModalProps {
  isOpen: boolean;
  track: Track | null;
  tracks: Track[];
  queueIds: string[];
  queueIndex: number;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  shuffle: boolean;
  repeat: RepeatMode;
  onClose: () => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (seconds: number) => void;
  onVolumeChange: (volume: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleFavorite: (trackId: string) => void;
  onOpenTrackMenu: (track: Track) => void;
  onPlayQueueAt: (index: number) => void;
  onRemoveFromQueue: (index: number) => void;
  onReorderUpcoming: (newUpcomingIds: string[]) => void;
  onClearUpcoming: () => void;
}

export function NowPlayingModal({
  isOpen,
  track,
  tracks,
  queueIds,
  queueIndex,
  isPlaying,
  isLoading,
  currentTime,
  duration,
  volume,
  shuffle,
  repeat,
  onClose,
  onTogglePlay,
  onNext,
  onPrev,
  onSeek,
  onVolumeChange,
  onToggleShuffle,
  onCycleRepeat,
  onToggleFavorite,
  onOpenTrackMenu,
  onPlayQueueAt,
  onRemoveFromQueue,
  onReorderUpcoming,
  onClearUpcoming,
}: NowPlayingModalProps) {
  const [showQueue, setShowQueue] = useState(false);

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 120 || info.velocity.y > 600) {
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && track && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Зараз грає"
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', stiffness: 310, damping: 32, mass: 0.92 }}
          drag={showQueue ? false : 'y'}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 0.45 }}
          onDragEnd={handleDragEnd}
          className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#0a0a12]"
        >
          {/* Vivid dominant-color animated backdrop */}
          <DynamicBackdrop
            palette={track.palette}
            intensity="vivid"
            className="absolute inset-0"
          />

          <div className="pt-safe pb-safe relative z-10 mx-auto flex h-full w-full max-w-[480px] flex-col px-6 lg:max-w-[540px]">
            {/* Top Grab Handle */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Згорнути плеєр"
              className="mx-auto flex h-[34px] w-[96px] shrink-0 items-center justify-center focus-visible:outline-none"
            >
              <span className="h-[5px] w-[42px] rounded-full bg-white/38 transition-colors hover:bg-white/60" />
            </button>

            {/* Main Switchable Area: Hero Artwork vs Up Next Queue */}
            <div className="relative flex min-h-0 flex-1 flex-col">
              <AnimatePresence mode="wait" initial={false}>
                {!showQueue ? (
                  <motion.div
                    key="artwork-view"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ type: 'spring', stiffness: 340, damping: 30 }}
                    className="flex min-h-0 flex-1 flex-col justify-center py-4"
                  >
                    <div className="relative mx-auto w-full max-w-[348px] sm:max-w-[376px]">
                      {/* Luminous colored shadow halo beneath playing artwork */}
                      <motion.div
                        aria-hidden="true"
                        animate={{
                          scale: isPlaying ? 1.04 : 0.8,
                          opacity: isPlaying ? 0.65 : 0.25,
                        }}
                        transition={{ type: 'spring', stiffness: 200, damping: 24 }}
                        className="pointer-events-none absolute inset-5 rounded-[36px] blur-[46px]"
                        style={{
                          background: `linear-gradient(135deg, ${track.palette.primary}, ${track.palette.accent})`,
                        }}
                      />

                      {/* Iconic Apple Music spring scale on Play vs Pause */}
                      <motion.div
                        animate={{
                          scale: isPlaying ? 1 : 0.83,
                        }}
                        transition={{
                          type: 'spring',
                          stiffness: 260,
                          damping: 22,
                          mass: 0.85,
                        }}
                        className="relative aspect-square w-full overflow-hidden rounded-[26px] shadow-[0_28px_70px_rgba(0,0,0,0.58)]"
                      >
                        <TrackArtwork
                          src={track.coverUrl}
                          alt={track.title}
                          palette={track.palette}
                          className="h-full w-full"
                          iconClassName="h-24 w-24"
                        />
                      </motion.div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="queue-view"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 16 }}
                    transition={{ type: 'spring', stiffness: 340, damping: 30 }}
                    className="flex min-h-0 flex-1 flex-col pt-1 pb-3"
                  >
                    {/* Compact Mini-Header inside Queue Mode */}
                    <div className="mb-4 flex items-center gap-3 rounded-2xl bg-white/[0.08] p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
                      <TrackArtwork
                        src={track.coverUrl}
                        alt={track.title}
                        palette={track.palette}
                        className="h-[50px] w-[50px] rounded-[12px]"
                        iconClassName="h-5 w-5"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-bold text-white">
                          {track.title}
                        </p>
                        <p className="truncate text-[13px] text-white/60">
                          {track.artist}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(track.id)}
                        aria-label={
                          track.isFavorite ? 'Прибрати з улюблених' : 'Додати в улюблені'
                        }
                        className={`flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full transition ${
                          track.isFavorite
                            ? 'text-[#ff3b5c]'
                            : 'text-white/65 hover:text-white'
                        }`}
                      >
                        <Heart
                          className={`h-5 w-5 ${track.isFavorite ? 'fill-current' : ''}`}
                        />
                      </button>
                    </div>

                    <UpNextQueue
                      queueIds={queueIds}
                      queueIndex={queueIndex}
                      tracks={tracks}
                      shuffle={shuffle}
                      repeat={repeat}
                      onToggleShuffle={onToggleShuffle}
                      onCycleRepeat={onCycleRepeat}
                      onPlayQueueAt={onPlayQueueAt}
                      onRemoveFromQueue={onRemoveFromQueue}
                      onReorderUpcoming={onReorderUpcoming}
                      onClearUpcoming={onClearUpcoming}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Bottom Controls Stack */}
            <div className="shrink-0 space-y-4 pt-2 pb-2">
              {/* Track Title / Artist Row (shown in artwork view) */}
              {!showQueue && (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-[22px] font-bold tracking-tight text-white">
                      {track.title}
                    </h2>
                    <p className="mt-[2px] truncate text-[16px] font-medium text-white/65">
                      {track.artist}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.82 }}
                      onClick={() => onToggleFavorite(track.id)}
                      aria-label={
                        track.isFavorite ? 'Прибрати з улюблених' : 'Додати в улюблені'
                      }
                      className={`liquid-glass-subtle flex h-[40px] w-[40px] items-center justify-center rounded-full transition ${
                        track.isFavorite ? 'text-[#ff3b5c]' : 'text-white/80 hover:text-white'
                      }`}
                    >
                      <Heart
                        className={`h-[19px] w-[19px] ${track.isFavorite ? 'fill-current' : ''}`}
                      />
                    </motion.button>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.86 }}
                      onClick={() => onOpenTrackMenu(track)}
                      aria-label="Більше дій"
                      className="liquid-glass-subtle flex h-[40px] w-[40px] items-center justify-center rounded-full text-white/80 transition hover:text-white"
                    >
                      <MoreHorizontal className="h-[20px] w-[20px]" />
                    </motion.button>
                  </div>
                </div>
              )}

              {/* Scrubbing Progress Bar */}
              <ScrubBar
                currentTime={currentTime}
                duration={duration}
                onSeek={onSeek}
              />

              {/* Primary Transport Controls */}
              <div className="flex items-center justify-center gap-7 py-1">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.82 }}
                  onClick={onPrev}
                  aria-label="Попередній трек"
                  className="flex h-[56px] w-[56px] items-center justify-center rounded-full text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  <SkipBack className="h-[34px] w-[34px] fill-current" />
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.86 }}
                  onClick={onTogglePlay}
                  aria-label={isPlaying ? 'Пауза' : 'Відтворити'}
                  className="flex h-[74px] w-[74px] items-center justify-center rounded-full text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  {isLoading ? (
                    <Loader2 className="h-[42px] w-[42px] animate-spin text-white" />
                  ) : isPlaying ? (
                    <Pause className="h-[48px] w-[48px] fill-current" />
                  ) : (
                    <Play className="ml-1.5 h-[48px] w-[48px] fill-current" />
                  )}
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.82 }}
                  onClick={onNext}
                  aria-label="Наступний трек"
                  className="flex h-[56px] w-[56px] items-center justify-center rounded-full text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  <SkipForward className="h-[34px] w-[34px] fill-current" />
                </motion.button>
              </div>

              {/* Thick iOS Liquid Glass Volume Slider */}
              <VolumeSlider volume={volume} onChange={onVolumeChange} />

              {/* Bottom Utility Bar: Shuffle / Queue / Repeat */}
              <div className="flex items-center justify-between px-4 pt-1">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.86 }}
                  onClick={onToggleShuffle}
                  aria-label="Перемішування"
                  aria-pressed={shuffle}
                  className={`flex h-[44px] w-[44px] items-center justify-center rounded-full transition ${
                    shuffle
                      ? 'bg-white/22 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]'
                      : 'text-white/55 hover:text-white'
                  }`}
                >
                  <Shuffle className="h-[20px] w-[20px]" />
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.86 }}
                  onClick={() => setShowQueue((prev) => !prev)}
                  aria-label="Черга відтворення"
                  aria-pressed={showQueue}
                  className={`flex h-[44px] items-center gap-2 rounded-full px-4 text-[13px] font-semibold transition ${
                    showQueue
                      ? 'bg-white text-[#0d0d16] shadow-lg'
                      : 'text-white/65 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <ListMusic className="h-[19px] w-[19px]" />
                  <span>Черга</span>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.86 }}
                  onClick={onCycleRepeat}
                  aria-label={
                    repeat === 'off'
                      ? 'Повтор вимкнено'
                      : repeat === 'all'
                        ? 'Повтор усього списку'
                        : 'Повтор одного треку'
                  }
                  className={`flex h-[44px] w-[44px] items-center justify-center rounded-full transition ${
                    repeat !== 'off'
                      ? 'bg-white/22 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]'
                      : 'text-white/55 hover:text-white'
                  }`}
                >
                  {repeat === 'one' ? (
                    <Repeat1 className="h-[20px] w-[20px]" />
                  ) : (
                    <Repeat className="h-[20px] w-[20px]" />
                  )}
                </motion.button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
