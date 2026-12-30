import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, today, type ISODate } from '../lib/dates';
import { num } from '../lib/format';
import { getExercise } from '../plan/exercises';
import { SECOND_SWIM } from '../plan/profiles';
import { DEFAULT_SETTINGS, type AppSettings } from '../plan/settings';
import type { Session, SessionType } from '../plan/types';
import { isLight, weekOf } from '../engine/calendar';
import { buildWeek, type Moves, type Week } from '../engine/plan';
import { signalsFrom, strengthPain } from '../engine/signals';
import type { Signals } from '../engine/running';
import { findSlot, gymItems, gymMinutes, isRecord, repsFor, setsFor, suggest, type Feel, type GymHistory } from '../engine/strength';
import { applyTimes, type Times } from '../engine/together';
import { swimHundreds, swimTotal } from '../engine/swim';
import { db, uid, type GymEntry, type PostStats, type Workout } from './db';

// ---------------------------------------------------------------- Inställningar

export async function loadSettings(): Promise<AppSettings> {
  const saved = (await db.kv.get('settings'))?.value as Partial<AppSettings> | undefined;
  const s = { ...DEFAULT_SETTINGS, ...saved };
  // Pappor som började före måndagssimmet får det en gång. Tas det bort sedan kommer det inte tillbaka.
  if (saved?.slots && !saved.planVersion && s.profile === 'pappa' && !s.slots.some((x) => x.id === SECOND_SWIM)) {
    const taken = s.slots.some((x) => x.type === 'sim' && x.day === 0);
    s.slots = [{ id: SECOND_SWIM, type: 'sim', day: taken ? 4 : 0 }, ...s.slots];
  }
  return { ...s, planVersion: DEFAULT_SETTINGS.planVersion };
}
export async function saveSettings(patch: Partial<AppSettings>): Promise<void> {
  await db.transaction('rw', db.kv, async () => {
    await db.kv.put({ key: 'settings', value: { ...(await loadSettings()), ...patch } });
  });
}
export const useSettings = () => useLiveQuery(loadSettings, []);

// ---------------------------------------------------------------- Plan

export interface PlanData {
  signals: Signals;
  moves: Moves;
  workouts: Workout[];
  /** Tider som pappa och mamma bestämt ihop. */
  times: Times;
  simStart: string | null;
}
export async function loadPlanData(): Promise<PlanData> {
  const [workouts, moves, shared] = await Promise.all([db.workouts.toArray(), db.moves.toArray(), db.kv.get('delat')]);
  const { times = {}, simStart = null } = (shared?.value ?? {}) as { times?: Times; simStart?: string | null };
  return { workouts, signals: signalsFrom(workouts), moves: Object.fromEntries(moves.map((m) => [m.key, m.day])), times, simStart };
}
export const usePlanData = () => useLiveQuery(loadPlanData, []);

export const weekFrom = (week: number, s: AppSettings, d: PlanData): Week => {
  const w = buildWeek(week, s, d.signals, d.moves);
  return { ...w, sessions: applyTimes(w.sessions, d.times) };
};
export const logFor = (key: string, d: PlanData): Workout | undefined => d.workouts.find((w) => w.plannedKey === key && w.status === 'done');

export async function moveSession(s: Session, day: number): Promise<void> {
  if (day === s.baseDay) await db.moves.delete(s.key);
  else await db.moves.put({ key: s.key, day });
}

// ---------------------------------------------------------------- Logga

/** Passet loggas på dagens datum om det görs i samma vecka, annars på den planerade dagen. */
export function logDate(s: Session): ISODate {
  const t = today();
  return weekOf(t) === s.week && t <= addDays(s.date, 6) ? t : s.date;
}

export interface LogInput {
  minutes: number;
  km?: number;
  meters?: number;
  date?: ISODate;
  pain?: number;
  feel?: Feel;
  note?: string;
}

export async function logPlanned(s: Session, i: LogInput): Promise<Workout> {
  const date = i.date ?? logDate(s);
  const rec: Workout = {
    id: uid(),
    date,
    week: s.week,
    plannedKey: s.key,
    type: s.type,
    variant: s.variant,
    title: s.title,
    status: 'done',
    counts: s.counts,
    light: s.light,
    minutes: i.minutes,
    km: i.km,
    meters: i.meters ?? (s.swim ? swimTotal(s.swim) : undefined),
    hundreds: s.swim ? swimHundreds(s.swim) : undefined,
    pain: i.pain,
    feel: i.feel,
    checked: true,
    note: i.note,
    source: 'app',
    startedAt: Date.now(),
    createdAt: Date.now(),
  };
  return db.transaction('rw', db.workouts, async () => {
    // Dubbeltryck ska inte ge två pass.
    const old = await db.workouts.where('plannedKey').equals(s.key).filter((w) => w.status === 'done').first();
    if (old) return old;
    await db.workouts.put(rec);
    return rec;
  });
}

