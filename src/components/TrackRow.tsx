import { Heart, MoreHorizontal } from 'lucide-react';
import type { Track } from '../types/music';
import { formatTime } from '../lib/audioMetadata';
import { TrackArtwork } from './TrackArtwork';

interface TrackRowProps {
  track: Track;
  isCurrent: boolean;
  isPlaying: boolean;
  onPlay: () => void;
  onToggleFavorite: () => void;
  onOpenMenu: () => void;
  showAlbum?: boolean;
}

export function TrackRow({
  track,
  isCurrent,
  isPlaying,
  onPlay,
  onToggleFavorite,
  onOpenMenu,
  showAlbum = true,
}: TrackRowProps) {
  return (
    <div
      className={`group flex min-h-[64px] items-center gap-2 rounded-2xl px-2 py-1.5 transition-colors duration-150 ${
        isCurrent
          ? 'bg-white/[0.11] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
          : 'hover:bg-white/[0.06] active:bg-white/[0.1]'
      }`}
    >
      <button
        type="button"
        onClick={onPlay}
        className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 rounded-xl"
      >
        <TrackArtwork
          src={track.coverUrl}
          alt={track.title}
          palette={track.palette}
          className="h-[48px] w-[48px] rounded-[12px] shadow-md"
          iconClassName="h-5 w-5"
          isPlaying={isPlaying}
          showEqualizer={isCurrent}
        />

        <div className="min-w-0 flex-1">
          <p
            className={`truncate text-[15px] font-semibold leading-snug ${
              isCurrent ? 'text-[#ff4566]' : 'text-white'
            }`}
          >
            {track.title}
          </p>
          <p className="mt-[2px] flex items-center gap-1.5 truncate text-[13px] text-white/60 leading-snug">
            <span className="truncate">{track.artist}</span>
            {showAlbum && track.album && track.album !== 'Локальна фонотека' && (
              <>
                <span aria-hidden="true" className="text-white/35">·</span>
                <span className="hidden truncate sm:inline">{track.album}</span>
              </>
            )}
          </p>
        </div>

        <span className="hidden shrink-0 pr-1 text-[13px] font-medium text-white/50 tabular-nums sm:inline">
          {formatTime(track.duration)}
        </span>
      </button>

      <div className="flex shrink-0 items-center">
        <button
          type="button"
          onClick={onToggleFavorite}
          aria-label={track.isFavorite ? 'Прибрати з улюблених' : 'Додати в улюблені'}
          className={`flex h-[44px] w-[44px] items-center justify-center rounded-full transition-transform active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 ${
            track.isFavorite
              ? 'text-[#ff3b5c]'
              : 'text-white/40 hover:text-white/80'
          }`}
        >
          <Heart
            className={`h-[18px] w-[18px] ${track.isFavorite ? 'fill-current' : ''}`}
            strokeWidth={2}
          />
        </button>

        <button
          type="button"
          onClick={onOpenMenu}
          aria-label={`Дії для треку ${track.title}`}
          className="flex h-[44px] w-[44px] items-center justify-center rounded-full text-white/55 transition-colors hover:bg-white/10 hover:text-white active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
        >
          <MoreHorizontal className="h-[20px] w-[20px]" />
        </button>
      </div>
    </div>
  );
}
