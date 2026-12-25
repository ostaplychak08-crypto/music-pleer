import { Reorder } from 'framer-motion';
import {
  ChevronDown,
  ChevronUp,
  GripVertical,
  Repeat,
  Repeat1,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import type { RepeatMode, Track } from '../types/music';
import { formatTime } from '../lib/audioMetadata';
import { TrackArtwork } from './TrackArtwork';

interface UpNextQueueProps {
  queueIds: string[];
  queueIndex: number;
  tracks: Track[];
  shuffle: boolean;
  repeat: RepeatMode;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onPlayQueueAt: (index: number) => void;
  onRemoveFromQueue: (index: number) => void;
  onReorderUpcoming: (newUpcomingIds: string[]) => void;
  onClearUpcoming: () => void;
}

export function UpNextQueue({
  queueIds,
  queueIndex,
  tracks,
  shuffle,
  repeat,
  onToggleShuffle,
  onCycleRepeat,
  onPlayQueueAt,
  onRemoveFromQueue,
  onReorderUpcoming,
  onClearUpcoming,
}: UpNextQueueProps) {
  const upcomingEntries = queueIds
    .slice(queueIndex + 1)
    .map((id, offset) => ({
      token: `${offset}::${id}`,
      id,
      queuePos: queueIndex + 1 + offset,
      track: tracks.find((t) => t.id === id),
    }))
    .filter((entry): entry is typeof entry & { track: Track } => Boolean(entry.track));

  const upcomingTokens = upcomingEntries.map((e) => e.token);

  const handleReorderTokens = (newTokens: string[]) => {
    const newIds = newTokens.map((tok) => tok.slice(tok.indexOf('::') + 2));
    onReorderUpcoming(newIds);
  };

  const handleMove = (offset: number, delta: number) => {
    const target = offset + delta;
    if (target < 0 || target >= upcomingEntries.length) return;
    const copy = upcomingEntries.map((e) => e.id);
    [copy[offset], copy[target]] = [copy[target], copy[offset]];
    onReorderUpcoming(copy);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Queue Header Controls */}
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-[16px] font-bold text-white">Далі в черзі</h3>
          <p className="text-[12px] text-white/55 tabular-nums">
            {upcomingEntries.length === 0
              ? 'Черга порожня'
              : `${upcomingEntries.length} ${
                  upcomingEntries.length === 1
                    ? 'трек'
                    : upcomingEntries.length < 5
                      ? 'треки'
                      : 'треків'
                } попереду`}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label="Перемішування"
            aria-pressed={shuffle}
            className={`flex h-[38px] w-[38px] items-center justify-center rounded-xl transition ${
              shuffle
                ? 'bg-white text-[#0c0c14] shadow-md'
                : 'liquid-glass-subtle text-white/70 hover:text-white'
            }`}
          >
            <Shuffle className="h-[17px] w-[17px]" />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label="Режим повтору"
            className={`flex h-[38px] w-[38px] items-center justify-center rounded-xl transition ${
              repeat !== 'off'
                ? 'bg-white text-[#0c0c14] shadow-md'
                : 'liquid-glass-subtle text-white/70 hover:text-white'
            }`}
          >
            {repeat === 'one' ? (
              <Repeat1 className="h-[17px] w-[17px]" />
            ) : (
              <Repeat className="h-[17px] w-[17px]" />
            )}
          </button>

          {upcomingEntries.length > 0 && (
            <button
              type="button"
              onClick={onClearUpcoming}
              aria-label="Очистити чергу"
              className="flex h-[38px] items-center gap-1 rounded-xl px-2.5 text-[12px] font-semibold text-white/60 transition hover:bg-white/10 hover:text-white"
            >
              <Trash2 className="h-[14px] w-[14px]" />
              <span className="hidden sm:inline">Очистити</span>
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Reorderable Queue */}
      <div className="glass-scroll min-h-0 flex-1 overflow-y-auto pr-1">
        {upcomingEntries.length === 0 ? (
          <div className="liquid-glass-subtle flex h-full min-h-[160px] flex-col items-center justify-center rounded-3xl px-6 py-8 text-center">
            <p className="text-[14px] font-semibold text-white/75">
              Немає наступних треків
            </p>
            <p className="mt-1 text-[12px] text-white/50">
              Додайте пісні через меню «…» біля будь-якого треку в бібліотеці.
            </p>
          </div>
        ) : (
          <Reorder.Group
            axis="y"
            values={upcomingTokens}
            onReorder={handleReorderTokens}
            className="space-y-1.5"
          >
            {upcomingEntries.map((entry, idx) => (
              <Reorder.Item
                key={entry.token}
                value={entry.token}
                whileDrag={{ scale: 1.02, zIndex: 20 }}
                className="flex items-center gap-2 rounded-2xl bg-white/[0.08] p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
              >
                <div
                  aria-label="Перетягнути"
                  className="flex h-[36px] w-[24px] shrink-0 cursor-grab items-center justify-center text-white/35 active:cursor-grabbing"
                >
                  <GripVertical className="h-4 w-4" />
                </div>

                <button
                  type="button"
                  onClick={() => onPlayQueueAt(entry.queuePos)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <TrackArtwork
                    src={entry.track.coverUrl}
                    alt={entry.track.title}
                    palette={entry.track.palette}
                    className="h-[42px] w-[42px] rounded-[10px]"
                    iconClassName="h-4 w-4"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold text-white">
                      {entry.track.title}
                    </p>
                    <p className="truncate text-[12px] text-white/55">
                      {entry.track.artist}
                    </p>
                  </div>
                  <span className="hidden shrink-0 text-[12px] text-white/45 tabular-nums sm:inline">
                    {formatTime(entry.track.duration)}
                  </span>
                </button>

                <div className="flex shrink-0 items-center">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMove(idx, -1)}
                    aria-label="Підняти вище"
                    className="flex h-[34px] w-[30px] items-center justify-center rounded-lg text-white/50 transition hover:bg-white/10 hover:text-white disabled:opacity-25"
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === upcomingEntries.length - 1}
                    onClick={() => handleMove(idx, 1)}
                    aria-label="Опустити нижче"
                    className="flex h-[34px] w-[30px] items-center justify-center rounded-lg text-white/50 transition hover:bg-white/10 hover:text-white disabled:opacity-25"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveFromQueue(entry.queuePos)}
                    aria-label={`Прибрати ${entry.track.title} з черги`}
                    className="flex h-[34px] w-[30px] items-center justify-center rounded-lg text-white/45 transition hover:bg-[#fa2d48]/20 hover:text-[#ff5c74]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </Reorder.Item>
            ))}
          </Reorder.Group>
        )}
      </div>
    </div>
  );
}
