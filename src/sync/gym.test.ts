import 'fake-indexeddb/auto';
import { beforeEach, expect, it } from 'vitest';
import { nextChange, watchPairs } from '../engine/watchGym';
import { GARMIN_NAMES } from '../plan/garminNames';
import { allExerciseIds } from '../plan/exercises';
import { PROFILES } from '../plan/profiles';
import { db } from '../db/db';
import { exerciseHistory, finishGym, finishWithoutSets, loadPlanData, loadSettings, logPlanned, saveSettings, startGym, weekFrom } from '../db/store';
import { toImported } from './intervals';
import { saveImported } from './sync';

const pick = async (slot: string) => weekFrom(1, await loadSettings(), await loadPlanData()).sessions.find((s) => s.slotId === slot)!;
const act = (date: string, id = 'i1', sec = 2400) => toImported({ id, start_date_local: `${date}T18:00:00`, type: 'WeightTraining', moving_time: 900, elapsed_time: sec })!;
beforeEach(async () => {
  await Promise.all([db.kv.clear(), db.workouts.clear(), db.moves.clear()]);
});

it('styrka från klockan bockar av dagens styrkepass, en gång', async () => {
  expect(await saveImported(act('2027-01-06'))).toBe(true);
  expect(await saveImported(act('2027-01-06'))).toBe(false);
  expect(await db.workouts.toArray()).toMatchObject([{ plannedKey: '1:styrka-a', type: 'styrka', title: 'Styrka A', minutes: 40, source: 'intervals' }]);
  expect(toImported({ id: 'x', start_date_local: '2027-01-06T18:00:00', type: 'WeightTraining', elapsed_time: 120 })).toBeNull();
});
it('klockan fyller på ett pass som redan är loggat, och väntar på ett pågående', async () => {
  const id = await startGym(await pick('styrka-a'));
  const w = (await db.workouts.get(id))!;
  w.date = '2027-01-06';
  w.gym![0].sets[0].done = true;
  await db.workouts.put(w);
  expect(await saveImported(act('2027-01-06'))).toBe(false);
  await finishGym(id);
  expect(await saveImported(act('2027-01-06'))).toBe(true);
  expect(await db.workouts.toArray()).toMatchObject([{ id, minutes: 40, externalId: 'intervals:i1' }]);
});
it('mammas Cross Challenge tar inte styrkepassets plats, inte heller om den redan är loggad', async () => {
  await saveSettings({ ...PROFILES.mamma, profile: 'mamma' } as never);
  await saveImported(act('2027-01-07'));
  expect((await db.workouts.toArray())[0]).toMatchObject({ plannedKey: '1:cross-1', type: 'fast' });
  await db.workouts.clear();
  await logPlanned(await pick('cross-1'), { minutes: 45, date: '2027-01-07' });
  await saveImported(act('2027-01-07'));
  expect(await db.workouts.count()).toBe(1);
});
it('utan vikter sparas inga vikter och förslagen påverkas inte', async () => {
  await saveSettings({ logWeights: false });
  const id = await startGym(await pick('styrka-a'));
  const w = (await db.workouts.get(id))!;
  w.gym!.forEach((e) => e.sets.forEach((x) => (x.done = true)));
  await db.workouts.put(w);
  const r = await finishGym(id);
  expect(r.noWeights).toBe(true);
  expect(r.gym!.every((e) => e.sets.every((x) => x.weight === 0))).toBe(true);
  expect(await exerciseHistory('knaboj')).toHaveLength(0);
});
it('klart utan att bocka av set', async () => {
  const id = await startGym(await pick('styrka-a'));
  await finishWithoutSets(id);
  const w = (await db.workouts.get(id))!;
  expect(w).toMatchObject({ status: 'done', minutes: 30, plannedKey: '1:styrka-a' });
  expect(w.gym).toBeUndefined();
});
it('listan till klockan följer planen och säger när den ändras', () => {
  expect(watchPairs('A', 1, {})[0]).toMatchObject({ name: 'Par 1', rounds: 2, items: [{ garmin: 'Barbell Back Squat', amount: '10 reps' }, { garmin: 'Seated Cable Row' }] });
  expect(watchPairs('A', 4, {})).toEqual(watchPairs('A', 3, {}));
  expect(nextChange(1, {})).toBe(5);
  expect(nextChange(5, {})).toBe(9);
  expect(allExerciseIds().filter((x) => !GARMIN_NAMES[x])).toEqual([]);
});
