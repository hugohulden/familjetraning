import Dexie, { type Table } from 'dexie';
import type { ISODate } from '../lib/dates';
import type { Feel } from '../engine/strength';
import type { SessionType, Slot } from '../plan/types';

export interface GymSet {
  weight: number;
  reps: number;
  done: boolean;
}
export interface GymEntry {
  slotId: string;
  pair: number;
  pairName: string;
  exerciseId: string;
  reps: [number, number];
  /** Planerat antal set. */
  planned: number;
  remember?: boolean;
  note: string;
  last: string | null;
  sets: GymSet[];
}

/** Ett loggat (eller pågående) pass, oavsett typ. */
export interface Workout {
  id: string;
  date: ISODate;
  week: number;
  plannedKey: string | null;
  type: SessionType;
  variant?: Slot['variant'];
  title: string;
  status: 'active' | 'done';
  counts: boolean;
  light?: boolean;
  minutes: number;
  km?: number;
  meters?: number;
  hundreds?: number;
  avgHr?: number;
  pain?: number;
  feel?: Feel;
  /** true när frågorna efter passet är besvarade eller överhoppade. */
  checked?: boolean;
  note?: string;
  gym?: GymEntry[];
  /** Styrkepass utan vikter. Påverkar inte viktförslagen. */
  noWeights?: boolean;
  highlight?: string;
  source: 'app' | 'intervals';
  externalId?: string;
  startedAt: number;
  createdAt: number;
  sharedId?: string;
}

export interface MoveRec {
  key: string;
  day: number;
}

/** Inlägg som väntar på nät. id = inläggets id i Supabase, så att inget dubbleras. */
export interface OutboxRec {
  id: string;
  kind: string;
  title: string;
  stats: PostStats;
  text: string;
  photos: { path: string; data: ArrayBuffer }[];
  createdAt: number;
  error?: string;
}

/** Siffrorna som följer med ett inlägg. Samma format i alla fyra apparna. */
export interface PostStats {
  date: ISODate;
  minutes?: number;
  km?: number;
  meters?: number;
  exercises?: number;
  sets?: number;
  highlight?: string;
  /** false = rörlighet, räknas inte som pass. */
  counts?: boolean;
}

export class AppDB extends Dexie {
  kv!: Table<{ key: string; value: unknown }, string>;
  workouts!: Table<Workout, string>;
  moves!: Table<MoveRec, string>;
  outbox!: Table<OutboxRec, string>;
  constructor(name = 'familjetraning') {
    super(name);
    this.version(1).stores({
      kv: 'key',
      workouts: 'id, date, week, status, plannedKey, externalId, type',
      moves: 'key',
      outbox: 'id, createdAt',
    });
  }
}

export const db = new AppDB();

export function uid(): string {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
