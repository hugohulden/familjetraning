import { useState } from 'react';
import { mondayOfWeek, weekOf } from '../engine/calendar';
import { nextChange, watchPairs } from '../engine/watchGym';
import { formatShort } from '../lib/dates';
import { useData, useNav } from '../nav';
import { Card, Segmented, SubHeader } from '../ui/ui';

const STEPS = [
  'Öppna Garmin Connect i telefonen. Gå till Mer, Träning och planering, Pass. Skapa ett nytt pass och välj Styrka.',
  'Lägg in övningarna i listan här ovanför. Sök på det engelska namnet, eller välj den som liknar mest. Varje par läggs som en upprepning.',
  'Lägg in 60 sekunders vila mellan övningarna. Vikt behövs inte.',
  'Spara passet som Styrka A eller Styrka B och skicka det till klockan.',
  'På klockan: välj Styrka, öppna menyn och hitta passet under Pass eller Träning. Var menyn finns beror på modellen.',
];

/** Så får man övningarna på klockan. Intervals.icu kan inte skicka styrkeövningar med namn. */
export function WatchGymScreen({ variant }: { variant?: 'A' | 'B' }) {
  const { s, today } = useData();
  const nav = useNav();
  const [v, setV] = useState<'A' | 'B'>(variant ?? 'A');
  const week = Math.max(1, weekOf(today));
  const change = nextChange(week, s.choices);
  return (
    <div className="pb-10">
      <SubHeader title="Styrka på klockan" sub="Träna utan telefon" onBack={nav.pop} />
      <div className="flex flex-col gap-3 px-4">
        <Card className="flex flex-col gap-2">
          <p className="text-[17px] leading-relaxed">Klockan visar vilken övning som är på tur, hur många reps och när vilan är slut. Passen läggs in en gång i Garmin Connect.</p>
          <p className="text-[15px] leading-normal text-mute">{s.intervalsApiKey ? 'När du är klar bockas passet av här av sig självt.' : 'Koppla klockan under Mer så bockas passet av här av sig självt.'}</p>
        </Card>
        <Segmented value={v} onChange={setV} options={[{ value: 'A', label: 'Styrka A' }, { value: 'B', label: 'Styrka B' }]} />
        {watchPairs(v, week, s.choices, s.customExercises).map((p) => (
          <Card key={p.name} className="flex flex-col gap-3">
            <span className="text-[17px] font-bold">
              {p.name} · {p.rounds} varv
            </span>
            {p.items.map((i) => (
              <div key={i.slotId} className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block text-[17px] font-semibold leading-snug">{i.name}</span>
                  <span className="block text-[15px] text-mute" lang={i.garmin ? 'en' : undefined}>
                    {i.garmin ?? 'Välj den som liknar mest'}
                  </span>
                </span>
                <span className="shrink-0 text-[17px] font-bold">{i.amount}</span>
              </div>
            ))}
          </Card>
        ))}
        {change && (
          <Card className="text-[15px] leading-normal text-ink2">
            Passen ändras vecka {change}, från {formatShort(mondayOfWeek(change))}. Titta här då och ändra i Garmin Connect. Var fjärde vecka är lättare: hoppa då gärna över ett varv.
          </Card>
        )}
        <Card className="flex flex-col gap-4">
          <div className="text-lg font-bold">Så lägger du in passen</div>
          <ol className="flex flex-col gap-3">
            {STEPS.map((t, i) => (
              <li key={i} className="flex gap-3 leading-snug">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-soft font-bold text-accent">{i + 1}</span>
                <span className="pt-1">{t}</span>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  );
}
