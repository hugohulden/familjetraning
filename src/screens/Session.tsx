import { useState } from 'react';
import { deleteWorkout, hasDoneSets, isReplaced, logFor, logPlanned, startGym, updateWorkout, weekFrom, statsOf, statsText } from '../db/store';
import { runWalkText } from '../engine/running';
import { gymInfo } from '../engine/plan';
import { gymItems } from '../engine/strength';
import { swimLines, swimTotal } from '../engine/swim';
import { DAY_NAMES, formatShort } from '../lib/dates';
import { useData, useNav } from '../nav';
import { getExercise } from '../plan/exercises';
import type { Session } from '../plan/types';
import { ask } from '../ui/confirm';
import { Button, Card, Stepper, SubHeader } from '../ui/ui';
import { DoneDot } from './Today';
import { useStart } from './actions';

export function SessionScreen({ sessionKey, week }: { sessionKey: string; week: number }) {
  const { s, plan, today } = useData();
  const nav = useNav();
  const start = useStart();
  const x = weekFrom(week, s, plan).sessions.find((o) => o.key === sessionKey);
  if (!x) return <SubHeader title="Passet finns inte längre" onBack={nav.pop} />;
  const log = logFor(x.key, plan);
  const swapped = isReplaced(log);
  const active = plan.workouts.find((w) => w.status === 'active' && w.plannedKey === x.key);
  return (
    <div className="pb-10">
      <SubHeader title={swapped ? log!.title : x.title} sub={[`${DAY_NAMES[x.day]} ${formatShort(x.date)}`, ...(swapped ? [`i stället för ${x.title}`] : [x.time && `kl. ${x.time}`, `ca ${x.minutes} min`])].filter(Boolean).join(' · ')} onBack={nav.pop} />
      <div className="flex flex-col gap-3 px-4">
        {log && (
          <Card className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <DoneDot />
              <div className="min-w-0 flex-1">
                <div className="text-[18px] font-bold">Klart {formatShort(log.date)}</div>
                <div className="text-[15px] text-mute">
                  {statsText(statsOf(log))}
                  {log.avgHr ? ` · puls ${log.avgHr}` : ''}
                </div>
              </div>
            </div>
            {!log.gym && log.type !== 'fast' && <EditNumbers key={log.id} id={log.id} minutes={log.minutes} km={log.km} meters={log.meters} onlyTime={swapped || log.type === 'styrka'} />}
            <div className="grid grid-cols-2 gap-2">
              {log.gym && (
                <Button kind="outline" onClick={() => nav.push({ name: 'gym', id: log.id })}>
                  Visa set
                </Button>
              )}
              {['lop', 'springga', 'styrka', 'sim'].includes(log.type) && (
                <Button kind="outline" onClick={() => nav.open({ name: 'koll', id: log.id })}>
                  Känsla
                </Button>
              )}
              {s.member && !log.sharedId && log.counts && (
                <Button kind="outline" onClick={() => nav.open({ name: 'dela', id: log.id })}>
                  Dela
                </Button>
              )}
              <Button
                kind="danger"
                onClick={async () => {
                  if (await ask('Ta bort det loggade passet? Planen finns kvar.', { ok: 'Ta bort', danger: true })) await deleteWorkout(log.id);
                }}
              >
                Ta bort
              </Button>
            </div>
          </Card>
        )}
        {!swapped && <Content x={x} />}
        {!log && (x.type === 'styrka' || x.type === 'fast') && (
          <Button onClick={() => (x.type === 'styrka' ? void startGym(x).then((id) => nav.push({ name: 'gym', id })) : void start(x).then(nav.pop))}>{x.type === 'styrka' ? 'Starta' : 'Klart'}</Button>
        )}
        {!log && x.type === 'styrka' && (
          <Button kind="outline" onClick={() => nav.push({ name: 'styrkaklocka', variant: x.variant === 'B' ? 'B' : 'A' })}>
            Träna med klockan i stället
          </Button>
        )}
        {!log && x.type !== 'styrka' && x.type !== 'fast' && <LogCard x={x} />}
        {!log && (
          <Button kind="outline" onClick={() => nav.open({ name: 'flytta', session: x })}>
            Flytta
          </Button>
        )}
        {!log && x.date <= today && !hasDoneSets(active) && (
          <Button kind="outline" onClick={() => nav.open({ name: 'surf', session: x })}>
            Surf i stället
          </Button>
        )}
      </div>
    </div>
  );
}

