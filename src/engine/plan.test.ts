import { describe, expect, it } from 'vitest';
import { PROFILES } from '../plan/profiles';
import { weekday } from '../lib/dates';
import { SWIM_STARTS, weekOf } from './calendar';
import { buildWeek, moveWarning, type PlanSettings } from './plan';
import { runWeek, walkWeek, WALK_STAGES } from './running';
import { swimHundreds, swimKind, swimTotal, swimWeek } from './swim';
import { gymItems, setsFor } from './strength';

const cfg = (id: 'pappa' | 'mamma', swimStart: string | null = '2027-01-08'): PlanSettings => ({ ...PROFILES[id], swimStart, choices: {}, customExercises: [] });

describe('kalendern', () => {
  it('vecka 1 börjar måndag 4 januari 2027', () => {
    expect(weekOf('2027-01-03')).toBe(0);
    expect(weekOf('2027-01-04')).toBe(1);
    expect(weekOf('2027-01-10')).toBe(1);
    expect(weekOf('2027-01-11')).toBe(2);
    expect(weekday('2027-01-04')).toBe(0);
  });
  it('simstarterna är fredagar', () => {
    expect(SWIM_STARTS).toEqual(['2027-01-08', '2027-01-15']);
    SWIM_STARTS.forEach((d) => expect(weekday(d)).toBe(4));
  });
});

describe('pappas löpning', () => {
  it('följer tabellen vecka 1–9', () => {
    const got = Array.from({ length: 9 }, (_, i) => runWeek(i + 1, {})).map((r) => [r.short, r.long]);
    expect(got).toEqual([[35, 50], [35, 55], [40, 60], [30, 45], [40, 65], [40, 70], [45, 75], [35, 55], [45, 80]]);
  });
  it('långpasset ökar aldrig mer än 5 min mellan vanliga veckor och landar på 75–90', () => {
    let prev = 50;
    for (let w = 1; w <= 52; w++) {
      if (w % 4 === 0) {
        expect(runWeek(w, {}).long).toBeLessThan(prev);
        continue;
      }
      const l = runWeek(w, {}).long;
      expect(l - prev).toBeLessThanOrEqual(5);
      if (w > 9) expect(l).toBeGreaterThanOrEqual(75);
      expect(l).toBeLessThanOrEqual(90);
      prev = l;
    }
  });
});

describe('smärtregler', () => {
  it('pappa: 4 eller mer ger ingen ökning veckan efter', () => {
    expect(runWeek(3, { 2: { pain: 3 } }).long).toBe(60);
    expect(runWeek(3, { 2: { pain: 4 } }).long).toBe(55);
    expect(runWeek(5, { 2: { pain: 4 } }).long).toBe(60); // fortsätter sedan från den nivån
  });
  it('pappa: två veckor i rad backar en vecka', () => {
    expect(runWeek(7, { 5: { pain: 5 }, 6: { pain: 4 } }).long).toBe(60);
  });
  it('pappa: för tungt ger ingen ökning', () => {
    expect(runWeek(2, { 1: { runHeavy: true } }).long).toBe(50);
  });
  it('missade veckor backar inte planen', () => {
    expect(runWeek(7, {}).long).toBe(75);
    expect(walkWeek(6, {}).stage).toBe(2);
  });
  it('mamma: 3–4 ger samma pass, 5+ ett steg tillbaka', () => {
    expect(walkWeek(3, { 2: { walkPain: 2 } }).stage).toBe(1);
    expect(walkWeek(3, { 2: { walkPain: 3 } }).stage).toBe(0);
    expect(walkWeek(6, { 5: { walkPain: 4 } }).stage).toBe(1);
    expect(walkWeek(6, { 5: { walkPain: 5 } }).stage).toBe(0);
    expect(walkWeek(2, { 1: { walkPain: 9 } }).stage).toBe(0);
  });
  it('mamma: smärta i lätt vecka bromsar också', () => {
    expect(walkWeek(5, { 4: { walkPain: 3 } }).stage).toBe(1);
    expect(walkWeek(9, { 8: { walkPain: 3 } }).stage).toBe(2);
    expect(walkWeek(9, { 8: { walkPain: 6 } }).stage).toBe(1);
  });
});

describe('springgå', () => {
  it('följer tabellen vecka 1–9', () => {
    const got = Array.from({ length: 9 }, (_, i) => walkWeek(i + 1, {}).plan).map((p) => [p.runKm, p.walkKm]);
    expect(got).toEqual([[4, 3], [4, 3], [4.5, 2.5], [3, 2.5], [4.5, 2.5], [5, 2], [5, 2], [3, 2.5], [5.5, 1.5]]);
  });
  it('alla steg är ca 7 km', () => WALK_STAGES.forEach((p) => expect(p.runKm + p.walkKm).toBe(7)));
});

