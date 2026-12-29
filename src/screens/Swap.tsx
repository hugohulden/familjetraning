import { useState } from 'react';
import type { GymEntry } from '../db/db';
import { addCustomExercise, swapExercise } from '../db/store';
import { useData } from '../nav';
import { getExercise } from '../plan/exercises';
import { ask } from '../ui/confirm';
import { Button, Field, Segmented, Sheet, inputCls } from '../ui/ui';
import { findSlot } from '../engine/strength';

export function SwapSheet({ workoutId, index, entry, onClose, onDone }: { workoutId: string; index: number; entry: GymEntry; onClose: () => void; onDone: () => void }) {
  const { s } = useData();
  const cur = getExercise(entry.exerciseId, s.customExercises);
  const base = findSlot(entry.slotId)?.ex;
  const options = [...new Set([...(cur.custom && base ? [base, ...getExercise(base).alt] : [...cur.alt, ...(base ? [base] : [])]), ...s.customExercises.map((c) => c.id)])].filter((x) => x !== entry.exerciseId);
  const [pick, setPick] = useState(options[0]);
  const [own, setOwn] = useState('');
  const [scope, setScope] = useState<'idag' | 'framat'>(entry.remember ? 'framat' : 'idag');
  const name = own.trim() || getExercise(pick, s.customExercises).name;
  return (
    <Sheet onClose={onClose} label="Byt övning">
      <div>
        <h2 className="text-2xl font-extrabold">Byt övning</h2>
        <p className="text-[15px] text-mute">I stället för {cur.name.charAt(0).toLowerCase() + cur.name.slice(1)}</p>
      </div>
      <div className="over -mb-2 !text-[13px]">Liknande, med er utrustning</div>
      <div className="flex flex-col gap-2">
        {options.map((id) => {
          const e = getExercise(id, s.customExercises);
          const on = !own.trim() && id === pick;
          return (
            <button
              key={id}
              aria-pressed={on}
              onClick={() => {
                setPick(id);
                setOwn('');
              }}
              className={`flex flex-col gap-0.5 rounded-2xl px-3.5 py-3 text-left ${on ? 'border-[3px] border-accent bg-soft2' : 'border-2 border-line'}`}
            >
              <span className="text-[17px] font-bold">{e.name}</span>
              <span className="text-sm text-mute">{e.blurb}</span>
            </button>
          );
        })}
      </div>
      <Field label="Eller skriv en egen">
        <input className={inputCls} maxLength={50} placeholder="t.ex. Benpress hos grannen" value={own} onChange={(e) => setOwn(e.target.value)} />
      </Field>
      <Segmented
        value={scope}
        onChange={setScope}
        options={[
          { value: 'idag', label: 'Bara idag' },
          { value: 'framat', label: 'Från och med nu' },
        ]}
      />
      <Button
        onClick={async () => {
          if (entry.sets.some((x) => x.done) && !(await ask('Set du redan gjort på den här övningen försvinner. Byta ändå?', { ok: 'Byt' }))) return;
          await swapExercise(workoutId, index, own.trim() ? await addCustomExercise(own) : pick, scope === 'framat');
          onDone();
        }}
      >
        <span className="truncate">Byt till {name}</span>
      </Button>
    </Sheet>
  );
}
