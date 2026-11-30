/**
 * Web preview only: an in-memory database filled with sample days, so the UI can be
 * viewed in a browser. The phone app uses db.ts (SQLite).
 */
import { addDays, todayKey, type DayKey } from './dates';

export type Entry = {
  date: DayKey;
  videoUri: string;
  thumbUri: string | null;
  mood: number | null;
  caption: string;
  createdAt: number;
};

const CAPTIONS = [
  'Sunset walk by the canal',
  'Morning swim',
  'Night market lights',
  'Hiking with Sam',
  'Beach day',
  'Purple hour',
  'Best flat white in town',
  'First snow on the peaks',
  'Birthday dinner',
  'Late at the office',
  'Lake trip',
  'Lazy Sunday',
];
const MOOD_SEQ = [4, 5, 3, 4, 5, 2, 4, 3, 5, 1, 4, 3];
const SKIP = new Set([0, 9, 14]); // days ago with no entry (0 = today)

const entries = new Map<DayKey, Entry>();
const freezes = new Set<DayKey>();
const settings = new Map<string, string>();

(function seed() {
  const today = todayKey();
  for (let ago = 40; ago >= 0; ago--) {
    if (SKIP.has(ago)) continue;
    const date = addDays(today, -ago);
    const i = ago % 12;
    entries.set(date, {
      date,
      videoUri: '/preview/sample.webm',
      thumbUri: `/preview/p${i}.jpg`,
      mood: MOOD_SEQ[i],
      caption: CAPTIONS[i],
      createdAt: Date.now(),
    });
  }
  freezes.add(addDays(today, -14));
})();

export async function initDb() {}

export async function upsertEntry(e: Omit<Entry, 'createdAt'>) {
  entries.set(e.date, { ...e, createdAt: Date.now() });
  freezes.delete(e.date);
}

export async function updateEntryDetails(date: DayKey, mood: number | null, caption: string) {
  const e = entries.get(date);
  if (e) entries.set(date, { ...e, mood, caption });
}

export async function getEntry(date: DayKey): Promise<Entry | null> {
  return entries.get(date) ?? null;
}

export async function getEntriesBetween(from: DayKey, to: DayKey): Promise<Entry[]> {
  return [...entries.values()].filter((e) => e.date >= from && e.date <= to).sort((a, b) => a.date.localeCompare(b.date));
}

export async function getAllEntries(): Promise<Entry[]> {
  return [...entries.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export async function deleteEntry(date: DayKey) {
  entries.delete(date);
}

export async function getAllEntryDates(): Promise<DayKey[]> {
  return [...entries.keys()];
}

export async function getFreezeDates(): Promise<DayKey[]> {
  return [...freezes];
}

export async function addFreeze(date: DayKey) {
  freezes.add(date);
}

export async function getSetting(key: string): Promise<string | null> {
  return settings.get(key) ?? null;
}

export async function setSetting(key: string, value: string) {
  settings.set(key, value);
}
