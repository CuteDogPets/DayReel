import { addDays, todayKey, type DayKey } from './dates';
import { getAllEntryDates, getFreezeDates } from './db';

export type StreakInfo = {
  current: number;
  best: number;
  totalDays: number;
  /** True when today is not recorded yet but the streak is still alive (yesterday counted). */
  atRisk: boolean;
  /** Yesterday is missing but the day before counted, so a freeze on yesterday would save the streak. */
  canSaveWithFreeze: boolean;
  /** Streak length that a freeze on yesterday would restore. */
  savableStreak: number;
  recordedToday: boolean;
};

function runBackFrom(start: DayKey, days: Set<DayKey>): number {
  let n = 0;
  let k = start;
  while (days.has(k)) {
    n++;
    k = addDays(k, -1);
  }
  return n;
}

export async function getStreakInfo(): Promise<StreakInfo> {
  const [entries, freezes] = await Promise.all([getAllEntryDates(), getFreezeDates()]);
  const entrySet = new Set(entries);
  const counted = new Set([...entries, ...freezes]);
  const today = todayKey();
  const yesterday = addDays(today, -1);
  const recordedToday = entrySet.has(today);

  const current = counted.has(today) ? runBackFrom(today, counted) : runBackFrom(yesterday, counted);

  const sorted = [...counted].sort();
  let best = 0;
  let run = 0;
  let prev: DayKey | null = null;
  for (const k of sorted) {
    run = prev && addDays(prev, 1) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }

  const savableStreak = !counted.has(yesterday) ? runBackFrom(addDays(today, -2), counted) : 0;

  return {
    current,
    best,
    totalDays: entrySet.size,
    atRisk: !counted.has(today) && current > 0,
    canSaveWithFreeze: savableStreak > 0,
    savableStreak,
    recordedToday,
  };
}
