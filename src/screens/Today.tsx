import { hasDoneSets, isReplaced, logFor, weekFrom } from '../db/store';
import { pulseFor } from '../engine/pulse';
import { minutesOf, weekStreak } from '../engine/stats';
import { PLAN_START, weekOf } from '../engine/calendar';
import { useCachedFeed } from '../family/feed';
import { DAY_NAMES, DAY_SHORT, addDays, diffDays, formatShort, weekday } from '../lib/dates';
import { useData, useNav } from '../nav';
import { WEEK_GOAL_MIN } from '../plan/settings';
import type { Session } from '../plan/types';
import { Check, Right } from '../ui/icons';
import { Avatar, Button, Card, Title } from '../ui/ui';
import { when } from './Family';
import { SwimStartPicker } from './Settings';
import { useNameOf } from '../family/times';
import type { ProfileId } from '../plan/profiles';
import { TimesCard } from './Times';
import { startLabel, useStart } from './actions';

export function TodayScreen() {
  const { s, plan, today } = useData();
  const nav = useNav();
  const week = weekOf(today);
  const w = weekFrom(week, s, plan);
  const sessions = w.sessions.filter((x) => x.date === today);
  // Räknade pass först, yogan efter.
  const open = sessions.filter((x) => !logFor(x.key, plan)).sort((a, b) => Number(b.counts) - Number(a.counts));
  const done = sessions.filter((x) => logFor(x.key, plan));
  const active = plan.workouts.find((x) => x.status === 'active');
  const toCheck = plan.workouts.filter((x) => x.status === 'done' && !x.checked && x.source === 'intervals' && diffDays(today, x.date) <= 2).sort((a, b) => b.date.localeCompare(a.date))[0];
  const next = [...w.sessions, ...weekFrom(week + 1, s, plan).sessions].find((x) => x.date > today && x.counts && !logFor(x.key, plan));
  const needSwim = s.types.sim && s.slots.some((x) => x.type === 'sim' && x.everyOther) && !s.swimStart;

  return (
    <>
      <Title over={`${DAY_NAMES[weekday(today)]} ${formatShort(today)}${week > 0 ? ` · Vecka ${week}${w.light ? ' · lättare' : ''}` : ''}`}>Hej {s.name.toLowerCase() === 'pappa' || s.name.toLowerCase() === 'mamma' ? s.name.toLowerCase() : s.name}</Title>
      <div className="flex flex-col gap-3.5 px-4">
        {active && !sessions.some((x) => x.key === active.plannedKey) && (
          <Button onClick={() => nav.push({ name: 'gym', id: active.id })}>Fortsätt {active.title}</Button>
        )}
        <TimesCard place="top" />
        {toCheck && (
          <Card className="flex items-center gap-3">
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] font-bold">{toCheck.title} är inne från klockan</span>
              <span className="block text-[15px] text-mute">Hur kändes det?</span>
            </span>
            <Button kind="soft" onClick={() => nav.open({ name: 'koll', id: toCheck.id })}>
              Svara
            </Button>
          </Card>
        )}
        {needSwim && (
          <Card className="flex flex-col gap-3">
            <div className="text-[17px] font-bold">Vilken fredag börjar du simma?</div>
            <SwimStartPicker />
          </Card>
        )}

        {week < 1 ? (
          <Countdown days={diffDays(PLAN_START, today)} />
        ) : open.length ? (
          open.map((x, i) => (i === 0 ? <Hero key={x.key} x={x} /> : <Small key={x.key} x={x} />))
        ) : (
          <div className="flex flex-col gap-2 rounded-[22px] bg-fill p-5 text-white">
            <span className="text-sm font-semibold uppercase tracking-[0.8px] opacity-85">{done.length ? 'Klart för idag' : 'Vilodag'}</span>
            <span className="text-[30px] font-extrabold leading-tight">{done.length ? 'Bra jobbat!' : 'Vila idag'}</span>
            {next && (
              <span className="text-[17px] leading-snug opacity-90">
                Nästa: {next.title}, {diffDays(next.date, today) === 1 ? 'imorgon' : DAY_NAMES[next.day].toLowerCase()}
              </span>
            )}
          </div>
        )}
        {done.map((x) => (
          <Small key={x.key} x={x} />
        ))}

        <WeekCard week={Math.max(1, week)} />
        <LatestFamily />
        <TimesCard place="bottom" />
      </div>
    </>
  );
}

