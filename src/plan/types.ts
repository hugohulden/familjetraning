import type { ISODate } from '../lib/dates';

/** Passtyper. "fast" = pass med klockslag (yoga, Cross Challenge). "annat" = eget pass utanför planen. */
export type SessionType = 'lop' | 'springga' | 'styrka' | 'sim' | 'fast' | 'annat';
export type PlanType = Exclude<SessionType, 'annat'>;

/** En återkommande plats i veckan. day: 0 = måndag … 6 = söndag. */
export interface Slot {
  id: string;
  type: PlanType;
  day: number;
  variant?: 'kort' | 'lang' | 'A' | 'B';
  title?: string;
  time?: string;
  minutes?: number;
  /** false = syns och kan bockas av, men räknas inte i "pass gjorda" (yoga). */
  counts?: boolean;
  everyOther?: boolean;
  with?: string;
}

export interface SwimBlock {
  reps: number;
  m: number;
  rest?: number;
  note?: string;
}

export interface RunStep {
  kind: 'spring' | 'gang';
  km: number;
}
export interface RunWalk {
  steps: { reps: number; steps: RunStep[] }[];
  runKm: number;
  walkKm: number;
}

export interface Session {
  key: string;
  week: number;
  slotId: string;
  type: PlanType;
  variant?: Slot['variant'];
  day: number;
  /** Dagen enligt schemat, före eventuell flytt. */
  baseDay: number;
  date: ISODate;
  title: string;
  /** Tre–fyra bokstäver till veckoremsan. */
  short: string;
  minutes: number;
  time?: string;
  counts: boolean;
  /** Tungt för benen (löp, springgå, styrka) – används när pass flyttas. */
  heavy: boolean;
  light: boolean;
  with?: string;
  summary: string;
  detail: string;
  runWalk?: RunWalk;
  swim?: SwimBlock[];
}
