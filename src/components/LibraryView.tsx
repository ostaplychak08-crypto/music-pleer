import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowUpDown,
  Disc3,
  Heart,
  Play,
  Plus,
  Shuffle,
  Upload,
} from 'lucide-react';
import type { LibraryFilter, LibrarySort, Track } from '../types/music';
import { formatTotalDuration, pluralizeTracks } from '../lib/audioMetadata';
import { TrackArtwork } from './TrackArtwork';
import { TrackRow } from './TrackRow';

interface LibraryViewProps {
  tracks: Track[];
  currentTrackId: string | null;
  isPlaying: boolean;
  isImporting: boolean;
  onImportClick: () => void;
  onPlayTrack: (trackId: string, contextIds: string[]) => void;
  onShuffleAll: (contextIds: string[]) => void;
  onToggleFavorite: (trackId: string) => void;
  onOpenTrackMenu: (track: Track) => void;
}

const FILTERS: Array<{ id: LibraryFilter; label: string }> = [
  { id: 'all', label: 'Усі' },
  { id: 'favorites', label: 'Улюблені' },
  { id: 'recent', label: 'Нещодавні' },
];

const SORT_LABELS: Record<LibrarySort, string> = {
  date: 'За датою',
  title: 'За назвою',
  artist: 'За виконавцем',
};

