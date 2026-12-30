import { db, uid, type Workout } from '../db/db';
import { hasDoneSets, isReplaced, loadPlanData, loadSettings, saveSettings, weekFrom } from '../db/store';
import { PLAN_START, weekOf } from '../engine/calendar';
import { pulseFor, watchZones } from '../engine/pulse';
import { swimHundreds } from '../engine/swim';
import { addDays, mondayOf, today } from '../lib/dates';
import type { AppSettings } from '../plan/settings';
import { applyDiff, diffEvents, fetchActivities, fetchEvents, fetchRunPulse, findManual, matchPlanned, SyncError, toEvent, toImported, type Imported } from './intervals';

export interface SyncResult {
  message: string;
  error?: boolean;
}
const cfg = (s: AppSettings) => ({ apiKey: s.intervalsApiKey, athleteId: s.intervalsAthleteId, proxyUrl: s.intervalsProxyUrl });
const msgOf = (e: unknown) => (e instanceof SyncError ? e.message : 'Något gick fel mot Intervals.icu.');

let running: Promise<SyncResult> | null = null;
/** Hämtar pass från klockan och skickar sedan planen. Högst var 10:e minut om inte force. */
export function syncIntervals(force = false): Promise<SyncResult> {
  running ??= doSync(force).finally(() => (running = null));
  return running;
}

async function doSync(force: boolean): Promise<SyncResult> {
  const s = await loadSettings();
  if (!s.intervalsApiKey) return { message: 'Inte kopplad' };
  if (!force && s.lastSyncAt && !s.lastSyncError && Date.now() - Date.parse(s.lastSyncAt) < 10 * 60_000) return { message: s.lastSyncMessage ?? '' };
  const day = today();
  try {
    const oldest = s.lastSyncAt ? addDays(s.lastSyncAt.slice(0, 10), -3) : addDays(day < PLAN_START ? day : PLAN_START, -14);
    const acts = await fetchActivities(cfg(s), oldest, addDays(day, 1));
    let n = 0;
    for (const i of acts.map(toImported).filter((x): x is Imported => !!x).sort((a, b) => a.date.localeCompare(b.date))) if (await saveImported(i)) n++;
    const message = n ? `${n} ${n === 1 ? 'nytt pass' : 'nya pass'}` : 'Inga nya pass';
    // Pulsen är ett plus: går den inte att hämta fortsätter allt annat som vanligt.
    const hr = await fetchRunPulse(cfg(s)).catch(() => null);
    if (hr) await saveSettings({ remoteMaxHr: hr.max, remoteLthr: hr.lthr });
    await saveSettings({ lastSyncAt: new Date().toISOString(), lastSyncMessage: message, lastSyncError: false });
    await sendPlan();
    return { message };
  } catch (e) {
    await saveSettings({ lastSyncMessage: msgOf(e), lastSyncError: true });
    return { message: msgOf(e), error: true };
  }
}

/** Sparar ett pass från klockan. Svarar false om det redan fanns. */
export async function saveImported(i: Imported): Promise<boolean> {
  if (await db.workouts.where('externalId').equals(i.externalId).first()) return false;
  const s = await loadSettings();
  const data = await loadPlanData();
  const facts = { externalId: i.externalId, minutes: i.minutes, avgHr: i.avgHr, ...(i.kind === 'run' ? { km: Math.round(i.meters / 10) / 100 } : i.kind === 'swim' ? { meters: i.meters } : {}) };
  if (i.kind === 'gym') {
    // Samma pass är öppet i telefonen. Med bockade set väntar vi tills det avslutas, annars gäller klockan.
    for (const w of data.workouts.filter((x) => x.status === 'active' && x.date === i.date)) {
      if (hasDoneSets(w)) return false;
      await db.workouts.delete(w.id);
    }
  }
  const manual = findManual(i, data.workouts);
  if (manual) {
    await db.workouts.update(manual.id, facts);
    return true;
  }
  const week = weekOf(i.date);
  const taken = new Set(data.workouts.filter((w) => w.status === 'done' && w.plannedKey).map((w) => w.plannedKey!));
  const m = matchPlanned(i, weekFrom(week, s, data).sessions, taken);
  const rec: Workout = {
    id: uid(),
    date: i.date,
    week,
    plannedKey: m?.key ?? null,
    type: m?.type ?? (i.kind === 'gym' ? 'styrka' : i.kind === 'swim' ? 'sim' : s.types.springga && !s.types.lop ? 'springga' : 'lop'),
    variant: m?.variant,
    title: m?.title ?? (i.kind === 'gym' ? 'Styrka' : i.kind === 'swim' ? 'Simning' : 'Löpning'),
    status: 'done',
    counts: true,
    light: m?.light,
    hundreds: m?.swim ? swimHundreds(m.swim) : undefined,
    source: 'intervals',
    startedAt: Date.parse(`${i.date}T12:00:00`),
    createdAt: Date.now(),
    ...facts,
  };
  await db.workouts.put(rec);
  return true;
}

let sending: Promise<void> = Promise.resolve();
/** Lägger de kommande två veckornas löp-, springgå- och simpass i Intervals kalender. Körs i tur och ordning. */
export function sendPlan(): Promise<void> {
  sending = sending.then(doSend, doSend);
  return sending;
}

async function doSend() {
  const s = await loadSettings();
  if (!s.intervalsApiKey || !s.sendPlan) return;
  const day = today();
  const last = addDays(day, 13);
  try {
    const data = await loadPlanData();
    // Pass som ersatts med surf ska bort från klockan, gjorda pass får ligga kvar.
    const replaced = new Set(data.workouts.filter(isReplaced).map((w) => w.plannedKey!));
    const doneKeys = new Set(data.workouts.filter((w) => w.status === 'done' && w.plannedKey).map((w) => w.plannedKey!));
    const w = weekOf(day);
    const want = [w, w + 1, w + 2]
      .flatMap((n) => weekFrom(n, s, data).sessions)
      .filter((x) => x.date >= day && x.date <= last && !doneKeys.has(x.key))
      .map((x) => toEvent(x, s.poolLength, watchZones(x.type === 'lop' || x.type === 'springga' ? pulseFor(x.type, s, data.workouts, day) : null, s.remoteLthr)))
      .filter((x): x is NonNullable<typeof x> => !!x);
    // Från måndagen: ett missat pass som flyttats framåt ska flyttas, inte dubbleras.
    const have = await fetchEvents(cfg(s), mondayOf(day), addDays(mondayOf(day), 20));
    await applyDiff(cfg(s), diffEvents(want, have, day, new Set([...doneKeys].filter((k) => !replaced.has(k)))));
    await saveSettings({ lastPlanSentAt: new Date().toISOString(), lastPlanError: null });
  } catch (e) {
    await saveSettings({ lastPlanError: msgOf(e) });
  }
}
