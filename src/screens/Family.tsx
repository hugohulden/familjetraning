import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { familyConfigured } from '../family/client';
import { addPhoto, deletePost, fetchProfile, react, useCachedFeed, useFeed, usePhotoUrl, type Member, type Post, type ProfileData, type Reaction } from '../family/feed';
import { DAY_SHORT, diffDays, formatShort, toISO, today, weekday } from '../lib/dates';
import { num } from '../lib/format';
import { useData, useNav } from '../nav';
import { ask } from '../ui/confirm';
import { Applad, Back, Close, Eld, Hjarta, Tumme } from '../ui/icons';
import { toast } from '../ui/toast';
import { Avatar, Button, Card, Sheet, Title } from '../ui/ui';
import { thousands } from '../engine/plan';
import { JoinForm } from './FamilySettings';

const REACTIONS: { id: Reaction; name: string; Icon: typeof Eld; cls: string }[] = [
  { id: 'eld', name: 'Eld', Icon: Eld, cls: 'bg-[#FBE7DA] text-[#A64614]' },
  { id: 'hjarta', name: 'Hjärta', Icon: Hjarta, cls: 'bg-[#F6E1E9] text-[#A3325F]' },
  { id: 'tumme', name: 'Tumme upp', Icon: Tumme, cls: 'bg-[#E3ECF7] text-[#1F4E8C]' },
  { id: 'applad', name: 'Applåd', Icon: Applad, cls: 'bg-[#E2F0E7] text-[#23653F]' },
];

/** "idag 10:42", "igår 18:10", "fre 08:15", "3 jan" */
export function when(iso: string, short = false): string {
  const d = new Date(iso);
  const date = toISO(d);
  const n = diffDays(today(), date);
  const day = n <= 0 ? 'idag' : n === 1 ? 'igår' : n < 7 ? DAY_SHORT[weekday(date)].toLowerCase() : formatShort(date);
  return short || n >= 7 ? day : `${day} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function FamilyScreen() {
  const { s } = useData();
  const nav = useNav();
  const { feed, error, reload, more } = useFeed(!!s.member);
  const waiting = useLiveQuery(() => db.outbox.toArray(), []) ?? [];
  const [photo, setPhoto] = useState<string | null>(null);

  if (!s.member)
    return (
      <>
        <Title>Familj</Title>
        <div className="flex flex-col gap-3 px-4">
          <Card className="flex flex-col gap-4">
            <p className="text-[17px] leading-relaxed">Här ser ni varandras pass, bilder och hejarop. Bara det du själv väljer att dela syns.</p>
            {familyConfigured(s) ? <JoinForm /> : <p className="rounded-2xl bg-bg p-3.5 text-mute">Familjeflödet är inte inkopplat än. Resten av appen fungerar som vanligt.</p>}
          </Card>
        </div>
      </>
    );

  return (
    <>
      <Title>Familj</Title>
      <div className="flex flex-col gap-3 px-4">
        {error && (
          <Card className="flex items-center justify-between gap-3">
            <span className="font-semibold">Kunde inte hämta just nu</span>
            <Button kind="soft" className="shrink-0 whitespace-nowrap" onClick={reload}>
              Försök igen
            </Button>
          </Card>
        )}
        {feed && (
          <Card className="grid grid-cols-4 gap-1 !px-3 text-center">
            {feed.members.map((m) => (
              <button key={m.user_id} onClick={() => nav.push({ name: 'profil', userId: m.user_id })} className="flex min-w-0 flex-col items-center gap-1">
                <Avatar name={m.name} color={m.color} />
                <span className="w-full truncate text-[13px] text-mute">{m.name}</span>
                <span className="text-base font-extrabold">{feed.week[m.user_id] ?? 0} pass</span>
              </button>
            ))}
          </Card>
        )}
        {waiting.map((o) => (
          <Card key={o.id} className="text-mute">
            <b className="text-ink">{o.title}</b> delas så fort det finns nät.
          </Card>
        ))}
        {feed?.posts.map((p) => {
          const m = feed.members.find((x) => x.user_id === p.user_id);
          return m && <PostCard key={p.id} p={p} m={m} members={feed.members} me={s.member!.userId} reload={reload} onPhoto={setPhoto} />;
        })}
        {feed && !feed.posts.length && <Card className="text-mute">Inget delat än. Dela ditt nästa pass så är du först.</Card>}
        {!feed && !error && <Card className="text-mute">Hämtar…</Card>}
        {feed?.more && (
          <Button kind="outline" onClick={more}>
            Visa fler
          </Button>
        )}
      </div>
      {photo && <FullPhoto path={photo} onClose={() => setPhoto(null)} />}
    </>
  );
}

const pace = (min: number, km: number) => {
  const sec = Math.round((min * 60) / km);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
};
const clock = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, '0')}` : `${Math.round(min)} min`);

