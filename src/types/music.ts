export interface ColorPalette {
  primary: string;
  secondary: string;
  accent: string;
}

export interface TrackRecord {
  id: string;
  title: string;
  artist: string;
  album: string;
  year?: string;
  genre?: string;
  duration: number;
  fileName: string;
  fileSize: number;
  mimeType: string;
  addedAt: number;
  lastPlayedAt?: number;
  playCount: number;
  isFavorite: boolean;
  hasCover: boolean;
  palette: ColorPalette;
  audioBlob: Blob;
  coverBlob?: Blob | null;
}

export interface Track extends Omit<TrackRecord, 'audioBlob' | 'coverBlob'> {
  coverUrl?: string;
  fallbackArtworkUrl?: string;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
  gradientSeed: number;
}

export type RepeatMode = 'off' | 'all' | 'one';

export type NavTab = 'library' | 'playlists' | 'search';

export type LibraryFilter = 'all' | 'favorites' | 'recent';

export type LibrarySort = 'date' | 'title' | 'artist';

export interface PlayerPreferences {
  volume: number;
  shuffle: boolean;
  repeat: RepeatMode;
  lastTrackId: string | null;
}
