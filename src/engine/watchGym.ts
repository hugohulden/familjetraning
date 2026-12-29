/** Styrkepassen som de läggs in i Garmin Connect: varv per par, och när de behöver ändras. */
import { GARMIN_NAMES } from '../plan/garminNames';
import { getExercise } from '../plan/exercises';
import { isLight } from './calendar';
import { gymItems } from './strength';

export interface WatchPair {
  name: string;
  rounds: number;
  items: { slotId: string; name: string; garmin: string | null; amount: string }[];
}

/** Lätta veckor använder veckan före, så att passet på klockan inte behöver ändras. */
const baseWeek = (week: number) => (isLight(week) ? week - 1 : week);

export function watchPairs(variant: 'A' | 'B', week: number, choices: Record<string, string>, custom: { id: string; name: string }[] = []): WatchPair[] {
  const out: WatchPair[] = [];
  for (const i of gymItems(variant, baseWeek(Math.max(1, week)), choices)) {
    let p = out.find((x) => x.name === i.pairName);
    if (!p) out.push((p = { name: i.pairName, rounds: i.sets, items: [] }));
    const e = getExercise(i.exerciseId, custom);
    p.items.push({ slotId: i.slotId, name: e.name, garmin: GARMIN_NAMES[i.exerciseId] ?? null, amount: `${i.reps[1]} ${e.seconds ? 's' : 'reps'}${e.per ? `/${e.per}` : ''}` });
  }
  return out;
}

/** Första veckan då passet ser annorlunda ut än nu. */
export function nextChange(week: number, choices: Record<string, string>): number | null {
  const w = Math.max(1, week);
  const key = (n: number) => JSON.stringify([watchPairs('A', n, choices), watchPairs('B', n, choices)]);
  for (let n = w + 1; n <= w + 16; n++) if (key(n) !== key(w)) return n;
  return null;
}
