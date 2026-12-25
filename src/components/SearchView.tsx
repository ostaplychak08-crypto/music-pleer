import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ListMusic, Search, User, X } from 'lucide-react';
import type { Playlist, Track } from '../types/music';
import { getPresetPalette, pluralizeTracks } from '../lib/audioMetadata';
import { TrackArtwork } from './TrackArtwork';
import { TrackRow } from './TrackRow';

interface SearchViewProps {
  tracks: Track[];
  playlists: Playlist[];
  currentTrackId: string | null;
  isPlaying: boolean;
  onPlayTrack: (trackId: string, contextIds: string[]) => void;
  onToggleFavorite: (trackId: string) => void;
  onOpenTrackMenu: (track: Track) => void;
  onOpenPlaylist: (playlistId: string) => void;
}

type SearchTab = 'all' | 'tracks' | 'artists' | 'playlists';

const TABS: Array<{ id: SearchTab; label: string }> = [
  { id: 'all', label: 'Усе' },
  { id: 'tracks', label: 'Треки' },
  { id: 'artists', label: 'Виконавці' },
  { id: 'playlists', label: 'Плейлисти' },
];

export function SearchView({
  tracks,
  playlists,
  currentTrackId,
  isPlaying,
  onPlayTrack,
  onToggleFavorite,
  onOpenTrackMenu,
  onOpenPlaylist,
}: SearchViewProps) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<SearchTab>('all');

  const normalized = query.trim().toLowerCase();

  const artists = useMemo(() => {
    const map = new Map<string, Track[]>();
    for (const t of tracks) {
      const key = t.artist || 'Невідомий виконавець';
      const arr = map.get(key) || [];
      arr.push(t);
      map.set(key, arr);
    }
    return Array.from(map.entries())
      .map(([name, list]) => ({ name, tracks: list }))
      .sort((a, b) => b.tracks.length - a.tracks.length || a.name.localeCompare(b.name, 'uk'));
  }, [tracks]);

  const matchingTracks = useMemo(() => {
    if (!normalized) return [];
    return tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(normalized) ||
        t.artist.toLowerCase().includes(normalized) ||
        t.album.toLowerCase().includes(normalized)
    );
  }, [tracks, normalized]);

  const matchingArtists = useMemo(() => {
    if (!normalized) return [];
    return artists.filter((a) => a.name.toLowerCase().includes(normalized));
  }, [artists, normalized]);

  const matchingPlaylists = useMemo(() => {
    if (!normalized) return [];
    return playlists.filter(
      (p) =>
        p.name.toLowerCase().includes(normalized) ||
        p.description.toLowerCase().includes(normalized)
    );
  }, [playlists, normalized]);

  const hasResults =
    matchingTracks.length > 0 ||
    matchingArtists.length > 0 ||
    matchingPlaylists.length > 0;

  return (
    <div className="space-y-6 pb-6">
      <h1 className="text-[32px] font-extrabold tracking-tight text-white sm:text-[38px]">
        Пошук
      </h1>

      {/* Liquid Glass Search Input */}
      <div className="liquid-glass-subtle flex h-[52px] items-center gap-3 rounded-2xl px-4 transition-all focus-within:bg-white/[0.12]">
        <Search className="h-[19px] w-[19px] shrink-0 text-white/55" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Пісні, виконавці, альбоми, плейлисти…"
          aria-label="Пошук по фонотеці"
          className="h-full w-full bg-transparent text-[15px] text-white placeholder:text-white/45 focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Очистити пошук"
            className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full text-white/60 transition hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Category tabs when searching */}
      {normalized && (
        <div className="no-scrollbar -mx-1 flex items-center gap-1 overflow-x-auto px-1">
          <div className="liquid-glass-subtle inline-flex items-center gap-1 rounded-full p-1">
            {TABS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`relative h-[34px] rounded-full px-4 text-[13px] font-semibold whitespace-nowrap transition-colors ${
                    active ? 'text-white' : 'text-white/60 hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="searchTabLens"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="liquid-glass-active-lens absolute inset-0 rounded-full"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Empty Search Query — Browse by Artists */}
      {!normalized ? (
        tracks.length === 0 ? (
          <div className="liquid-glass-subtle flex flex-col items-center justify-center rounded-3xl px-6 py-14 text-center">
            <Search className="mb-3 h-9 w-9 text-white/35" strokeWidth={1.6} />
            <p className="text-[16px] font-semibold text-white/85">
              Додайте музику для пошуку
            </p>
            <p className="mt-1 max-w-xs text-[13px] text-white/55">
              Миттєвий пошук працює по назвах треків, виконавцях, альбомах і плейлистах.
            </p>
          </div>
        ) : (
          <section className="space-y-4">
            <h2 className="text-[19px] font-bold tracking-tight text-white">
              Виконавці у фонотеці
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {artists.slice(0, 12).map((artist) => {
                const sample = artist.tracks[0];
                return (
                  <motion.button
                    key={artist.name}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setQuery(artist.name)}
                    className="liquid-glass-subtle flex items-center gap-3 rounded-2xl p-2.5 text-left transition hover:bg-white/[0.12]"
                  >
                    <TrackArtwork
                      src={sample.coverUrl}
                      alt={artist.name}
                      palette={sample.palette}
                      className="h-[46px] w-[46px] rounded-full"
                      iconClassName="h-5 w-5"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-white">
                        {artist.name}
                      </p>
                      <p className="text-[12px] text-white/50 tabular-nums">
                        {pluralizeTracks(artist.tracks.length)}
                      </p>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </section>
        )
      ) : !hasResults ? (
        <div className="liquid-glass-subtle flex flex-col items-center justify-center rounded-3xl px-6 py-12 text-center">
          <p className="text-[16px] font-semibold text-white/90">
            Нічого не знайдено за запитом «{query}»
          </p>
          <p className="mt-1 text-[13px] text-white/50">
            Спробуйте інше слово або перевірте написання.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Matching Tracks */}
          {(tab === 'all' || tab === 'tracks') && matchingTracks.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-[18px] font-bold text-white">Треки</h2>
              <div className="divide-y divide-white/[0.06]">
                {matchingTracks.map((track) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    isCurrent={track.id === currentTrackId}
                    isPlaying={isPlaying}
                    onPlay={() =>
                      onPlayTrack(
                        track.id,
                        matchingTracks.map((t) => t.id)
                      )
                    }
                    onToggleFavorite={() => onToggleFavorite(track.id)}
                    onOpenMenu={() => onOpenTrackMenu(track)}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Matching Artists */}
          {(tab === 'all' || tab === 'artists') && matchingArtists.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-[18px] font-bold text-white">Виконавці</h2>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {matchingArtists.map((artist) => {
                  const sample = artist.tracks[0];
                  return (
                    <button
                      key={artist.name}
                      type="button"
                      onClick={() =>
                        onPlayTrack(
                          sample.id,
                          artist.tracks.map((t) => t.id)
                        )
                      }
                      className="liquid-glass-subtle flex items-center gap-3 rounded-2xl p-3 text-left transition hover:bg-white/[0.12]"
                    >
                      <div className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full bg-white/10">
                        {sample.coverUrl ? (
                          <TrackArtwork
                            src={sample.coverUrl}
                            alt={artist.name}
                            palette={sample.palette}
                            className="h-full w-full rounded-full"
                          />
                        ) : (
                          <User className="h-5 w-5 text-white/70" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-semibold text-white">
                          {artist.name}
                        </p>
                        <p className="text-[12px] text-white/55 tabular-nums">
                          {pluralizeTracks(artist.tracks.length)}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Matching Playlists */}
          {(tab === 'all' || tab === 'playlists') && matchingPlaylists.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-[18px] font-bold text-white">Плейлисти</h2>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {matchingPlaylists.map((playlist) => {
                  const pal = getPresetPalette(playlist.gradientSeed);
                  return (
                    <button
                      key={playlist.id}
                      type="button"
                      onClick={() => onOpenPlaylist(playlist.id)}
                      className="liquid-glass-subtle flex items-center gap-3 rounded-2xl p-3 text-left transition hover:bg-white/[0.12]"
                    >
                      <div
                        className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl"
                        style={{
                          background: `linear-gradient(145deg, ${pal.primary}, ${pal.secondary})`,
                        }}
                      >
                        <ListMusic className="h-5 w-5 text-white/90" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-semibold text-white">
                          {playlist.name}
                        </p>
                        <p className="text-[12px] text-white/55 tabular-nums">
                          {pluralizeTracks(playlist.trackIds.length)}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