function Content({ x }: { x: Session }) {
  const { s } = useData();
  if (x.type === 'styrka') {
    const v = x.variant === 'B' ? 'B' : 'A';
    const g = gymInfo(v);
    const items = gymItems(v, x.week, s.choices);
    return (
      <Card className="flex flex-col gap-4">
        <Part label="Uppvärmning">{g.warmup}</Part>
        {[...new Set(items.map((i) => i.pairName))].map((p) => (
          <Part key={p} label={p}>
            {items
              .filter((i) => i.pairName === p)
              .map((i) => {
                const e = getExercise(i.exerciseId, s.customExercises);
                return (
                  <span key={i.slotId} className="flex justify-between gap-3 py-0.5">
                    <span className="font-semibold">{e.name}</span>
                    <span className="shrink-0 text-mute">
                      {i.sets} × {repText(i.reps)}
                      {e.seconds ? ' s' : ''}
                      {e.per ? `/${e.per}` : ''}
                    </span>
                  </span>
                );
              })}
          </Part>
        ))}
        <Part label="Avslut">{g.cooldown}</Part>
      </Card>
    );
  }
  const lines = x.swim ? swimLines(x.swim) : null;
  return (
    <Card className="flex flex-col gap-3">
      <div className="text-[28px] font-extrabold leading-tight">{x.type === 'lop' ? `${x.minutes} min` : x.summary}</div>
      {lines && (
        <ol className="flex flex-col gap-2">
          {lines.map((l, i) => (
            <li key={i} className="flex min-h-11 items-center rounded-xl bg-bg px-3.5 py-2 text-[17px] font-semibold">
              {l}
            </li>
          ))}
        </ol>
      )}
      {x.runWalk && (
        <ol className="flex flex-col gap-2">
          {x.runWalk.steps.map((b, i) => (
            <li key={i} className="flex min-h-11 items-center rounded-xl bg-bg px-3.5 py-2 text-[17px] font-semibold">
              {runWalkText({ steps: [b], runKm: 0, walkKm: 0 })}
            </li>
          ))}
        </ol>
      )}
      {!lines && x.detail && <p className="text-[17px] leading-relaxed">{x.runWalk ? x.detail.replace(`${runWalkText(x.runWalk)}. `, '') : x.detail}</p>}
    </Card>
  );
}
export const repText = ([a, b]: [number, number]) => (a === b ? `${a}` : `${a}–${b}`);

const Part = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex flex-col gap-1">
    <span className="over">{label}</span>
    <div className="text-[17px] leading-relaxed">{children}</div>
  </div>
);

function LogCard({ x }: { x: Session }) {
  const nav = useNav();
  const [min, setMin] = useState(x.minutes);
  const [km, setKm] = useState(x.runWalk ? x.runWalk.runKm + x.runWalk.walkKm : 0);
  const [m, setM] = useState(x.swim ? swimTotal(x.swim) : 0);
  return (
    <Card className="flex flex-col gap-3">
      <div className="text-[17px] font-bold">När du är klar</div>
      <Numbers min={min} setMin={setMin} km={x.type === 'sim' ? undefined : km} setKm={setKm} m={x.type === 'sim' ? m : undefined} setM={setM} />
      <div className="text-sm text-mute">Har du klockan på dig kommer passet in av sig självt.</div>
      <Button
        onClick={async () => {
          const w = await logPlanned(x, { minutes: min, km: x.type === 'sim' ? undefined : km || undefined, meters: x.type === 'sim' ? m : undefined });
          nav.pop();
          nav.open({ name: 'koll', id: w.id });
        }}
      >
        Passet är klart
      </Button>
    </Card>
  );
}

export function Numbers({ min, setMin, km, setKm, m, setM }: { min: number; setMin: (v: number) => void; km?: number; setKm: (v: number) => void; m?: number; setM: (v: number) => void }) {
  const row = 'flex items-center justify-between gap-2 rounded-[14px] bg-bg px-3 py-2.5';
  return (
    <>
      <div className={row}>
        <span className="font-semibold">Tid</span>
        <Stepper label="minuter" value={min} step={5} min={1} max={600} onChange={setMin} unit="min" />
      </div>
      {km !== undefined && (
        <div className={row}>
          <span className="font-semibold">Sträcka</span>
          <Stepper label="kilometer" value={km} step={0.5} max={200} onChange={setKm} unit="km" />
        </div>
      )}
      {m !== undefined && (
        <div className={row}>
          <span className="font-semibold">Sträcka</span>
          <Stepper label="meter" value={m} step={100} max={20000} onChange={setM} unit="m" />
        </div>
      )}
    </>
  );
}

function EditNumbers({ id, minutes, km, meters, onlyTime }: { id: string; minutes: number; km?: number; meters?: number; onlyTime?: boolean }) {
  const swim = meters !== undefined;
  return <Numbers min={minutes} setMin={(v) => void updateWorkout(id, { minutes: v })} km={swim || onlyTime ? undefined : (km ?? 0)} setKm={(v) => void updateWorkout(id, { km: v || undefined })} m={meters} setM={(v) => void updateWorkout(id, { meters: v })} />;
}