function Countdown({ days }: { days: number }) {
  const { s, plan } = useData();
  const nav = useNav();
  const first = weekFrom(1, s, plan).sessions.find((x) => x.counts);
  return (
    <div className="flex flex-col gap-3 rounded-[22px] bg-fill p-5 text-white">
      <span className="text-sm font-semibold uppercase tracking-[0.8px] opacity-85">Planen börjar {formatShort(PLAN_START)}</span>
      <span className="text-[30px] font-extrabold leading-tight">{days === 1 ? 'Imorgon kör vi!' : `${days} dagar kvar`}</span>
      {first && (
        <span className="text-[17px] leading-snug opacity-90">
          Först ut: {first.title}, {DAY_NAMES[first.day].toLowerCase()} {formatShort(first.date)}
        </span>
      )}
      <button onClick={() => nav.open({ name: 'extra' })} className="h-14 rounded-2xl bg-white text-[17px] font-bold text-[#1F4E8C]">
        Logga ett pass redan nu
      </button>
    </div>
  );
}

function Hero({ x }: { x: Session }) {
  const nav = useNav();
  const start = useStart();
  const { s, plan, today } = useData();
  const pulse = s.intervalsApiKey && (x.type === 'lop' || x.type === 'springga') ? pulseFor(x.type, s, plan.workouts, today) : null;
  const active = plan.workouts.find((w) => w.status === 'active' && w.plannedKey === x.key);
  const facts = [`ca ${x.minutes} min`, x.type === 'lop' ? 'pratfart' : x.type === 'fast' ? x.time && `kl. ${x.time}` : x.summary, x.type !== 'fast' && x.time && `kl. ${x.time}`].filter(Boolean).join(' · ');
  return (
    <div className="flex flex-col gap-3.5 rounded-[22px] bg-fill p-5 text-white">
      <div className="flex min-h-7 items-center justify-between gap-2">
        <span className="text-sm font-semibold uppercase tracking-[0.8px] opacity-85">Dagens pass</span>
        {(x.with || x.light) && <span className="rounded-full bg-white/16 px-2.5 py-1 text-sm font-semibold">{x.with ? <With role={x.with} /> : 'Lätt vecka'}</span>}
      </div>
      <div className="text-[30px] font-extrabold leading-[1.1]">{x.title}</div>
      <div className="text-[17px] leading-snug opacity-90">
        {facts}
        {pulse && <div className="font-semibold">Puls runt {pulse.aim}</div>}
        {x.detail && <div className="line-clamp-3">{x.detail}</div>}
      </div>
      <button onClick={() => nav.push({ name: 'pass', key: x.key, week: x.week })} className="-my-2 flex min-h-11 items-center gap-1 self-start text-[17px] font-semibold underline underline-offset-4">
        Läs om passet
      </button>
      <button onClick={() => void start(x)} className="h-14 rounded-2xl bg-white text-[19px] font-bold text-[#1F4E8C] active:opacity-80">
        {active ? 'Fortsätt' : startLabel(x)}
      </button>
      <div className="flex gap-2.5">
        {!hasDoneSets(active) && (
          <button onClick={() => nav.open({ name: 'surf', session: x })} className="h-14 min-w-0 flex-[3] rounded-2xl border-2 border-white/40 text-[17px] font-semibold active:bg-white/10">
            Surf i stället
          </button>
        )}
        <button onClick={() => nav.open({ name: 'flytta', session: x })} className="h-14 min-w-[76px] flex-1 rounded-2xl border-2 border-white/40 text-[17px] font-semibold active:bg-white/10">
          Flytta
        </button>
      </div>
    </div>
  );
}

/** Dagens övriga pass (yoga, redan gjorda). */
function Small({ x }: { x: Session }) {
  const { s, plan } = useData();
  const nav = useNav();
  const start = useStart();
  const log = logFor(x.key, plan);
  return (
    <Card className="flex items-center gap-3">
      {log && <DoneDot />}
      <button className="min-w-0 flex-1 text-left" onClick={() => nav.push({ name: 'pass', key: x.key, week: x.week })}>
        <span className="block text-[17px] font-bold">{isReplaced(log) ? log!.title : x.title}</span>
        <span className="block text-[15px] text-mute">{log ? `Klart · ${log.minutes} min${isReplaced(log) ? ` · i stället för ${x.title}` : ''}` : [x.time && `kl. ${x.time}`, `${x.minutes} min`].filter(Boolean).join(' · ')}</span>
      </button>
      {!log && (
        <Button kind="soft" onClick={() => void start(x)}>
          {startLabel(x)}
        </Button>
      )}
      {s.member && log && !log.sharedId && x.counts && (
        <Button kind="soft" onClick={() => nav.open({ name: 'dela', id: log.id })}>
          Dela
        </Button>
      )}
    </Card>
  );
}

