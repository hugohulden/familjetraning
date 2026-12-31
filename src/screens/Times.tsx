import { useState } from 'react';
import { logFor, saveSettings, weekFrom } from '../db/store';
import { weekOf } from '../engine/calendar';
import { clash, jointSessions, suggestTime, validTime, type Times } from '../engine/together';
import { saveTimes, useNameOf } from '../family/times';
import { DAY_NAMES, formatShort } from '../lib/dates';
import { useData } from '../nav';
import { Clock } from '../ui/icons';
import { toast } from '../ui/toast';
import { Button, Card } from '../ui/ui';

/** Frågan ligger överst från måndag tills tiderna är bestämda. Sedan visas de längst ner, där de också ändras. */
export function TimesCard({ place }: { place: 'top' | 'bottom' }) {
  const { s, plan, today } = useData();
  const [draft, setDraft] = useState<Times>({});
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const other = useNameOf(s.profile === 'pappa' ? 'mamma' : 'pappa');
  const week = weekOf(today);
  if (week < 1) return null;
  const sessions = weekFrom(week, s, plan).sessions;
  const list = jointSessions(sessions, s.profile, plan.simStart).filter((j) => j.x.date >= today && !logFor(j.x.key, plan));
  if (!list.length) return null;
  const missing = list.some((j) => !plan.times[j.key]);
  const asking = missing && s.timesSkipped !== week;
  if (asking !== (place === 'top')) return null;

  if (!asking && !open)
    return (
      <Card className="flex items-center gap-3">
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-bold">{missing ? 'Tider för veckans pass' : `Tider med ${other}`}</span>
          <span className="block text-[15px] leading-snug text-mute">{missing ? 'Inte bestämda än' : list.map((j) => `${DAY_NAMES[j.x.day].slice(0, 3)} ${plan.times[j.key]}`).join(' · ')}</span>
        </span>
        <Button kind="soft" onClick={() => setOpen(true)}>
          {missing ? 'Bestäm' : 'Ändra'}
        </Button>
      </Card>
    );

  const value = (j: (typeof list)[number]) => draft[j.key] ?? plan.times[j.key] ?? suggestTime(j, plan.times);
  const save = async () => {
    setBusy(true);
    const shared = await saveTimes(Object.fromEntries(list.map((j) => [j.key, value(j)])), week);
    setBusy(false);
    setDraft({});
    setOpen(false);
    toast(shared ? `Sparat. Tiderna syns hos ${other} också.` : s.member ? `Sparat här. Tiderna skickas till ${other} när det går.` : 'Tiderna är sparade');
  };
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-soft text-accent">
          <Clock />
        </span>
        <div>
          <div className="text-[19px] font-extrabold leading-tight">{missing ? 'Dags att bestämma tider' : 'Ändra tider'}</div>
          <div className="text-[15px] text-mute">Vilken tid kör du och {other} ihop?</div>
        </div>
      </div>
      {list.map((j) => {
        const hit = clash(j, value(j), sessions);
        return (
          <div key={j.key} className="flex flex-col gap-1">
            <label className="flex min-h-[60px] items-center justify-between gap-3 rounded-[14px] bg-bg px-3.5 py-2">
              <span className="min-w-0">
                <span className="block text-[17px] font-bold">{j.label}</span>
                <span className="block text-[15px] text-mute">
                  {DAY_NAMES[j.x.day]} {formatShort(j.x.date)}
                  {j.maybe && `, om ${other} är med`}
                </span>
              </span>
              <input type="time" aria-label={`Tid för ${j.label}, ${DAY_NAMES[j.x.day].toLowerCase()}`} className="relative h-12 w-[124px] shrink-0 rounded-xl border-2 border-line bg-card px-2 text-center text-[20px] [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:opacity-0 font-bold outline-none focus:border-accent" value={value(j)} onChange={(e) => validTime(e.target.value) && setDraft({ ...draft, [j.key]: e.target.value })} />
            </label>
            {hit && (
              <span className="px-3.5 text-[15px] font-semibold text-warn">
                Krockar med {hit.title} kl. {hit.time}
              </span>
            )}
          </div>
        );
      })}
      <Button disabled={busy} onClick={() => void save()}>
        {busy ? 'Sparar…' : 'Spara tiderna'}
      </Button>
      <button
        className="min-h-11 text-[15px] font-semibold text-mute"
        onClick={() => {
          setOpen(false);
          setDraft({});
          if (missing) void saveSettings({ timesSkipped: week });
        }}
      >
        {missing ? 'Inte den här veckan' : 'Avbryt'}
      </button>
      {!s.member && <div className="text-sm text-mute">Gå med i familjen under Mer så syns tiderna hos {other} också.</div>}
    </Card>
  );
}
