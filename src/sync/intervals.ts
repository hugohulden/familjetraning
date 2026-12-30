/**
 * Intervals.icu: tolkning av pass från klockan, matchning mot planen och planerade pass åt andra hållet.
 * Ren logik + nätverksanrop. Anpassat från traningsapp.
 */
import type { Workout } from '../db/db';
import { diffDays, type ISODate } from '../lib/dates';
import type { RunWalk, Session, SwimBlock } from '../plan/types';

export interface IntervalsActivity {
  id: string;
  start_date_local: string;
  type?: string;
  name?: string;
  distance?: number;
  moving_time?: number;
  elapsed_time?: number;
  average_heartrate?: number;
}

export interface Imported {
  externalId: string;
  date: ISODate;
  kind: 'run' | 'swim' | 'gym';
  meters: number;
  minutes: number;
  avgHr?: number;
  name: string;
}

export function toImported(a: IntervalsActivity): Imported | null {
  const kind = /run/i.test(a.type ?? '') ? 'run' : /swim/i.test(a.type ?? '') ? 'swim' : a.type === 'WeightTraining' ? 'gym' : null;
  // För simning och styrka räknas vilan som träningstid.
  const sec = kind === 'swim' || kind === 'gym' ? a.elapsed_time || a.moving_time || 0 : a.moving_time || a.elapsed_time || 0;
  if (!kind || !sec) return null;
  if (kind === 'gym' ? sec < 300 : !a.distance || a.distance < 200) return null;
  return {
    externalId: `intervals:${a.id}`,
    date: a.start_date_local.slice(0, 10),
    kind,
    meters: Math.round(a.distance ?? 0),
    minutes: Math.max(1, Math.round(sec / 60)),
    avgHr: a.average_heartrate ? Math.round(a.average_heartrate) : undefined,
    name: a.name ?? '',
  };
}

const fits = (kind: Imported['kind'], type: string) => (kind === 'run' ? type === 'lop' || type === 'springga' : type === (kind === 'gym' ? 'styrka' : 'sim'));
/** Cross Challenge och liknande körs ofta som styrka på klockan. Yogan räknas inte hit. */
const isClass = (x: { type: string; counts: boolean }) => x.type === 'fast' && x.counts;

/** Samma dag först, annars närmaste ogjorda pass av samma slag inom två dagar. Vid lika: närmast i tid. */
export function matchPlanned(i: Imported, sessions: Session[], taken: Set<string>): Session | null {
  const gap = (s: Session) => Math.abs(diffDays(s.date, i.date));
  const off = (s: Session) => Math.abs(s.minutes - i.minutes);
  if (i.kind === 'gym' && !sessions.some((s) => s.type === 'styrka' && s.date === i.date && !taken.has(s.key))) {
    const cls = sessions.filter((s) => isClass(s) && s.date === i.date);
    if (cls.length) return cls.find((s) => !taken.has(s.key)) ?? null;
  }
  return sessions.filter((s) => fits(i.kind, s.type) && !taken.has(s.key) && gap(s) <= 2).sort((a, b) => gap(a) - gap(b) || off(a) - off(b))[0] ?? null;
}

/** Redan loggat för hand samma dag? Då fylls det på med klockans siffror. */
export function findManual(i: Imported, logs: Workout[]): Workout | undefined {
  if (i.kind === 'gym') {
    const same = logs.filter((w) => w.status === 'done' && !w.externalId && w.date === i.date);
    return same.find((w) => w.type === 'styrka') ?? same.find(isClass);
  }
  const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(3, b * 0.25);
  return logs
    .filter((w) => w.status === 'done' && !w.externalId && w.date === i.date && fits(i.kind, w.type))
    .find((w) => near(w.minutes, i.minutes) || (w.km != null && near(w.km * 1000, i.meters)) || (w.meters != null && near(w.meters, i.meters)));
}

// ---------------------------------------------------------------- Planerade pass → klockan

export interface PlannedEvent {
  external_id: string;
  category: 'WORKOUT';
  start_date_local: string;
  type: 'Run' | 'Swim';
  name: string;
  description: string;
  moving_time: number;
}
const PREFIX = 'familjetraning:';

const km = (n: number) => `${n}km`;

/** Stegen i Intervals textformat. m betyder minuter där, meter skrivs mtr. */
type Zones = { run: string; walk: string };
const Z2: Zones = { run: 'Z2 HR', walk: 'Z1-Z2 HR' };
export function runText(minutes: number, rw?: RunWalk, z: Zones = Z2): string {
  if (!rw) return `- Lugnt, prata hela tiden ${minutes}m ${z.run}`;
  const line = (s: { kind: string; km: number }) => (s.kind === 'gang' ? `- Gång ${km(s.km)} ${z.walk}` : `- Spring lugnt ${km(s.km)} ${z.run}`);
  return rw.steps.map((b) => [...(b.reps > 1 ? [`${b.reps}x`] : []), ...b.steps.map(line)].join('\n')).join('\n\n');
}
export function swimText(blocks: SwimBlock[], pool: number): string {
  const label = (n?: string) => (n === 'dolme' ? 'Dolme' : n === 'teknik' ? 'Teknik' : n === 'lugnt' ? 'Lugnt' : n === 'i ett svep' ? 'I ett svep' : 'Simma');
  const part = (b: SwimBlock) => [...(b.reps > 1 ? [`${b.reps}x`] : []), `- ${label(b.note)} ${b.m}mtr`, ...(b.rest ? [`- Vila ${b.rest}s intensity=rest`] : [])].join('\n');
  return [`Pool length: ${pool}m`, ...blocks.map(part)].join('\n\n');
}

