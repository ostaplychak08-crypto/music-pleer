import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Heart,
  ListEnd,
  ListMusic,
  ListPlus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { Playlist, Track } from '../types/music';
import { getPresetPalette, pluralizeTracks } from '../lib/audioMetadata';
import { TrackArtwork } from './TrackArtwork';

function SheetBackdrop({
  isOpen,
  onClose,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/55"
          />
          <motion.div
            initial={{ y: 48, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className="liquid-glass-sheet pb-safe relative z-10 w-full max-w-[440px] overflow-hidden rounded-t-[30px] p-5 sm:rounded-[30px] sm:pb-5"
          >
            <div className="mx-auto mb-3 h-[4px] w-[38px] rounded-full bg-white/25 sm:hidden" />
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* 1. Track Context Action Sheet */
export function TrackActionSheet({
  track,
  onClose,
  onPlayNext,
  onAddToQueue,
  onAddToPlaylist,
  onToggleFavorite,
  onDelete,
}: {
  track: Track | null;
  onClose: () => void;
  onPlayNext: (trackId: string) => void;
  onAddToQueue: (trackId: string) => void;
  onAddToPlaylist: (track: Track) => void;
  onToggleFavorite: (trackId: string) => void;
  onDelete: (track: Track) => void;
}) {
  return (
    <SheetBackdrop isOpen={Boolean(track)} onClose={onClose}>
      {track && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 pb-2 border-b border-white/[0.08]">
            <TrackArtwork
              src={track.coverUrl}
              alt={track.title}
              palette={track.palette}
              className="h-[52px] w-[52px] rounded-[13px]"
              iconClassName="h-5 w-5"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[16px] font-bold text-white">{track.title}</p>
              <p className="truncate text-[13px] text-white/60">
                {track.artist}
                {track.album && track.album !== 'Локальна фонотека'
                  ? ` · ${track.album}`
                  : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрити"
              className="flex h-[36px] w-[36px] items-center justify-center rounded-full bg-white/10 text-white/75 hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                onPlayNext(track.id);
                onClose();
              }}
              className="flex h-[48px] w-full items-center gap-3.5 rounded-2xl px-3 text-[15px] font-medium text-white transition hover:bg-white/10"
            >
              <ListPlus className="h-5 w-5 text-white/75" />
              <span>Грати далі</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onAddToQueue(track.id);
                onClose();
              }}
              className="flex h-[48px] w-full items-center gap-3.5 rounded-2xl px-3 text-[15px] font-medium text-white transition hover:bg-white/10"
            >
              <ListEnd className="h-5 w-5 text-white/75" />
              <span>Додати в кінець черги</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const current = track;
                onClose();
                onAddToPlaylist(current);
              }}
              className="flex h-[48px] w-full items-center gap-3.5 rounded-2xl px-3 text-[15px] font-medium text-white transition hover:bg-white/10"
            >
              <ListMusic className="h-5 w-5 text-white/75" />
              <span>Додати в плейлист</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onToggleFavorite(track.id);
                onClose();
              }}
              className="flex h-[48px] w-full items-center gap-3.5 rounded-2xl px-3 text-[15px] font-medium text-white transition hover:bg-white/10"
            >
              <Heart
                className={`h-5 w-5 ${
                  track.isFavorite ? 'fill-[#ff3b5c] text-[#ff3b5c]' : 'text-white/75'
                }`}
              />
              <span>
                {track.isFavorite ? 'Прибрати з улюблених' : 'Додати в улюблені'}
              </span>
            </button>

            <div className="my-1.5 h-[1px] bg-white/[0.08]" />

            <button
              type="button"
              onClick={() => {
                const current = track;
                onClose();
                onDelete(current);
              }}
              className="flex h-[48px] w-full items-center gap-3.5 rounded-2xl px-3 text-[15px] font-medium text-[#ff5c74] transition hover:bg-[#fa2d48]/15"
            >
              <Trash2 className="h-5 w-5" />
              <span>Видалити з фонотеки</span>
            </button>
          </div>
        </div>
      )}
    </SheetBackdrop>
  );
}

