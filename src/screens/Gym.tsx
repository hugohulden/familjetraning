import { useEffect, useState } from 'react';
import { db, type GymEntry, type Workout } from '../db/db';
import { deleteWorkout, finishGym, finishWithoutSets, saveSettings, setText } from '../db/store';
import { gymInfo } from '../engine/plan';
import { stepFor } from '../engine/strength';
import { useData, useNav } from '../nav';
import { getExercise } from '../plan/exercises';
import { ask } from '../ui/confirm';
import { Check, Swap } from '../ui/icons';
import { unlockAudio, useRestTimer, useWakeLock } from '../ui/restTimer';
import { Button, Card, Sheet, Stepper, SubHeader, Switch } from '../ui/ui';
import { repText } from './Session';
import { SwapSheet } from './Swap';

/** Nästa set i ordningen A1, A2, A1, A2 … inom paret. */
export function nextSet(gym: GymEntry[]): { e: number; set: number } | null {
  for (const pair of [...new Set(gym.map((g) => g.pair))].sort((a, b) => a - b)) {
    let best: { e: number; set: number } | null = null;
    gym.forEach((g, e) => {
      if (g.pair !== pair) return;
      const set = g.sets.findIndex((x) => !x.done);
      if (set >= 0 && (!best || set < best.set)) best = { e, set };
    });
    if (best) return best;
  }
  return null;
}

