import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../db/db';
import { loadPlanData, loadSettings, logPlanned, saveSettings, weekFrom } from '../db/store';
import { buildWeek } from '../engine/plan';
import { PROFILES } from '../plan/profiles';
import { diffEvents, matchPlanned, toEvent, toImported, type RemoteEvent } from './intervals';
import { saveImported, syncIntervals } from './sync';

const cfg = (id: 'pappa' | 'mamma') => ({ ...PROFILES[id], swimStart: '2027-01-08', choices: {}, customExercises: [] });
const run = (date: string, km: number, min: number, id = 'a1') => toImported({ id, start_date_local: `${date}T10:00:00`, type: 'Run', distance: km * 1000, moving_time: min * 60 })!;

describe('textformatet till Intervals', () => {
  const ev = (who: 'pappa' | 'mamma', slot: string, week = 1) => toEvent(buildWeek(week, cfg(who)).sessions.find((s) => s.slotId === slot)!, 25);
  it('löpning styrs på tid och puls', () => {
    expect(ev('pappa', 'lop-lang')).toMatchObject({ type: 'Run', category: 'WORKOUT', start_date_local: '2027-01-10T00:00:00', moving_time: 3000, external_id: 'familjetraning:1:lop-lang' });
    expect(ev('pappa', 'lop-lang')!.description).toContain('- Lugnt, prata hela tiden 50m Z2 HR');
  });
  it('springgå har steg i km', () => {
    expect(ev('mamma', 'springga')!.description).toBe('Lugn takt. Gör det ont, gå resten.\n\n- Gång 1km Z1-Z2 HR\n\n4x\n- Spring lugnt 1km Z2 HR\n- Gång 0.5km Z1-Z2 HR');
  });
  it('sim har steg i meter (mtr) och fast vila', () => {
    expect(ev('pappa', 'sim')!.description).toBe('Pool length: 25m\n\n- Lugnt 200mtr\n\n8x\n- Simma 100mtr\n- Vila 20s intensity=rest\n\n- Lugnt 100mtr');
  });
  it('styrka och fasta pass skickas inte', () => {
    expect(ev('pappa', 'styrka-a')).toBeNull();
    expect(ev('mamma', 'yin')).toBeNull();
  });
});

describe('stämma av kalendern', () => {
  const e = toEvent(buildWeek(1, cfg('pappa')).sessions.find((x) => x.slotId === 'lop-kort')!, 25)!;
  const remote = (p: Partial<RemoteEvent> = {}): RemoteEvent => ({ id: 1, external_id: e.external_id, start_date_local: e.start_date_local, name: e.name, description: e.description, ...p });
  it('skapar, låter bli, flyttar och tar bort', () => {
    expect(diffEvents([e], [], '2027-01-04', new Set()).create).toEqual([e]);
    expect(diffEvents([e], [remote()], '2027-01-04', new Set())).toEqual({ create: [], update: [], remove: [] });
    expect(diffEvents([e], [remote({ start_date_local: '2027-01-04T00:00:00' })], '2027-01-04', new Set()).update).toHaveLength(1);
    expect(diffEvents([], [remote()], '2027-01-04', new Set()).remove).toEqual([1]);
  });
  it('rör aldrig andras pass, gjorda pass eller gårdagen', () => {
    expect(diffEvents([], [remote({ external_id: null }), remote({ external_id: 'annan:1' })], '2027-01-04', new Set()).remove).toEqual([]);
    expect(diffEvents([], [remote()], '2027-01-04', new Set(['1:lop-kort'])).remove).toEqual([]);
    expect(diffEvents([], [remote()], '2027-01-06', new Set()).remove).toEqual([]);
  });
});

describe('pass från klockan', () => {
  beforeEach(() => Promise.all([db.kv.clear(), db.workouts.clear(), db.moves.clear()]));
  it('matchar samma dag, annars närmaste inom två dagar', () => {
    const ses = buildWeek(1, cfg('pappa')).sessions;
    expect(matchPlanned(run('2027-01-05', 5, 35), ses, new Set())!.slotId).toBe('lop-kort');
    expect(matchPlanned(run('2027-01-09', 7, 50), ses, new Set())!.slotId).toBe('lop-lang');
    expect(matchPlanned(run('2027-01-05', 5, 35), ses, new Set(['1:lop-kort']))).toBeNull();
  });
  it('bockar av planen en gång och fyller på handloggade pass', async () => {
    const s = weekFrom(1, await loadSettings(), await loadPlanData()).sessions;
    expect(await saveImported(run('2027-01-05', 5.2, 36))).toBe(true);
    expect(await saveImported(run('2027-01-05', 5.2, 36))).toBe(false);
    expect((await db.workouts.toArray())[0]).toMatchObject({ plannedKey: '1:lop-kort', km: 5.2 });
    await logPlanned(s.find((x) => x.slotId === 'lop-lang')!, { minutes: 50, date: '2027-01-10', pain: 2 });
    await saveImported(run('2027-01-10', 7.4, 51, 'b2'));
    const all = await db.workouts.toArray();
    expect(all).toHaveLength(2);
    expect(all.find((w) => w.plannedKey === '1:lop-lang')).toMatchObject({ km: 7.4, minutes: 51, pain: 2 });
  });
  it('hämtar och skickar med rätt anrop', async () => {
    vi.useFakeTimers({ now: new Date('2027-01-04T08:00:00'), toFake: ['Date'] });
    await saveSettings({ intervalsApiKey: 'k', intervalsAthleteId: 'i123' });
    const calls: string[] = [];
    vi.stubGlobal('fetch', async (u: string, i: RequestInit = {}) => {
      calls.push(`${i.method ?? 'GET'} ${u.replace('https://intervals.icu/api/v1/athlete/i123', '')}`);
      return new Response('[]');
    });
    expect((await syncIntervals(true)).error).toBeUndefined();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    expect(calls[0]).toMatch(/^GET \/activities/);
    expect(calls[1]).toBe('GET /sport-settings');
    expect(calls[2]).toBe('GET /events?oldest=2027-01-04&newest=2027-01-24&category=WORKOUT');
    expect(calls.filter((c) => c === 'POST /events')).toHaveLength(8); // 2 veckor × (2 löp + 2 sim)
    expect((await loadSettings()).lastPlanError).toBeNull();
  });
});