/* 2. Create / Rename Playlist Sheet */
export function PlaylistFormSheet({
  isOpen,
  editingPlaylist,
  onClose,
  onSubmit,
}: {
  isOpen: boolean;
  editingPlaylist: Playlist | null;
  onClose: () => void;
  onSubmit: (name: string, description: string) => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName(editingPlaylist?.name ?? '');
      setDescription(editingPlaylist?.description ?? '');
    }
  }, [isOpen, editingPlaylist]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSubmit(trimmed, description.trim());
    onClose();
  };

  return (
    <SheetBackdrop isOpen={isOpen} onClose={onClose}>
      <form onSubmit={handleSave} className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-[19px] font-bold text-white">
            {editingPlaylist ? 'Змінити плейлист' : 'Новий плейлист'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="flex h-[36px] w-[36px] items-center justify-center rounded-full bg-white/10 text-white/75 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label
              htmlFor="playlist-name"
              className="mb-1.5 block text-[12px] font-semibold text-white/60"
            >
              Назва
            </label>
            <input
              id="playlist-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Наприклад: Вечірній драйв"
              maxLength={60}
              className="liquid-glass-subtle h-[48px] w-full rounded-2xl px-4 text-[15px] text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-white/35"
            />
          </div>

          <div>
            <label
              htmlFor="playlist-desc"
              className="mb-1.5 block text-[12px] font-semibold text-white/60"
            >
              Опис (необовʼязково)
            </label>
            <input
              id="playlist-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Короткий опис добірки"
              maxLength={120}
              className="liquid-glass-subtle h-[48px] w-full rounded-2xl px-4 text-[15px] text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-white/35"
            />
          </div>
        </div>

        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="liquid-glass-subtle h-[48px] flex-1 rounded-2xl text-[14px] font-semibold text-white/80 hover:bg-white/15"
          >
            Скасувати
          </button>
          <button
            type="submit"
            disabled={!name.trim()}
            className="liquid-glass-accent h-[48px] flex-1 rounded-2xl text-[14px] font-semibold text-white transition hover:brightness-110 disabled:opacity-45"
          >
            {editingPlaylist ? 'Зберегти' : 'Створити'}
          </button>
        </div>
      </form>
    </SheetBackdrop>
  );
}

