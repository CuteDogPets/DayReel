import * as FileSystem from 'expo-file-system/legacy';
import * as VideoThumbnails from 'expo-video-thumbnails';
import { trimVideo } from '../modules/dayreel-video';
import type { DayKey } from './dates';
import { deleteEntry, getEntry, upsertEntry } from './db';

const ROOT = FileSystem.documentDirectory + 'dayreel/';
export const CLIPS_DIR = ROOT + 'clips/';
export const THUMBS_DIR = ROOT + 'thumbs/';
export const EXPORTS_DIR = FileSystem.cacheDirectory + 'exports/';

export async function ensureDirs() {
  for (const dir of [CLIPS_DIR, THUMBS_DIR, EXPORTS_DIR]) {
    const info = await FileSystem.getInfoAsync(dir);
    if (!info.exists) await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  }
}

async function safeDelete(uri: string | null | undefined) {
  if (!uri) return;
  try {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  } catch {
    // ignore
  }
}

/**
 * Cuts one second out of `sourceUri` starting at `startMs`, stores it as the clip for `date`,
 * generates a thumbnail and saves the entry.
 */
export async function saveDayClip(params: {
  date: DayKey;
  sourceUri: string;
  startMs: number;
  durationMs?: number;
  mood: number | null;
  caption: string;
  deleteSource?: boolean;
}) {
  await ensureDirs();
  const stamp = Date.now();
  const clipUri = `${CLIPS_DIR}${params.date}_${stamp}.mp4`;
  await trimVideo(params.sourceUri, params.startMs, params.durationMs ?? 1000, clipUri);

  let thumbUri: string | null = null;
  try {
    const thumb = await VideoThumbnails.getThumbnailAsync(clipUri, { time: 400, quality: 0.6 });
    thumbUri = `${THUMBS_DIR}${params.date}_${stamp}.jpg`;
    await FileSystem.moveAsync({ from: thumb.uri, to: thumbUri });
  } catch {
    thumbUri = null;
  }

  const previous = await getEntry(params.date);
  await upsertEntry({
    date: params.date,
    videoUri: clipUri,
    thumbUri,
    mood: params.mood,
    caption: params.caption.trim(),
  });

  if (previous) {
    await safeDelete(previous.videoUri);
    await safeDelete(previous.thumbUri);
  }
  if (params.deleteSource) await safeDelete(params.sourceUri);
}

export async function removeDay(date: DayKey) {
  const entry = await getEntry(date);
  if (!entry) return;
  await deleteEntry(date);
  await safeDelete(entry.videoUri);
  await safeDelete(entry.thumbUri);
}

export async function clearExports() {
  await safeDelete(EXPORTS_DIR);
  await ensureDirs();
}
