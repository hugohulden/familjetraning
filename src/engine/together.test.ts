import { describe, expect, it } from 'vitest';
import { PROFILES } from '../plan/profiles';
import { DEFAULT_SETTINGS } from '../plan/settings';
import { buildWeek } from './plan';
import { applyTimes, clash, jointSessions, suggestTime } from './together';

const START = '2027-01-08';
const week = (p: 'pappa' | 'mamma', w: number) => buildWeek(w, { ...DEFAULT_SETTINGS, types: PROFILES[p].types, slots: PROFILES[p].slots, swimStart: p === 'mamma' ? START : null }).sessions;
const keys = (p: 'pappa' | 'mamma', w: number, start: string | null = START) => jointSessions(week(p, w), p, start).map((j) => j.key);

describe('gemensamma tider', () => {
  it('pappa och mamma får frågan om samma pass, sim bara varannan fredag', () => {
    expect(keys('pappa', 1)).toEqual(['1:styrka-a', '1:sim', '1:styrka-b']);
    for (let w = 1; w <= 12; w++) expect(keys('pappa', w)).toEqual(keys('mamma', w));
    expect(keys('mamma', 2)).not.toContain('2:sim');
  });
  it('utan mammas simfredagar visas simmet hos pappa med förbehåll', () => {
    expect(jointSessions(week('pappa', 2), 'pappa', null).find((j) => j.key === '2:sim')?.maybe).toBe(true);
  });
  it('föreslår förra veckans tid och varnar när den krockar med yogan', () => {
    const s = buildWeek(3, { ...DEFAULT_SETTINGS, types: PROFILES.mamma.types, slots: PROFILES.mamma.slots, swimStart: START }, {}, { '3:styrka-a': 1 }).sessions;
    const gym = jointSessions(s, 'mamma', START)[0];
    expect(suggestTime(gym, {})).toBe('17:30');
    expect(suggestTime(gym, { '1:styrka-a': '16:00', '2:styrka-a': '17:45' })).toBe('17:45');
    expect(clash(gym, '17:45', s)?.title).toBe('Yoga');
    expect(clash(gym, '19:00', s)).toBeNull();
    expect(applyTimes(s, { '3:styrka-a': '17:00' }).find((x) => x.slotId === 'styrka-a')?.time).toBe('17:00');
  });
});
