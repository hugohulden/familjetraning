import { describe, expect, it } from 'vitest';
import type { Workout } from '../db/db';
import { DEFAULT_SETTINGS } from '../plan/settings';
import { PROFILES } from '../plan/profiles';
import { aboutSession } from '../plan/about';
import { toEvent } from '../sync/intervals';
import { buildWeek } from './plan';
import { maxPulse, pulseFor, pulseVerdict, watchZones } from './pulse';

const s = { ...DEFAULT_SETTINGS, birthYear: 1973 };
const run = (n: number, avgHr: number, p: Partial<Workout> = {}) => ({ id: `r${n}`, date: `2027-01-${String(n).padStart(2, '0')}`, type: 'lop', status: 'done', minutes: 40, avgHr, feel: 'lagom', createdAt: n, ...p }) as Workout;
const aim = (ws: Workout[]) => pulseFor('lop', s, ws, '2027-02-01')!.aim;

describe('puls', () => {
  it('maxpuls: egen före klockans före ålder', () => {
    expect(maxPulse(s, 2027)).toBe(170);
    expect(maxPulse({ ...s, remoteMaxHr: 176 }, 2027)).toBe(176);
    expect(maxPulse({ ...s, remoteMaxHr: 176, maxHr: 182 }, 2027)).toBe(182);
    expect(maxPulse(DEFAULT_SETTINGS, 2027)).toBeNull();
    expect(pulseFor('lop', DEFAULT_SETTINGS, [], '2027-01-05')).toBeNull();
  });
  it('börjar runt 125 med gott om glapp', () => expect(pulseFor('lop', s, [], '2027-01-05')).toEqual({ aim: 125, low: 110, high: 140, runs: 0 }));
  it('flyttas sakta mot pulsen som känns lagom', () => {
    expect(aim([run(5, 138)])).toBeLessThanOrEqual(130);
    expect(aim([5, 7, 9, 11, 13, 15].map((n) => run(n, 138)))).toBe(135);
  });
  it('sänks när det är tungt och höjs när det är lätt, inom rimliga gränser', () => {
    const many = Array.from({ length: 20 }, (_, i) => i + 1);
    expect(aim(many.slice(0, 5).map((n) => run(n, 135, { feel: 'tungt' })))).toBeLessThan(125);
    expect(aim(many.map((n) => run(n, 165, { feel: 'latt' })))).toBeLessThanOrEqual(135);
    expect(aim(many.map((n) => run(n, 85, { feel: 'tungt' })))).toBeGreaterThanOrEqual(105);
  });
  it('orimlig puls, ont och andra passtyper räknas inte', () => expect(pulseFor('lop', s, [run(5, 215), run(6, 130, { pain: 6 }), run(7, 130, { type: 'sim' })], '2027-02-01')!.runs).toBe(0));
  it('omdömet bygger på målet före passet', () => {
    const a = run(9, 150);
    expect(pulseFor('lop', s, [a, run(12, 150)], a.date, a)!.runs).toBe(0);
    const p = pulseFor('lop', s, [], '2027-01-05')!;
    expect([100, 130, 150].map((n) => pulseVerdict(n, p).split('.')[0])).toEqual(['Lågt och lugnt', 'Precis lagom', 'Lite högt']);
  });
  it('klockan får intervallet i procent av tröskelpulsen, annars zon 2', () => {
    const p = pulseFor('lop', s, [], '2027-01-05');
    expect(watchZones(p, 152)).toEqual({ run: '72-92% LTHR', walk: '50-92% LTHR' });
    expect(watchZones(p, null).run).toBe('Z2 HR');
    const x = buildWeek(1, { ...PROFILES.pappa, swimStart: null, choices: {}, customExercises: [] }).sessions.find((x) => x.slotId === 'lop-kort')!;
    expect(toEvent(x, 25, watchZones(p, 152))!.description).toContain('35m 72-92% LTHR');
  });
});
it('alla pass i planen har något att läsa', () => {
  for (const id of ['pappa', 'mamma'] as const) for (let w = 1; w < 16; w++) for (const x of buildWeek(w, { ...PROFILES[id], swimStart: '2027-01-08', choices: {}, customExercises: [] }).sessions) expect(aboutSession(x)?.how.length, x.title).toBeGreaterThan(1);
});
