import { useEffect, useMemo, useRef, useState } from 'react';
import { isReplaced, usePlanData, useSettings } from './db/store';
import { pulseFor } from './engine/pulse';
import { fetchFeed, flushOutbox } from './family/feed';
import { syncTimes } from './family/times';
import { DataCtx, NavCtx, type Nav, type Overlay, type Screen, type Tab } from './nav';
import { CheckSheet } from './screens/Check';
import { ExtraSheet, SurfSheet } from './screens/Extra';
import { FamilyScreen, ProfileScreen } from './screens/Family';
import { FamilySettings } from './screens/FamilySettings';
import { GarminScreen } from './screens/Garmin';
import { GymScreen } from './screens/Gym';
import { MoreScreen } from './screens/More';
import { MoveSheet } from './screens/Move';
import { Onboarding } from './screens/Onboarding';
import { SessionScreen } from './screens/Session';
import { DaysScreen, LookScreen, TypesScreen } from './screens/Settings';
import { ShareSheet } from './screens/Share';
import { StatsScreen } from './screens/Stats';
import { TodayScreen } from './screens/Today';
import { WatchGymScreen } from './screens/WatchGym';
import { WeekScreen } from './screens/Week';
import { sendPlan, syncIntervals } from './sync/sync';
import { ConfirmHost } from './ui/confirm';
import { useToday } from './ui/hooks';
import { Calendar, Clock, Dots, People } from './ui/icons';
import { useTheme } from './ui/theme';
import { ToastHost } from './ui/toast';

const TABS = [
  { id: 'idag', label: 'Idag', Icon: Clock },
  { id: 'vecka', label: 'Vecka', Icon: Calendar },
  { id: 'familj', label: 'Familj', Icon: People },
  { id: 'mer', label: 'Mer', Icon: Dots },
] as const;

