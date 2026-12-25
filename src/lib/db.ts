import type { PlayerPreferences, Playlist, Track, TrackRecord } from '../types/music';
import { generateFallbackArtworkDataUrl } from './audioMetadata';

const DB_NAME = 'liquid_glass_music_db';
const DB_VERSION = 1;
const STORE_TRACKS = 'tracks';
const STORE_PLAYLISTS = 'playlists';
const STORE_PREFS = 'preferences';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_TRACKS)) {
        const store = db.createObjectStore(STORE_TRACKS, { keyPath: 'id' });
        store.createIndex('addedAt', 'addedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_PLAYLISTS)) {
        db.createObjectStore(STORE_PLAYLISTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_PREFS)) {
        db.createObjectStore(STORE_PREFS);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

function recordToTrack(record: TrackRecord): Track {
  const { audioBlob: _audioBlob, coverBlob, ...meta } = record;
  let coverUrl: string | undefined;
  if (coverBlob && coverBlob.size > 0) {
    coverUrl = URL.createObjectURL(coverBlob);
  }
  const fallbackArtworkUrl = !coverUrl
    ? generateFallbackArtworkDataUrl(record.palette, 256)
    : undefined;
  return {
    ...meta,
    coverUrl,
    fallbackArtworkUrl,
  };
}

export async function saveTrackRecord(record: TrackRecord): Promise<Track> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_TRACKS, 'readwrite');
    tx.objectStore(STORE_TRACKS).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return recordToTrack(record);
}

export async function getAllTracks(): Promise<Track[]> {
  const db = await openDB();
  const records = await new Promise<TrackRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE_TRACKS, 'readonly');
    const req = tx.objectStore(STORE_TRACKS).getAll();
    req.onsuccess = () => resolve(req.result as TrackRecord[]);
    req.onerror = () => reject(req.error);
  });
  records.sort((a, b) => b.addedAt - a.addedAt);
  return records.map(recordToTrack);
}

export async function getTrackAudioBlob(id: string): Promise<Blob | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_TRACKS, 'readonly');
    const req = tx.objectStore(STORE_TRACKS).get(id);
    req.onsuccess = () => {
      const rec = req.result as TrackRecord | undefined;
      resolve(rec?.audioBlob ?? null);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function updateTrackFields(
  id: string,
  patch: Partial<Pick<TrackRecord, 'isFavorite' | 'playCount' | 'lastPlayedAt' | 'title' | 'artist' | 'album'>>
): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_TRACKS, 'readwrite');
    const store = tx.objectStore(STORE_TRACKS);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const existing = getReq.result as TrackRecord | undefined;
      if (existing) {
        store.put({ ...existing, ...patch });
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteTrackRecord(id: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_TRACKS, STORE_PLAYLISTS], 'readwrite');
    tx.objectStore(STORE_TRACKS).delete(id);

    const pStore = tx.objectStore(STORE_PLAYLISTS);
    const pReq = pStore.getAll();
    pReq.onsuccess = () => {
      const playlists = pReq.result as Playlist[];
      for (const pl of playlists) {
        if (pl.trackIds.includes(id)) {
          pStore.put({
            ...pl,
            trackIds: pl.trackIds.filter((tid) => tid !== id),
            updatedAt: Date.now(),
          });
        }
      }
    };

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllPlaylists(): Promise<Playlist[]> {
  const db = await openDB();
  const list = await new Promise<Playlist[]>((resolve, reject) => {
    const tx = db.transaction(STORE_PLAYLISTS, 'readonly');
    const req = tx.objectStore(STORE_PLAYLISTS).getAll();
    req.onsuccess = () => resolve(req.result as Playlist[]);
    req.onerror = () => reject(req.error);
  });
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function savePlaylist(playlist: Playlist): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_PLAYLISTS, 'readwrite');
    tx.objectStore(STORE_PLAYLISTS).put(playlist);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deletePlaylist(id: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_PLAYLISTS, 'readwrite');
    tx.objectStore(STORE_PLAYLISTS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

const DEFAULT_PREFS: PlayerPreferences = {
  volume: 0.85,
  shuffle: false,
  repeat: 'off',
  lastTrackId: null,
};

export async function getPreferences(): Promise<PlayerPreferences> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_PREFS, 'readonly');
      const req = tx.objectStore(STORE_PREFS).get('player');
      req.onsuccess = () =>
        resolve({ ...DEFAULT_PREFS, ...(req.result as Partial<PlayerPreferences>) });
      req.onerror = () => resolve(DEFAULT_PREFS);
    });
  } catch {
    return DEFAULT_PREFS;
  }
}

export async function savePreferences(prefs: PlayerPreferences): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_PREFS, 'readwrite');
      tx.objectStore(STORE_PREFS).put(prefs, 'player');
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore storage quota errors on preferences
  }
}