export function LibraryView({
  tracks,
  currentTrackId,
  isPlaying,
  isImporting,
  onImportClick,
  onPlayTrack,
  onShuffleAll,
  onToggleFavorite,
  onOpenTrackMenu,
}: LibraryViewProps) {
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [sort, setSort] = useState<LibrarySort>('date');

  const totalDuration = useMemo(
    () => tracks.reduce((sum, t) => sum + (t.duration || 0), 0),
    [tracks]
  );

  const recentlyAdded = useMemo(() => tracks.slice(0, 8), [tracks]);

  const displayedTracks = useMemo(() => {
    let list = [...tracks];
    if (filter === 'favorites') {
      list = list.filter((t) => t.isFavorite);
    } else if (filter === 'recent') {
      list = list
        .filter((t) => t.lastPlayedAt)
        .sort((a, b) => (b.lastPlayedAt || 0) - (a.lastPlayedAt || 0));
    }

    if (filter !== 'recent') {
      if (sort === 'date') {
        list.sort((a, b) => b.addedAt - a.addedAt);
      } else if (sort === 'title') {
        list.sort((a, b) => a.title.localeCompare(b.title, 'uk'));
      } else {
        list.sort((a, b) => a.artist.localeCompare(b.artist, 'uk'));
      }
    }
    return list;
  }, [tracks, filter, sort]);

  const contextIds = useMemo(() => displayedTracks.map((t) => t.id), [displayedTracks]);

  const cycleSort = () => {
    setSort((prev) => (prev === 'date' ? 'title' : prev === 'title' ? 'artist' : 'date'));
  };

  if (tracks.length === 0) {
    return (
      <div className="flex min-h-[72vh] flex-col items-center justify-center px-6 py-12 text-center">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          className="liquid-glass relative mb-8 flex h-[148px] w-[148px] items-center justify-center rounded-[40px]"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-3 rounded-[28px] opacity-65 blur-xl"
            style={{
              background:
                'radial-gradient(circle, rgba(250,45,72,0.7) 0%, rgba(124,58,237,0.45) 55%, transparent 100%)',
            }}
          />
          <Disc3
            className="relative h-[68px] w-[68px] text-white/90"
            strokeWidth={1.35}
          />
        </motion.div>

        <h1 className="max-w-md text-[28px] font-bold tracking-tight text-white [text-wrap:balance] sm:text-[34px]">
          Ваша фонотека порожня
        </h1>
        <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/65">
          Додайте улюблені пісні прямо з памʼяті телефона або компʼютера. Обкладинки та теги зчитуються автоматично.
        </p>

        <p className="mt-4 text-[12px] font-medium tracking-wide text-white/45">
          MP3 · M4A · WAV · FLAC · OGG
        </p>

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={onImportClick}
          disabled={isImporting}
          className="liquid-glass-accent mt-8 flex h-[54px] items-center justify-center gap-2.5 rounded-full px-8 text-[15px] font-semibold text-white transition-transform hover:brightness-110 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
        >
          <Upload className="h-[19px] w-[19px]" strokeWidth={2.2} />
          <span>{isImporting ? 'Додаємо музику…' : 'Додати музику'}</span>
        </motion.button>

        <p className="mt-6 hidden text-[13px] text-white/45 lg:block">
          Або просто перетягніть аудіофайли у вікно браузера
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-7 pb-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[32px] font-extrabold tracking-tight text-white sm:text-[38px]">
            Бібліотека
          </h1>
          <p className="mt-1 flex items-center gap-2 text-[13px] font-medium text-white/55 tabular-nums">
            <span>{pluralizeTracks(tracks.length)}</span>
            <span aria-hidden="true" className="text-white/30">·</span>
            <span>{formatTotalDuration(totalDuration)}</span>
          </p>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={onImportClick}
          disabled={isImporting}
          className="liquid-glass-button flex h-[44px] shrink-0 items-center gap-2 rounded-full px-5 text-[14px] font-semibold text-white whitespace-nowrap transition-colors hover:bg-white/20 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <Plus className="h-[18px] w-[18px]" strokeWidth={2.3} />
          <span>{isImporting ? 'Імпорт…' : 'Додати музику'}</span>
        </motion.button>
      </div>

      {/* Primary Play / Shuffle Buttons */}
      <div className="grid grid-cols-2 gap-3 sm:max-w-[380px]">
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={() =>
            displayedTracks.length > 0 && onPlayTrack(displayedTracks[0].id, contextIds)
          }
          className="liquid-glass-accent flex h-[48px] items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold text-white whitespace-nowrap transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
        >
          <Play className="h-[18px] w-[18px] fill-current" />
          <span>Слухати все</span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={() => displayedTracks.length > 0 && onShuffleAll(contextIds)}
          className="liquid-glass-button flex h-[48px] items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold text-white whitespace-nowrap transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <Shuffle className="h-[18px] w-[18px]" strokeWidth={2.1} />
          <span>Перемішати</span>
        </motion.button>
      </div>

      {/* Recently Added Horizontal Shelf */}
      {filter === 'all' && recentlyAdded.length > 0 && (
        <section aria-label="Нещодавно додані">
          <h2 className="mb-3.5 text-[20px] font-bold tracking-tight text-white">
            Нещодавно додані
          </h2>
          <div className="no-scrollbar -mx-4 flex gap-3.5 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible lg:px-0 xl:grid-cols-5">
            {recentlyAdded.slice(0, 5).map((track) => {
              const active = track.id === currentTrackId;
              return (
                <motion.button
                  key={track.id}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => onPlayTrack(track.id, tracks.map((t) => t.id))}
                  className="group w-[144px] shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded-2xl lg:w-full"
                >
                  <div className="relative aspect-square w-full overflow-hidden rounded-[20px] shadow-[0_14px_30px_rgba(0,0,0,0.38)] transition-transform duration-300 group-hover:scale-[1.02]">
                    <TrackArtwork
                      src={track.coverUrl}
                      alt={track.title}
                      palette={track.palette}
                      className="h-full w-full"
                      iconClassName="h-10 w-10"
                      isPlaying={isPlaying}
                      showEqualizer={active}
                    />
                  </div>
                  <p
                    className={`mt-2.5 truncate text-[14px] font-semibold leading-tight ${
                      active ? 'text-[#ff4566]' : 'text-white'
                    }`}
                  >
                    {track.title}
                  </p>
                  <p className="mt-[2px] truncate text-[12px] text-white/55">
                    {track.artist}
                  </p>
                </motion.button>
              );
            })}
          </div>
        </section>
      )}

      {/* Filter & Sort Controls + Track List */}
      <section aria-label="Усі треки">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="liquid-glass-subtle inline-flex items-center gap-1 rounded-full p-1">
            {FILTERS.map((item) => {
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`relative h-[34px] rounded-full px-4 text-[13px] font-semibold whitespace-nowrap transition-colors ${
                    active ? 'text-white' : 'text-white/60 hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="libraryFilterLens"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="liquid-glass-active-lens absolute inset-0 rounded-full"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>

          {filter !== 'recent' && (
            <button
              type="button"
              onClick={cycleSort}
              className="flex h-[40px] items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-white/65 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap"
            >
              <ArrowUpDown className="h-[14px] w-[14px]" />
              <span>{SORT_LABELS[sort]}</span>
            </button>
          )}
        </div>

        {displayedTracks.length === 0 ? (
          <div className="liquid-glass-subtle flex flex-col items-center justify-center rounded-3xl px-6 py-12 text-center">
            <Heart className="mb-3 h-8 w-8 text-white/35" strokeWidth={1.6} />
            <p className="text-[15px] font-semibold text-white/85">
              {filter === 'favorites'
                ? 'У вас ще немає улюблених треків'
                : 'Історія прослуховувань порожня'}
            </p>
            <p className="mt-1 text-[13px] text-white/50">
              {filter === 'favorites'
                ? 'Натисніть на серце біля будь-якої пісні, щоб додати її сюди.'
                : 'Почніть слухати музику, і нещодавні треки зʼявляться тут.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {displayedTracks.map((track) => (
              <TrackRow
                key={track.id}
                track={track}
                isCurrent={track.id === currentTrackId}
                isPlaying={isPlaying}
                onPlay={() => onPlayTrack(track.id, contextIds)}
                onToggleFavorite={() => onToggleFavorite(track.id)}
                onOpenMenu={() => onOpenTrackMenu(track)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
