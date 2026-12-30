import 'fake-indexeddb/auto';
import { beforeEach, expect, it } from 'vitest';
import { db } from '../db/db';
import { loadSettings, saveSettings } from '../db/store';
import { PROFILES } from '../plan/profiles';
import { buildWeek } from './plan';
import { secondSwim, swimKind, swimTotal, swimWeek } from './swim';

const swims = (id: 'pappa' | 'mamma', w: number) => buildWeek(w, { ...PROFILES[id], swimStart: '2027-01-08', choices: {}, customExercises: [] }).sessions.filter((x) => x.type === 'sim');
beforeEach(() => db.kv.clear());

it('pappa simmar måndag och fredag, mamma varannan fredag', () => {
  for (let w = 1; w <= 12; w++) {
    expect(swims('pappa', w).map((x) => x.day)).toEqual([0, 4]);
    expect(swims('mamma', w).map((x) => x.day)).toEqual(w % 2 ? [4] : []);
  }
});
it('måndagen är en annan sort än fredagen och aldrig längre', () => {
  for (let w = 1; w <= 40; w++) {
    expect(swimKind(secondSwim(w, false))).not.toBe(swimKind(swimWeek(w, false)));
    expect(swimTotal(secondSwim(w, false)), `v${w}`).toBeLessThanOrEqual(swimTotal(swimWeek(w, false)));
  }
});
it('den som redan börjat får måndagen en gång, och kan ta bort den', async () => {
  const old = PROFILES.pappa.slots.filter((x) => x.id !== 'sim-2').map((x) => (x.id === 'styrka-a' ? { ...x, day: 3 } : x));
  await db.kv.put({ key: 'settings', value: { profile: 'pappa', onboarded: true, slots: old } });
  expect((await loadSettings()).slots).toEqual([{ id: 'sim-2', type: 'sim', day: 0 }, ...old]);
  await saveSettings({ slots: old });
  expect((await loadSettings()).slots).toEqual(old);
  await db.kv.put({ key: 'settings', value: { profile: 'mamma', onboarded: true, slots: PROFILES.mamma.slots } });
  expect((await loadSettings()).slots).toEqual(PROFILES.mamma.slots);
});
it('simningen ökar lugnt: högst 200 m över det längsta hittills de första veckorna, sedan 100', () => {
  for (const f of [swimWeek, secondSwim]) {
    let top = swimTotal(f(1, false));
    for (let w = 2; w <= 40; w++) {
      const m = swimTotal(f(w, false));
      expect(m - top, `v${w}`).toBeLessThanOrEqual(w === 2 ? 200 : 100);
      top = Math.max(top, m);
    }
    expect(top).toBeLessThanOrEqual(2000);
  }
});
