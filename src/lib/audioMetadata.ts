import type { ColorPalette } from '../types/music';

export interface ParsedMetadata {
  title: string;
  artist: string;
  album: string;
  year?: string;
  genre?: string;
  duration: number;
  coverBlob: Blob | null;
  palette: ColorPalette;
}

const GRADIENT_PRESETS: ColorPalette[] = [
  { primary: '#fa2d48', secondary: '#7a1f5c', accent: '#ff7b89' },
  { primary: '#2d7dfa', secondary: '#2c1f7a', accent: '#6ec6ff' },
  { primary: '#7c3aed', secondary: '#1e1b4b', accent: '#c084fc' },
  { primary: '#0d9488', secondary: '#134e4a', accent: '#5eead4' },
  { primary: '#ea580c', secondary: '#7c2d12', accent: '#fdba74' },
  { primary: '#db2777', secondary: '#500724', accent: '#f9a8d4' },
  { primary: '#4f46e5', secondary: '#1e293b', accent: '#93c5fd' },
  { primary: '#059669', secondary: '#064e3b', accent: '#6ee7b7' },
];

export const DEFAULT_PALETTE: ColorPalette = {
  primary: '#5a3a7a',
  secondary: '#1d2d50',
  accent: '#fa2d48',
};

export function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function getPresetPalette(seed: string | number): ColorPalette {
  const index =
    typeof seed === 'number'
      ? Math.abs(seed) % GRADIENT_PRESETS.length
      : hashString(seed) % GRADIENT_PRESETS.length;
  return GRADIENT_PRESETS[index];
}

function readSynchsafe(view: DataView, offset: number): number {
  return (
    ((view.getUint8(offset) & 0x7f) << 21) |
    ((view.getUint8(offset + 1) & 0x7f) << 14) |
    ((view.getUint8(offset + 2) & 0x7f) << 7) |
    (view.getUint8(offset + 3) & 0x7f)
  );
}

function decodeText(bytes: Uint8Array, encoding: number): string {
  try {
    if (encoding === 0) {
      // ISO-8859-1 (also handles many cp1251-less files gracefully)
      return new TextDecoder('iso-8859-1').decode(bytes).replace(/\0/g, '').trim();
    }
    if (encoding === 1) {
      // UTF-16 with BOM
      if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
        return new TextDecoder('utf-16le').decode(bytes.slice(2)).replace(/\0/g, '').trim();
      }
      if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
        return new TextDecoder('utf-16be').decode(bytes.slice(2)).replace(/\0/g, '').trim();
      }
      return new TextDecoder('utf-16le').decode(bytes).replace(/\0/g, '').trim();
    }
    if (encoding === 2) {
      return new TextDecoder('utf-16be').decode(bytes).replace(/\0/g, '').trim();
    }
    return new TextDecoder('utf-8').decode(bytes).replace(/\0/g, '').trim();
  } catch {
    return '';
  }
}

function findTerminator(bytes: Uint8Array, start: number, encoding: number): number {
  if (encoding === 1 || encoding === 2) {
    for (let i = start; i < bytes.length - 1; i += 2) {
      if (bytes[i] === 0 && bytes[i + 1] === 0) return i;
    }
    return bytes.length;
  }
  for (let i = start; i < bytes.length; i++) {
    if (bytes[i] === 0) return i;
  }
  return bytes.length;
}

function parseAscii(bytes: Uint8Array, start: number, length: number): string {
  let out = '';
  for (let i = start; i < start + length && i < bytes.length; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function detectImageMime(bytes: Uint8Array, fallback = 'image/jpeg'): string {
  if (bytes.length >= 4) {
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
      return 'image/png';
    }
    if (bytes[0] === 0xff && bytes[1] === 0xd8) {
      return 'image/jpeg';
    }
    if (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes.length >= 12 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return 'image/webp';
    }
  }
  return fallback;
}

function cleanImageBlob(bytes: Uint8Array, hintMime?: string): Blob | null {
  if (bytes.length < 32) return null;
  const mime =
    hintMime && hintMime.startsWith('image/')
      ? hintMime === 'image/jpg'
        ? 'image/jpeg'
        : hintMime
      : detectImageMime(bytes);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy], { type: mime });
}

