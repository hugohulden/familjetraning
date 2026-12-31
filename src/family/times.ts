/** Gemensamma tider: sparas i telefonen direkt och delas med den andra via Supabase när det går. */
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { loadSettings } from '../db/store';
import type { ProfileId } from '../plan/profiles';
import { validTime, type Times } from '../engine/together';
import { client } from './client';
import { notify, useCachedFeed } from './feed';

export interface Shared {
  times: Times;
  /** Nycklar som inte har skickats än. */
  dirty: string[];
  /** Mammas första simfredag. */
  simStart: string | null;
  /** Vem i familjen som har pappas och mammas app. */
  roles: Partial<Record<ProfileId, string>>;
}
const EMPTY: Shared = { times: {}, dirty: [], simStart: null, roles: {} };
export const loadShared = async (): Promise<Shared> => ({ ...EMPTY, ...((await db.kv.get('delat'))?.value as Partial<Shared> | undefined) });

const change = (f: (s: Shared) => Shared) =>
  db.transaction('rw', db.kv, async () => {
    await db.kv.put({ key: 'delat', value: f(await loadShared()) });
  });

/** Svarar true om den andra också kan se tiderna. */
export async function saveTimes(patch: Times, week: number): Promise<boolean> {
  await change((s) => ({ ...s, times: { ...s.times, ...patch }, dirty: [...new Set([...s.dirty, ...Object.keys(patch)])] }));
  const ok = await syncTimes().catch(() => false);
  if (ok) notify({ type: 'times', id: String(week) });
  return ok;
}

let running: Promise<boolean> | null = null;
let again = false;
export function syncTimes(): Promise<boolean> {
  if (running) {
    // Något sparades medan en hämtning pågick: kör en gång till efteråt.
    again = true;
    return running;
  }
  running = (async () => {
    let ok: boolean;
    do {
      again = false;
      ok = await doSync();
    } while (again);
    return ok;
  })().finally(() => (running = null));
  return running;
}

interface Row {
  key: string;
  value: string;
}

async function doSync(): Promise<boolean> {
  const s = await loadSettings();
  if (!s.member) return false;
  const sb = await client();
  const { familyId, userId } = s.member;
  const upsert = async (rows: Row[]) => {
    if (!rows.length) return;
    const { error } = await sb.from('shared').upsert(rows.map((r) => ({ ...r, family_id: familyId, set_by: userId })), { onConflict: 'family_id,key' });
    if (error) throw error;
  };
  const mine = await loadShared();
  const sent = mine.dirty.filter((k) => mine.times[k]);
  await upsert(sent.map((k) => ({ key: `tid:${k}`, value: mine.times[k] })));

  const { data, error } = await sb.from('shared').select('key, value');
  if (error) throw error;
  const rows = new Map((data as Row[]).map((r) => [r.key, r.value]));

  // Vem som har vilken app, så att notiserna om tider bara går till pappa och mamma.
  const own: Row[] = [{ key: `roll:${s.profile}`, value: userId }];
  if (s.profile === 'mamma' && s.swimStart) own.push({ key: 'simstart', value: s.swimStart });
  await upsert(own.filter((r) => rows.get(r.key) !== r.value));
  const roles: Shared['roles'] = { pappa: rows.get('roll:pappa'), mamma: rows.get('roll:mamma'), [s.profile]: userId };

  await change((cur) => {
    // Ändrat i telefonen medan svaret var på väg: behåll det och skicka nästa gång.
    const dirty = cur.dirty.filter((k) => !sent.includes(k) || cur.times[k] !== mine.times[k]);
    const times = { ...cur.times };
    for (const [k, v] of rows) if (k.startsWith('tid:') && validTime(v) && !dirty.includes(k.slice(4))) times[k.slice(4)] = v;
    return { times, dirty, simStart: rows.get('simstart') ?? cur.simStart, roles };
  });
  return true;
}

/** Namnet som pappa eller mamma själv har skrivit in. "pappa" eller "mamma" tills hen är med i familjen. */
export function useNameOf(role: ProfileId): string {
  const id = useLiveQuery(loadShared, [])?.roles[role];
  const name = useCachedFeed()?.members.find((m) => m.user_id === id)?.name;
  return !name || name.toLowerCase() === role ? role : name;
}
