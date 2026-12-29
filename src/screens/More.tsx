import { totals, periodRange, inRange } from '../engine/stats';
import { DAY_SHORT } from '../lib/dates';
import { num } from '../lib/format';
import { useData, useNav } from '../nav';
import { TYPE_NAMES } from '../plan/profiles';
import type { PlanType } from '../plan/types';
import { Bars, Right } from '../ui/icons';
import { Avatar, Row, Title } from '../ui/ui';
import { when } from './Family';
import { GarminCard } from './Garmin';
import { UpdateCard } from './Settings';

export const hours = (min: number) => `${num(min / 60, min < 600 ? 1 : 0)} h`;

export function MoreScreen() {
  const { s, plan, today } = useData();
  const nav = useNav();
  const t = totals(inRange(plan.workouts, ...periodRange('ar', today)));
  const days = [...new Set(s.slots.filter((x) => s.types[x.type]).map((x) => x.day))].sort();
  const dayText = days.map((d) => DAY_SHORT[d].toLowerCase()).join(', ');
  const types = (Object.keys(TYPE_NAMES) as PlanType[]).filter((k) => s.types[k]).map((k) => TYPE_NAMES[k].toLowerCase()).join(', ');
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  const theme = { light: 'Ljust', dark: 'Mörkt', auto: 'Följer telefonen' }[s.theme];
  return (
    <>
      <Title>Mer</Title>
      <div className="flex flex-col gap-3 px-4">
        <button onClick={() => nav.push({ name: 'statistik' })} className="flex items-center gap-3.5 rounded-[20px] bg-fill p-4 text-left text-white active:opacity-90">
          <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-white/16">
            <Bars />
          </span>
          <span className="flex-1">
            <span className="block text-[19px] font-extrabold">Statistik</span>
            <span className="block text-[15px] opacity-85">
              {t.run.km > 0 ? `${num(t.run.km, 0)} km löpning · ` : `${t.count} pass · `}
              {hours(t.minutes)} i år
            </span>
          </span>
          <Right />
        </button>
        <GarminCard onOpen={() => nav.push({ name: 'garmin' })} />
        <div className="overflow-hidden rounded-[20px] bg-card">
          <Row left={<Avatar name={s.name} color={s.color} size={36} />} title="Familj" sub={`${s.name} · ${s.member ? (s.pushOn ? 'notiser på' : 'notiser av') : 'inte med än'}`} onClick={() => nav.push({ name: 'familjeinst' })} />
          <Row title="Mina träningsdagar" sub={cap(dayText) || 'Inga valda'} onClick={() => nav.push({ name: 'dagar' })} />
          <Row title="Mina pass" sub={cap(types) || 'Inga valda'} onClick={() => nav.push({ name: 'typer' })} />
          <Row title="Utseende och säkerhetskopia" sub={`${theme} · ${s.lastBackupAt ? `senast kopierad ${when(s.lastBackupAt, true)}` : 'aldrig kopierad'}`} onClick={() => nav.push({ name: 'utseende' })} />
        </div>
        <UpdateCard />
      </div>
    </>
  );
}
