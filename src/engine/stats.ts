import type { Workout } from '../db/db';
import { addDays, mondayOf, type ISODate } from '../lib/dates';
import { getExercise } from '../plan/exercises';

const done = (ws: Workout[]) => ws.filter((w) => w.status === 'done');
export const minutesOf = (ws: Workout[]) => done(ws).reduce((a, w) => a + w.minutes, 0);
export const countOf = (ws: Workout[]) => done(ws).filter((w) => w.counts).length;

export const inRange = (ws: Workout[], from: ISODate, to: ISODate) => ws.filter((w) => w.date >= from && w.date <= to);

/** Veckor i rad med minst ett räknat pass. En påbörjad vecka utan pass bryter inte raden. */
export function weekStreak(ws: Workout[], today: ISODate): number {
  const weeks = new Set(done(ws).filter((w) => w.counts).map((w) => mondayOf(w.date)));
  let m = mondayOf(today);
  let n = 0;
  if (!weeks.has(m)) m = addDays(m, -7);
  while (weeks.has(m)) {
    n++;
    m = addDays(m, -7);
  }
  return n;
}

export interface WeekBar {
  monday: ISODate;
  minutes: number;
  current: boolean;
}
export function weekBars(ws: Workout[], today: ISODate, n = 8): WeekBar[] {
  const cur = mondayOf(today);
  return Array.from({ length: n }, (_, i) => {
    const monday = addDays(cur, (i - n + 1) * 7);
    return { monday, minutes: minutesOf(inRange(ws, monday, addDays(monday, 6))), current: monday === cur };
  });
}

export type Period = 'vecka' | 'manad' | 'ar';
export function periodRange(p: Period, today: ISODate): [ISODate, ISODate] {
  if (p === 'vecka') return [mondayOf(today), addDays(mondayOf(today), 6)];
  if (p === 'manad') return [`${today.slice(0, 7)}-01`, `${today.slice(0, 7)}-31`];
  return [`${today.slice(0, 4)}-01-01`, `${today.slice(0, 4)}-12-31`];
}

export interface Totals {
  minutes: number;
  count: number;
  run: { km: number; longest: number; count: number };
  swim: { meters: number; count: number; hundreds: number };
  gym: { count: number; lift: { name: string; from: number; to: number } | null };
}
export function totals(all: Workout[]): Totals {
  const ws = done(all).sort((a, b) => a.date.localeCompare(b.date));
  const runs = ws.filter((w) => w.type === 'lop' || w.type === 'springga');
  const swims = ws.filter((w) => w.type === 'sim');
  const gym = ws.filter((w) => w.type === 'styrka');
  return {
    minutes: minutesOf(ws),
    count: countOf(ws),
    run: { km: runs.reduce((a, w) => a + (w.km ?? 0), 0), longest: Math.max(0, ...runs.map((w) => w.km ?? 0)), count: runs.length },
    swim: { meters: swims.reduce((a, w) => a + (w.meters ?? 0), 0), count: swims.length, hundreds: Math.max(0, ...swims.map((w) => w.hundreds ?? 0)) },
    gym: { count: gym.length, lift: lifts(gym)[0] ?? null },
  };
}

/** Viktutveckling per övning, största ökningen först. */
export function lifts(all: Workout[]): { id: string; name: string; from: number; to: number }[] {
  const m = new Map<string, number[]>();
  for (const w of done(all).sort((a, b) => a.date.localeCompare(b.date)))
    for (const e of w.gym ?? []) {
      const top = Math.max(0, ...e.sets.filter((s) => s.done).map((s) => s.weight));
      if (top > 0) m.set(e.exerciseId, [...(m.get(e.exerciseId) ?? []), top]);
    }
  return [...m.entries()]
    .map(([id, v]) => ({ id, name: getExercise(id).name, from: v[0], to: v[v.length - 1] }))
    .sort((a, b) => b.to - b.from - (a.to - a.from) || b.to - a.to);
}
