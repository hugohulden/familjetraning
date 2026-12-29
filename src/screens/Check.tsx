import { useState } from 'react';
import { updateWorkout } from '../db/store';
import type { Feel } from '../engine/strength';
import { useData, useNav } from '../nav';
import { Button, Segmented, Sheet } from '../ui/ui';

/** Smärtkoll och känsla efter passet. Svaren styr nästa veckas ökning. */
export function CheckSheet({ id }: { id: string }) {
  const { s, plan } = useData();
  const nav = useNav();
  const w = plan.workouts.find((x) => x.id === id);
  const [pain, setPain] = useState<number>(w?.pain ?? 0);
  const [feel, setFeel] = useState<Feel>(w?.feel ?? 'lagom');
  if (!w) return null;
  const asksPain = w.type !== 'sim' && w.type !== 'annat';
  const first = !w.checked || w.source === 'app';

  const hint = (() => {
    if (!asksPain) return null;
    if (w.type === 'springga') return pain >= 5 ? 'Nästa gång tar vi ett steg tillbaka.' : pain >= 3 ? 'Nästa gång blir det samma pass igen.' : null;
    if (s.foot) return null;
    return pain >= 4 ? 'Ingen ökning nästa vecka. Gör det ont även då backar vi en vecka.' : null;
  })();

  const save = async (skip = false) => {
    await updateWorkout(id, skip ? { checked: true } : { checked: true, feel, ...(asksPain ? { pain } : {}) });
    if (first && !w.sharedId && w.counts) nav.open({ name: 'dela', id });
    else nav.close();
  };

  return (
    <Sheet onClose={() => void save(true)} label="Hur kändes passet?">
      <h2 className="text-2xl font-extrabold">Hur kändes passet?</h2>
      <Segmented
        value={feel}
        onChange={setFeel}
        options={[
          { value: 'latt', label: 'För lätt' },
          { value: 'lagom', label: 'Lagom' },
          { value: 'tungt', label: 'För tungt' },
        ]}
      />
      {asksPain && (
        <div className="flex flex-col gap-2.5">
          <div className="text-[18px] font-bold">{s.foot ? 'Hur kändes foten?' : 'Ont någonstans?'}</div>
          <div className="grid grid-cols-6 gap-2">
            {Array.from({ length: 11 }, (_, n) => (
              <button key={n} aria-pressed={pain === n} aria-label={`Smärta ${n} av 10`} onClick={() => setPain(n)} className={`h-12 rounded-xl text-[19px] font-bold ${pain === n ? (n >= 4 ? 'bg-[#B5541A] text-white' : 'bg-fill text-white') : 'bg-bg'} ${n === 0 ? 'col-span-2' : ''}`}>
                {n}
              </button>
            ))}
          </div>
          <div className="flex justify-between text-sm text-mute">
            <span>0 = inget ont</span>
            <span>10 = värsta tänkbara</span>
          </div>
          {hint && <div className="rounded-2xl bg-warnbg p-3.5 font-semibold text-warn">{hint}</div>}
        </div>
      )}
      <Button onClick={() => void save()}>Spara</Button>
    </Sheet>
  );
}
