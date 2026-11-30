import * as SQLite from 'expo-sqlite';
import type { DayKey } from './dates';

export type Entry = {
  date: DayKey;
  videoUri: string;
  thumbUri: string | null;
  mood: number | null;
  caption: string;
  createdAt: number;
};

type EntryRow = {
  date: string;
  video_uri: string;
  thumb_uri: string | null;
  mood: number | null;
  caption: string | null;
  created_at: number;
};

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('dayreel.db');
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS entries (
          date TEXT PRIMARY KEY NOT NULL,
          video_uri TEXT NOT NULL,
          thumb_uri TEXT,
          mood INTEGER,
          caption TEXT,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS freezes (
          date TEXT PRIMARY KEY NOT NULL,
          created_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );
      `);
      return db;
    })();
  }
  return dbPromise;
}

const mapRow = (r: EntryRow): Entry => ({
  date: r.date,
  videoUri: r.video_uri,
  thumbUri: r.thumb_uri,
  mood: r.mood,
  caption: r.caption ?? '',
  createdAt: r.created_at,
});

export async function initDb() {
  await getDb();
}

export async function upsertEntry(e: Omit<Entry, 'createdAt'>) {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO entries (date, video_uri, thumb_uri, mood, caption, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET video_uri = excluded.video_uri, thumb_uri = excluded.thumb_uri,
       mood = excluded.mood, caption = excluded.caption`,
    e.date, e.videoUri, e.thumbUri, e.mood, e.caption, Date.now()
  );
  // A real entry replaces any streak freeze on that day.
  await db.runAsync('DELETE FROM freezes WHERE date = ?', e.date);
}

export async function updateEntryDetails(date: DayKey, mood: number | null, caption: string) {
  const db = await getDb();
  await db.runAsync('UPDATE entries SET mood = ?, caption = ? WHERE date = ?', mood, caption, date);
}

export async function getEntry(date: DayKey): Promise<Entry | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<EntryRow>('SELECT * FROM entries WHERE date = ?', date);
  return row ? mapRow(row) : null;
}

export async function getEntriesBetween(from: DayKey, to: DayKey): Promise<Entry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<EntryRow>(
    'SELECT * FROM entries WHERE date >= ? AND date <= ? ORDER BY date ASC',
    from, to
  );
  return rows.map(mapRow);
}

export async function getAllEntries(): Promise<Entry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<EntryRow>('SELECT * FROM entries ORDER BY date ASC');
  return rows.map(mapRow);
}

export async function deleteEntry(date: DayKey) {
  const db = await getDb();
  await db.runAsync('DELETE FROM entries WHERE date = ?', date);
}

export async function getAllEntryDates(): Promise<DayKey[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ date: string }>('SELECT date FROM entries');
  return rows.map((r) => r.date);
}

export async function getFreezeDates(): Promise<DayKey[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ date: string }>('SELECT date FROM freezes');
  return rows.map((r) => r.date);
}

export async function addFreeze(date: DayKey) {
  const db = await getDb();
  await db.runAsync('INSERT OR IGNORE INTO freezes (date, created_at) VALUES (?, ?)', date, Date.now());
}

export async function getSetting(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string) {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key, value
  );
}