export function GymScreen({ id }: { id: string }) {
  const { s, plan } = useData();
  const nav = useNav();
  const w = plan.workouts.find((x) => x.id === id);
  const timer = useRestTimer(s.soundOn);
  const [, tick] = useState(0);
  const [picked, setPicked] = useState<{ e: number; set: number } | null>(null);
  const [swap, setSwap] = useState<number | null>(null);
  const [how, setHow] = useState<string | null>(null);
  useWakeLock(w?.status === 'active');
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 20_000);
    return () => clearInterval(t);
  }, []);
  if (!w?.gym) return <SubHeader title="Passet finns inte längre" onBack={nav.pop} />;

  const gym = w.gym;
  const editing = w.status === 'done';
  const weights = editing ? !w.noWeights : s.logWeights;
  const cur = picked && gym[picked.e]?.sets[picked.set] ? picked : nextSet(gym);
  const all = gym.flatMap((g) => g.sets);
  const done = all.filter((x) => x.done).length;
  const names = [...new Set(gym.map((g) => g.pairName))];
  const pair = cur ? gym[cur.e].pairName : names[names.length - 1];
  const inPair = gym.map((g, i) => ({ g, i })).filter((x) => x.g.pairName === pair);
  const order = cur ? [...inPair.filter((x) => x.i === cur.e), ...inPair.filter((x) => x.i !== cur.e)] : inPair;
  const later = names.slice(names.indexOf(pair) + 1);
  const info = gymInfo(w.variant === 'B' ? 'B' : 'A');
  const minutes = Math.min(120, Math.floor((Date.now() - w.startedAt) / 60000));

  const patch = (e: number, set: number, p: Partial<GymEntry['sets'][number]>) => {
    void db.workouts.where('id').equals(id).modify((x: Workout) => {
      const sets = x.gym?.[e]?.sets;
      if (!sets?.[set]) return;
      Object.assign(sets[set], p);
      // Ändrad vikt följer med till de set som är kvar.
      if (p.weight !== undefined) for (const y of sets.slice(set + 1)) if (!y.done) y.weight = p.weight;
    });
  };
  const complete = () => {
    if (!cur) return;
    (document.activeElement as HTMLElement | null)?.blur();
    unlockAudio();
    patch(cur.e, cur.set, { done: true });
    setPicked(null);
    if (!editing) timer.start(s.restSec);
  };

  const finish = async () => {
    timer.stop();
    if (editing) return nav.pop();
    if (!done) {
      if (!(await ask('Inga set är gjorda. Avsluta utan att spara?', { ok: 'Släng passet', danger: true }))) return;
      await deleteWorkout(id);
      return nav.pop();
    }
    if (done < all.length && !(await ask(`${all.length - done} set är kvar. Avsluta ändå? Det du gjort sparas.`, { ok: 'Avsluta' }))) return;
    await finishGym(id);
    nav.pop();
    nav.open({ name: 'koll', id });
  };

  return (
    <div className="pb-[calc(env(safe-area-inset-bottom)+120px)]">
      <SubHeader
        title={w.title}
        sub={editing ? 'Sparat pass' : `${minutes} min · ${pair.toLowerCase()} av ${names.length}`}
        onBack={nav.pop}
        right={
          <span className="shrink-0 rounded-full bg-okbg px-3 py-1.5 text-sm font-bold text-ok">
            {done} / {all.length} set
          </span>
        }
      />
      <div className="flex flex-col gap-3 px-4">
        {done === 0 && !editing && (
          <Card className="flex flex-col gap-1">
            <span className="over">Uppvärmning</span>
            <span className="leading-relaxed">{info.warmup}</span>
          </Card>
        )}
        {done === 0 && !editing && (
          <Card className="!py-1">
            <Switch on={s.logWeights} label="Logga vikter" sub="Av: bara övningar och reps" onChange={(v) => void saveSettings({ logWeights: v })} />
          </Card>
        )}
        {cur ? <div className="over">{pair}{inPair.length > 1 ? ' · växla mellan övningarna' : ''}</div> : (
          <Card className="flex flex-col gap-1">
            <span className="text-[21px] font-extrabold">Alla set är klara!</span>
            <span className="leading-relaxed">{info.cooldown}</span>
          </Card>
        )}
        {(cur && !editing ? order : gym.map((g, i) => ({ g, i }))).map(({ g, i }) => (
          <ExerciseCard
            key={g.slotId}
            g={g}
            weights={weights}
            activeSet={cur?.e === i ? cur.set : null}
            onPick={(set) => setPicked({ e: i, set })}
            onUndo={(set) => {
              patch(i, set, { done: false });
              setPicked({ e: i, set });
            }}
            onChange={(set, p) => patch(i, set, p)}
            onSwap={() => setSwap(i)}
            onHow={() => setHow(g.exerciseId)}
          />
        ))}
        {!editing && later.length > 0 && (
          <Card className="flex flex-col gap-2">
            <span className="over">Sedan</span>
            <span className="leading-normal">
              {later.map((n) => (
                <span key={n} className="block">
                  {n}: {gym.filter((g) => g.pairName === n).map((g) => getExercise(g.exerciseId, s.customExercises).name).join(' + ')}
                </span>
              ))}
            </span>
          </Card>
        )}
        {!editing && done === 0 && (
          <Button
            kind="outline"
            onClick={async () => {
              await finishWithoutSets(id);
              nav.pop();
              nav.open({ name: 'koll', id });
            }}
          >
            Klart utan att bocka av set
          </Button>
        )}
        {!editing && (
          <button
            className="min-h-11 text-[15px] font-semibold text-mute"
            onClick={async () => {
              if (!(await ask('Slänga passet? Inget av det sparas.', { ok: 'Släng', danger: true }))) return;
              timer.stop();
              await deleteWorkout(id);
              nav.pop();
            }}
          >
            Släng passet
          </button>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 bg-bg">
        <div className="mx-auto flex max-w-[520px] flex-col gap-2 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),20px)]">
          {!editing && timer.remaining != null && timer.remaining > -60 && cur && (
            <button onClick={timer.stop} className={`min-h-11 rounded-xl text-[17px] font-bold ${timer.finished ? 'bg-okfill text-white' : 'bg-soft text-accent'}`}>
              {timer.finished ? 'Vilan är klar – kör!' : `Vila ${Math.floor(timer.remaining / 60)}:${String(timer.remaining % 60).padStart(2, '0')}`}
            </button>
          )}
          <div className="flex gap-2.5">
            {cur && (
              <Button className="min-h-[60px] flex-1 text-[20px]" onClick={complete}>
                Klart set
              </Button>
            )}
            <Button kind={cur ? 'ghost' : 'primary'} className={cur ? 'min-h-[60px] w-[120px] !border-0 !text-ink' : 'min-h-[60px] flex-1'} onClick={() => void finish()}>
              {editing ? 'Klar' : 'Avsluta'}
            </Button>
          </div>
        </div>
      </div>

      {swap != null && <SwapSheet workoutId={id} index={swap} entry={gym[swap]} onClose={() => setSwap(null)} onDone={() => { setSwap(null); setPicked(null); }} />}
      {how && <HowSheet id={how} onClose={() => setHow(null)} />}
    </div>
  );
}

function ExerciseCard({ g, weights, activeSet, onPick, onUndo, onChange, onSwap, onHow }: { g: GymEntry; weights: boolean; activeSet: number | null; onPick: (s: number) => void; onUndo: (s: number) => void; onChange: (s: number, p: Partial<GymEntry['sets'][number]>) => void; onSwap: () => void; onHow: () => void }) {
  const { s } = useData();
  const e = getExercise(g.exerciseId, s.customExercises);
  const active = activeSet != null;
  const unit = e.seconds ? 's' : 'reps';
  const line = (
    <span className="text-[15px] leading-snug text-mute">
      {g.sets.length} × {repText(g.reps)}
      {e.seconds ? ' s' : ''}
      {e.per ? `/${e.per}` : ''}{weights && ` · ${g.last ? `förra gången ${g.last}` : 'första gången'}`}
      {e.how.length > 0 && (
        <>
          {' · '}
          <button onClick={onHow} className="-my-2 py-2 font-semibold text-accent">
            Så gör du
          </button>
        </>
      )}
    </span>
  );
  const swapBtn = (
    <button onClick={onSwap} aria-label={`Byt ${e.name}`} className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-soft px-3.5 text-sm font-bold text-accent">
      <Swap />
      Byt
    </button>
  );

  if (!active)
    return (
      <Card className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[19px] font-bold leading-tight">{e.name}</span>
          {swapBtn}
        </div>
        {line}
        <div className="flex gap-2">
          {g.sets.map((x, i) => (
            <button key={i} onClick={() => (x.done ? onUndo(i) : onPick(i))} className={`min-h-11 flex-1 rounded-xl px-1 text-base ${x.done ? 'bg-okbg font-bold' : 'bg-bg font-semibold text-mute'}`}>
              {x.done ? setText(weights ? x.weight : 0, x.reps, e.seconds) : `Set ${i + 1}`}
            </button>
          ))}
        </div>
      </Card>
    );

  return (
    <Card className="flex flex-col gap-3 border-[3px] border-accent">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[21px] font-extrabold leading-tight">{e.name}</span>
        {swapBtn}
      </div>
      {line}
      {g.sets.map((x, i) =>
        i === activeSet ? (
          <div key={i} className="flex gap-2.5 rounded-[14px] bg-bg px-3 py-2.5">
            <span className="w-[52px] shrink-0 pt-2.5 text-base font-semibold">Set {i + 1}</span>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              {weights && <Stepper label="vikt" value={x.weight} step={stepFor(e, s.cableStep)} max={400} onChange={(v) => onChange(i, { weight: v })} unit={e.kind === 'kropp' || e.kind === 'platta' ? 'kg extra' : 'kg'} />}
              <Stepper label={unit} value={x.reps} step={e.seconds ? 5 : 1} max={300} onChange={(v) => onChange(i, { reps: v })} unit={unit} />
            </div>
          </div>
        ) : (
          <button key={i} onClick={() => (x.done ? onUndo(i) : onPick(i))} aria-label={x.done ? `Ångra set ${i + 1}` : `Välj set ${i + 1}`} className={`flex min-h-[60px] items-center gap-2.5 rounded-[14px] px-3 py-2.5 text-left ${x.done ? 'bg-okbg' : 'bg-bg'}`}>
            <span className="w-[52px] text-base font-semibold">Set {i + 1}</span>
            <span className={`flex-1 text-[22px] font-extrabold ${x.done ? '' : 'text-mute'}`}>{setText(weights ? x.weight : 0, x.reps, e.seconds)}</span>
            {x.done && (
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-okfill text-white">
                <Check />
              </span>
            )}
          </button>
        ),
      )}
      {weights && <div className="text-sm font-semibold leading-snug text-ok">{g.note}</div>}
    </Card>
  );
}

function HowSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const e = getExercise(id);
  return (
    <Sheet onClose={onClose} label={e.name}>
      <div>
        <h2 className="text-2xl font-extrabold">{e.name}</h2>
        <p className="text-[15px] text-mute">{e.blurb}</p>
      </div>
      <ol className="flex flex-col gap-3">
        {e.how.map((h, i) => (
          <li key={i} className="flex gap-3 text-[17px] leading-snug">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-soft font-bold text-accent">{i + 1}</span>
            <span className="pt-1">{h}</span>
          </li>
        ))}
      </ol>
      <Button kind="quiet" onClick={onClose}>
        Stäng
      </Button>
    </Sheet>
  );
}