export default function App() {
  const s = useSettings();
  const plan = usePlanData();
  const day = useToday();
  const [tab, setTabState] = useState<Tab>(() => (new URLSearchParams(location.search).get('flik') === 'familj' ? 'familj' : 'idag'));
  const [stack, setStack] = useState<Screen[]>([]);
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  useTheme(s?.theme);
  const onboarded = !!s?.onboarded;

  const nav = useMemo<Nav>(
    () => ({
      push: (x) => setStack((a) => [...a, x]),
      pop: () => setStack((a) => a.slice(0, -1)),
      setTab: (t) => {
        setStack([]);
        setTabState(t);
      },
      open: setOverlay,
      close: () => setOverlay(null),
    }),
    [],
  );

  useEffect(() => {
    const msg = (e: MessageEvent) => (e.data?.open === 'familj' || e.data?.open === 'idag') && nav.setTab(e.data.open);
    navigator.serviceWorker?.addEventListener('message', msg);
    return () => navigator.serviceWorker?.removeEventListener('message', msg);
  }, [nav]);

  useEffect(() => {
    if (!onboarded) return;
    const go = () => {
      if (document.visibilityState !== 'visible') return;
      void syncIntervals();
      void syncTimes().catch(() => {});
      // Flödet hämtas även här, så att Idag visar det senaste från familjen.
      void flushOutbox()
        .then(() => fetchFeed())
        .catch(() => {});
    };
    go();
    document.addEventListener('visibilitychange', go);
    window.addEventListener('online', go);
    return () => {
      document.removeEventListener('visibilitychange', go);
      window.removeEventListener('online', go);
    };
  }, [onboarded]);

  // Flyttade pass, nya dagar och ändrad nivå skickas till klockan strax efteråt.
  const planKey = s && plan ? JSON.stringify([s.slots, s.types, s.shortSwim, s.swimStart, s.poolLength, plan.moves, plan.signals, plan.workouts.filter(isReplaced).map((w) => w.plannedKey), pulseFor('lop', s, plan.workouts, day), pulseFor('springga', s, plan.workouts, day), s.remoteLthr]) : '';
  const [firstKey, setFirstKey] = useState('');
  useEffect(() => {
    if (!planKey || !onboarded) return;
    if (!firstKey) return setFirstKey(planKey);
    if (firstKey === planKey) return;
    const t = setTimeout(() => {
      setFirstKey(planKey);
      void sendPlan();
    }, 3000);
    return () => clearTimeout(t);
  }, [planKey, firstKey, onboarded]);

  const top = stack[stack.length - 1];
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scroller.current?.scrollTo(0, 0);
  }, [tab, stack.length]);

  // iPhone kan lämna sidan uppskjuten när tangentbordet stängs. Lägg den på plats igen.
  useEffect(() => {
    if (!onboarded) return;
    const back = () => setTimeout(() => !document.activeElement?.matches('input, textarea, select') && window.scrollTo(0, 0), 50);
    back();
    document.addEventListener('focusout', back);
    return () => document.removeEventListener('focusout', back);
  }, [onboarded]);

  if (!s || !plan) return <div className="p-8 text-mute">Laddar…</div>;
  if (!s.onboarded)
    return (
      <>
        <Onboarding />
        <ConfirmHost />
        <ToastHost />
      </>
    );

  return (
    <DataCtx.Provider value={{ s, plan, today: day }}>
      <NavCtx.Provider value={nav}>
        {/* Bara innehållet rullar. Menyn ligger utanför, så att den aldrig följer med när man drar i sidan. */}
        <div className="fixed inset-0 flex flex-col">
          <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {/* En pixel högre än rutan: då är det alltid den här delen som fjädrar, inte hela appen. */}
            <div className="mx-auto min-h-[calc(100%+1px)] max-w-[520px]">
              {top ? (
                <TopScreen top={top} />
              ) : (
                <main className="pb-8">
                  {tab === 'idag' && <TodayScreen />}
                  {tab === 'vecka' && <WeekScreen />}
                  {tab === 'familj' && <FamilyScreen />}
                  {tab === 'mer' && <MoreScreen />}
                </main>
              )}
            </div>
          </div>
          {!top && (
            <nav className="z-30 shrink-0 touch-none border-t border-line bg-card">
              <div className="mx-auto grid max-w-[520px] grid-cols-4 px-2 pt-2.5 pb-[max(env(safe-area-inset-bottom),14px)]">
                {TABS.map(({ id, label, Icon }) => (
                  <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => nav.setTab(id)} className={`flex min-h-12 flex-col items-center gap-1 text-[13px] ${tab === id ? 'font-bold text-accent' : 'font-semibold text-mute'}`}>
                    <Icon />
                    {label}
                  </button>
                ))}
              </div>
            </nav>
          )}
        </div>
        {overlay?.name === 'flytta' && <MoveSheet session={overlay.session} />}
        {overlay?.name === 'koll' && <CheckSheet key={overlay.id} id={overlay.id} />}
        {overlay?.name === 'dela' && <ShareSheet key={overlay.id} id={overlay.id} />}
        {overlay?.name === 'extra' && <ExtraSheet />}
        {overlay?.name === 'surf' && <SurfSheet key={overlay.session.key} session={overlay.session} />}
        <ConfirmHost />
        <ToastHost />
      </NavCtx.Provider>
    </DataCtx.Provider>
  );
}

function TopScreen({ top }: { top: Screen }) {
  switch (top.name) {
    case 'gym':
      return <GymScreen id={top.id} />;
    case 'pass':
      return <SessionScreen sessionKey={top.key} week={top.week} />;
    case 'statistik':
      return <StatsScreen />;
    case 'styrkaklocka':
      return <WatchGymScreen variant={top.variant} />;
    case 'garmin':
      return <GarminScreen />;
    case 'familjeinst':
      return <FamilySettings />;
    case 'dagar':
      return <DaysScreen />;
    case 'typer':
      return <TypesScreen />;
    case 'utseende':
      return <LookScreen />;
    case 'profil':
      return <ProfileScreen userId={top.userId} />;
  }
}