describe('simning', () => {
  it('ger rätt längd vecka 1–9', () => {
    expect(Array.from({ length: 9 }, (_, i) => swimTotal(swimWeek(i + 1, false)))).toEqual([1100, 1300, 1300, 1100, 1400, 1500, 1500, 1100, 1600]);
  });
  it('roterar sedan inom 1 800–2 000 m utan samma typ två gånger i rad', () => {
    for (let w = 14; w <= 60; w++) {
      if (w % 4) {
        expect(swimTotal(swimWeek(w, false))).toBeGreaterThanOrEqual(1800);
        expect(swimTotal(swimWeek(w, false))).toBeLessThanOrEqual(2000);
      }
      expect(swimKind(swimWeek(w, false))).not.toBe(swimKind(swimWeek(w + 1, false)));
    }
  });
  it('mammas spår är samma typ men kortare med mer vila', () => {
    const p = swimWeek(1, false);
    const m = swimWeek(1, true);
    expect(m[1]).toMatchObject({ reps: 8, m: 50, rest: 30 });
    expect(swimTotal(m)).toBe(swimTotal(p) / 2);
    expect(swimHundreds(p)).toBe(8);
  });
});

describe('veckan', () => {
  it('pappa: rätt dagar', () => {
    expect(buildWeek(1, cfg('pappa')).sessions.map((s) => [s.day, s.title])).toEqual([[0, 'Sim teknik'], [1, 'Lugn löpning'], [2, 'Styrka A'], [4, 'Sim 100-or'], [5, 'Styrka B'], [6, 'Långpass']]);
  });
  it('mamma: sim varannan fredag, yoga räknas inte', () => {
    const has = (w: number, start: string | null) => buildWeek(w, cfg('mamma', start)).sessions.some((s) => s.type === 'sim');
    expect([1, 2, 3].map((w) => has(w, '2027-01-08'))).toEqual([true, false, true]);
    expect([1, 2, 3].map((w) => has(w, '2027-01-15'))).toEqual([false, true, false]);
    expect(has(1, null)).toBe(false);
    const w1 = buildWeek(1, cfg('mamma'));
    expect(w1.sessions.filter((s) => s.counts)).toHaveLength(6);
    expect(w1.sessions.filter((s) => !s.counts).map((s) => s.title)).toEqual(['Yin yoga', 'Yoga']);
  });
  it('inga pass före planstart, och avvalda typer försvinner', () => {
    expect(buildWeek(0, cfg('pappa')).sessions).toEqual([]);
    const c = cfg('pappa');
    expect(buildWeek(1, { ...c, types: { ...c.types, sim: false } }).sessions.some((s) => s.type === 'sim')).toBe(false);
  });
});

describe('flytta pass', () => {
  const w = buildWeek(1, cfg('pappa'));
  const by = (id: string) => w.sessions.find((s) => s.slotId === id)!;
  it('flyttar inom veckan', () => {
    const m = buildWeek(1, cfg('pappa'), {}, { '1:sim': 3 });
    expect(m.sessions.find((s) => s.slotId === 'sim')).toMatchObject({ day: 3, baseDay: 4, date: '2027-01-07' });
  });
  it('varnar för två tunga pass i rad eller samma dag', () => {
    expect(moveWarning(by('styrka-a'), '2027-01-08', w.sessions)).toMatch(/dagen efter/);
    expect(moveWarning(by('styrka-b'), '2027-01-05', w.sessions)).toMatch(/samma dag/);
  });
  it('varnar inte för sim eller för grannar som redan fanns', () => {
    expect(moveWarning(by('sim'), '2027-01-05', w.sessions)).toBeNull();
    expect(moveWarning(by('lop-kort'), '2027-01-04', w.sessions)).toBeNull();
  });
  it('ser grannpass i veckan efter', () => {
    const next = buildWeek(2, cfg('pappa'), {}, { '2:lop-kort': 0 });
    expect(moveWarning(by('styrka-a'), '2027-01-10', [...w.sessions.filter((s) => s.slotId === 'sim'), ...next.sessions])).toMatch(/dagen efter/);
  });
});

describe('styrkans upplägg', () => {
  it('ökar antalet set enligt planen', () => {
    expect([1, 4, 5, 8, 9].map((w) => [0, 1, 2].map((p) => setsFor(w, p)))).toEqual([[2, 2, 2], [2, 2, 1], [3, 3, 2], [2, 2, 2], [3, 3, 3]]);
  });
  it('A har 6 övningar till v4 och armarna från v5', () => {
    expect(gymItems('A', 1, {})).toHaveLength(6);
    expect(gymItems('A', 5, {})).toHaveLength(8);
    expect(gymItems('A', 8, {})).toHaveLength(6);
  });
  it('chins eller latsdrag: nedsänkningar bara till latsdrag', () => {
    expect(gymItems('B', 1, {}).map((i) => i.exerciseId)).toContain('nedsankning');
    const c = gymItems('B', 1, { B2: 'chins' });
    expect(c.map((i) => i.exerciseId)).not.toContain('nedsankning');
    expect(c.find((i) => i.slotId === 'B2')!.reps).toEqual([3, 10]);
  });
  it('några övningar byts i nästa block, egna val går före', () => {
    expect(gymItems('A', 9, {}).find((i) => i.slotId === 'A3')!.exerciseId).toBe('utfall');
    expect(gymItems('A', 9, { A3: 'bulgarisk' }).find((i) => i.slotId === 'A3')!.exerciseId).toBe('bulgarisk');
  });
});
