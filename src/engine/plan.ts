/** Bygger en vecka: schemat + veckans innehåll + flyttade pass. */
import { addDays, type ISODate } from '../lib/dates';
import { GYM, getExercise, shortName } from '../plan/exercises';
import { SECOND_SWIM } from '../plan/profiles';
import type { AppSettings } from '../plan/settings';
import type { Session, Slot } from '../plan/types';
import { isLight, isSwimWeek, mondayOfWeek } from './calendar';
import { runWalkMinutes, runWalkText, runWeek, walkWeek, type Signals } from './running';
import { gymItems, gymMinutes } from './strength';
import { secondSwim, swimKind, swimLines, swimMinutes, swimTotal, swimWeek } from './swim';

export type PlanSettings = Pick<AppSettings, 'types' | 'slots' | 'shortSwim' | 'swimStart' | 'choices' | 'customExercises'>;
/** Flyttade pass: pass-nyckel → ny dag (0–6) i samma vecka. */
export type Moves = Record<string, number>;

export interface Week {
  week: number;
  monday: ISODate;
  light: boolean;
  sessions: Session[];
}

const num = (n: number) => String(n).replace('.', ',');
export const thousands = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');

export function buildWeek(week: number, s: PlanSettings, signals: Signals = {}, moves: Moves = {}): Week {
  const monday = mondayOfWeek(week);
  const light = isLight(week);
  if (week < 1) return { week, monday, light: false, sessions: [] };
  const sessions = s.slots
    .filter((x) => s.types[x.type])
    .filter((x) => !x.everyOther || isSwimWeek(week, s.swimStart))
    .map((x) => makeSession(x, week, s, signals, light))
    .map((x) => {
      const day = moves[x.key] ?? x.baseDay;
      return { ...x, day, date: addDays(monday, day) };
    })
    .sort((a, b) => a.day - b.day || (a.time ?? '').localeCompare(b.time ?? ''));
  return { week, monday, light, sessions };
}

function makeSession(x: Slot, week: number, s: PlanSettings, signals: Signals, light: boolean): Session {
  const base = { key: `${week}:${x.id}`, week, slotId: x.id, type: x.type, variant: x.variant, day: x.day, baseDay: x.day, date: '', time: x.time, with: x.with, light, counts: x.counts !== false };
  switch (x.type) {
    case 'lop': {
      const r = runWeek(week, signals);
      const minutes = x.variant === 'lang' ? r.long : r.short;
      return {
        ...base,
        title: x.variant === 'lang' ? 'Långpass' : 'Lugn löpning',
        short: 'Löp',
        minutes,
        heavy: true,
        summary: `${minutes} min i pratfart`,
        detail: [r.note, 'Du ska kunna prata i hela meningar hela vägen. Inga intervaller.'].filter(Boolean).join(' '),
      };
    }
    case 'springga': {
      const r = walkWeek(week, signals);
      return {
        ...base,
        title: 'Springgå',
        short: 'Gå',
        minutes: runWalkMinutes(r.plan),
        heavy: true,
        runWalk: r.plan,
        summary: `${num(r.plan.runKm)} km löpning · ${num(r.plan.walkKm)} km gång`,
        detail: [r.note, `${runWalkText(r.plan)}. Lugn takt. Gör det ont – gå resten.`].filter(Boolean).join(' '),
      };
    }
    case 'styrka': {
      const v = x.variant === 'B' ? 'B' : 'A';
      const items = gymItems(v, week, s.choices);
      const names = items.map((i) => shortName(getExercise(i.exerciseId, s.customExercises))).join(', ');
      return {
        ...base,
        variant: v,
        title: `Styrka ${v}`,
        short: 'Sty',
        minutes: gymMinutes(week),
        heavy: true,
        summary: `${items.length} övningar i par`,
        detail: names.charAt(0).toUpperCase() + names.slice(1),
      };
    }
    case 'sim': {
      const bl = x.id === SECOND_SWIM ? secondSwim(week, s.shortSwim) : swimWeek(week, s.shortSwim);
      return {
        ...base,
        title: `Sim ${swimKind(bl).toLowerCase()}`,
        short: 'Sim',
        minutes: swimMinutes(bl, s.shortSwim),
        heavy: false,
        swim: bl,
        summary: `${thousands(swimTotal(bl))} m`,
        detail: swimLines(bl).join(' + '),
      };
    }
    default:
      return { ...base, title: x.title || 'Fast pass', short: x.title === 'Cross Challenge' ? 'CC' : (x.title || 'Pass').slice(0, 4).trim(), minutes: x.minutes ?? 45, heavy: false, summary: x.time ? `kl. ${x.time}` : `${x.minutes ?? 45} min`, detail: x.counts === false ? 'Rörlighet. Räknas i minuter men inte som träningspass.' : '' };
  }
}

export const gymInfo = (v: 'A' | 'B') => GYM[v];

/**
 * Varnar när ett flyttat ben-/löppass hamnar samma dag som eller dagen intill ett annat.
 * Grannar som passet redan hade på sin gamla dag varnas det inte för.
 */
export function moveWarning(moved: Session, toDate: ISODate, others: Session[]): string | null {
  if (!moved.heavy) return null;
  const dist = (a: ISODate, b: ISODate) => Math.abs(Math.round((Date.parse(a) - Date.parse(b)) / 86400000));
  const heavy = others.filter((o) => o.heavy && o.key !== moved.key);
  const same = heavy.find((o) => o.date === toDate);
  if (same) return `${same.title} ligger samma dag. Två tunga pass för benen på en dag är mycket.`;
  const next = heavy.find((o) => dist(o.date, toDate) === 1 && dist(o.date, moved.date) !== 1);
  return next ? `${next.title} ligger dagen ${next.date < toDate ? 'innan' : 'efter'}. Det blir två tunga ben-/löppass i rad.` : null;
}
