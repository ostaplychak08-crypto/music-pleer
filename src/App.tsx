import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Library,
  ListMusic,
  Loader2,
  Music2,
  Plus,
  Search,
  Upload,
  X,
} from 'lucide-react';
import type { NavTab, Playlist, Track } from './types/music';
import { parseAudioFile, pluralizeTracks } from './lib/audioMetadata';
import {
  deletePlaylist,
  deleteTrackRecord,
  getAllPlaylists,
  getAllTracks,
  savePlaylist,
  saveTrackRecord,
  updateTrackFields,
} from './lib/db';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import { DynamicBackdrop } from './components/DynamicBackdrop';
import { FloatingTabBar } from './components/FloatingTabBar';
import { LibraryView } from './components/LibraryView';
import { LiquidLensDefs } from './components/LiquidLensDefs';
import { MiniPlayer } from './components/MiniPlayer';
import { NowPlayingModal } from './components/NowPlayingModal';
import { PlaylistsView } from './components/PlaylistsView';
import { SearchView } from './components/SearchView';
import {
  AddToPlaylistSheet,
  AddTracksToPlaylistSheet,
  ConfirmDialog,
  PlaylistFormSheet,
  TrackActionSheet,
} from './components/GlassSheets';

const ACCEPTED_EXTENSIONS = /\.(mp3|m4a|wav|flac|ogg|aac|opus|webm|mp4)$/i;