/** Styrka och fasta pass skickas inte. */
export function toEvent(s: Session, pool: number, z: Zones = Z2): PlannedEvent | null {
  const base = { external_id: PREFIX + s.key, category: 'WORKOUT' as const, start_date_local: `${s.date}T00:00:00`, name: s.title, moving_time: s.minutes * 60 };
  if (s.type === 'lop') return { ...base, type: 'Run', name: `${s.title} ${s.minutes} min`, description: `Pratfart. Inga intervaller.\n\n${runText(s.minutes, undefined, z)}` };
  if (s.type === 'springga') return { ...base, type: 'Run', description: `Lugn takt. Gör det ont, gå resten.\n\n${runText(s.minutes, s.runWalk, z)}` };
  if (s.type === 'sim') return { ...base, type: 'Swim', name: `${s.title} ${s.summary}`, description: swimText(s.swim!, pool) };
  return null;
}

export interface RemoteEvent {
  id: number;
  external_id?: string | null;
  start_date_local: string;
  name?: string;
  description?: string;
}
export interface Diff {
  create: PlannedEvent[];
  update: { id: number; event: PlannedEvent }[];
  remove: number[];
}

/**
 * Jämför planen med det som redan ligger i kalendern. Rör bara pass som appen själv lagt dit,
 * och låter dagar som varit och pass som redan är gjorda vara.
 */
export function diffEvents(want: PlannedEvent[], have: RemoteEvent[], today: ISODate, doneKeys: Set<string>): Diff {
  const out: Diff = { create: [], update: [], remove: [] };
  const left = new Map(want.map((e) => [e.external_id, e]));
  const seen = new Set<string>();
  for (const r of have) {
    if (!r.external_id?.startsWith(PREFIX)) continue;
    const e = left.get(r.external_id);
    const done = doneKeys.has(r.external_id.slice(PREFIX.length));
    if (seen.has(r.external_id)) out.remove.push(r.id);
    else if (e) {
      if (r.start_date_local.slice(0, 10) !== e.start_date_local.slice(0, 10) || r.name !== e.name || (r.description ?? '').trim() !== e.description.trim()) out.update.push({ id: r.id, event: e });
    } else if (!done && r.start_date_local.slice(0, 10) >= today) out.remove.push(r.id);
    seen.add(r.external_id);
  }
  for (const e of want) if (!seen.has(e.external_id)) out.create.push(e);
  return out;
}

// ---------------------------------------------------------------- Nätverk

export interface IntervalsConfig {
  apiKey: string;
  athleteId: string;
  proxyUrl: string;
}
export class SyncError extends Error {}

async function call<T>(cfg: IntervalsConfig, path: string, init: RequestInit = {}): Promise<T> {
  const base = (cfg.proxyUrl.trim() || 'https://intervals.icu').replace(/\/$/, '');
  let id = cfg.athleteId.trim() || '0';
  if (/^\d+$/.test(id) && id !== '0') id = `i${id}`;
  let res: Response;
  try {
    res = await fetch(`${base}/api/v1/athlete/${encodeURIComponent(id)}${path}`, {
      ...init,
      headers: { Authorization: `Basic ${btoa(`API_KEY:${cfg.apiKey.trim()}`)}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
    });
  } catch {
    throw new SyncError('Kunde inte nå Intervals.icu just nu.');
  }
  if (res.status === 401 || res.status === 403) throw new SyncError('Intervals.icu nekade åtkomst. Kontrollera id och API-nyckel.');
  if (!res.ok) throw new SyncError(`Intervals.icu svarade med fel ${res.status}.`);
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

export const fetchActivities = (c: IntervalsConfig, oldest: ISODate, newest: ISODate) => call<IntervalsActivity[]>(c, `/activities?oldest=${oldest}&newest=${newest}`);
export const fetchEvents = (c: IntervalsConfig, oldest: ISODate, newest: ISODate) => call<RemoteEvent[]>(c, `/events?oldest=${oldest}&newest=${newest}&category=WORKOUT`);
/** Löparens maxpuls och tröskelpuls enligt Intervals. */
export async function fetchRunPulse(c: IntervalsConfig): Promise<{ max: number | null; lthr: number | null }> {
  const all = await call<{ types?: string[]; max_hr?: number | null; lthr?: number | null }[]>(c, '/sport-settings');
  const r = Array.isArray(all) ? all.find((x) => x.types?.includes('Run')) : undefined;
  return { max: r?.max_hr ?? null, lthr: r?.lthr ?? null };
}
export async function applyDiff(c: IntervalsConfig, d: Diff): Promise<void> {
  for (const id of d.remove) await call(c, `/events/${id}`, { method: 'DELETE' });
  for (const u of d.update) await call(c, `/events/${u.id}`, { method: 'PUT', body: JSON.stringify(u.event) });
  for (const e of d.create) await call(c, '/events', { method: 'POST', body: JSON.stringify(e) });
}