/** Surf i stället för ett planerat pass. Planens pass räknas som gjort, men stör inte löpning, styrka eller sim. */
export async function replaceWithSurf(s: Session, minutes: number): Promise<Workout> {
  const rec: Workout = { id: uid(), date: s.date, week: s.week, plannedKey: s.key, type: 'annat', title: 'Surf', status: 'done', counts: true, minutes, checked: true, source: 'app', startedAt: Date.now(), createdAt: Date.now() };
  return db.transaction('rw', db.workouts, async () => {
    const same = await db.workouts.where('plannedKey').equals(s.key).toArray();
    const old = same.find((w) => w.status === 'done');
    if (old) return old;
    // Ett styrkepass som öppnats men inte börjat på städas bort.
    await db.workouts.bulkDelete(same.map((w) => w.id));
    await db.workouts.put(rec);
    return rec;
  });
}
/** Passet är gjort som något annat än planen sa. */
export const isReplaced = (w?: Workout) => !!w?.plannedKey && w.type === 'annat';
export const hasDoneSets = (w?: Workout) => !!w?.gym?.some((e) => e.sets.some((x) => x.done));

export async function logExtra(i: LogInput & { title: string; type: SessionType; date: ISODate }): Promise<Workout> {
  const rec: Workout = { id: uid(), date: i.date, week: weekOf(i.date), plannedKey: null, type: i.type, title: i.title, status: 'done', counts: true, minutes: i.minutes, km: i.km, meters: i.meters, pain: i.pain, feel: i.feel, checked: true, source: 'app', startedAt: Date.now(), createdAt: Date.now() };
  await db.workouts.put(rec);
  return rec;
}

// ---------------------------------------------------------------- Styrka

export async function exerciseHistory(exerciseId: string, exceptId?: string): Promise<GymHistory[]> {
  const ws = await db.workouts.where('type').equals('styrka').toArray();
  return ws
    .filter((w) => w.status === 'done' && !w.noWeights && w.id !== exceptId)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)
    .flatMap((w) =>
      (w.gym ?? [])
        .filter((e) => e.exerciseId === exerciseId)
        .map((e) => ({ date: w.date, planned: e.planned, feel: w.feel, light: w.light, sets: e.sets.filter((s) => s.done).map((s) => ({ weight: s.weight, reps: s.reps })) })),
    );
}

type EntryBase = Pick<GymEntry, 'slotId' | 'pair' | 'pairName' | 'exerciseId' | 'reps' | 'planned' | 'remember'>;

async function makeEntry(b: EntryBase, week: number, s: AppSettings, signals: Signals, exceptId?: string): Promise<GymEntry> {
  const e = getExercise(b.exerciseId, s.customExercises);
  const history = await exerciseHistory(b.exerciseId, exceptId);
  const g = suggest({ exercise: e, reps: b.reps, history, light: isLight(week), cableStep: s.cableStep, pain: strengthPain(signals, week, s.foot) });
  const last = [...history].reverse().find((h) => h.sets.length);
  const best = last?.sets.reduce((a, x) => (x.weight > a.weight || (x.weight === a.weight && x.reps > a.reps) ? x : a));
  return {
    ...b,
    note: g.text,
    last: best ? setText(best.weight, best.reps, !!e.seconds) : null,
    sets: Array.from({ length: b.planned }, () => ({ weight: g.weight, reps: g.reps, done: false })),
  };
}

export const setText = (weight: number, reps: number, seconds = false) => (weight > 0 ? `${num(weight, 2)} kg × ${reps}${seconds ? ' s' : ''}` : `${reps} ${seconds ? 's' : 'reps'}`);

export const activeGym = () => db.workouts.where('status').equals('active').first();

export async function startGym(ses: Session): Promise<string> {
  const active = await db.workouts.where('status').equals('active').filter((w) => w.plannedKey === ses.key).first();
  if (active) return active.id;
  // Ett annat påbörjat pass utan gjorda set städas bort; med gjorda set sparas det som klart.
  for (const w of await db.workouts.where('status').equals('active').toArray()) {
    if (w.gym?.some((e) => e.sets.some((s) => s.done))) await finishGym(w.id);
    else await db.workouts.delete(w.id);
  }
  const s = await loadSettings();
  const { signals } = await loadPlanData();
  const gym: GymEntry[] = [];
  for (const it of gymItems(ses.variant === 'B' ? 'B' : 'A', ses.week, s.choices)) {
    gym.push(await makeEntry({ slotId: it.slotId, pair: it.pair, pairName: it.pairName, exerciseId: it.exerciseId, reps: it.reps, planned: it.sets, remember: it.remember }, ses.week, s, signals));
  }
  const rec: Workout = { id: uid(), date: logDate(ses), week: ses.week, plannedKey: ses.key, type: 'styrka', variant: ses.variant, title: ses.title, status: 'active', counts: true, light: ses.light, minutes: 0, gym, source: 'app', startedAt: Date.now(), createdAt: Date.now() };
  await db.workouts.put(rec);
  return rec.id;
}