function makeId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('library');
  const [tracks, setTracks] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);

  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{ done: number; total: number } | null>(
    null
  );
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [isNowPlayingOpen, setIsNowPlayingOpen] = useState(false);
  const [menuTrack, setMenuTrack] = useState<Track | null>(null);
  const [playlistPickerTrack, setPlaylistPickerTrack] = useState<Track | null>(null);
  const [playlistFormOpen, setPlaylistFormOpen] = useState(false);
  const [editingPlaylist, setEditingPlaylist] = useState<Playlist | null>(null);
  const [assignTracksPlaylist, setAssignTracksPlaylist] = useState<Playlist | null>(null);
  const [pendingDelete, setPendingDelete] = useState<
    | { type: 'track'; track: Track }
    | { type: 'playlist'; playlist: Playlist }
    | null
  >(null);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const handleTrackPlayed = useCallback((trackId: string) => {
    const now = Date.now();
    setTracks((prev) =>
      prev.map((t) =>
        t.id === trackId
          ? { ...t, lastPlayedAt: now, playCount: (t.playCount || 0) + 1 }
          : t
      )
    );
  }, []);

  const player = useAudioPlayer(tracks, handleTrackPlayed);

  // Load saved library & playlists from IndexedDB on mount
  useEffect(() => {
    let cancelled = false;
    Promise.all([getAllTracks(), getAllPlaylists()])
      .then(([loadedTracks, loadedPlaylists]) => {
        if (cancelled) return;
        setTracks(loadedTracks);
        setPlaylists(loadedPlaylists);
      })
      .finally(() => {
        if (!cancelled) setIsReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Revoke object URLs cleanly on unmount
  const tracksRef = useRef<Track[]>(tracks);
  useEffect(() => {
    tracksRef.current = tracks;
  }, [tracks]);
  useEffect(() => {
    return () => {
      for (const t of tracksRef.current) {
        if (t.coverUrl) URL.revokeObjectURL(t.coverUrl);
      }
    };
  }, []);

  // Desktop keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space' && player.currentTrack) {
        e.preventDefault();
        player.togglePlay();
      } else if (e.code === 'ArrowRight' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        player.nextTrack();
      } else if (e.code === 'ArrowLeft' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        player.prevTrack();
      } else if (e.code === 'Escape' && isNowPlayingOpen) {
        setIsNowPlayingOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [player, isNowPlayingOpen]);

  // Surface audio playback errors via toast
  useEffect(() => {
    if (player.error) {
      showToast(player.error);
      player.clearError();
    }
  }, [player.error, player.clearError, showToast]);

  const handleImportFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter(
        (file) => file.type.startsWith('audio/') || ACCEPTED_EXTENSIONS.test(file.name)
      );

      if (files.length === 0) {
        showToast('Оберіть аудіофайли форматів MP3, M4A, WAV, FLAC або OGG.');
        return;
      }

      setIsImporting(true);
      setImportProgress({ done: 0, total: files.length });

      const addedTracks: Track[] = [];
      let failed = 0;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        try {
          const meta = await parseAudioFile(file);
          const record = {
            id: makeId(),
            title: meta.title,
            artist: meta.artist,
            album: meta.album,
            year: meta.year,
            genre: meta.genre,
            duration: meta.duration,
            fileName: file.name,
            fileSize: file.size,
            mimeType: file.type || 'audio/mpeg',
            addedAt: Date.now() + i,
            playCount: 0,
            isFavorite: false,
            hasCover: Boolean(meta.coverBlob),
            palette: meta.palette,
            audioBlob: file,
            coverBlob: meta.coverBlob,
          };
          const saved = await saveTrackRecord(record);
          addedTracks.push(saved);
        } catch {
          failed += 1;
        }
        setImportProgress({ done: i + 1, total: files.length });
      }

      if (addedTracks.length > 0) {
        setTracks((prev) => [...addedTracks.reverse(), ...prev]);
        showToast(`Додано ${pluralizeTracks(addedTracks.length)}`);
      } else if (failed > 0) {
        showToast('Не вдалося імпортувати вибрані файли.');
      }

      setIsImporting(false);
      setImportProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    [showToast]
  );

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  const handleToggleFavorite = useCallback((trackId: string) => {
    setTracks((prev) =>
      prev.map((t) => {
        if (t.id !== trackId) return t;
        const nextVal = !t.isFavorite;
        updateTrackFields(trackId, { isFavorite: nextVal }).catch(() => {});
        return { ...t, isFavorite: nextVal };
      })
    );
  }, []);

  const handleShuffleContext = useCallback(
    async (contextIds: string[]) => {
      if (contextIds.length === 0) return;
      const pick = contextIds[Math.floor(Math.random() * contextIds.length)];
      await player.playTrack(pick, contextIds, true);
    },
    [player]
  );

  const handleCreateOrRenamePlaylist = useCallback(
    async (name: string, description: string) => {
      if (editingPlaylist) {
        const updated: Playlist = {
          ...editingPlaylist,
          name,
          description,
          updatedAt: Date.now(),
        };
        await savePlaylist(updated);
        setPlaylists((prev) =>
          prev.map((p) => (p.id === updated.id ? updated : p))
        );
        showToast('Плейлист оновлено');
      } else {
        const created: Playlist = {
          id: makeId(),
          name,
          description,
          trackIds: [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
          gradientSeed: Math.floor(Math.random() * 10000),
        };
        await savePlaylist(created);
        setPlaylists((prev) => [created, ...prev]);
        setSelectedPlaylistId(created.id);
        setActiveTab('playlists');
        showToast('Плейлист створено');
      }
      setEditingPlaylist(null);
    },
    [editingPlaylist, showToast]
  );

  const handleQuickCreatePlaylist = useCallback(
    async (name: string, initialTrackId: string) => {
      const created: Playlist = {
        id: makeId(),
        name,
        description: '',
        trackIds: [initialTrackId],
        createdAt: Date.now(),
        updatedAt: Date.now(),
        gradientSeed: Math.floor(Math.random() * 10000),
      };
      await savePlaylist(created);
      setPlaylists((prev) => [created, ...prev]);
      showToast(`Додано у «${name}»`);
    },
    [showToast]
  );

  const handleToggleTrackInPlaylist = useCallback(
    async (playlistId: string, trackId: string) => {
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) return;
      const exists = target.trackIds.includes(trackId);
      const updated: Playlist = {
        ...target,
        trackIds: exists
          ? target.trackIds.filter((id) => id !== trackId)
          : [...target.trackIds, trackId],
        updatedAt: Date.now(),
      };
      await savePlaylist(updated);
      setPlaylists((prev) =>
        prev.map((p) => (p.id === playlistId ? updated : p))
      );
      showToast(
        exists ? `Видалено з «${target.name}»` : `Додано у «${target.name}»`
      );
    },
    [playlists, showToast]
  );

  const handleSavePlaylistTracks = useCallback(
    async (playlistId: string, trackIds: string[]) => {
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) return;
      const updated: Playlist = {
        ...target,
        trackIds,
        updatedAt: Date.now(),
      };
      await savePlaylist(updated);
      setPlaylists((prev) =>
        prev.map((p) => (p.id === playlistId ? updated : p))
      );
      showToast('Склад плейлиста оновлено');
    },
    [playlists, showToast]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!pendingDelete) return;
    if (pendingDelete.type === 'track') {
      const { track } = pendingDelete;
      await deleteTrackRecord(track.id);
      if (track.coverUrl) URL.revokeObjectURL(track.coverUrl);
      player.syncDeletedTrack(track.id);
      setTracks((prev) => prev.filter((t) => t.id !== track.id));
      setPlaylists((prev) =>
        prev.map((pl) => ({
          ...pl,
          trackIds: pl.trackIds.filter((id) => id !== track.id),
        }))
      );
      showToast('Трек видалено');
    } else {
      const { playlist } = pendingDelete;
      await deletePlaylist(playlist.id);
      setPlaylists((prev) => prev.filter((p) => p.id !== playlist.id));
      if (selectedPlaylistId === playlist.id) {
        setSelectedPlaylistId(null);
      }
      showToast('Плейлист видалено');
    }
  }, [pendingDelete, player, selectedPlaylistId, showToast]);

  // Drag-and-drop handlers for importing audio files
  const dragCounterRef = useRef(0);
  const onDragEnter = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    dragCounterRef.current += 1;
    setIsDraggingFiles(true);
  };
  const onDragOver = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
  };
  const onDragLeave = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    dragCounterRef.current -= 1;
    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0;
      setIsDraggingFiles(false);
    }
  };
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounterRef.current = 0;
    setIsDraggingFiles(false);
    if (e.dataTransfer.files?.length) {
      handleImportFiles(e.dataTransfer.files);
    }
  };

  return (
    <div
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className="relative flex h-full min-h-[100dvh] w-full overflow-hidden bg-[#090a0f] text-white"
    >
      {/* Optical SDF Edge-Refraction SVG Filters */}
      <LiquidLensDefs />

      {/* Hidden Multi-File Audio Picker */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.m4a,.wav,.flac,.ogg,.aac,.opus"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) handleImportFiles(e.target.files);
        }}
      />

      {/* Dynamic Ambient Color Mesh Backdrop */}
      <DynamicBackdrop
        palette={player.currentTrack?.palette}
        intensity="ambient"
        className="fixed inset-0 z-0"
      />

      {/* Desktop Translucent Liquid Glass Sidebar */}
      <aside className="relative z-20 hidden w-[264px] shrink-0 flex-col p-4 lg:flex">
        <div className="liquid-glass flex h-full flex-col rounded-[28px] p-4">
          <div className="mb-6 flex items-center gap-2.5 px-2 pt-1">
            <div className="liquid-glass-accent flex h-[34px] w-[34px] items-center justify-center rounded-[10px]">
              <Music2 className="h-[19px] w-[19px] text-white" strokeWidth={2.2} />
            </div>
            <span className="text-[19px] font-extrabold tracking-tight text-white">
              Музика
            </span>
          </div>

          <nav aria-label="Бічна навігація" className="space-y-1">
            {(
              [
                { id: 'library', label: 'Бібліотека', icon: Library },
                { id: 'playlists', label: 'Плейлисти', icon: ListMusic },
                { id: 'search', label: 'Пошук', icon: Search },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    if (id !== 'playlists') setSelectedPlaylistId(null);
                  }}
                  className={`flex h-[44px] w-full items-center gap-3 rounded-2xl px-3 text-[14px] font-semibold transition ${
                    active
                      ? 'bg-white/[0.16] text-[#ff4566] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]'
                      : 'text-white/72 hover:bg-white/[0.07] hover:text-white'
                  }`}
                >
                  <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.2 : 1.9} />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Sidebar Playlist Shortcuts */}
          <div className="mt-7 flex min-h-0 flex-1 flex-col">
            <div className="mb-2 flex items-center justify-between px-3">
              <span className="text-[12px] font-semibold text-white/45">
                Ваші плейлисти
              </span>
              <button
                type="button"
                onClick={() => {
                  setEditingPlaylist(null);
                  setPlaylistFormOpen(true);
                }}
                aria-label="Створити плейлист"
                className="flex h-[26px] w-[26px] items-center justify-center rounded-full text-white/55 transition hover:bg-white/15 hover:text-white"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <div className="glass-scroll min-h-0 flex-1 space-y-0.5 overflow-y-auto pr-1">
              {playlists.length === 0 ? (
                <p className="px-3 py-2 text-[12px] text-white/40">
                  Поки немає плейлистів
                </p>
              ) : (
                playlists.map((pl) => {
                  const active =
                    activeTab === 'playlists' && selectedPlaylistId === pl.id;
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => {
                        setActiveTab('playlists');
                        setSelectedPlaylistId(pl.id);
                      }}
                      className={`flex h-[38px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-[13px] font-medium transition ${
                        active
                          ? 'bg-white/12 text-white'
                          : 'text-white/65 hover:bg-white/[0.06] hover:text-white'
                      }`}
                    >
                      <ListMusic className="h-4 w-4 shrink-0 text-white/45" />
                      <span className="truncate">{pl.name}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={openFilePicker}
            disabled={isImporting}
            className="liquid-glass-button mt-4 flex h-[46px] w-full items-center justify-center gap-2 rounded-2xl text-[14px] font-semibold text-white transition hover:bg-white/20 disabled:opacity-60"
          >
            <Upload className="h-[17px] w-[17px]" />
            <span>{isImporting ? 'Додаємо…' : 'Додати музику'}</span>
          </button>
        </div>
      </aside>

      {/* Main Scrollable Content Area */}
      <main
        className={`glass-scroll relative z-10 h-full min-w-0 flex-1 overflow-y-auto px-4 pt-safe sm:px-6 lg:px-10 lg:pt-8 ${
          player.currentTrack ? 'pb-[172px] lg:pb-[118px]' : 'pb-[104px] lg:pb-10'
        }`}
      >
        <div className="mx-auto w-full max-w-[1040px] pt-3 lg:pt-0">
          {!isReady ? (
            <div className="flex min-h-[60vh] items-center justify-center">
              <Loader2 className="h-7 w-7 animate-spin text-white/50" />
            </div>
          ) : (
            <AnimatePresence mode="wait" initial={false}>
              {activeTab === 'library' && (
                <motion.div
                  key="tab-library"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <LibraryView
                    tracks={tracks}
                    currentTrackId={player.currentTrack?.id ?? null}
                    isPlaying={player.isPlaying}
                    isImporting={isImporting}
                    onImportClick={openFilePicker}
                    onPlayTrack={(id, ctx) => player.playTrack(id, ctx)}
                    onShuffleAll={handleShuffleContext}
                    onToggleFavorite={handleToggleFavorite}
                    onOpenTrackMenu={setMenuTrack}
                  />
                </motion.div>
              )}

              {activeTab === 'playlists' && (
                <motion.div
                  key="tab-playlists"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <PlaylistsView
                    playlists={playlists}
                    tracks={tracks}
                    selectedPlaylistId={selectedPlaylistId}
                    currentTrackId={player.currentTrack?.id ?? null}
                    isPlaying={player.isPlaying}
                    onSelectPlaylist={setSelectedPlaylistId}
                    onCreatePlaylistClick={() => {
                      setEditingPlaylist(null);
                      setPlaylistFormOpen(true);
                    }}
                    onRenamePlaylist={(pl) => {
                      setEditingPlaylist(pl);
                      setPlaylistFormOpen(true);
                    }}
                    onDeletePlaylist={(pl) =>
                      setPendingDelete({ type: 'playlist', playlist: pl })
                    }
                    onAddTracksClick={setAssignTracksPlaylist}
                    onRemoveTrackFromPlaylist={handleToggleTrackInPlaylist}
                    onPlayTrack={(id, ctx) => player.playTrack(id, ctx)}
                    onShufflePlaylist={handleShuffleContext}
                    onToggleFavorite={handleToggleFavorite}
                    onOpenTrackMenu={setMenuTrack}
                  />
                </motion.div>
              )}

              {activeTab === 'search' && (
                <motion.div
                  key="tab-search"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  <SearchView
                    tracks={tracks}
                    playlists={playlists}
                    currentTrackId={player.currentTrack?.id ?? null}
                    isPlaying={player.isPlaying}
                    onPlayTrack={(id, ctx) => player.playTrack(id, ctx)}
                    onToggleFavorite={handleToggleFavorite}
                    onOpenTrackMenu={setMenuTrack}
                    onOpenPlaylist={(plId) => {
                      setSelectedPlaylistId(plId);
                      setActiveTab('playlists');
                    }}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>
      </main>

      {/* Bottom Floating Liquid Glass Mini-Player + Tab Bar (Mobile) */}
      <div className="pb-safe pointer-events-none fixed right-0 bottom-0 left-0 z-30 flex flex-col gap-2.5 px-3.5 lg:left-[264px] lg:items-center lg:px-10 lg:pb-5">
        <AnimatePresence>
          {player.currentTrack && (
            <div className="pointer-events-auto mx-auto w-full max-w-[440px] lg:max-w-[640px]">
              <MiniPlayer
                track={player.currentTrack}
                isPlaying={player.isPlaying}
                isLoading={player.isLoadingTrack}
                currentTime={player.currentTime}
                duration={player.duration}
                onExpand={() => setIsNowPlayingOpen(true)}
                onTogglePlay={() => player.togglePlay()}
                onNext={() => player.nextTrack()}
              />
            </div>
          )}
        </AnimatePresence>

        <div className="pointer-events-auto lg:hidden">
          <FloatingTabBar
            activeTab={activeTab}
            onChangeTab={(tab) => {
              setActiveTab(tab);
              if (tab !== 'playlists') setSelectedPlaylistId(null);
            }}
          />
        </div>
      </div>

      {/* Drag & Drop File Overlay */}
      <AnimatePresence>
        {isDraggingFiles && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/65 p-6"
          >
            <div className="liquid-glass flex max-w-md flex-col items-center rounded-[36px] px-10 py-12 text-center">
              <Upload className="mb-4 h-12 w-12 text-[#ff4566]" strokeWidth={1.8} />
              <p className="text-[22px] font-bold text-white">
                Відпустіть файли, щоб додати музику
              </p>
              <p className="mt-2 text-[14px] text-white/60">
                MP3 · M4A · WAV · FLAC · OGG
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Import Progress / Feedback Toast */}
      <AnimatePresence>
        {(importProgress || toast) && (
          <motion.div
            initial={{ y: -24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -24, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            className="pt-safe pointer-events-none fixed top-3 right-0 left-0 z-[90] flex justify-center px-4"
          >
            <div className="liquid-glass-capsule pointer-events-auto flex items-center gap-3 rounded-full px-5 py-2.5 text-[13px] font-semibold text-white">
              {importProgress ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-[#ff4566]" />
                  <span className="tabular-nums">
                    Імпорт треків… {importProgress.done}/{importProgress.total}
                  </span>
                </>
              ) : (
                <>
                  <span>{toast}</span>
                  <button
                    type="button"
                    onClick={() => setToast(null)}
                    aria-label="Закрити повідомлення"
                    className="ml-1 text-white/55 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-Screen «Зараз грає» Overlay */}
      <NowPlayingModal
        isOpen={isNowPlayingOpen}
        track={player.currentTrack}
        tracks={tracks}
        queueIds={player.queueIds}
        queueIndex={player.queueIndex}
        isPlaying={player.isPlaying}
        isLoading={player.isLoadingTrack}
        currentTime={player.currentTime}
        duration={player.duration}
        volume={player.volume}
        shuffle={player.shuffle}
        repeat={player.repeat}
        onClose={() => setIsNowPlayingOpen(false)}
        onTogglePlay={() => player.togglePlay()}
        onNext={() => player.nextTrack()}
        onPrev={() => player.prevTrack()}
        onSeek={player.seek}
        onVolumeChange={player.setVolume}
        onToggleShuffle={player.toggleShuffle}
        onCycleRepeat={player.cycleRepeat}
        onToggleFavorite={handleToggleFavorite}
        onOpenTrackMenu={setMenuTrack}
        onPlayQueueAt={player.playQueueAt}
        onRemoveFromQueue={player.removeFromQueue}
        onReorderUpcoming={player.reorderUpcoming}
        onClearUpcoming={player.clearUpcoming}
      />

      {/* Action Sheets & Modals */}
      <TrackActionSheet
        track={menuTrack}
        onClose={() => setMenuTrack(null)}
        onPlayNext={(id) => {
          player.playNext(id);
          showToast('Трек пролунає наступним');
        }}
        onAddToQueue={(id) => {
          player.addToQueue(id);
          showToast('Додано в чергу');
        }}
        onAddToPlaylist={setPlaylistPickerTrack}
        onToggleFavorite={handleToggleFavorite}
        onDelete={(track) => setPendingDelete({ type: 'track', track })}
      />

      <AddToPlaylistSheet
        track={playlistPickerTrack}
        playlists={playlists}
        onClose={() => setPlaylistPickerTrack(null)}
        onToggleTrackInPlaylist={handleToggleTrackInPlaylist}
        onQuickCreatePlaylist={handleQuickCreatePlaylist}
      />

      <PlaylistFormSheet
        isOpen={playlistFormOpen}
        editingPlaylist={editingPlaylist}
        onClose={() => {
          setPlaylistFormOpen(false);
          setEditingPlaylist(null);
        }}
        onSubmit={handleCreateOrRenamePlaylist}
      />

      <AddTracksToPlaylistSheet
        playlist={assignTracksPlaylist}
        tracks={tracks}
        onClose={() => setAssignTracksPlaylist(null)}
        onSaveTracks={handleSavePlaylistTracks}
      />

      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        title={
          pendingDelete?.type === 'playlist'
            ? 'Видалити плейлист?'
            : 'Видалити трек?'
        }
        message={
          pendingDelete?.type === 'playlist'
            ? `Плейлист «${pendingDelete.playlist.name}» буде видалено. Самі пісні залишаться у вашій фонотеці.`
            : pendingDelete
              ? `Трек «${pendingDelete.track.title}» буде видалено з локальної памʼяті браузера.`
              : ''
        }
        confirmLabel="Видалити"
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
