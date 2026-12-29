/** Styrkepassens innehåll per vecka och viktprogressionen. Ren logik utan databas. */
import { GYM, getExercise, type Exercise, type GymSlot } from '../plan/exercises';
import { isLight } from './calendar';

export interface GymItem {
  slotId: string;
  pair: number;
  pairName: string;
  exerciseId: string;
  sets: number;
  reps: [number, number];
  remember?: boolean;
}

/** v1–3: 2 set. v5–7: 3 set i par 1–2. v9+: 3 set i par 1–3. Lätta veckor: 2 set och inget extra par. */
export function setsFor(week: number, pair: number): number {
  if (isLight(week)) return week <= 4 && pair === 2 ? 1 : 2;
  if (week <= 3 || pair >= 3) return 2;
  if (week <= 7) return pair <= 1 ? 3 : 2;
  return 3;
}

export function gymMinutes(week: number): number {
  if (isLight(week)) return 25;
  if (week <= 3) return 30;
  return week <= 7 ? 40 : 45;
}

function defaultFor(s: GymSlot, week: number): string {
  // Vartannat block om 8 veckor byts några övningar mot liknande.
  const block = Math.floor((Math.max(1, week) - 1) / 8);
  return block % 2 === 1 && s.alt ? s.alt : s.ex;
}

export const repsFor = (s: GymSlot, exerciseId: string): [number, number] => {
  if (s.repsBy?.[exerciseId]) return s.repsBy[exerciseId];
  return getExercise(exerciseId).seconds ? [30, 45] : s.reps;
};

export function findSlot(id: string): GymSlot | undefined {
  return [...GYM.A.pairs, ...GYM.B.pairs].flatMap((p) => p.slots).find((s) => s.id === id);
}

export function gymItems(variant: 'A' | 'B', week: number, choices: Record<string, string>): GymItem[] {
  const out: GymItem[] = [];
  GYM[variant].pairs.forEach((p, pi) => {
    if (p.from && (week < p.from || isLight(week))) return;
    for (const s of p.slots) {
      if (s.onlyWith) {
        const other = p.slots.find((x) => x.id === s.onlyWith!.slot)!;
        if ((choices[other.id] ?? defaultFor(other, week)) !== s.onlyWith.ex) continue;
      }
      const exerciseId = choices[s.id] ?? defaultFor(s, week);
      out.push({ slotId: s.id, pair: pi, pairName: p.name, exerciseId, sets: setsFor(week, pi), reps: repsFor(s, exerciseId), remember: s.remember });
    }
  });
  return out;
}

// ---------------------------------------------------------------- Progression

export interface DoneSet {
  weight: number;
  reps: number;
}
export type Feel = 'latt' | 'lagom' | 'tungt';
export interface GymHistory {
  date: string;
  sets: DoneSet[];
  /** Antal planerade set den gången. */
  planned: number;
  feel?: Feel;
  light?: boolean;
}
export interface Suggestion {
  weight: number;
  reps: number;
  kind: 'forsta' | 'oka' | 'samma' | 'sank' | 'latt';
  text: string;
}

export function stepFor(e: Exercise, cableStep: number): number {
  return e.kind === 'kabel' ? cableStep : e.kind === 'platta' ? 5 : 2.5;
}

const kg = (n: number) => `${String(Math.round(n * 100) / 100).replace('.', ',')} kg`;

/**
 * Dubbel progression: upp ett steg först när toppen av repsintervallet nås i alla set.
 * "För lätt" räcker med nästan toppen. "För tungt" eller smärta stoppar ökningen. Aldrig mer än ett steg.
 */
export function suggest(o: {
  exercise: Exercise;
  reps: [number, number];
  /** Äldst först. */
  history: GymHistory[];
  light: boolean;
  cableStep: number;
  /** Smärtregeln: 'hold' = ingen ökning, 'back' = ett steg ner. */
  pain?: 'hold' | 'back';
}): Suggestion {
  const { exercise: e, reps, light, cableStep, pain } = o;
  const step = stepFor(e, cableStep);
  const [lo, hi] = reps;
  const real = o.history.filter((h) => h.sets.length > 0);
  const unit = e.seconds ? 's' : 'reps';
  const last = real[real.length - 1];
  if (!last) {
    const free = e.start === 0;
    return { weight: e.start, reps: lo, kind: 'forsta', text: free ? 'Första gången: börja utan extra vikt. Du ska ha 2–3 kvar i tanken.' : 'Första gången: börja lätt och hitta en vikt där du har 2–3 kvar i tanken.' };
  }
  const w = Math.max(...last.sets.map((s) => s.weight));
  const top = last.sets.filter((s) => s.weight === w);
  const least = Math.min(...last.sets.map((s) => s.reps));
  const goal = Math.min(hi, Math.max(lo, Math.min(...top.map((s) => s.reps)) + (light ? 0 : 1)));
  if (light) return { weight: w, reps: lo, kind: 'latt', text: 'Lätt vecka: samma vikt, färre set. Spara lite extra.' };
  if (pain === 'back') return { weight: Math.max(0, w - step), reps: lo, kind: 'sank', text: 'Ont två veckor i rad – vi går ner ett steg.' };
  const allSets = last.sets.length >= last.planned && top.length === last.sets.length;
  const reached = allSets && least >= hi;
  const easyEnough = allSets && last.feel === 'latt' && least >= Math.max(lo, hi - 1);
  if (pain === 'hold' && (reached || easyEnough)) return { weight: w, reps: hi, kind: 'samma', text: 'Du hade ont förra veckan – samma vikt idag.' };
  if (last.feel === 'tungt' && reached) return { weight: w, reps: hi, kind: 'samma', text: 'Det kändes tungt sist – samma vikt en gång till.' };
  if (reached || easyEnough) {
    if (e.seconds || (e.kind === 'kropp' && !['chins', 'chins-under'].includes(e.id))) return { weight: w, reps: hi, kind: 'samma', text: `Starkt! Gör dem långsammare i stället för fler.` };
    return { weight: w + step, reps: lo, kind: 'oka', text: `Du klarade ${hi} ${unit} i alla set – upp till ${kg(w + step)}.` };
  }
  const prev = real[real.length - 2];
  const missed = (h: GymHistory | undefined) => !!h && h.sets.length > 0 && Math.max(...h.sets.map((s) => s.reps)) < lo && Math.max(...h.sets.map((s) => s.weight)) >= w;
  if (w > 0 && missed(last) && (missed(prev) || last.feel === 'tungt')) return { weight: Math.max(0, w - step), reps: lo, kind: 'sank', text: `Det blev för få reps – ner till ${kg(Math.max(0, w - step))}.` };
  const target = goal;
  return { weight: w, reps: target, kind: 'samma', text: e.kind === 'kropp' || w === 0 ? `Sikta på ${target} ${unit} i alla set.` : `Klarar du ${hi} i alla set med 2–3 kvar i tanken? Då föreslår appen ${kg(w + step)} nästa gång.` };
}

/** Tyngsta vikt som inte lyfts tidigare. Första gången räknas inte. */
export function isRecord(sets: DoneSet[], history: GymHistory[]): boolean {
  const before = history.flatMap((h) => h.sets.map((s) => s.weight));
  return sets.length > 0 && before.length > 0 && Math.max(...sets.map((s) => s.weight)) > Math.max(...before);
}

