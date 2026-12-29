import { addDays, diffDays, type ISODate } from '../lib/dates';

/** Vecka 1 börjar måndag 4 januari 2027. */
export const PLAN_START: ISODate = '2027-01-04';

export const weekOf = (d: ISODate): number => Math.floor(diffDays(d, PLAN_START) / 7) + 1;
export const mondayOfWeek = (week: number): ISODate => addDays(PLAN_START, (week - 1) * 7);
/** Var 4:e vecka är lättare. */
export const isLight = (week: number): boolean => week > 0 && week % 4 === 0;

/** De två första fredagarna i planen – valen för sim varannan vecka. */
export const SWIM_STARTS: ISODate[] = [addDays(PLAN_START, 4), addDays(PLAN_START, 11)];

/** Är veckan en simvecka när man simmar varannan vecka? */
export function isSwimWeek(week: number, start: ISODate | null): boolean {
  if (!start) return false;
  return Math.abs(week - weekOf(start)) % 2 === 0;
}
