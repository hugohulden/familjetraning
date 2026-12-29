import { describe, expect, it } from 'vitest';
import { allExerciseIds, getExercise } from '../plan/exercises';
import { isRecord, suggest, type GymHistory } from './strength';

const h = (weight: number, reps: number[], extra: Partial<GymHistory> = {}): GymHistory => ({ date: '2027-01-06', planned: reps.length, sets: reps.map((r) => ({ weight, reps: r })), ...extra });
const run = (history: GymHistory[], extra: Partial<Parameters<typeof suggest>[0]> = {}) => suggest({ exercise: getExercise('knaboj'), reps: [8, 10], history, light: false, cableStep: 5, ...extra });

describe('viktförslag', () => {
  it('första gången: startvikt', () => expect(run([])).toMatchObject({ weight: 20, kind: 'forsta' }));
  it('toppen i alla set ger +2,5 kg', () => expect(run([h(40, [10, 10])])).toMatchObject({ weight: 42.5, reps: 8, kind: 'oka' }));
  it('kabel ökar ett kabelsteg', () => expect(run([h(30, [12, 12])], { exercise: getExercise('rodd'), reps: [10, 12] }).weight).toBe(35));
  it('inte toppen i alla set: samma vikt', () => expect(run([h(40, [10, 9])])).toMatchObject({ weight: 40, reps: 10, kind: 'samma' }));
  it('överhoppat set ger ingen ökning', () => expect(run([h(40, [10], { planned: 2 })]).weight).toBe(40));
  it('för tungt stoppar ökningen', () => expect(run([h(40, [10, 10], { feel: 'tungt' })]).weight).toBe(40));
  it('för lätt räcker med nästan toppen, men aldrig mer än ett steg', () => {
    expect(run([h(40, [9, 9], { feel: 'latt' })]).weight).toBe(42.5);
    expect(run([h(40, [14, 14], { feel: 'latt' })]).weight).toBe(42.5);
    expect(run([h(40, [8, 8], { feel: 'latt' })]).weight).toBe(40);
  });
  it('smärta: ingen ökning, två veckor i rad ett steg ner', () => {
    expect(run([h(40, [10, 10])], { pain: 'hold' }).weight).toBe(40);
    expect(run([h(40, [10, 10])], { pain: 'back' }).weight).toBe(37.5);
  });
  it('lätt vecka behåller vikten', () => expect(run([h(40, [10, 10])], { light: true })).toMatchObject({ weight: 40, kind: 'latt' }));
  it('för få reps två gånger sänker', () => {
    expect(run([h(40, [6, 6])]).weight).toBe(40);
    expect(run([h(40, [6, 6]), h(40, [7, 6])]).weight).toBe(37.5);
  });
  it('rekord kräver tidigare historik', () => {
    expect(isRecord([{ weight: 40, reps: 8 }], [])).toBe(false);
    expect(isRecord([{ weight: 40, reps: 8 }], [h(37.5, [10])])).toBe(true);
    expect(isRecord([{ weight: 40, reps: 8 }], [h(40, [10])])).toBe(false);
  });
});

it('alla alternativ finns', () => {
  const ids = new Set(allExerciseIds());
  for (const id of ids) for (const a of getExercise(id).alt) expect(ids.has(a), `${id} → ${a}`).toBe(true);
});
