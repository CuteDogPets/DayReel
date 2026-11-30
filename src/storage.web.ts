/** Web preview only: no file system. The phone app uses storage.ts. */
import type { DayKey } from './dates';
import { deleteEntry } from './db';

export const CLIPS_DIR = '/';
export const THUMBS_DIR = '/';
export const EXPORTS_DIR = '/';

export async function ensureDirs() {}

export async function saveDayClip(_params: {
  date: DayKey;
  sourceUri: string;
  startMs: number;
  durationMs?: number;
  mood: number | null;
  caption: string;
  deleteSource?: boolean;
}) {
  throw new Error('Saving clips is only available in the phone app.');
}

export async function removeDay(date: DayKey) {
  await deleteEntry(date);
}

export async function clearExports() {}
