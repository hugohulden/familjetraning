import type { PlanType, Slot } from './types';

export type ProfileId = 'pappa' | 'mamma';

export interface Profile {
  id: ProfileId;
  name: string;
  color: string;
  blurb: string;
  types: Record<PlanType, boolean>;
  slots: Slot[];
  shortSwim: boolean;
  foot: boolean;
}

export const PERSON_COLORS = ['#1F4E8C', '#B5541A', '#2E7D4F', '#C2417A', '#6B4FA0', '#0F6E78'];

/** Veckans andra simpass. Får ett eget, lugnare innehåll. */
export const SECOND_SWIM = 'sim-2';

export const PROFILES: Record<ProfileId, Profile> = {
  pappa: {
    id: 'pappa',
    name: 'Pappa',
    color: '#1F4E8C',
    blurb: 'Löpning tis och sön, styrka ons och lör, sim mån och fre',
    types: { lop: true, springga: false, styrka: true, sim: true, fast: false },
    shortSwim: false,
    foot: false,
    slots: [
      { id: SECOND_SWIM, type: 'sim', day: 0 },
      { id: 'lop-kort', type: 'lop', variant: 'kort', day: 1 },
      { id: 'styrka-a', type: 'styrka', variant: 'A', day: 2, with: 'mamma' },
      { id: 'sim', type: 'sim', day: 4 },
      { id: 'styrka-b', type: 'styrka', variant: 'B', day: 5, with: 'mamma' },
      { id: 'lop-lang', type: 'lop', variant: 'lang', day: 6 },
    ],
  },
  mamma: {
    id: 'mamma',
    name: 'Mamma',
    color: '#B5541A',
    blurb: 'Yoga, springgå, styrka, Cross Challenge och sim varannan fredag',
    types: { lop: false, springga: true, styrka: true, sim: true, fast: true },
    shortSwim: true,
    foot: true,
    slots: [
      { id: 'yin', type: 'fast', day: 0, title: 'Yin yoga', time: '19:00', minutes: 75, counts: false },
      { id: 'springga', type: 'springga', day: 1 },
      { id: 'yoga', type: 'fast', day: 1, title: 'Yoga', time: '18:00', minutes: 60, counts: false },
      { id: 'styrka-a', type: 'styrka', variant: 'A', day: 2, with: 'pappa' },
      { id: 'cross-1', type: 'fast', day: 3, title: 'Cross Challenge', minutes: 45, counts: true },
      { id: 'sim', type: 'sim', day: 4, time: '14:00', everyOther: true, with: 'pappa' },
      { id: 'styrka-b', type: 'styrka', variant: 'B', day: 5, with: 'pappa' },
      { id: 'cross-2', type: 'fast', day: 6, title: 'Cross Challenge', minutes: 45, counts: true },
    ],
  },
};

export const TYPE_NAMES: Record<PlanType, string> = {
  lop: 'Löpning',
  springga: 'Springgå',
  styrka: 'Styrka',
  sim: 'Sim',
  fast: 'Fasta pass',
};

/** Platser som läggs till när någon slår på en passtyp som inte finns i den egna profilen. */
export const DEFAULT_SLOTS: Record<PlanType, Slot[]> = {
  lop: PROFILES.pappa.slots.filter((s) => s.type === 'lop'),
  springga: PROFILES.mamma.slots.filter((s) => s.type === 'springga'),
  styrka: PROFILES.pappa.slots.filter((s) => s.type === 'styrka').map(({ with: _w, ...s }) => s),
  sim: PROFILES.pappa.slots.filter((s) => s.id === 'sim'),
  fast: [{ id: 'fast-1', type: 'fast', day: 3, title: 'Cross Challenge', minutes: 45, counts: true }],
};