interface RawTags {
  title?: string;
  artist?: string;
  album?: string;
  year?: string;
  genre?: string;
  coverBlob?: Blob | null;
}

function parseID3v2(buffer: ArrayBuffer): RawTags {
  const tags: RawTags = {};
  if (buffer.byteLength < 10) return tags;
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  if (bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) {
    return tags;
  }

  const majorVersion = bytes[3];
  const flags = bytes[5];
  const tagSize = readSynchsafe(view, 6);
  const tagEnd = Math.min(10 + tagSize, buffer.byteLength);
  let offset = 10;

  // Skip extended header if present
  if ((flags & 0x40) !== 0 && offset + 4 <= tagEnd) {
    const extSize =
      majorVersion === 4 ? readSynchsafe(view, offset) : view.getUint32(offset);
    offset += majorVersion === 4 ? extSize : extSize + 4;
  }

  while (offset + (majorVersion === 2 ? 6 : 10) <= tagEnd) {
    let frameId = '';
    let frameSize = 0;
    let headerLen = 10;

    if (majorVersion === 2) {
      frameId = parseAscii(bytes, offset, 3);
      frameSize =
        (bytes[offset + 3] << 16) | (bytes[offset + 4] << 8) | bytes[offset + 5];
      headerLen = 6;
    } else {
      frameId = parseAscii(bytes, offset, 4);
      frameSize =
        majorVersion === 4
          ? readSynchsafe(view, offset + 4)
          : view.getUint32(offset + 4);
      headerLen = 10;
    }

    if (!frameId.trim() || frameId[0] === '\0' || frameSize <= 0) break;
    const dataStart = offset + headerLen;
    const dataEnd = Math.min(dataStart + frameSize, tagEnd);
    if (dataEnd <= dataStart) break;

    const frameBytes = bytes.subarray(dataStart, dataEnd);

    if (frameId === 'TIT2' || frameId === 'TT2') {
      tags.title = decodeText(frameBytes.subarray(1), frameBytes[0]);
    } else if (frameId === 'TPE1' || frameId === 'TP1') {
      tags.artist = decodeText(frameBytes.subarray(1), frameBytes[0]);
    } else if (frameId === 'TALB' || frameId === 'TAL') {
      tags.album = decodeText(frameBytes.subarray(1), frameBytes[0]);
    } else if (frameId === 'TYER' || frameId === 'TDRC' || frameId === 'TYE') {
      tags.year = decodeText(frameBytes.subarray(1), frameBytes[0]).slice(0, 4);
    } else if (frameId === 'TCON' || frameId === 'TCO') {
      const raw = decodeText(frameBytes.subarray(1), frameBytes[0]);
      tags.genre = raw.replace(/^\(\d+\)/, '').trim();
    } else if ((frameId === 'APIC' || frameId === 'PIC') && !tags.coverBlob) {
      const encoding = frameBytes[0];
      let cursor = 1;
      let mime = 'image/jpeg';

      if (frameId === 'PIC') {
        const format = parseAscii(frameBytes, cursor, 3).toUpperCase();
        mime = format === 'PNG' ? 'image/png' : 'image/jpeg';
        cursor += 3;
      } else {
        const mimeEnd = findTerminator(frameBytes, cursor, 0);
        mime = parseAscii(frameBytes, cursor, mimeEnd - cursor).toLowerCase() || 'image/jpeg';
        cursor = mimeEnd + 1;
      }

      // Skip picture type byte
      cursor += 1;
      // Skip description
      const descEnd = findTerminator(frameBytes, cursor, encoding);
      cursor = descEnd + (encoding === 1 || encoding === 2 ? 2 : 1);

      if (cursor < frameBytes.length) {
        tags.coverBlob = cleanImageBlob(frameBytes.subarray(cursor), mime);
      }
    }

    offset = dataEnd;
  }

  return tags;
}

function parseID3v1(buffer: ArrayBuffer): RawTags {
  const tags: RawTags = {};
  if (buffer.byteLength < 128) return tags;
  const bytes = new Uint8Array(buffer, buffer.byteLength - 128, 128);
  if (bytes[0] !== 0x54 || bytes[1] !== 0x41 || bytes[2] !== 0x47) return tags;

  tags.title = decodeText(bytes.subarray(3, 33), 0);
  tags.artist = decodeText(bytes.subarray(33, 63), 0);
  tags.album = decodeText(bytes.subarray(63, 93), 0);
  tags.year = decodeText(bytes.subarray(93, 97), 0);
  return tags;
}