function facts(p: Post): [string, string][] {
  const { km, meters, minutes, sets, exercises } = p.stats;
  const out: [string, string][] = [];
  if (km) out.push([`${num(km)} km`, 'distans']);
  if (meters) out.push([`${thousands(meters)} m`, 'distans']);
  if (minutes && (km || meters || sets)) out.push([clock(minutes), 'tid']);
  if (km && minutes) out.push([pace(minutes, km), 'min/km']);
  if (exercises) out.push([String(exercises), 'övningar']);
  if (sets) out.push([String(sets), 'set']);
  return out;
}

function PostCard({ p, m, members, me, reload, onPhoto }: { p: Post; m: Member; members: Member[]; me: string; reload: () => void; onPhoto: (path: string) => void }) {
  const nav = useNav();
  const [pick, setPick] = useState(false);
  const [menu, setMenu] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const mine = p.user_id === me;
  const f = facts(p);
  const act = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch {
      toast('Det gick inte just nu. Försök igen.');
    }
    reload();
  };
  const toggle = (r: Reaction) => {
    setPick(false);
    void act(() => react(p, r, me));
  };
  const used = REACTIONS.map((r) => ({ ...r, by: p.reactions.filter((x) => x.emoji === r.id) })).filter((r) => r.by.length);

  return (
    <article className="flex flex-col overflow-hidden rounded-[20px] bg-card">
      <div className="flex items-center gap-2.5 px-4 pb-2.5 pt-3.5">
        <button className="flex min-w-0 flex-1 items-center gap-2.5 text-left" onClick={() => nav.push({ name: 'profil', userId: m.user_id })}>
          <Avatar name={m.name} color={m.color} />
          <span className="min-w-0">
            <span className="block truncate text-base font-bold">
              {m.name} · {p.title}
            </span>
            <span className="block text-[13px] text-mute">{when(p.created_at)}</span>
          </span>
        </button>
        {!f.length && p.stats.minutes ? <span className="shrink-0 text-lg font-extrabold">{p.stats.minutes} min</span> : null}
        {mine && (
          <button aria-label="Mer om inlägget" onClick={() => setMenu(true)} className="-mr-2 flex h-11 w-9 items-center justify-center text-xl font-bold text-mute">
            ⋮
          </button>
        )}
      </div>
      {p.photos.length > 0 && (
        <div className="flex snap-x snap-mandatory overflow-x-auto">
          {p.photos.map((x) => (
            <Photo key={x} path={x} onClick={() => onPhoto(x)} alt={`Bild från ${m.name}s pass`} />
          ))}
        </div>
      )}
      <div className="flex flex-col gap-2.5 px-4 pb-3.5 pt-1.5">
        {f.length > 0 && (
          <div className="flex flex-wrap gap-x-[18px] gap-y-1">
            {f.map(([v, l]) => (
              <div key={l} className="flex flex-col">
                <span className="text-xl font-extrabold">{v}</span>
                <span className="text-xs text-mute">{l}</span>
              </div>
            ))}
          </div>
        )}
        {p.stats.highlight && <span className="text-[15px] font-semibold text-ok">{p.stats.highlight}</span>}
        {p.text && <span className="break-words text-[15px]">{p.text}</span>}
        <div className="flex flex-wrap gap-2">
          {(pick ? REACTIONS.map((r) => ({ ...r, by: p.reactions.filter((x) => x.emoji === r.id) })) : used).map((r) => (
            <button
              key={r.id}
              aria-label={`${r.name}, ${r.by.length}`}
              title={r.by.map((x) => members.find((y) => y.user_id === x.user_id)?.name).join(', ')}
              aria-pressed={r.by.some((x) => x.user_id === me)}
              onClick={() => toggle(r.id)}
              className={`flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 text-[15px] font-bold ${r.cls} ${r.by.some((x) => x.user_id === me) ? 'ring-2 ring-inset ring-current' : ''}`}
            >
              <r.Icon size={20} />
              {r.by.length || ''}
            </button>
          ))}
          <button aria-label={pick ? 'Stäng' : 'Reagera'} onClick={() => setPick(!pick)} className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-line text-xl font-bold text-mute">
            {pick ? <Close size={18} /> : '+'}
          </button>
        </div>
      </div>
      <input
        ref={file}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const x = e.target.files?.[0];
          e.target.value = '';
          if (x) void act(() => addPhoto(p, x));
        }}
      />
      {menu && (
        <Sheet onClose={() => setMenu(false)} label="Ditt inlägg">
          <h2 className="text-2xl font-extrabold">Ditt inlägg</h2>
          {p.photos.length < 6 && (
            <Button
              kind="outline"
              onClick={() => {
                file.current?.click();
                setMenu(false);
              }}
            >
              Lägg till bild
            </Button>
          )}
          <Button
            kind="danger"
            onClick={async () => {
              setMenu(false);
              if (await ask('Ta bort inlägget för alla i familjen? Passet finns kvar i din egen logg.', { ok: 'Ta bort', danger: true })) void act(() => deletePost(p));
            }}
          >
            Ta bort inlägget
          </Button>
        </Sheet>
      )}
    </article>
  );
}

