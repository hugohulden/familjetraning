import type { SwimBlock } from '../plan/types';
import { isLight } from './calendar';

const b = (reps: number, m: number, rest?: number, note?: string): SwimBlock => ({ reps, m, rest, note });
const easy = (m: number) => b(1, m, undefined, 'lugnt');
const straight = (m: number) => b(1, m, undefined, 'i ett svep');
const pyramid = () => [100, 200, 300, 200, 100].map((m) => b(1, m, 30, 'pyramid'));

/** Upp ungefär 100 m i taget, med platåer. Var fjärde vecka är lättare. */
const WEEKS: SwimBlock[][] = [
  [easy(200), b(8, 100, 30), easy(100)], // 1100
  [easy(200), b(6, 100, 30), b(2, 200, 30), easy(100)], // 1300
  [easy(200), straight(400), b(6, 100, 30), easy(100)], // 1300
  [easy(200), b(4, 50, 15, 'teknik'), b(6, 100, 30), easy(100)], // lätt 1100
  [easy(200), b(7, 100, 30), b(2, 200, 30), easy(100)], // 1400
  [easy(200), ...pyramid(), b(3, 100, 30, 'dolme'), easy(100)], // 1500
  [easy(200), straight(500), b(7, 100, 30), easy(100)], // 1500
  [easy(200), b(4, 100, 30), b(2, 200, 30), easy(100)], // lätt 1100
  [easy(200), straight(600), b(7, 100, 30), easy(100)], // 1600
  [easy(200), b(5, 200, 30), b(3, 100, 30), easy(100)], // 1600
  [easy(200), ...pyramid(), b(5, 100, 30), easy(100)], // 1700
  [easy(200), b(4, 50, 15, 'teknik'), b(6, 100, 30), easy(100)], // lätt 1100
  [easy(200), b(14, 100, 30), easy(100)], // 1700
  [easy(300), straight(700), b(7, 100, 30), easy(100)], // 1800
  [easy(300), b(6, 100, 30, 'dolme'), b(8, 100, 30), easy(100)], // 1800
  [easy(200), b(4, 50, 15, 'teknik'), b(6, 100, 30), easy(100)], // lätt 1100
  [easy(300), b(7, 200, 30), easy(100)], // 1800
  [easy(300), ...pyramid(), b(6, 100, 30), easy(100)], // 1900
  [easy(300), b(15, 100, 30), easy(100)], // 1900
  [easy(200), b(4, 50, 15, 'teknik'), b(6, 100, 30), easy(100)], // lätt 1100
  [easy(300), straight(800), b(7, 100, 30), easy(100)], // 1900
];
/** Efter vecka 21 roteras passtyperna, 1 800–2 000 m. */
const ROTATION: SwimBlock[][] = [
  [easy(300), b(7, 200, 30), easy(100)],
  [easy(300), ...pyramid(), b(6, 100, 30), easy(100)],
  [easy(300), b(14, 100, 30), easy(100)],
  [easy(300), straight(1000), b(6, 100, 30), easy(100)],
  [easy(300), b(6, 100, 30, 'dolme'), b(8, 100, 30), easy(100)],
];

export function swimWeek(week: number, short: boolean): SwimBlock[] {
  let blocks: SwimBlock[];
  if (week < 1) blocks = WEEKS[0];
  else if (week <= WEEKS.length) blocks = WEEKS[week - 1];
  else if (isLight(week)) blocks = WEEKS[3]; // teknik – krockar aldrig med rotationens typer
  else {
    const buildsSince9 = week - 9 - (Math.floor(week / 4) - 2);
    blocks = ROTATION[(buildsSince9 - 1) % ROTATION.length];
  }
  return short ? shorten(blocks) : blocks;
}

/** Veckans andra pass: kortare och lugnare, och aldrig samma sort som veckans första. */
export function secondSwim(week: number, short: boolean): SwimBlock[] {
  // 100 m mer per fyraveckorsblock från vecka 9, som mest 1 500 m.
  const n = isLight(week) ? 4 : Math.min(8, Math.max(4, Math.floor((week - 1) / 4) + 3));
  const kinds = [
    [easy(200), b(4, 50, 15, 'teknik'), b(n + 2, 100, 30), easy(100)],
    [easy(200), b(4, 100, 30, 'dolme'), b(n, 100, 30), easy(100)],
    [easy(200), straight(400), b(n, 100, 30), easy(100)],
  ];
  const first = swimKind(swimWeek(week, false));
  const i = (Math.max(1, week) - 1) % kinds.length;
  const blocks = swimKind(kinds[i]) === first ? kinds[(i + 1) % kinds.length] : kinds[i];
  return short ? shorten(blocks) : blocks;
}

/** Kortare spår: halva sträckorna, 10 s mer vila. Samma passtyp. */
export function shorten(blocks: SwimBlock[]): SwimBlock[] {
  return blocks.map((x) => ({ ...x, m: x.m / 2, rest: x.rest ? x.rest + 10 : undefined }));
}

export const swimTotal = (bl: SwimBlock[]): number => bl.reduce((a, x) => a + x.reps * x.m, 0);

/** Antal 100-or i serier – "flest 100-or" i statistiken. */
export const swimHundreds = (bl: SwimBlock[]): number => bl.filter((x) => x.m === 100 && x.reps > 1).reduce((a, x) => a + x.reps, 0);

export function swimMinutes(bl: SwimBlock[], short: boolean): number {
  const sec = bl.reduce((a, x) => a + x.reps * ((x.m / 100) * (short ? 180 : 150) + (x.rest ?? 20)), 0);
  return Math.max(20, Math.round(sec / 300) * 5);
}

export function blockText(x: SwimBlock): string {
  const dist = x.reps > 1 ? `${x.reps}×${x.m} m` : `${x.m} m`;
  return `${dist}${x.note ? ` ${x.note}` : ''}${x.rest ? ` (vila ${x.rest} s)` : ''}`;
}

/** Pyramidens steg visas på en rad. */
export function swimLines(bl: SwimBlock[]): string[] {
  const out: string[] = [];
  const pyr = bl.filter((x) => x.note === 'pyramid');
  let shown = false;
  for (const x of bl) {
    if (x.note !== 'pyramid') out.push(blockText(x));
    else if (!shown) {
      shown = true;
      out.push(`Pyramid ${pyr.map((p) => p.m).join('-')} m (vila ${x.rest} s)`);
    }
  }
  return out;
}

export function swimKind(bl: SwimBlock[]): string {
  if (bl.some((x) => x.note === 'pyramid')) return 'Pyramid';
  if (bl.some((x) => x.note === 'i ett svep')) return 'Lång sträcka';
  if (bl.some((x) => x.note === 'dolme')) return 'Dolme';
  if (bl.some((x) => x.note === 'teknik')) return 'Teknik';
  const main = bl.filter((x) => x.reps > 1).sort((p, q) => q.reps * q.m - p.reps * p.m)[0];
  return `${main.m}-or`;
}