function parseMp4Atoms(buffer: ArrayBuffer): RawTags {
  const tags: RawTags = {};
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  const readUint32 = (pos: number) => (pos + 4 <= bytes.length ? view.getUint32(pos) : 0);

  const containers = new Set(['moov', 'udta', 'meta', 'ilst']);

  function scan(start: number, end: number) {
    let pos = start;
    while (pos + 8 <= end) {
      let size = readUint32(pos);
      const type = parseAscii(bytes, pos + 4, 4);
      let headerSize = 8;

      if (size === 1 && pos + 16 <= end) {
        // 64-bit extended size (read lower 32 bits safely for practical audio files)
        const hi = readUint32(pos + 8);
        const lo = readUint32(pos + 12);
        size = hi * 0x100000000 + lo;
        headerSize = 16;
      } else if (size === 0) {
        size = end - pos;
      }

      if (size < headerSize || pos + size > end) break;
      const bodyStart = pos + headerSize;
      const bodyEnd = pos + size;

      if (containers.has(type)) {
        // 'meta' has a 4-byte version/flags prefix
        scan(type === 'meta' ? bodyStart + 4 : bodyStart, bodyEnd);
      } else if (
        type === '\xa9nam' ||
        type === '\xa9ART' ||
        type === '\xa9alb' ||
        type === '\xa9day' ||
        type === '\xa9gen' ||
        type === 'covr'
      ) {
        // Find nested 'data' atom
        let inner = bodyStart;
        while (inner + 16 <= bodyEnd) {
          const dataSize = readUint32(inner);
          const dataType = parseAscii(bytes, inner + 4, 4);
          if (dataSize < 16 || inner + dataSize > bodyEnd) break;
          if (dataType === 'data') {
            const typeFlag = readUint32(inner + 8);
            const payload = bytes.subarray(inner + 16, inner + dataSize);
            if (type === 'covr' && !tags.coverBlob) {
              const mime = typeFlag === 14 ? 'image/png' : 'image/jpeg';
              tags.coverBlob = cleanImageBlob(payload, mime);
            } else if (type !== 'covr') {
              const text = new TextDecoder('utf-8').decode(payload).replace(/\0/g, '').trim();
              if (type === '\xa9nam') tags.title = text;
              if (type === '\xa9ART') tags.artist = text;
              if (type === '\xa9alb') tags.album = text;
              if (type === '\xa9day') tags.year = text.slice(0, 4);
              if (type === '\xa9gen') tags.genre = text;
            }
            break;
          }
          inner += dataSize;
        }
      }

      pos += size;
    }
  }

  scan(0, bytes.length);
  return tags;
}

function parseFlacTags(buffer: ArrayBuffer): RawTags {
  const tags: RawTags = {};
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  if (bytes.length < 4 || parseAscii(bytes, 0, 4) !== 'fLaC') return tags;

  let pos = 4;
  let isLast = false;

  while (!isLast && pos + 4 <= bytes.length) {
    const header = bytes[pos];
    isLast = (header & 0x80) !== 0;
    const blockType = header & 0x7f;
    const length =
      (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3];
    const start = pos + 4;
    const end = start + length;
    if (end > bytes.length) break;

    if (blockType === 4) {
      // VORBIS_COMMENT
      try {
        let c = start;
        const vendorLen = view.getUint32(c, true);
        c += 4 + vendorLen;
        const count = view.getUint32(c, true);
        c += 4;
        for (let i = 0; i < count && c + 4 <= end; i++) {
          const commentLen = view.getUint32(c, true);
          c += 4;
          const raw = new TextDecoder('utf-8').decode(bytes.subarray(c, c + commentLen));
          c += commentLen;
          const eq = raw.indexOf('=');
          if (eq > 0) {
            const key = raw.slice(0, eq).toUpperCase();
            const val = raw.slice(eq + 1).trim();
            if (key === 'TITLE' && val) tags.title = val;
            if (key === 'ARTIST' && val) tags.artist = val;
            if (key === 'ALBUM' && val) tags.album = val;
            if (key === 'DATE' && val) tags.year = val.slice(0, 4);
            if (key === 'GENRE' && val) tags.genre = val;
          }
        }
      } catch {
        // ignore malformed comment block
      }
    } else if (blockType === 6 && !tags.coverBlob) {
      // PICTURE
      try {
        let c = start + 4; // skip picture type
        const mimeLen = view.getUint32(c);
        c += 4;
        const mime = parseAscii(bytes, c, mimeLen);
        c += mimeLen;
        const descLen = view.getUint32(c);
        c += 4 + descLen + 16; // skip width, height, depth, colors
        const picLen = view.getUint32(c);
        c += 4;
        if (c + picLen <= end) {
          tags.coverBlob = cleanImageBlob(bytes.subarray(c, c + picLen), mime);
        }
      } catch {
        // ignore malformed picture block
      }
    }

    pos = end;
  }

  return tags;
}