function Photo({ path, onClick, alt }: { path: string; onClick: () => void; alt: string }) {
  const url = usePhotoUrl(path);
  return (
    <button onClick={onClick} aria-label="Visa bilden i helskärm" className="aspect-video w-full shrink-0 snap-center bg-soft">
      {url && <img src={url} alt={alt} loading="lazy" className="h-full w-full object-cover" />}
    </button>
  );
}

function FullPhoto({ path, onClose }: { path: string; onClose: () => void }) {
  const url = usePhotoUrl(path);
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black" role="dialog" aria-label="Bild" onClick={onClose}>
      {url && <img src={url} alt="Bild från passet" className="max-h-full max-w-full object-contain" style={{ touchAction: 'pinch-zoom' }} />}
      <button aria-label="Stäng" className="absolute right-4 top-[max(env(safe-area-inset-top),16px)] flex h-12 w-12 items-center justify-center rounded-full bg-white/20 text-white">
        <Close />
      </button>
    </div>,
    document.body,
  );
}

export function ProfileScreen({ userId }: { userId: string }) {
  const nav = useNav();
  const m = useCachedFeed()?.members.find((x) => x.user_id === userId);
  const [d, setD] = useState<ProfileData | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    fetchProfile(userId).then(setD, () => setErr(true));
  }, [userId]);
  if (!m) return null;
  const tiles: [string, string][] = d ? [[`${num(d.runKm, 0)} km`, 'löpning'], [String(d.count), 'träningspass'], [`${num(d.minutes / 60, d.minutes < 600 ? 1 : 0)} h`, 'träning'], [`${num(d.longest)} km`, 'längsta löprunda']] : [];
  return (
    <div className="flex flex-col gap-3.5 px-4 pb-10 pt-[max(env(safe-area-inset-top),22px)]">
      <button onClick={nav.pop} aria-label="Tillbaka" className="flex h-11 w-11 items-center justify-center rounded-full bg-card">
        <Back />
      </button>
      <div className="flex flex-col items-center gap-2 text-center">
        <Avatar name={m.name} color={m.color} size={84} />
        <h1 className="text-[28px] font-extrabold">{m.name}</h1>
        {m.goal && <span className="text-[15px] text-mute">{m.goal}</span>}
      </div>
      {err && <Card className="font-semibold">Kunde inte hämta just nu</Card>}
      {d && (
        <>
          <div className="over">I år</div>
          <div className="grid grid-cols-2 gap-2.5">
            {tiles.map(([v, l]) => (
              <div key={l} className="flex flex-col gap-0.5 rounded-[18px] bg-card p-3.5">
                <span className="text-[26px] font-extrabold">{v}</span>
                <span className="text-sm text-mute">{l}</span>
              </div>
            ))}
          </div>
          <div className="text-sm text-mute">Räknat på pass som delats med familjen.</div>
          <div className="over">Senaste passen</div>
          <div className="overflow-hidden rounded-[20px] bg-card">
            {d.latest.map((p) => (
              <div key={p.id} className="flex justify-between gap-3 border-b border-line2 px-4 py-3 last:border-0">
                <span className="truncate font-semibold">{p.title}</span>
                <span className="shrink-0 text-[15px] text-mute">{[when(p.created_at, true), p.stats.km ? `${num(p.stats.km)} km` : p.stats.meters ? `${thousands(p.stats.meters)} m` : p.stats.minutes ? `${p.stats.minutes} min` : ''].filter(Boolean).join(' · ')}</span>
              </div>
            ))}
            {!d.latest.length && <div className="px-4 py-3 text-mute">Inget delat i år än.</div>}
          </div>
        </>
      )}
    </div>
  );
}