export const DoneDot = ({ size = 40 }: { size?: number }) => (
  <span className="flex shrink-0 items-center justify-center rounded-full bg-okfill text-white" style={{ width: size, height: size }}>
    <Check size={size * 0.55} />
  </span>
);

function WeekCard({ week }: { week: number }) {
  const { s, plan, today } = useData();
  const nav = useNav();
  const w = weekFrom(week, s, plan);
  const now = weekOf(today);
  const min = minutesOf(plan.workouts.filter((x) => x.week === now));
  const streak = weekStreak(plan.workouts, today);
  return (
    <Card className="flex flex-col gap-3">
      <button onClick={() => nav.setTab('vecka')} className="-m-4 flex flex-col gap-3 p-4 text-left">
        <span className="text-[17px] font-bold">{now < 1 ? 'Första veckan' : 'Veckan'}</span>
        <span className="grid grid-cols-7 gap-1">
          {DAY_SHORT.map((d, i) => (
            <DayDot key={d} label={d} sessions={w.sessions.filter((x) => x.day === i)} date={addDays(w.monday, i)} />
          ))}
        </span>
      </button>
      <div className="flex flex-col gap-1.5">
        <div className="flex justify-between text-[15px]">
          <span className="font-semibold">
            {min} av {WEEK_GOAL_MIN} min
          </span>
          <span className="text-mute">
            {streak} {streak === 1 ? 'vecka' : 'veckor'} i rad
          </span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-line2">
          <div className="h-full rounded-full bg-okfill" style={{ width: `${Math.min(100, (min / WEEK_GOAL_MIN) * 100)}%` }} />
        </div>
      </div>
    </Card>
  );
}

function DayDot({ label, sessions, date }: { label: string; sessions: Session[]; date: string }) {
  const { plan, today } = useData();
  const main = sessions.find((x) => x.counts) ?? sessions[0];
  const isToday = date === today;
  const done = !!main && !!logFor(main.key, plan);
  const base = 'flex h-9 w-9 items-center justify-center rounded-full text-xs';
  return (
    <span className="flex flex-col items-center gap-1.5" aria-label={`${label}: ${main ? `${main.title}${done ? ', klart' : ''}` : 'vila'}`}>
      <span className={`text-[13px] ${isToday ? 'font-bold text-accent' : 'text-mute'}`}>{label}</span>
      {done ? (
        <span className={`${base} bg-okfill text-white`}>
          <Check size={18} />
        </span>
      ) : isToday ? (
        <span className={`${base} border-[3px] border-accent font-bold tracking-tight text-accent`}>{main?.short.slice(0, 3) ?? 'vila'}</span>
      ) : main ? (
        <span className={`${base} bg-soft font-semibold text-accent`}>{main.short}</span>
      ) : (
        <span className={`${base} bg-line2 text-mute`}>vila</span>
      )}
    </span>
  );
}

function LatestFamily() {
  const { s } = useData();
  const nav = useNav();
  const feed = useCachedFeed();
  if (!s.member || !feed) return null;
  const p = feed.posts.find((x) => x.user_id !== s.member!.userId) ?? feed.posts[0];
  const m = p && feed.members.find((x) => x.user_id === p.user_id);
  if (!p || !m) return null;
  const n = p.reactions.length;
  return (
    <button onClick={() => nav.setTab('familj')} className="flex items-center gap-3 rounded-[20px] bg-card px-4 py-3.5 text-left active:opacity-80">
      <Avatar name={m.name} color={m.color} size={44} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-semibold">
          {m.name} körde {p.title}
        </span>
        <span className="block text-sm text-mute">{[p.stats.minutes && `${p.stats.minutes} min`, when(p.created_at, true), n > 0 && `${n} ${n === 1 ? 'reaktion' : 'reaktioner'}`].filter(Boolean).join(' · ')}</span>
      </span>
      <span className="text-mute">
        <Right />
      </span>
    </button>
  );
}

const With = ({ role }: { role: string }) => <>Med {useNameOf(role as ProfileId)}</>;