function parseFileName(fileName: string): { title: string; artist: string } {
  const withoutExt = fileName.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();
  const separators = [' - ', ' – ', ' — '];
  for (const sep of separators) {
    const idx = withoutExt.indexOf(sep);
    if (idx > 0 && idx < withoutExt.length - sep.length) {
      return {
        artist: withoutExt.slice(0, idx).trim(),
        title: withoutExt.slice(idx + sep.length).trim(),
      };
    }
  }
  return { title: withoutExt || 'Невідомий трек', artist: 'Невідомий виконавець' };
}

function readAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const audio = document.createElement('audio');
    const url = URL.createObjectURL(file);
    let settled = false;

    const finish = (dur: number) => {
      if (settled) return;
      settled = true;
      audio.src = '';
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(dur) && dur > 0 ? dur : 0);
    };

    const timer = window.setTimeout(() => finish(0), 4500);

    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      finish(audio.duration);
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      finish(0);
    };
    audio.src = url;
  });
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function boostColor(r: number, g: number, b: number, minLum = 68, maxLum = 195): string {
  let nr = r;
  let ng = g;
  let nb = b;
  const max = Math.max(nr, ng, nb);
  const min = Math.min(nr, ng, nb);
  const avg = (nr + ng + nb) / 3;

  // Gently boost saturation for richer liquid glass ambient glow
  if (max - min > 12) {
    nr = avg + (nr - avg) * 1.32;
    ng = avg + (ng - avg) * 1.32;
    nb = avg + (nb - avg) * 1.32;
  }

  const lum = 0.2126 * nr + 0.7152 * ng + 0.0722 * nb;
  if (lum < minLum && lum > 1) {
    const scale = minLum / lum;
    nr *= scale;
    ng *= scale;
    nb *= scale;
  } else if (lum > maxLum) {
    const scale = maxLum / lum;
    nr *= scale;
    ng *= scale;
    nb *= scale;
  }

  return rgbToHex(nr, ng, nb);
}

export function extractPaletteFromBlob(
  blob: Blob,
  fallbackSeed: string
): Promise<ColorPalette> {
  return new Promise((resolve) => {
    const fallback = getPresetPalette(fallbackSeed);
    const img = new Image();
    const url = URL.createObjectURL(blob);

    const finish = (palette: ColorPalette) => {
      URL.revokeObjectURL(url);
      resolve(palette);
    };

    img.onload = () => {
      try {
        const size = 32;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return finish(fallback);

        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        const topLeft = [0, 0, 0, 0];
        const bottomRight = [0, 0, 0, 0];
        let bestSat = -1;
        let bestRgb = [120, 90, 200];

        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const idx = (y * size + x) * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            const a = data[idx + 3];
            if (a < 180) continue;

            const bucket = y + x < size ? topLeft : bottomRight;
            bucket[0] += r;
            bucket[1] += g;
            bucket[2] += b;
            bucket[3] += 1;

            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const lum = (r + g + b) / 3;
            const sat = max === 0 ? 0 : (max - min) / max;
            const score = sat * (lum > 35 && lum < 225 ? 1 : 0.35);
            if (score > bestSat) {
              bestSat = score;
              bestRgb = [r, g, b];
            }
          }
        }

        const primary =
          topLeft[3] > 0
            ? boostColor(
                topLeft[0] / topLeft[3],
                topLeft[1] / topLeft[3],
                topLeft[2] / topLeft[3],
                68,
                182
              )
            : fallback.primary;

        const secondary =
          bottomRight[3] > 0
            ? boostColor(
                bottomRight[0] / bottomRight[3],
                bottomRight[1] / bottomRight[3],
                bottomRight[2] / bottomRight[3],
                48,
                148
              )
            : fallback.secondary;

        const accent = boostColor(bestRgb[0], bestRgb[1], bestRgb[2], 105, 220);

        finish({ primary, secondary, accent });
      } catch {
        finish(fallback);
      }
    };

    img.onerror = () => finish(fallback);
    img.src = url;
  });
}

