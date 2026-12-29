import { useState } from 'react';
import { logExtra, replaceWithSurf } from '../db/store';
import { useData, useNav } from '../nav';
import type { Session, SessionType } from '../plan/types';
import { Button, Field, Segmented, Sheet, inputCls } from '../ui/ui';
import { Numbers } from './Session';

/** Pass utanför planen: promenad, cykling, en extra löprunda. */
export function ExtraSheet() {
  const nav = useNav();
  const { s, today } = useData();
  const [type, setType] = useState<SessionType>('annat');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(today);
  const [min, setMin] = useState(30);
  const [km, setKm] = useState(0);
  const [m, setM] = useState(1000);
  const run: SessionType = s.types.springga && !s.types.lop ? 'springga' : 'lop';
  return (
    <Sheet onClose={nav.close} label="Lägg till ett pass">
      <h2 className="text-2xl font-extrabold">Lägg till ett pass</h2>
      <Segmented
        value={type}
        onChange={setType}
        options={[
          { value: 'annat', label: 'Annat' },
          { value: run, label: 'Löpning' },
          { value: 'sim', label: 'Sim' },
        ]}
      />
      {type === 'annat' && (
        <Field label="Vad gjorde du?">
          <input className={inputCls} maxLength={60} placeholder="t.ex. Promenad" value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
      )}
      <Field label="Dag">
        <input className={inputCls} type="date" max={today} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
      </Field>
      <Numbers min={min} setMin={setMin} km={type === 'sim' ? undefined : km} setKm={setKm} m={type === 'sim' ? m : undefined} setM={setM} />
      <Button
        disabled={type === 'annat' && !title.trim()}
        onClick={async () => {
          const w = await logExtra({ type, title: type === 'annat' ? title.trim() : type === 'sim' ? 'Simning' : 'Löpning', date, minutes: min, km: type === 'sim' ? undefined : km || undefined, meters: type === 'sim' ? m : undefined });
          nav.open(type === 'annat' ? { name: 'dela', id: w.id } : { name: 'koll', id: w.id });
        }}
      >
        Spara passet
      </Button>
    </Sheet>
  );
}

/** Surfade ni i stället? Surfen tar det planerade passets plats. */
export function SurfSheet({ session: x }: { session: Session }) {
  const nav = useNav();
  const [min, setMin] = useState(60);
  return (
    <Sheet onClose={nav.close} label="Surf i stället">
      <div>
        <h2 className="text-2xl font-extrabold">Surf i stället</h2>
        <p className="text-[15px] text-mute">Ersätter {x.title}. Räknas som veckans pass.</p>
      </div>
      <Numbers min={min} setMin={setMin} setKm={() => {}} setM={() => {}} />
      <Button
        onClick={async () => {
          const w = await replaceWithSurf(x, min);
          nav.open({ name: 'dela', id: w.id });
        }}
      >
        Spara surfen
      </Button>
    </Sheet>
  );
}
