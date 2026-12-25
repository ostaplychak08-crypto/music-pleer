import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronLeft,
  ListMusic,
  Pencil,
  Play,
  Plus,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import type { Playlist, Track } from '../types/music';
import {
  formatTotalDuration,
  getPresetPalette,
  pluralizeTracks,
} from '../lib/audioMetadata';
import { TrackArtwork } from './TrackArtwork';
import { TrackRow } from './TrackRow';

interface PlaylistsViewProps {
  playlists: Playlist[];
  tracks: Track[];
  selectedPlaylistId: string | null;
  currentTrackId: string | null;
  isPlaying: boolean;
  onSelectPlaylist: (id: string | null) => void;
  onCreatePlaylistClick: () => void;
  onRenamePlaylist: (playlist: Playlist) => void;
  onDeletePlaylist: (playlist: Playlist) => void;
  onAddTracksClick: (playlist: Playlist) => void;
  onRemoveTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  onPlayTrack: (trackId: string, contextIds: string[]) => void;
  onShufflePlaylist: (contextIds: string[]) => void;
  onToggleFavorite: (trackId: string) => void;
  onOpenTrackMenu: (track: Track) => void;
}

function PlaylistCover({
  playlist,
  tracks,
  className = '',
}: {
  playlist: Playlist;
  tracks: Track[];
  className?: string;
}) {
  const palette = getPresetPalette(playlist.gradientSeed);
  const playlistTracks = playlist.trackIds
    .map((id) => tracks.find((t) => t.id === id))
    .filter((t): t is Track => Boolean(t));

  if (playlistTracks.length >= 4) {
    return (
      <div
        className={`grid grid-cols-2 grid-rows-2 overflow-hidden shadow-xl ${className}`}
      >
        {playlistTracks.slice(0, 4).map((t) => (
          <TrackArtwork
            key={t.id}
            src={t.coverUrl}
            alt={t.title}
            palette={t.palette}
            className="h-full w-full"
            iconClassName="h-6 w-6"
          />
        ))}
      </div>
    );
  }

  if (playlistTracks.length > 0) {
    return (
      <TrackArtwork
        src={playlistTracks[0].coverUrl}
        alt={playlist.name}
        palette={playlistTracks[0].palette}
        className={`shadow-xl ${className}`}
        iconClassName="h-12 w-12"
      />
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden shadow-xl ${className}`}
      style={{
        background: `linear-gradient(145deg, ${palette.primary} 0%, ${palette.secondary} 62%, #13141f 100%)`,
      }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-60"
        style={{
          background: `radial-gradient(circle at 75% 22%, ${palette.accent}99 0%, transparent 62%)`,
        }}
      />
      <ListMusic className="relative h-12 w-12 text-white/90" strokeWidth={1.6} />
    </div>
  );
}

export function PlaylistsView({
  playlists,
  tracks,
  selectedPlaylistId,
  currentTrackId,
  isPlaying,
  onSelectPlaylist,
  onCreatePlaylistClick,
  onRenamePlaylist,
  onDeletePlaylist,
  onAddTracksClick,
  onRemoveTrackFromPlaylist,
  onPlayTrack,
  onShufflePlaylist,
  onToggleFavorite,
  onOpenTrackMenu,
}: PlaylistsViewProps) {
  const selectedPlaylist = useMemo(
    () => playlists.find((p) => p.id === selectedPlaylistId) ?? null,
    [playlists, selectedPlaylistId]
  );

  const selectedTracks = useMemo(() => {
    if (!selectedPlaylist) return [];
    return selectedPlaylist.trackIds
      .map((id) => tracks.find((t) => t.id === id))
      .filter((t): t is Track => Boolean(t));
  }, [selectedPlaylist, tracks]);

  const totalDuration = useMemo(
    () => selectedTracks.reduce((sum, t) => sum + (t.duration || 0), 0),
    [selectedTracks]
  );

  if (selectedPlaylist) {
    const contextIds = selectedTracks.map((t) => t.id);

    return (
      <motion.div
        key={selectedPlaylist.id}
        initial={{ opacity: 0, x: 18 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
        className="space-y-6 pb-6"
      >
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectPlaylist(null)}
            className="liquid-glass-subtle flex h-[42px] items-center gap-1 rounded-full pl-2.5 pr-4 text-[14px] font-semibold text-white/90 transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <ChevronLeft className="h-5 w-5" />
            <span>Плейлисти</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onRenamePlaylist(selectedPlaylist)}
              aria-label="Перейменувати плейлист"
              className="liquid-glass-subtle flex h-[42px] w-[42px] items-center justify-center rounded-full text-white/80 transition hover:bg-white/15 hover:text-white"
            >
              <Pencil className="h-[17px] w-[17px]" />
            </button>
            <button
              type="button"
              onClick={() => onDeletePlaylist(selectedPlaylist)}
              aria-label="Видалити плейлист"
              className="liquid-glass-subtle flex h-[42px] w-[42px] items-center justify-center rounded-full text-white/80 transition hover:bg-[#fa2d48]/25 hover:text-[#ff5c74]"
            >
              <Trash2 className="h-[17px] w-[17px]" />
            </button>
          </div>
        </div>

        {/* Playlist Hero */}
        <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-end sm:text-left">
          <PlaylistCover
            playlist={selectedPlaylist}
            tracks={tracks}
            className="h-[196px] w-[196px] shrink-0 rounded-[28px] sm:h-[210px] sm:w-[210px]"
          />

          <div className="min-w-0 flex-1 space-y-2.5">
            <h1 className="text-[28px] font-extrabold tracking-tight text-white [text-wrap:balance] sm:text-[36px]">
              {selectedPlaylist.name}
            </h1>
            {selectedPlaylist.description && (
              <p className="max-w-lg text-[14px] leading-relaxed text-white/65">
                {selectedPlaylist.description}
              </p>
            )}
            <p className="flex items-center justify-center gap-2 text-[13px] font-medium text-white/55 tabular-nums sm:justify-start">
              <span>{pluralizeTracks(selectedTracks.length)}</span>
              <span aria-hidden="true" className="text-white/30">·</span>
              <span>{formatTotalDuration(totalDuration)}</span>
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2 sm:justify-start">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={selectedTracks.length === 0}
                onClick={() => onPlayTrack(selectedTracks[0].id, contextIds)}
                className="liquid-glass-accent flex h-[46px] items-center gap-2 rounded-2xl px-6 text-[14px] font-semibold text-white whitespace-nowrap transition hover:brightness-110 disabled:opacity-45"
              >
                <Play className="h-[17px] w-[17px] fill-current" />
                <span>Відтворити</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={selectedTracks.length === 0}
                onClick={() => onShufflePlaylist(contextIds)}
                className="liquid-glass-button flex h-[46px] items-center gap-2 rounded-2xl px-5 text-[14px] font-semibold text-white whitespace-nowrap transition hover:bg-white/20 disabled:opacity-45"
              >
                <Shuffle className="h-[17px] w-[17px]" />
                <span>Перемішати</span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => onAddTracksClick(selectedPlaylist)}
                className="liquid-glass-subtle flex h-[46px] items-center gap-1.5 rounded-2xl px-4 text-[14px] font-semibold text-white/90 whitespace-nowrap transition hover:bg-white/15"
              >
                <Plus className="h-[18px] w-[18px]" />
                <span>Додати треки</span>
              </motion.button>
            </div>
          </div>
        </div>

        {/* Playlist Tracks */}
        {selectedTracks.length === 0 ? (
          <div className="liquid-glass-subtle flex flex-col items-center justify-center rounded-3xl px-6 py-12 text-center">
            <ListMusic className="mb-3 h-10 w-10 text-white/35" strokeWidth={1.5} />
            <p className="text-[16px] font-semibold text-white/85">
              У цьому плейлисті поки немає треків
            </p>
            <p className="mt-1 text-[13px] text-white/55">
              Оберіть пісні зі своєї локальної фонотеки.
            </p>
            <button
              type="button"
              onClick={() => onAddTracksClick(selectedPlaylist)}
              className="liquid-glass-button mt-5 flex h-[44px] items-center gap-2 rounded-full px-5 text-[14px] font-semibold text-white hover:bg-white/20"
            >
              <Plus className="h-4 w-4" />
              <span>Додати треки</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {selectedTracks.map((track) => (
              <div key={track.id} className="flex items-center gap-1">
                <div className="min-w-0 flex-1">
                  <TrackRow
                    track={track}
                    isCurrent={track.id === currentTrackId}
                    isPlaying={isPlaying}
                    onPlay={() => onPlayTrack(track.id, contextIds)}
                    onToggleFavorite={() => onToggleFavorite(track.id)}
                    onOpenMenu={() => onOpenTrackMenu(track)}
                    showAlbum={false}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveTrackFromPlaylist(selectedPlaylist.id, track.id)}
                  aria-label={`Видалити ${track.title} з плейлиста`}
                  className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full text-white/40 transition hover:bg-[#fa2d48]/20 hover:text-[#ff5c74]"
                >
                  <X className="h-[18px] w-[18px]" />
                </button>
              </div>
            ))}
          </div>
        )}
      </motion.div>
    );
  }

  return (
    <div className="space-y-6 pb-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-extrabold tracking-tight text-white sm:text-[38px]">
            Плейлисти
          </h1>
          <p className="mt-1 text-[13px] font-medium text-white/55">
            {playlists.length === 0
              ? 'Створюйте власні добірки'
              : `${playlists.length} ${playlists.length === 1 ? 'плейлист' : playlists.length < 5 ? 'плейлисти' : 'плейлистів'}`}
          </p>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={onCreatePlaylistClick}
          className="liquid-glass-accent flex h-[44px] shrink-0 items-center gap-2 rounded-full px-5 text-[14px] font-semibold text-white whitespace-nowrap transition hover:brightness-110"
        >
          <Plus className="h-[18px] w-[18px]" strokeWidth={2.4} />
          <span>Новий плейлист</span>
        </motion.button>
      </div>

      {playlists.length === 0 ? (
        <div className="liquid-glass-subtle flex min-h-[44vh] flex-col items-center justify-center rounded-[32px] px-6 py-12 text-center">
          <div className="liquid-glass mb-5 flex h-[84px] w-[84px] items-center justify-center rounded-[26px]">
            <ListMusic className="h-9 w-9 text-white/80" strokeWidth={1.6} />
          </div>
          <h2 className="text-[20px] font-bold text-white">
            Ще немає жодного плейлиста
          </h2>
          <p className="mt-2 max-w-sm text-[14px] leading-relaxed text-white/60">
            Збирайте треки за настроєм, тренуванням або дорогою — усе зберігається прямо на вашому пристрої.
          </p>
          <button
            type="button"
            onClick={onCreatePlaylistClick}
            className="liquid-glass-button mt-6 flex h-[48px] items-center gap-2 rounded-full px-6 text-[14px] font-semibold text-white hover:bg-white/20"
          >
            <Plus className="h-[18px] w-[18px]" />
            <span>Створити плейлист</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {playlists.map((playlist) => (
            <motion.button
              key={playlist.id}
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onSelectPlaylist(playlist.id)}
              className="group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded-[24px]"
            >
              <div className="relative aspect-square w-full overflow-hidden rounded-[22px] transition-transform duration-300 group-hover:scale-[1.02]">
                <PlaylistCover
                  playlist={playlist}
                  tracks={tracks}
                  className="h-full w-full"
                />
              </div>
              <p className="mt-2.5 truncate text-[15px] font-semibold text-white">
                {playlist.name}
              </p>
              <p className="mt-[2px] text-[12px] text-white/55 tabular-nums">
                {pluralizeTracks(playlist.trackIds.length)}
              </p>
            </motion.button>
          ))}
        </div>
      )}
    </div>
  );
}