/** Byter övning i pågående pass, och "från och med nu" även i kommande pass. */
export async function swapExercise(id: string, index: number, exerciseId: string, forward: boolean): Promise<void> {
  const w = await db.workouts.get(id);
  if (!w?.gym) return;
  const s = await loadSettings();
  const old = w.gym[index];
  const slot = findSlot(old.slotId);
  if (forward) await saveSettings({ choices: { ...s.choices, [old.slotId]: exerciseId } });
  const { signals } = await loadPlanData();
  const gym = [...w.gym];
  gym[index] = await makeEntry({ ...old, exerciseId, reps: slot ? repsFor(slot, exerciseId) : old.reps }, w.week, s, signals, id);
  // Nedsänkningarna hör till latsdrag: ta bort eller lägg till dem när valet ändras.
  if (old.slotId === 'B2') {
    const i = gym.findIndex((e) => e.slotId === 'B2n');
    if (exerciseId !== 'latsdrag' && i >= 0 && !gym[i].sets.some((x) => x.done)) gym.splice(i, 1);
    if (exerciseId === 'latsdrag' && i < 0) gym.splice(index + 1, 0, await makeEntry({ slotId: 'B2n', pair: old.pair, pairName: old.pairName, exerciseId: 'nedsankning', reps: [3, 3], planned: setsFor(w.week, old.pair) }, w.week, s, signals, id));
  }
  await db.workouts.update(id, { gym });
}

export async function addCustomExercise(name: string): Promise<string> {
  const s = await loadSettings();
  const same = s.customExercises.find((c) => c.name.toLowerCase() === name.trim().toLowerCase());
  if (same) return same.id;
  const id = `egen-${uid().slice(0, 8)}`;
  await saveSettings({ customExercises: [...s.customExercises, { id, name: name.trim() }] });
  return id;
}

/** Avslutar: bara avbockade set räknas. */
export async function finishGym(id: string, extra: Partial<Workout> = {}): Promise<Workout> {
  const w = (await db.workouts.get(id))!;
  const s = await loadSettings();
  let highlight: string | undefined;
  let bestGain = 0;
  const noWeights = w.status === 'done' ? w.noWeights : !s.logWeights;
  const gym = noWeights ? w.gym?.map((e) => ({ ...e, sets: e.sets.map((x) => ({ ...x, weight: 0 })) })) : w.gym;
  for (const e of noWeights ? [] : (w.gym ?? [])) {
    const sets = e.sets.filter((x) => x.done);
    const history = await exerciseHistory(e.exerciseId, id);
    if (!isRecord(sets, history)) continue;
    const top = sets.reduce((a, x) => (x.weight > a.weight ? x : a));
    const before = Math.max(...history.flatMap((h) => h.sets.map((x) => x.weight)));
    if (top.weight - before <= bestGain) continue;
    bestGain = top.weight - before;
    highlight = `${getExercise(e.exerciseId, s.customExercises).name.replace(' med skivstång', '')} ${setText(top.weight, top.reps)} · ny högsta`;
  }
  // Ett pass som legat öppet länge ska inte bli flera timmar långt.
  const minutes = w.status === 'done' ? w.minutes : Math.min(120, Math.max(1, Math.round((Date.now() - w.startedAt) / 60000)));
  const rec: Workout = { ...w, gym, noWeights, status: 'done', minutes, highlight, ...extra };
  await db.workouts.put(rec);
  return rec;
}

/** Passet är gjort, men utan att seten bockats av i appen. */
export async function finishWithoutSets(id: string): Promise<void> {
  const w = await db.workouts.get(id);
  if (w?.status === 'active') await db.workouts.put({ ...w, gym: undefined, status: 'done', minutes: gymMinutes(w.week) });
}

export const updateWorkout = (id: string, patch: Partial<Workout>) => db.workouts.update(id, patch);
export const deleteWorkout = (id: string) => db.workouts.delete(id);

/** Siffrorna som delas med familjen. */
export function statsOf(w: Workout): PostStats {
  const sets = w.gym?.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);
  return {
    date: w.date,
    minutes: w.minutes,
    ...(w.km ? { km: w.km } : {}),
    ...(w.meters ? { meters: w.meters } : {}),
    ...(sets ? { sets, exercises: w.gym!.filter((e) => e.sets.some((s) => s.done)).length } : {}),
    ...(w.highlight ? { highlight: w.highlight } : {}),
    ...(w.counts ? {} : { counts: false }),
  };
}

export function statsText(s: PostStats): string {
  return [s.km && `${num(s.km)} km`, s.meters && `${s.meters} m`, s.minutes && `${s.minutes} min`, s.exercises && `${s.exercises} övningar`, s.sets && `${s.sets} set`].filter(Boolean).join(' · ');
}