/* 3. Add Single Track to Playlist Picker */
export function AddToPlaylistSheet({
  track,
  playlists,
  onClose,
  onToggleTrackInPlaylist,
  onQuickCreatePlaylist,
}: {
  track: Track | null;
  playlists: Playlist[];
  onClose: () => void;
  onToggleTrackInPlaylist: (playlistId: string, trackId: string) => void;
  onQuickCreatePlaylist: (name: string, initialTrackId: string) => void;
}) {
  const [newName, setNewName] = useState('');

  useEffect(() => {
    if (track) setNewName('');
  }, [track]);

  return (
    <SheetBackdrop isOpen={Boolean(track)} onClose={onClose}>
      {track && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="min-w-0 pr-2">
              <h3 className="text-[19px] font-bold text-white">Додати в плейлист</h3>
              <p className="truncate text-[13px] text-white/55">{track.title}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрити"
              className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full bg-white/10 text-white/75 hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const trimmed = newName.trim();
              if (!trimmed) return;
              onQuickCreatePlaylist(trimmed, track.id);
              setNewName('');
              onClose();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Створити новий плейлист…"
              className="liquid-glass-subtle h-[44px] flex-1 rounded-2xl px-3.5 text-[14px] text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-white/30"
            />
            <button
              type="submit"
              disabled={!newName.trim()}
              aria-label="Створити і додати"
              className="liquid-glass-accent flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-2xl text-white disabled:opacity-40"
            >
              <Plus className="h-5 w-5" />
            </button>
          </form>

          <div className="glass-scroll max-h-[45vh] space-y-1.5 overflow-y-auto pr-1">
            {playlists.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-white/50">
                Поки немає жодного плейлиста. Створіть перший вище.
              </p>
            ) : (
              playlists.map((pl) => {
                const pal = getPresetPalette(pl.gradientSeed);
                const included = pl.trackIds.includes(track.id);
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => onToggleTrackInPlaylist(pl.id, track.id)}
                    className={`flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition ${
                      included ? 'bg-white/14' : 'hover:bg-white/[0.08]'
                    }`}
                  >
                    <div
                      className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl"
                      style={{
                        background: `linear-gradient(145deg, ${pal.primary}, ${pal.secondary})`,
                      }}
                    >
                      <ListMusic className="h-5 w-5 text-white/90" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold text-white">
                        {pl.name}
                      </p>
                      <p className="text-[12px] text-white/55 tabular-nums">
                        {pluralizeTracks(pl.trackIds.length)}
                      </p>
                    </div>
                    <div
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition ${
                        included
                          ? 'border-[#ff3b5c] bg-[#ff3b5c] text-white'
                          : 'border-white/30'
                      }`}
                    >
                      {included && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </SheetBackdrop>
  );
}

/* 4. Multi-Select Tracks Into Playlist */
export function AddTracksToPlaylistSheet({
  playlist,
  tracks,
  onClose,
  onSaveTracks,
}: {
  playlist: Playlist | null;
  tracks: Track[];
  onClose: () => void;
  onSaveTracks: (playlistId: string, trackIds: string[]) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    if (playlist) setSelected(playlist.trackIds);
  }, [playlist]);

  const toggle = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <SheetBackdrop isOpen={Boolean(playlist)} onClose={onClose}>
      {playlist && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="min-w-0 pr-2">
              <h3 className="text-[19px] font-bold text-white">Оберіть треки</h3>
              <p className="truncate text-[13px] text-white/55">{playlist.name}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрити"
              className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full bg-white/10 text-white/75 hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="glass-scroll max-h-[50vh] space-y-1.5 overflow-y-auto pr-1">
            {tracks.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-white/50">
                Фонотека порожня. Спочатку імпортуйте файли.
              </p>
            ) : (
              tracks.map((track) => {
                const active = selected.includes(track.id);
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => toggle(track.id)}
                    className={`flex w-full items-center gap-3 rounded-2xl p-2 text-left transition ${
                      active ? 'bg-white/14' : 'hover:bg-white/[0.07]'
                    }`}
                  >
                    <TrackArtwork
                      src={track.coverUrl}
                      alt={track.title}
                      palette={track.palette}
                      className="h-[44px] w-[44px] rounded-[11px]"
                      iconClassName="h-4 w-4"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-white">
                        {track.title}
                      </p>
                      <p className="truncate text-[12px] text-white/55">
                        {track.artist}
                      </p>
                    </div>
                    <div
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition ${
                        active
                          ? 'border-[#ff3b5c] bg-[#ff3b5c] text-white'
                          : 'border-white/30'
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="liquid-glass-subtle h-[48px] flex-1 rounded-2xl text-[14px] font-semibold text-white/80 hover:bg-white/15"
            >
              Скасувати
            </button>
            <button
              type="button"
              onClick={() => {
                onSaveTracks(playlist.id, selected);
                onClose();
              }}
              className="liquid-glass-accent h-[48px] flex-1 rounded-2xl text-[14px] font-semibold text-white hover:brightness-110"
            >
              Зберегти ({selected.length})
            </button>
          </div>
        </div>
      )}
    </SheetBackdrop>
  );
}

/* 5. Clean Confirm Dialog */
export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = 'Видалити',
  onCancel,
  onConfirm,
}: {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <SheetBackdrop isOpen={isOpen} onClose={onCancel}>
      <div className="space-y-4">
        <div>
          <h3 className="text-[19px] font-bold text-white">{title}</h3>
          <p className="mt-1.5 text-[14px] leading-relaxed text-white/65">{message}</p>
        </div>
        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="liquid-glass-subtle h-[48px] flex-1 rounded-2xl text-[14px] font-semibold text-white/85 hover:bg-white/15"
          >
            Скасувати
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onCancel();
            }}
            className="liquid-glass-accent h-[48px] flex-1 rounded-2xl text-[14px] font-semibold text-white hover:brightness-110"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </SheetBackdrop>
  );
}
