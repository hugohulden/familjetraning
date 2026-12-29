/**
 * Löpning och springgå. Planen räknas fram vecka för vecka från loggen:
 * smärta och "för tungt" bromsar, missade pass gör det inte.
 */
import type { RunWalk } from '../plan/types';
import { isLight } from './calendar';

/** Vad som hände en vecka. undefined = inget loggat. */
export interface WeekSignal {
  /** Högsta smärta i veckans löp-, springgå- och styrkepass. */
  pain?: number;
  /** Högsta smärta i veckans springgåpass. */
  walkPain?: number;
  /** Något löppass kändes för tungt. */
  runHeavy?: boolean;
  walkHeavy?: boolean;
}
export type Signals = Record<number, WeekSignal | undefined>;

// ---------------------------------------------------------------- Pappas löpning

const RUN_TABLE: [number, number][] = [
  [35, 50],
  [35, 55],
  [40, 60],
  [40, 65],
  [40, 70],
  [45, 75],
  [45, 80],
  [45, 85],
  [45, 90],
];
/** Efter tabellen: håll 75–90 min med samma mjuka våg. */
const RUN_HOLD: [number, number][] = [
  [45, 80],
  [45, 85],
  [45, 90],
];

function runLevel(i: number): [number, number] {
  const n = Math.max(0, i);
  return n < RUN_TABLE.length ? RUN_TABLE[n] : RUN_HOLD[(n - RUN_TABLE.length) % RUN_HOLD.length];
}
function lightLevel(lastBuild: number): [number, number] {
  if (lastBuild <= 4) return [30, 45];
  if (lastBuild <= 7) return [35, 55];
  return [35, 60];
}

const PAIN_LIMIT = 4;

export interface RunWeek {
  short: number;
  long: number;
  note?: string;
}

export function runWeek(week: number, signals: Signals): RunWeek {
  let next = 0; // nivå för nästa vanliga vecka
  let last = 0; // senaste vanliga veckans nivå
  let note: string | undefined;
  for (let w = 1; w < week; w++) {
    const light = isLight(w);
    if (!light) {
      last = next;
      next = last + 1;
    }
    note = undefined;
    const s = signals[w];
    const hurt = (s?.pain ?? 0) >= PAIN_LIMIT;
    const hurtBefore = (signals[w - 1]?.pain ?? 0) >= PAIN_LIMIT;
    if (hurt && hurtBefore) {
      next = Math.min(next, Math.max(0, last - 1));
      note = 'Ont två veckor i rad – vi backar en vecka.';
    } else if (hurt) {
      next = Math.min(next, last);
      note = 'Du hade ont förra veckan – ingen ökning den här veckan.';
    } else if (s?.runHeavy) {
      next = Math.min(next, last);
      note = 'Förra veckan kändes tung – ingen ökning den här veckan.';
    }
  }
  const [short, long] = isLight(week) ? lightLevel(last) : runLevel(next);
  return { short, long, note };
}

// ---------------------------------------------------------------- Mammas springgå

const g = (km: number) => ({ kind: 'gang' as const, km });
const r = (km: number) => ({ kind: 'spring' as const, km });

function rw(...steps: RunWalk['steps']): RunWalk {
  const sum = (k: 'spring' | 'gang') => steps.reduce((a, b) => a + b.reps * b.steps.filter((x) => x.kind === k).reduce((c, x) => c + x.km, 0), 0);
  return { steps, runKm: sum('spring'), walkKm: sum('gang') };
}
const once = (...steps: RunWalk['steps'][number]['steps']) => ({ reps: 1, steps });

/** Varje steg körs två gånger innan nästa. */
export const WALK_STAGES: RunWalk[] = [
  rw(once(g(1)), { reps: 4, steps: [r(1), g(0.5)] }),
  rw(once(g(1)), { reps: 3, steps: [r(1.5), g(0.5)] }),
  rw(once(g(1)), { reps: 2, steps: [r(2.5), g(0.5)] }),
  rw(once(g(1), r(3), g(0.5), r(2.5))),
  rw(once(g(1), r(4), g(0.5), r(1.5))),
  rw(once(g(1), r(5), g(0.5), r(0.5))),
  rw(once(g(1), r(6))),
];
export const WALK_LIGHT: RunWalk = rw(once(g(1)), { reps: 3, steps: [r(1), g(0.5)] });

export interface WalkWeek {
  plan: RunWalk;
  stage: number;
  note?: string;
}

export function walkWeek(week: number, signals: Signals): WalkWeek {
  let next = 0; // plats i följden steg 1, steg 1, steg 2, steg 2 …
  let last = 0;
  let note: string | undefined;
  for (let w = 1; w < week; w++) {
    if (!isLight(w)) {
      last = next;
      next = last + 1;
    }
    note = undefined;
    const s = signals[w];
    const pain = s?.walkPain ?? 0;
    if (pain >= 5) {
      next = Math.min(next, Math.max(0, (Math.floor(last / 2) - 1) * 2));
      note = 'Foten gjorde ont förra gången – vi tar ett steg tillbaka.';
    } else if (pain >= 3) {
      next = Math.min(next, last);
      note = 'Foten kändes förra gången – samma pass igen.';
    } else if (s?.walkHeavy) {
      next = Math.min(next, last);
      note = 'Det kändes tungt förra gången – samma pass igen.';
    }
  }
  const stage = Math.min(Math.floor(next / 2), WALK_STAGES.length - 1);
  return isLight(week) ? { plan: WALK_LIGHT, stage: -1, note } : { plan: WALK_STAGES[stage], stage, note };
}

const km = (n: number) => (n < 1 ? `${n * 1000} m` : `${String(n).replace('.', ',')} km`);

export function runWalkText(p: RunWalk): string {
  return p.steps
    .map((b) => {
      const inner = b.steps.map((s) => `${km(s.km)} ${s.kind === 'gang' ? 'gång' : 'spring'}`).join(' + ');
      return b.reps > 1 ? `${b.reps}×(${inner})` : inner;
    })
    .join(' + ');
}

/** Ungefärlig tid: lugn löpning 7:30/km, gång 11:00/km. */
export const runWalkMinutes = (p: RunWalk): number => Math.round((p.runKm * 7.5 + p.walkKm * 11) / 5) * 5;