export function generateFallbackArtworkDataUrl(
  palette: ColorPalette,
  size = 512
): string {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, palette.primary);
  grad.addColorStop(0.55, palette.secondary);
  grad.addColorStop(1, '#12131c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const glow = ctx.createRadialGradient(
    size * 0.72,
    size * 0.25,
    size * 0.05,
    size * 0.72,
    size * 0.25,
    size * 0.65
  );
  glow.addColorStop(0, `${palette.accent}99`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Clean centered musical note icon
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  const s = size / 512;
  ctx.translate(size / 2, size / 2);
  ctx.scale(s, s);
  // Stems & beam
  ctx.beginPath();
  ctx.moveTo(-48, 70);
  ctx.lineTo(-48, -96);
  ctx.lineTo(78, -122);
  ctx.lineTo(78, 44);
  ctx.lineTo(54, 44);
  ctx.lineTo(54, -78);
  ctx.lineTo(-24, -62);
  ctx.lineTo(-24, 70);
  ctx.closePath();
  ctx.fill();
  // Note heads
  ctx.beginPath();
  ctx.ellipse(-62, 74, 34, 24, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(40, 48, 34, 24, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  return canvas.toDataURL('image/png');
}

export async function parseAudioFile(file: File): Promise<ParsedMetadata> {
  const fromName = parseFileName(file.name);
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  let raw: RawTags = {};

  // Read header chunk for fast metadata extraction (max 12MB for embedded covers)
  try {
    const sliceEnd = Math.min(file.size, 12 * 1024 * 1024);
    const buffer = await file.slice(0, sliceEnd).arrayBuffer();
    const headStr = parseAscii(new Uint8Array(buffer, 0, Math.min(12, buffer.byteLength)), 0, 12);

    if (headStr.startsWith('ID3')) {
      raw = parseID3v2(buffer);
    } else if (headStr.startsWith('fLaC') || ext === 'flac') {
      raw = parseFlacTags(buffer);
    } else if (headStr.slice(4, 8) === 'ftyp' || ext === 'm4a' || ext === 'mp4' || ext === 'aac') {
      raw = parseMp4Atoms(buffer);
    }

    // Fallback to ID3v1 tail for MP3 files
    if (!raw.title && file.size > 128 && (ext === 'mp3' || file.type.includes('mpeg'))) {
      const tail = await file.slice(file.size - 128, file.size).arrayBuffer();
      const v1 = parseID3v1(tail);
      raw = {
        title: raw.title || v1.title,
        artist: raw.artist || v1.artist,
        album: raw.album || v1.album,
        year: raw.year || v1.year,
        coverBlob: raw.coverBlob,
      };
    }
  } catch {
    // Gracefully fall back to filename metadata
  }

  const duration = await readAudioDuration(file);
  const title = raw.title?.trim() || fromName.title;
  const artist = raw.artist?.trim() || fromName.artist;
  const album = raw.album?.trim() || 'Локальна фонотека';
  const coverBlob = raw.coverBlob ?? null;

  const palette = coverBlob
    ? await extractPaletteFromBlob(coverBlob, `${title}-${artist}`)
    : getPresetPalette(`${title}-${artist}`);

  return {
    title,
    artist,
    album,
    year: raw.year,
    genre: raw.genre,
    duration,
    coverBlob,
    palette,
  };
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatTotalDuration(totalSeconds: number): string {
  const mins = Math.round(totalSeconds / 60);
  if (mins < 60) return `${mins} хв`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hours} год ${rem} хв` : `${hours} год`;
}

export function pluralizeTracks(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} трек`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} треки`;
  return `${count} треків`;
}
