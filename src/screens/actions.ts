import { logPlanned, startGym, deleteWorkout, logFor } from '../db/store';
import { useData, useNav } from '../nav';
import type { Session } from '../plan/types';
import { toast } from '../ui/toast';

/** Vad huvudknappen gör för varje sorts pass. */
export function useStart() {
  const nav = useNav();
  const { plan } = useData();
  return async (x: Session) => {
    if (x.type === 'styrka' && !logFor(x.key, plan)) return nav.push({ name: 'gym', id: await startGym(x) });
    if (x.type === 'fast' && !logFor(x.key, plan)) {
      const w = await logPlanned(x, { minutes: x.minutes });
      toast(`${x.title} är avbockat`, () => {
        void deleteWorkout(w.id);
        nav.close();
      });
      if (x.counts) nav.open({ name: 'dela', id: w.id });
      return;
    }
    nav.push({ name: 'pass', key: x.key, week: x.week });
  };
}
export const startLabel = (x: Session) => (x.type === 'fast' ? 'Klart' : 'Starta');
