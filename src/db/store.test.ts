import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { PROFILES } from '../plan/profiles';
import { exportAll, importAll } from './backup';
import { db } from './db';
import { addCustomExercise, exerciseHistory, finishGym, loadPlanData, isReplaced, loadSettings, logFor, logPlanned, moveSession, replaceWithSurf, saveSettings, startGym, swapExercise, weekFrom } from './store';

const pick = async (week: number, slot: string) => weekFrom(week, await loadSettings(), await loadPlanData()).sessions.find((s) => s.slotId === slot)!;
async function doGym(week: number, slot: string, weight: number, reps: number) {
  const id = await startGym(await pick(week, slot));
  const w = (await db.workouts.get(id))!;
  w.gym!.forEach((e) => (e.sets = e.sets.map(() => ({ weight, reps, done: true }))));
  await db.workouts.put(w);
  return finishGym(id, { checked: true });
}

beforeEach(async () => {
  await Promise.all([db.kv.clear(), db.workouts.clear(), db.moves.clear()]);
});

describe('styrkepass', () => {
  it('nästa pass föreslår mer vikt när toppen nåtts och första rekordet uppmärksammas', async () => {
    const first = await doGym(1, 'styrka-a', 40, 15);
    expect(first.highlight).toBeUndefined();
    const id = await startGym(await pick(2, 'styrka-a'));
    const w = (await db.workouts.get(id))!;
    expect(w.gym![0]).toMatchObject({ exerciseId: 'knaboj', last: '40 kg × 15' });
    expect(w.gym![0].sets[0]).toMatchObject({ weight: 42.5, reps: 8 });
    w.gym![0].sets[0].done = true;
    await db.workouts.put(w);
    expect((await finishGym(id)).highlight).toBe('Knäböj 42,5 kg × 8 · ny högsta');
    expect(await exerciseHistory('rodd')).toHaveLength(2);
  });
  it('byt bara idag ändrar inte nästa pass, från och med nu gör det', async () => {
    const id = await startGym(await pick(1, 'styrka-a'));
    await swapExercise(id, 0, 'boxknaboj', false);
    expect((await db.workouts.get(id))!.gym![0].exerciseId).toBe('boxknaboj');
    expect((await loadSettings()).choices).toEqual({});
    const own = await addCustomExercise('Benpress hos grannen');
    await swapExercise(id, 0, own, true);
    expect((await loadSettings()).choices).toEqual({ A1: own });
    expect((await pick(2, 'styrka-a')).detail).toContain('Benpress hos grannen');
  });
  it('chins sparas och tar bort nedsänkningarna', async () => {
    const id = await startGym(await pick(1, 'styrka-b'));
    const i = (await db.workouts.get(id))!.gym!.findIndex((e) => e.slotId === 'B2');
    await swapExercise(id, i, 'chins', true);
    expect((await db.workouts.get(id))!.gym!.map((e) => e.slotId)).not.toContain('B2n');
    await swapExercise(id, i, 'latsdrag', true);
    expect((await db.workouts.get(id))!.gym![i + 1].slotId).toBe('B2n');
  });
});

describe('plan och logg', () => {
  it('smärta i loggen bromsar nästa vecka', async () => {
    await logPlanned(await pick(1, 'lop-lang'), { minutes: 50, pain: 5, feel: 'lagom' });
    expect((await pick(2, 'lop-lang')).minutes).toBe(50);
  });
  it('dubbeltryck ger ett pass', async () => {
    const s = await pick(1, 'lop-kort');
    await Promise.all([logPlanned(s, { minutes: 35 }), logPlanned(s, { minutes: 35 })]);
    expect(await db.workouts.count()).toBe(1);
  });
  it('surf tar passets plats, räknas och stör inte styrkan', async () => {
    const s = await pick(1, 'styrka-a');
    await startGym(s);
    await Promise.all([replaceWithSurf(s, 90), replaceWithSurf(s, 90)]);
    const d = await loadPlanData();
    expect(d.workouts).toHaveLength(1);
    expect(logFor(s.key, d)).toMatchObject({ title: 'Surf', type: 'annat', counts: true, minutes: 90, date: s.date });
    expect(isReplaced(logFor(s.key, d))).toBe(true);
    expect(await exerciseHistory('knaboj')).toHaveLength(0);
    await db.workouts.clear();
    expect(logFor(s.key, await loadPlanData())).toBeUndefined();
  });
  it('flytta och flytta tillbaka', async () => {
    await moveSession(await pick(1, 'sim'), 3);
    expect((await pick(1, 'sim')).day).toBe(3);
    await moveSession(await pick(1, 'sim'), 4);
    expect(await db.moves.count()).toBe(0);
  });
});

describe('säkerhetskopia', () => {
  it('återställer data men aldrig nyckel eller familjekoppling', async () => {
    await saveSettings({ ...PROFILES.mamma, profile: 'mamma', onboarded: true, intervalsApiKey: 'hemlig', member: { userId: 'u', familyId: 'f' } } as never);
    await logPlanned(await pick(1, 'springga'), { minutes: 60, km: 7 });
    const file = JSON.parse(JSON.stringify(await exportAll(db)));
    expect(JSON.stringify(file)).not.toContain('hemlig');
    await db.workouts.clear();
    await saveSettings({ name: 'X', intervalsApiKey: 'ny' });
    await importAll(db, file);
    expect(await db.workouts.count()).toBe(1);
    expect(await loadSettings()).toMatchObject({ name: 'Mamma', intervalsApiKey: 'ny', member: { userId: 'u' } });
  });
  it('avvisar fel fil utan att röra data', async () => {
    await logPlanned(await pick(1, 'sim'), { minutes: 30 });
    await expect(importAll(db, { format: 'annat' })).rejects.toThrow();
    expect(await db.workouts.count()).toBe(1);
  });
});
