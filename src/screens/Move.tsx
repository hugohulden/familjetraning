import { useState } from 'react';
import { moveSession, weekFrom } from '../db/store';
import { mondayOfWeek } from '../engine/calendar';
import { moveWarning } from '../engine/plan';
import { DAY_NAMES, addDays, formatShort } from '../lib/dates';
import { useData, useNav } from '../nav';
import type { Session } from '../plan/types';
import { toast } from '../ui/toast';
import { Button, Sheet } from '../ui/ui';

export function MoveSheet({ session: x }: { session: Session }) {
  const { s, plan, today } = useData();
  const nav = useNav();
  const [day, setDay] = useState(x.day);
  const monday = mondayOfWeek(x.week);
  const week = weekFrom(x.week, s, plan).sessions;
  const around = [...weekFrom(x.week - 1, s, plan).sessions, ...week, ...weekFrom(x.week + 1, s, plan).sessions];
  const warn = day === x.day ? null : moveWarning(x, addDays(monday, day), around);
  return (
    <Sheet onClose={nav.close} label="Flytta pass">
      <div>
        <h2 className="text-2xl font-extrabold">Flytta {x.title}</h2>
        <p className="text-[15px] text-mute">Välj en annan dag i veckan.</p>
      </div>
      <div className="flex flex-col gap-2">
        {DAY_NAMES.map((n, i) => {
          const date = addDays(monday, i);
          const other = week.filter((o) => o.day === i && o.key !== x.key).map((o) => o.title);
          const past = date < today && i !== x.day;
          return (
            <button key={n} disabled={past} aria-pressed={i === day} onClick={() => setDay(i)} className={`flex min-h-[52px] items-center justify-between gap-3 rounded-2xl px-3.5 text-left disabled:opacity-35 ${i === day ? 'border-[3px] border-accent bg-soft2' : 'border-2 border-line'}`}>
              <span className="text-[17px] font-bold">
                {n} <span className="text-[15px] font-normal text-mute">{formatShort(date)}</span>
              </span>
              <span className="truncate text-sm text-mute">{i === x.day ? 'nu' : other.join(', ') || 'ledig'}</span>
            </button>
          );
        })}
      </div>
      {warn && (
        <div role="alert" className="rounded-2xl bg-warnbg p-3.5 text-[16px] font-semibold leading-snug text-warn">
          {warn}
        </div>
      )}
      <Button
        disabled={day === x.day}
        onClick={async () => {
          await moveSession(x, day);
          nav.close();
          toast(`${x.title} är flyttat till ${DAY_NAMES[day].toLowerCase()}`, () => void moveSession(x, x.day));
        }}
      >
        {warn ? 'Flytta ändå' : 'Flytta'}
      </Button>
    </Sheet>
  );
}
