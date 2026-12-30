/** Passen som pappa och mamma kör ihop, och vilken tid de har bestämt. */
import type { ProfileId } from '../plan/profiles';
import type { Session } from '../plan/types';
import { isSwimWeek } from './calendar';

/** Pass-plats → gemensamt namn, lika i bådas appar. Pappas löpning och mammas springgå är samma tillfälle. */
const JOINT: Record<string, string> = { 'lop-kort': 'lop', springga: 'lop', 'styrka-a': 'styrka-a', 'styrka-b': 'styrka-b', sim: 'sim' };
const DEFAULT_TIME: Record<string, string> = { lop: '16:30', 'styrka-a': '17:30', 'styrka-b': '10:00', sim: '14:00' };

/** "3:styrka-a" → "17:30" */
export type Times = Record<string, string>;

export const jointKey = (x: Pick<Session, 'week' | 'slotId'>): string | null => (JOINT[x.slotId] ? `${x.week}:${JOINT[x.slotId]}` : null);

export interface Joint {
  key: string;
  x: Session;
  label: string;
  /** Pappas telefon vet inte än vilka fredagar mamma simmar. */
  maybe: boolean;
}

export function jointSessions(sessions: Session[], profile: ProfileId, simStart: string | null): Joint[] {
  return sessions.flatMap((x) => {
    const key = jointKey(x);
    if (!key) return [];
    const guess = x.slotId === 'sim' && profile === 'pappa';
    if (guess && simStart && !isSwimWeek(x.week, simStart)) return [];
    return [{ key, x, label: x.type === 'styrka' ? x.title : x.type === 'sim' ? 'Sim' : 'Löpning', maybe: guess && !simStart }];
  });
}

/** Senast valda tid för samma pass, annars ett rimligt förslag. */
export function suggestTime(j: Joint, times: Times): string {
  const kind = j.key.split(':')[1];
  for (let w = j.x.week; w >= 1; w--) if (times[`${w}:${kind}`]) return times[`${w}:${kind}`];
  return j.x.time ?? DEFAULT_TIME[kind];
}

const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Annat pass samma dag som tiden krockar med, t.ex. yogan. */
export function clash(j: Joint, time: string, sessions: Session[]): Session | null {
  const a = min(time);
  return sessions.find((o) => o.key !== j.x.key && o.date === j.x.date && !!o.time && a < min(o.time) + o.minutes && min(o.time) < a + j.x.minutes) ?? null;
}

export const validTime = (t: unknown): t is string => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
export const applyTimes = (sessions: Session[], times: Times): Session[] =>
  sessions
    .map((x) => {
      const k = jointKey(x);
      return k && times[k] ? { ...x, time: times[k] } : x;
    })
    .sort((a, b) => a.day - b.day || (a.time ?? '').localeCompare(b.time ?? ''));
