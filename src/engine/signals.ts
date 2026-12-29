import type { Workout } from '../db/db';
import type { Signals, WeekSignal } from './running';

/** Sammanfattar loggen per vecka till det planen bryr sig om. */
export function signalsFrom(workouts: Workout[]): Signals {
  const out: Record<number, WeekSignal> = {};
  for (const w of workouts) {
    if (w.status !== 'done') continue;
    const s = (out[w.week] ??= {});
    if (w.pain != null && ['lop', 'springga', 'styrka'].includes(w.type)) s.pain = Math.max(s.pain ?? 0, w.pain);
    if (w.pain != null && w.type === 'springga') s.walkPain = Math.max(s.walkPain ?? 0, w.pain);
    if (w.feel === 'tungt' && w.type === 'lop') s.runHeavy = true;
    if (w.feel === 'tungt' && w.type === 'springga') s.walkHeavy = true;
  }
  return out;
}

/** Smärtregeln för styrkans vikter. Gäller inte den med skadad fot – där är bara löpningen begränsad. */
export function strengthPain(signals: Signals, week: number, foot: boolean): 'hold' | 'back' | undefined {
  if (foot) return undefined;
  const hurt = (w: number) => (signals[w]?.pain ?? 0) >= 4;
  if (!hurt(week - 1)) return undefined;
  return hurt(week - 2) ? 'back' : 'hold';
}
