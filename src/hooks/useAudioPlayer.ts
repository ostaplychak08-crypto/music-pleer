import { useCallback, useEffect, useRef, useState } from 'react';
import type { RepeatMode, Track } from '../types/music';
import {
  getPreferences,
  getTrackAudioBlob,
  savePreferences,
  updateTrackFields,
} from '../lib/db';

function fisherYates<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface UseAudioPlayerResult {
  currentTrack: Track | null;
  queueIds: string[];
  queueIndex: number;
  isPlaying: boolean;
  isLoadingTrack: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  shuffle: boolean;
  repeat: RepeatMode;
  error: string | null;
  playTrack: (trackId: string, contextTrackIds?: string[], forceShuffle?: boolean) => Promise<void>;
  playQueueAt: (index: number) => Promise<void>;
  togglePlay: () => Promise<void>;
  nextTrack: () => Promise<void>;
  prevTrack: () => Promise<void>;
  seek: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  playNext: (trackId: string) => void;
  addToQueue: (trackId: string) => void;
  removeFromQueue: (index: number) => void;
  reorderUpcoming: (newUpcomingIds: string[]) => void;
  clearUpcoming: () => void;
  syncDeletedTrack: (trackId: string) => void;
  clearError: () => void;
}

export function useAudioPlayer(
  tracks: Track[],
  onTrackPlayed?: (trackId: string) => void
): UseAudioPlayerResult {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentBlobUrlRef = useRef<string | null>(null);
  const loadedTrackIdRef = useRef<string | null>(null);
  const tracksRef = useRef<Track[]>(tracks);
  const prefsLoadedRef = useRef(false);

  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [originalQueueIds, setOriginalQueueIds] = useState<string[]>([]);
  const [queueIndex, setQueueIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingTrack, setIsLoadingTrack] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.85);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [error, setError] = useState<string | null>(null);

  const queueIdsRef = useRef(queueIds);
  const queueIndexRef = useRef(queueIndex);
  const repeatRef = useRef(repeat);
  const shuffleRef = useRef(shuffle);
  const volumeRef = useRef(volume);
  const isPlayingRef = useRef(isPlaying);

  useEffect(() => {
    tracksRef.current = tracks;
  }, [tracks]);
  useEffect(() => {
    queueIdsRef.current = queueIds;
  }, [queueIds]);
  useEffect(() => {
    queueIndexRef.current = queueIndex;
  }, [queueIndex]);
  useEffect(() => {
    repeatRef.current = repeat;
  }, [repeat]);
  useEffect(() => {
    shuffleRef.current = shuffle;
  }, [shuffle]);
  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  const currentTrackId =
    queueIndex >= 0 && queueIndex < queueIds.length ? queueIds[queueIndex] : null;
  const currentTrack =
    currentTrackId ? tracks.find((t) => t.id === currentTrackId) ?? null : null;

  // Initialize Audio element once
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.volume = volumeRef.current;
    audioRef.current = audio;

    return () => {
      audio.pause();
      audio.src = '';
      if (currentBlobUrlRef.current) {
        URL.revokeObjectURL(currentBlobUrlRef.current);
        currentBlobUrlRef.current = null;
      }
    };
  }, []);

  // Load saved preferences from IndexedDB
  useEffect(() => {
    if (prefsLoadedRef.current) return;
    prefsLoadedRef.current = true;
    getPreferences().then((prefs) => {
      setVolumeState(prefs.volume);
      setShuffle(prefs.shuffle);
      setRepeat(prefs.repeat);
      if (audioRef.current) {
        audioRef.current.volume = prefs.volume;
      }
    });
  }, []);

  // Persist preferences when changed
  useEffect(() => {
    if (!prefsLoadedRef.current) return;
    savePreferences({
      volume,
      shuffle,
      repeat,
      lastTrackId: currentTrackId,
    });
  }, [volume, shuffle, repeat, currentTrackId]);

  const updatePositionState = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !('mediaSession' in navigator) || !('setPositionState' in navigator.mediaSession)) {
      return;
    }
    const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    if (dur > 0) {
      try {
        navigator.mediaSession.setPositionState({
          duration: dur,
          playbackRate: audio.playbackRate || 1,
          position: Math.min(Math.max(0, audio.currentTime), dur),
        });
      } catch {
        // Ignore browser range errors
      }
    }
  }, []);

  const loadAndPlayId = useCallback(
    async (trackId: string, autoPlay = true) => {
      const audio = audioRef.current;
      if (!audio) return;

      const meta = tracksRef.current.find((t) => t.id === trackId);
      if (!meta) return;

      setError(null);
      setIsLoadingTrack(true);
      setDuration(meta.duration || 0);

      try {
        if (loadedTrackIdRef.current !== trackId) {
          const blob = await getTrackAudioBlob(trackId);
          if (!blob) {
            setError('Не вдалося знайти аудіофайл у локальній памʼяті.');
            setIsLoadingTrack(false);
            return;
          }

          if (currentBlobUrlRef.current) {
            URL.revokeObjectURL(currentBlobUrlRef.current);
          }

          const url = URL.createObjectURL(blob);
          currentBlobUrlRef.current = url;
          loadedTrackIdRef.current = trackId;
          audio.src = url;
          audio.currentTime = 0;
          setCurrentTime(0);
        }

        if (autoPlay) {
          await audio.play();
          setIsPlaying(true);
          const now = Date.now();
          updateTrackFields(trackId, {
            lastPlayedAt: now,
            playCount: (meta.playCount || 0) + 1,
          }).catch(() => {});
          onTrackPlayed?.(trackId);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setError('Формат аудіо не підтримується цим браузером або відтворення заблоковано.');
        setIsPlaying(false);
      } finally {
        setIsLoadingTrack(false);
      }
    },
    [onTrackPlayed]
  );

  const playTrack = useCallback(
    async (trackId: string, contextTrackIds?: string[], forceShuffle?: boolean) => {
      const baseList =
        contextTrackIds && contextTrackIds.length > 0
          ? [...contextTrackIds]
          : tracksRef.current.map((t) => t.id);

      if (!baseList.includes(trackId)) {
        baseList.unshift(trackId);
      }

      setOriginalQueueIds(baseList);

      const shouldShuffle =
        typeof forceShuffle === 'boolean' ? forceShuffle : shuffleRef.current;

      if (typeof forceShuffle === 'boolean' && forceShuffle !== shuffleRef.current) {
        shuffleRef.current = forceShuffle;
        setShuffle(forceShuffle);
      }

      let nextQueue = baseList;
      let nextIndex = baseList.indexOf(trackId);

      if (shouldShuffle) {
        const rest = baseList.filter((id) => id !== trackId);
        nextQueue = [trackId, ...fisherYates(rest)];
        nextIndex = 0;
      }

      setQueueIds(nextQueue);
      setQueueIndex(nextIndex);
      queueIdsRef.current = nextQueue;
      queueIndexRef.current = nextIndex;

      if (loadedTrackIdRef.current === trackId && audioRef.current) {
        audioRef.current.currentTime = 0;
        setCurrentTime(0);
      }
      await loadAndPlayId(trackId, true);
    },
    [loadAndPlayId]
  );

  const playQueueAt = useCallback(
    async (index: number) => {
      const q = queueIdsRef.current;
      if (index < 0 || index >= q.length) return;
      setQueueIndex(index);
      queueIndexRef.current = index;
      const trackId = q[index];
      loadedTrackIdRef.current = null;
      await loadAndPlayId(trackId, true);
    },
    [loadAndPlayId]
  );

  const nextTrack = useCallback(async () => {
    const q = queueIdsRef.current;
    if (q.length === 0) return;

    const idx = queueIndexRef.current;
    if (idx + 1 < q.length) {
      await playQueueAt(idx + 1);
    } else if (repeatRef.current === 'all') {
      await playQueueAt(0);
    } else {
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
      setCurrentTime(0);
      setIsPlaying(false);
    }
  }, [playQueueAt]);

  const prevTrack = useCallback(async () => {
    const audio = audioRef.current;
    const q = queueIdsRef.current;
    if (q.length === 0) return;

    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      updatePositionState();
      return;
    }

    const idx = queueIndexRef.current;
    if (idx > 0) {
      await playQueueAt(idx - 1);
    } else if (repeatRef.current === 'all') {
      await playQueueAt(q.length - 1);
    } else if (audio) {
      audio.currentTime = 0;
      setCurrentTime(0);
      updatePositionState();
    }
  }, [playQueueAt, updatePositionState]);

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;

    const q = queueIdsRef.current;
    if (q.length === 0) {
      if (tracksRef.current.length > 0) {
        await playTrack(tracksRef.current[0].id);
      }
      return;
    }

    const idx = queueIndexRef.current >= 0 ? queueIndexRef.current : 0;
    const tid = q[idx];

    if (!audio.paused) {
      audio.pause();
      setIsPlaying(false);
    } else {
      if (loadedTrackIdRef.current !== tid) {
        await loadAndPlayId(tid, true);
      } else {
        try {
          await audio.play();
          setIsPlaying(true);
        } catch {
          setError('Не вдалося запустити відтворення.');
        }
      }
    }
  }, [loadAndPlayId, playTrack]);

  const seek = useCallback(
    (seconds: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      const max = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration;
      const clamped = Math.max(0, Math.min(seconds, max || 0));
      audio.currentTime = clamped;
      setCurrentTime(clamped);
      updatePositionState();
    },
    [duration, updatePositionState]
  );

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
  }, []);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => {
      const next = !prev;
      shuffleRef.current = next;
      const activeId =
        queueIndexRef.current >= 0 ? queueIdsRef.current[queueIndexRef.current] : null;

      if (next && queueIdsRef.current.length > 1) {
        const rest = queueIdsRef.current.filter((id) => id !== activeId);
        const shuffled = activeId ? [activeId, ...fisherYates(rest)] : fisherYates(rest);
        setQueueIds(shuffled);
        setQueueIndex(0);
      } else if (!next && originalQueueIds.length > 0) {
        const restored = originalQueueIds.filter((id) =>
          tracksRef.current.some((t) => t.id === id)
        );
        const newIdx = activeId ? restored.indexOf(activeId) : 0;
        setQueueIds(restored);
        setQueueIndex(newIdx >= 0 ? newIdx : 0);
      }
      return next;
    });
  }, [originalQueueIds]);

  const cycleRepeat = useCallback(() => {
    setRepeat((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  const playNext = useCallback(
    (trackId: string) => {
      if (queueIdsRef.current.length === 0) {
        playTrack(trackId);
        return;
      }
      setQueueIds((prev) => {
        const next = [...prev];
        const insertAt = Math.min(queueIndexRef.current + 1, next.length);
        // Remove duplicate if upcoming
        const existingIdx = next.findIndex((id, i) => i > queueIndexRef.current && id === trackId);
        if (existingIdx !== -1) next.splice(existingIdx, 1);
        next.splice(insertAt, 0, trackId);
        return next;
      });
    },
    [playTrack]
  );

  const addToQueue = useCallback(
    (trackId: string) => {
      if (queueIdsRef.current.length === 0) {
        playTrack(trackId);
        return;
      }
      setQueueIds((prev) => [...prev, trackId]);
    },
    [playTrack]
  );

  const removeFromQueue = useCallback((index: number) => {
    setQueueIds((prev) => {
      if (index < 0 || index >= prev.length || index === queueIndexRef.current) return prev;
      const next = [...prev];
      next.splice(index, 1);
      if (index < queueIndexRef.current) {
        setQueueIndex((qi) => Math.max(0, qi - 1));
      }
      return next;
    });
  }, []);

  const reorderUpcoming = useCallback((newUpcomingIds: string[]) => {
    setQueueIds((prev) => {
      const idx = queueIndexRef.current;
      if (idx < 0) return prev;
      return [...prev.slice(0, idx + 1), ...newUpcomingIds];
    });
  }, []);

  const clearUpcoming = useCallback(() => {
    setQueueIds((prev) => {
      const idx = queueIndexRef.current;
      if (idx < 0) return [];
      return prev.slice(0, idx + 1);
    });
  }, []);

  const syncDeletedTrack = useCallback((trackId: string) => {
    const audio = audioRef.current;
    setOriginalQueueIds((prev) => prev.filter((id) => id !== trackId));
    setQueueIds((prev) => {
      const curIdx = queueIndexRef.current;
      const isCurrent = curIdx >= 0 && prev[curIdx] === trackId;
      const next = prev.filter((id) => id !== trackId);

      if (isCurrent) {
        if (audio) {
          audio.pause();
          audio.src = '';
        }
        loadedTrackIdRef.current = null;
        setIsPlaying(false);
        setCurrentTime(0);
        setDuration(0);
        if (next.length === 0) {
          setQueueIndex(-1);
        } else {
          const nextIdx = Math.min(curIdx, next.length - 1);
          setQueueIndex(nextIdx);
        }
      } else {
        const removedBefore = prev.slice(0, curIdx).filter((id) => id === trackId).length;
        if (removedBefore > 0) {
          setQueueIndex((qi) => Math.max(0, qi - removedBefore));
        }
      }
      return next;
    });
  }, []);

  // Attach HTMLAudioElement event listeners
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
    };

    const handleDurationChange = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
        updatePositionState();
      }
    };

    const handlePlay = () => {
      setIsPlaying(true);
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'playing';
      }
      updatePositionState();
    };

    const handlePause = () => {
      setIsPlaying(false);
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'paused';
      }
      updatePositionState();
    };

    const handleEnded = () => {
      if (repeatRef.current === 'one') {
        audio.currentTime = 0;
        audio.play().catch(() => {});
        return;
      }
      nextTrack();
    };

    const handleError = () => {
      if (loadedTrackIdRef.current) {
        setIsPlaying(false);
        setError('Не вдалося декодувати цей аудіофайл.');
      }
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('durationchange', handleDurationChange);
    audio.addEventListener('loadedmetadata', handleDurationChange);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('durationchange', handleDurationChange);
      audio.removeEventListener('loadedmetadata', handleDurationChange);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
    };
  }, [nextTrack, updatePositionState]);

  // Sync Media Session metadata & action handlers for lock screen / background playback
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    if (!currentTrack) {
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.playbackState = 'none';
      return;
    }

    const artSrc = currentTrack.coverUrl || currentTrack.fallbackArtworkUrl;
    const artwork: MediaImage[] = artSrc
      ? [
          { src: artSrc, sizes: '256x256' },
          { src: artSrc, sizes: '512x512' },
        ]
      : [];

    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack.title,
      artist: currentTrack.artist,
      album: currentTrack.album,
      artwork,
    });
    navigator.mediaSession.playbackState = isPlayingRef.current ? 'playing' : 'paused';
    updatePositionState();
  }, [currentTrack, updatePositionState]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    const actions: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
      ['play', () => togglePlay()],
      ['pause', () => togglePlay()],
      ['previoustrack', () => prevTrack()],
      ['nexttrack', () => nextTrack()],
      [
        'seekto',
        (details) => {
          if (typeof details.seekTime === 'number') {
            seek(details.seekTime);
          }
        },
      ],
      [
        'seekbackward',
        (details) => {
          const audio = audioRef.current;
          if (audio) seek(audio.currentTime - (details.seekOffset || 10));
        },
      ],
      [
        'seekforward',
        (details) => {
          const audio = audioRef.current;
          if (audio) seek(audio.currentTime + (details.seekOffset || 10));
        },
      ],
      [
        'stop',
        () => {
          const audio = audioRef.current;
          if (audio) {
            audio.pause();
            audio.currentTime = 0;
          }
          setIsPlaying(false);
          setCurrentTime(0);
        },
      ],
    ];

    for (const [action, handler] of actions) {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Unsupported media session action
      }
    }

    return () => {
      for (const [action] of actions) {
        try {
          navigator.mediaSession.setActionHandler(action, null);
        } catch {
          // ignore
        }
      }
    };
  }, [nextTrack, prevTrack, seek, togglePlay]);

  return {
    currentTrack,
    queueIds,
    queueIndex,
    isPlaying,
    isLoadingTrack,
    currentTime,
    duration,
    volume,
    shuffle,
    repeat,
    error,
    playTrack,
    playQueueAt,
    togglePlay,
    nextTrack,
    prevTrack,
    seek,
    setVolume,
    toggleShuffle,
    cycleRepeat,
    playNext,
    addToQueue,
    removeFromQueue,
    reorderUpcoming,
    clearUpcoming,
    syncDeletedTrack,
    clearError: () => setError(null),
  };
}
