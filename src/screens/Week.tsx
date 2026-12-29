import { useState } from 'react';
import { isReplaced, logFor, statsOf, statsText, weekFrom } from '../db/store';
import { weekOf } from '../engine/calendar';
import { minutesOf } from '../engine/stats';
import { DAY_NAMES, addDays, formatShort } from '../lib/dates';
import { useData, useNav } from '../nav';
import { ask } from '../ui/confirm';
import { deleteWorkout } from '../db/store';
import { Back, Right } from '../ui/icons';
import { Button, Card, Title } from '../ui/ui';
import { DoneDot } from './Today';

export function WeekScreen() {
  const { s, plan, today } = useData();
  const nav = useNav();
  const now = weekOf(today);
  const [week, setWeek] = useState(Math.max(1, now));
  const w = weekFrom(week, s, plan);
  const logs = plan.workouts.filter((x) => x.week === week && x.status === 'done');
  const planned = w.sessions.filter((x) => x.counts);
  const keys = new Set(w.sessions.map((x) => x.key));
  const extra = logs.filter((x) => !x.plannedKey || !keys.has(x.plannedKey));
  const arrow = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-card disabled:opacity-30';

  return (
    <>
      <Title over={`${formatShort(w.monday)} – ${formatShort(addDays(w.monday, 6))}`}>Vecka {week}</Title>
      <div className="flex flex-col gap-3 px-4">
        <div className="flex items-center gap-3">
          <button className={arrow} aria-label="Förra veckan" disabled={week <= Math.min(1, now)} onClick={() => setWeek(week - 1)}>
            <Back />
          </button>
          <div className="min-w-0 flex-1 text-center text-[15px]">
            <b>
              {planned.filter((x) => logFor(x.key, plan)).length} av {planned.length} pass
            </b>
            <span className="text-mute"> · {minutesOf(logs)} min</span>
            {w.light && <div className="font-semibold text-ok">Lättare vecka</div>}
            {week !== Math.max(1, now) && (
              <button className="block min-h-9 w-full font-semibold text-accent" onClick={() => setWeek(Math.max(1, now))}>
                {now < 1 ? 'Till vecka 1' : 'Till den här veckan'}
              </button>
            )}
          </div>
          <button className={arrow} aria-label="Nästa vecka" onClick={() => setWeek(week + 1)}>
            <Right size={22} />
          </button>
        </div>

        {DAY_NAMES.map((name, i) => {
          const date = addDays(w.monday, i);
          const list = w.sessions.filter((x) => x.day === i);
          const more = extra.filter((x) => x.date === date);
          return (
            <Card key={name} className={`flex flex-col gap-3 ${date === today ? 'ring-[3px] ring-inset ring-accent' : ''}`}>
              <div className={`text-[15px] font-bold ${date === today ? 'text-accent' : 'text-mute'}`}>
                {name} {formatShort(date)}
                {date === today && ' · idag'}
              </div>
              {!list.length && !more.length && <div className="text-[17px] text-mute">Vila</div>}
              {list.map((x) => {
                const log = logFor(x.key, plan);
                return (
                  <div key={x.key} className="flex items-center gap-3">
                    {log && <DoneDot size={36} />}
                    <button className="min-w-0 flex-1 text-left" onClick={() => nav.push({ name: 'pass', key: x.key, week })}>
                      <span className="block text-[18px] font-bold">{isReplaced(log) ? log!.title : x.title}</span>
                      <span className="block text-[15px] text-mute">{log ? `${statsText(statsOf(log))}${isReplaced(log) ? ` · i stället för ${x.title}` : ''}` : [x.time && `kl. ${x.time}`, `${x.minutes} min`, ['sim', 'springga'].includes(x.type) && x.summary].filter(Boolean).join(' · ')}</span>
                    </button>
                    {!log && (
                      <Button kind="soft" onClick={() => nav.open({ name: 'flytta', session: x })}>
                        Flytta
                      </Button>
                    )}
                  </div>
                );
              })}
              {more.map((x) => (
                <button
                  key={x.id}
                  className="flex items-center gap-3 text-left"
                  onClick={async () => {
                    if (await ask(`${x.title}, ${statsText(statsOf(x))}. Ta bort passet?`, { ok: 'Ta bort', danger: true })) await deleteWorkout(x.id);
                  }}
                >
                  <DoneDot size={36} />
                  <span>
                    <span className="block text-[18px] font-bold">{x.title}</span>
                    <span className="block text-[15px] text-mute">{statsText(statsOf(x))}</span>
                  </span>
                </button>
              ))}
            </Card>
          );
        })}
        <Button kind="outline" onClick={() => nav.open({ name: 'extra' })}>
          Lägg till ett annat pass
        </Button>
      </div>
    </>
  );
}
