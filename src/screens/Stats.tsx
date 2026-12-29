import { useState } from 'react';
import { inRange, lifts, periodRange, totals, weekBars, weekStreak, type Period } from '../engine/stats';
import { formatShort } from '../lib/dates';
import { num } from '../lib/format';
import { useData, useNav } from '../nav';
import { WEEK_GOAL_MIN } from '../plan/settings';
import { Card, Segmented, SubHeader } from '../ui/ui';
import { hours } from './More';

export function StatsScreen() {
  const { s, plan, today } = useData();
  const nav = useNav();
  const [p, setP] = useState<Period>('ar');
  const [sel, setSel] = useState<number | null>(null);
  const ws = inRange(plan.workouts, ...periodRange(p, today));
  const t = totals(ws);
  const bars = weekBars(plan.workouts, today);
  const top = Math.max(WEEK_GOAL_MIN * 1.6, ...bars.map((b) => b.minutes));
  const gains = lifts(ws).slice(0, 5);
  const nameOf = (id: string, n: string) => s.customExercises.find((c) => c.id === id)?.name ?? n;
  const shown = sel != null ? bars[sel] : null;
  const row = 'flex items-center gap-3 border-b border-line2 px-4 py-3 last:border-0';
  const types = [
    (s.types.lop || s.types.springga || t.run.count > 0) && { color: 'var(--color-accent)', name: 'Löpning', sub: t.run.longest ? `längsta ${num(t.run.longest)} km` : 'inga pass än', val: `${num(t.run.km, t.run.km < 100 ? 1 : 0)} km` },
    (s.types.sim || t.swim.count > 0) && { color: 'var(--color-swim)', name: 'Simning', sub: t.swim.count ? `${t.swim.count} pass${t.swim.hundreds ? ` · flest ${t.swim.hundreds} × 100` : ''}` : 'inga pass än', val: t.swim.meters < 1000 ? `${t.swim.meters} m` : `${num(t.swim.meters / 1000)} km` },
    (s.types.styrka || t.gym.count > 0) && { color: 'var(--color-ok)', name: 'Styrka', sub: gains[0] ? liftText({ ...gains[0], name: nameOf(gains[0].id, gains[0].name) }) : 'inga pass än', val: `${t.gym.count} pass` },
  ].filter((x) => !!x);
  const streak = weekStreak(plan.workouts, today);
  return (
    <div className="pb-10">
      <SubHeader title="Statistik" onBack={nav.pop} />
      <div className="flex flex-col gap-3 px-4">
        <Segmented value={p} onChange={setP} options={[{ value: 'vecka', label: 'Vecka' }, { value: 'manad', label: 'Månad' }, { value: 'ar', label: 'År' }]} />
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              [hours(t.minutes), 'träning'],
              [String(t.count), 'pass'],
              [String(streak), streak === 1 ? 'vecka i rad' : 'veckor i rad'],
            ] as const
          ).map(([v, l]) => (
            <div key={l} className="flex flex-col gap-0.5 rounded-2xl bg-card p-3">
              <span className="text-2xl font-extrabold">{v}</span>
              <span className="text-[13px] text-mute">{l}</span>
            </div>
          ))}
        </div>
        <Card className="flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between">
            <span className="text-[17px] font-bold">Minuter per vecka</span>
            <span className="text-[13px] text-mute">{shown ? `${formatShort(shown.monday)}: ${shown.minutes} min` : `mål ${WEEK_GOAL_MIN}`}</span>
          </div>
          <div className="relative grid h-[120px] grid-cols-8 items-end gap-2">
            <div className="absolute inset-x-0 border-t-2 border-dashed border-bar" style={{ bottom: `${(WEEK_GOAL_MIN / top) * 100}%` }} />
            {bars.map((b, i) => (
              <button key={b.monday} aria-label={`Veckan från ${formatShort(b.monday)}: ${b.minutes} minuter`} onClick={() => setSel(sel === i ? null : i)} className="relative flex h-full items-end">
                <span className="w-full rounded-t-md" style={{ height: `${(b.minutes / top) * 100}%`, minHeight: 3, background: b.minutes >= WEEK_GOAL_MIN ? 'var(--color-okfill)' : b.current ? 'var(--color-fill)' : 'var(--color-bar)' }} />
              </button>
            ))}
          </div>
          <div className="flex justify-between text-xs text-mute">
            <span>{formatShort(bars[0].monday)}</span>
            <span>nu</span>
          </div>
        </Card>
        <div className="overflow-hidden rounded-[20px] bg-card">
          {types.map((x) => (
            <div key={x.name} className={row}>
              <span className="h-9 w-2.5 shrink-0 rounded-full" style={{ background: x.color }} />
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-bold">{x.name}</span>
                <span className="block text-[13px] text-mute">{x.sub}</span>
              </span>
              <span className="shrink-0 text-xl font-extrabold">{x.val}</span>
            </div>
          ))}
        </div>
        {gains.length > 1 && (
          <Card className="flex flex-col gap-2">
            <span className="text-[17px] font-bold">Vikterna</span>
            {gains.map((g) => (
              <div key={g.id} className="flex justify-between gap-3">
                <span className="truncate">{nameOf(g.id, g.name)}</span>
                <span className="shrink-0 font-bold">{g.from === g.to ? `${num(g.to, 2)} kg` : `${num(g.from, 2)} → ${num(g.to, 2)} kg`}</span>
              </div>
            ))}
          </Card>
        )}
      </div>
    </div>
  );
}

const liftText = (l: { name: string; from: number; to: number }) => `${l.name.replace(' med skivstång', '').toLowerCase()} ${l.from === l.to ? `${num(l.to, 2)} kg` : `${num(l.from, 2)} → ${num(l.to, 2)} kg`}`;
