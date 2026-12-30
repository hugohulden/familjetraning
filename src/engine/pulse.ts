/**
 * Ungefärlig puls för löpning och springgå. Börjar som en uppskattning från maxpulsen och
 * flyttas sedan sakta efter passen: vilken puls det blev och hur det kändes.
 */
import type { Workout } from '../db/db';
import type { AppSettings } from '../plan/settings';

export type PulseKind = 'lop' | 'springga';
export interface Pulse {
  /** Runt den här pulsen, jämnt femtal. */
  aim: number;
  low: number;
  high: number;
  /** Antal egna pass som målet bygger på. */
  runs: number;
}
type PulseSettings = Pick<AppSettings, 'maxHr' | 'birthYear' | 'remoteMaxHr'>;

const START: Record<PulseKind, number> = { lop: 0.74, springga: 0.7 };
/** Glappet åt båda hållen. */
const SPREAD = 15;
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export const validMax = (n: number | null | undefined): n is number => !!n && n >= 120 && n <= 220;

/** Egen maxpuls går före klockans, som går före åldern. */
export function maxPulse(s: PulseSettings, year: number): number | null {
  if (validMax(s.maxHr)) return s.maxHr;
  if (validMax(s.remoteMaxHr)) return s.remoteMaxHr;
  const age = s.birthYear ? year - s.birthYear : 0;
  return age >= 15 && age <= 100 ? Math.round(208 - 0.7 * age) : null;
}

/** before: bara pass som loggats före det här passet räknas (för omdömet i efterhand). */
export function pulseFor(kind: PulseKind, s: PulseSettings, workouts: Workout[], day: string, before?: Workout): Pulse | null {
  const max = maxPulse(s, Number(day.slice(0, 4)));
  if (!max) return null;
  let aim = START[kind] * max;
  let runs = 0;
  const list = workouts
    .filter((w) => w.status === 'done' && w.type === kind && w.minutes >= 15 && w.avgHr && w.avgHr >= 80 && w.avgHr <= max && (w.pain ?? 0) < 4)
    .filter((w) => !before || (w.id !== before.id && w.date < before.date))
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
  for (const w of list) {
    const hr = w.avgHr!;
    const goal = w.feel === 'tungt' ? Math.min(hr, aim) - 5 : w.feel === 'latt' ? Math.max(hr, aim) + 3 : hr;
    // Små steg, och mindre när frågan om känslan inte är besvarad.
    aim = clamp(aim + clamp((goal - aim) * (w.feel ? 0.3 : 0.15), -4, 4), 0.62 * max, 0.78 * max);
    runs++;
  }
  const a = Math.round(aim / 5) * 5;
  return { aim: a, low: a - SPREAD, high: a + SPREAD, runs };
}

export function pulseVerdict(avg: number, p: Pulse): string {
  if (avg > p.high) return 'Lite högt. Sänk farten nästa gång, eller gå en bit när pulsen drar iväg.';
  if (avg < p.low) return 'Lågt och lugnt. Känns det bra kan du öka farten lite.';
  return 'Precis lagom.';
}

/** Pulsmålen till klockan, i procent av tröskelpulsen i Intervals. Utan tröskelpuls används zon 2. */
export function watchZones(p: Pulse | null, lthr: number | null | undefined): { run: string; walk: string } {
  if (!p || !lthr || lthr < 100 || lthr > 210) return { run: 'Z2 HR', walk: 'Z1-Z2 HR' };
  const hi = Math.min(105, Math.round((p.high / lthr) * 100));
  const lo = Math.min(hi - 5, Math.round((p.low / lthr) * 100));
  return { run: `${lo}-${hi}% LTHR`, walk: `${Math.min(50, lo)}-${hi}% LTHR` };
}
