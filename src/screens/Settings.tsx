import { useRef, useState } from 'react';
import { exportAll, importAll } from '../db/backup';
import { db } from '../db/db';
import { saveSettings } from '../db/store';
import { SWIM_STARTS } from '../engine/calendar';
import { DAY_NAMES, DAY_SHORT, formatShort, today } from '../lib/dates';
import { useData, useNav } from '../nav';
import { DEFAULT_SLOTS, SECOND_SWIM, TYPE_NAMES } from '../plan/profiles';
import type { AppSettings } from '../plan/settings';
import type { PlanType, Slot } from '../plan/types';
import { ask } from '../ui/confirm';
import { toast } from '../ui/toast';
import { Button, Card, Field, Segmented, Stepper, SubHeader, Switch, inputCls } from '../ui/ui';
import { BUILD_TIME, checkForUpdate } from '../ui/update';
import { when } from './Family';

const slotName = (x: Slot) => x.title ?? (x.type === 'lop' ? (x.variant === 'lang' ? 'Långpass' : 'Lugn löpning') : x.type === 'styrka' ? `Styrka ${x.variant}` : TYPE_NAMES[x.type]);

/** Slår på eller av en passtyp. Saknas platser i veckan läggs standarddagarna till. */
export function toggleType(s: Pick<AppSettings, 'types' | 'slots'>, t: PlanType, on: boolean): Pick<AppSettings, 'types' | 'slots'> {
  const slots = on && !s.slots.some((x) => x.type === t) ? [...s.slots, ...DEFAULT_SLOTS[t]] : s.slots;
  return { types: { ...s.types, [t]: on }, slots };
}

export function DayRows({ slots, types, onChange }: { slots: Slot[]; types: AppSettings['types']; onChange: (s: Slot[]) => void }) {
  return (
    <>
      {slots
        .filter((x) => types[x.type])
        .map((x) => (
          <Card key={x.id} className="flex flex-col gap-2.5">
            <div className="text-[17px] font-bold">
              {slotName(x)}
              {x.everyOther && <span className="text-[15px] font-normal text-mute"> · varannan vecka</span>}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {DAY_SHORT.map((d, i) => (
                <button key={d} aria-label={`${slotName(x)} på ${DAY_NAMES[i].toLowerCase()}`} aria-pressed={x.day === i} onClick={() => onChange(slots.map((y) => (y.id === x.id ? { ...y, day: i } : y)))} className={`h-11 rounded-xl text-sm ${x.day === i ? 'bg-fill font-bold text-white' : 'bg-bg font-semibold text-ink2'}`}>
                  {d}
                </button>
              ))}
            </div>
          </Card>
        ))}
    </>
  );
}

export function DaysScreen() {
  const { s } = useData();
  const nav = useNav();
  return (
    <div className="pb-10">
      <SubHeader title="Mina träningsdagar" onBack={nav.pop} />
      <div className="flex flex-col gap-3 px-4">
        <p className="text-[15px] text-mute">Gäller varje vecka. Ska du bara flytta ett pass en gång, använd Flytta på passet.</p>
        <DayRows slots={s.slots} types={s.types} onChange={(slots) => void saveSettings({ slots })} />
      </div>
    </div>
  );
}

export function SwimStartPicker() {
  const { s } = useData();
  return (
    <div className="flex flex-col gap-2">
      <Segmented value={s.swimStart ?? ''} onChange={(v) => void saveSettings({ swimStart: v })} options={SWIM_STARTS.map((d) => ({ value: d, label: `Fredag ${formatShort(d)}` }))} />
      <span className="text-sm text-mute">Sedan varannan vecka.</span>
    </div>
  );
}

export function TypesScreen() {
  const { s } = useData();
  const nav = useNav();
  const setSlot = (id: string, p: Partial<Slot>) => void saveSettings({ slots: s.slots.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  const swims = s.slots.filter((x) => x.type === 'sim');
  return (
    <div className="pb-10">
      <SubHeader title="Mina pass" onBack={nav.pop} />
      <div className="flex flex-col gap-3 px-4">
        <Card className="flex flex-col divide-y divide-line2 !py-1">
          {(Object.keys(TYPE_NAMES) as PlanType[]).map((t) => (
            <Switch key={t} on={s.types[t]} label={TYPE_NAMES[t]} onChange={(v) => void saveSettings(toggleType(s, t, v))} />
          ))}
        </Card>
        {s.types.springga && (
          <Card>
            <Switch on={s.foot} label="Var försiktig med foten" sub="Frågar om foten efter passen" onChange={(v) => void saveSettings({ foot: v })} />
          </Card>
        )}
        {s.types.styrka && (
          <Card className="flex flex-col gap-3">
            <div className="text-[17px] font-bold">Styrka</div>
            <Switch on={s.logWeights} label="Logga vikter" sub="Av: bara övningar och reps" onChange={(v) => void saveSettings({ logWeights: v })} />
          </Card>
        )}
        {s.types.sim && swims.length > 0 && (
          <Card className="flex flex-col gap-3">
            <div className="text-[17px] font-bold">Sim</div>
            <Switch
              on={swims.length > 1}
              label="Två pass i veckan"
              sub="Dagarna väljer du under Mina träningsdagar"
              onChange={(v) => void saveSettings({ slots: v ? [{ id: SECOND_SWIM, type: 'sim', day: 0 }, ...s.slots] : s.slots.filter((x) => x.id !== SECOND_SWIM) })}
            />
            {swims.map((x) => (
              <Switch key={x.id} on={!!x.everyOther} label={swims.length > 1 ? `${DAY_NAMES[x.day]} bara varannan vecka` : 'Varannan vecka'} onChange={(v) => setSlot(x.id, { everyOther: v })} />
            ))}
            {swims.some((x) => x.everyOther) && <SwimStartPicker />}
            <Switch on={s.shortSwim} label="Kortare pass" sub="Halva sträckorna och mer vila" onChange={(v) => void saveSettings({ shortSwim: v })} />
          </Card>
        )}
        {s.types.fast && (
          <>
            <div className="over mt-1">Fasta pass</div>
            {s.slots
              .filter((x) => x.type === 'fast')
              .map((x) => (
                <Card key={x.id} className="flex flex-col gap-3">
                  <Field label="Namn">
                    <input className={inputCls} maxLength={40} defaultValue={x.title} onBlur={(e) => e.target.value.trim() && setSlot(x.id, { title: e.target.value.trim() })} />
                  </Field>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Dag">
                      <select className={inputCls} value={x.day} onChange={(e) => setSlot(x.id, { day: Number(e.target.value) })}>
                        {DAY_NAMES.map((d, i) => (
                          <option key={d} value={i}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Klockslag">
                      <input className={inputCls} type="time" value={x.time ?? ''} onChange={(e) => setSlot(x.id, { time: e.target.value || undefined })} />
                    </Field>
                  </div>
                  <div className="flex items-center justify-between rounded-[14px] bg-bg px-3 py-2.5">
                    <span className="font-semibold">Längd</span>
                    <Stepper label="längd" value={x.minutes ?? 45} step={5} min={5} max={300} unit="min" onChange={(v) => setSlot(x.id, { minutes: v })} />
                  </div>
                  <Switch on={x.counts !== false} label="Räkna som träningspass" sub="Av för yoga och rörlighet" onChange={(v) => setSlot(x.id, { counts: v })} />
                  <Button
                    kind="danger"
                    onClick={async () => {
                      if (await ask(`Ta bort ${x.title} ur veckan?`, { ok: 'Ta bort', danger: true })) await saveSettings({ slots: s.slots.filter((y) => y.id !== x.id) });
                    }}
                  >
                    Ta bort
                  </Button>
                </Card>
              ))}
            <Button kind="outline" onClick={() => void saveSettings({ slots: [...s.slots, { id: `fast-${Date.now()}`, type: 'fast', day: 0, title: 'Nytt pass', minutes: 45, counts: true }] })}>
              Lägg till fast pass
            </Button>
          </>
        )}
        {s.types.styrka && (
          <Card className="flex flex-col gap-3">
            <div className="text-[17px] font-bold">Styrka</div>
            <div className="flex items-center justify-between rounded-[14px] bg-bg px-3 py-2.5">
              <span className="font-semibold">Kabelsteg</span>
              <Stepper label="kabelsteg" value={s.cableStep} step={0.5} min={0.5} max={20} unit="kg" onChange={(v) => void saveSettings({ cableStep: v })} />
            </div>
            <div className="flex items-center justify-between rounded-[14px] bg-bg px-3 py-2.5">
              <span className="font-semibold">Vila</span>
              <Stepper label="vila" value={s.restSec} step={15} min={0} max={300} unit="s" onChange={(v) => void saveSettings({ restSec: v })} />
            </div>
            <Switch on={s.soundOn} label="Ljud när vilan är slut" onChange={(v) => void saveSettings({ soundOn: v })} />
          </Card>
        )}
      </div>
    </div>
  );
}

async function exportFile(): Promise<boolean> {
  const name = `familjetraning-${today()}.json`;
  const file = new File([JSON.stringify(await exportAll(db))], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return true;
}

export function LookScreen() {
  const { s } = useData();
  const nav = useNav();
  const file = useRef<HTMLInputElement>(null);
  return (
    <div className="pb-10">
      <SubHeader title="Utseende och kopia" onBack={nav.pop} />
      <div className="flex flex-col gap-3 px-4">
        <Card className="flex flex-col gap-3">
          <div className="text-[17px] font-bold">Utseende</div>
          <Segmented value={s.theme} onChange={(v) => void saveSettings({ theme: v })} options={[{ value: 'light', label: 'Ljust' }, { value: 'dark', label: 'Mörkt' }, { value: 'auto', label: 'Som telefonen' }]} />
        </Card>
        <Card className="flex flex-col gap-3">
          <div className="text-[17px] font-bold">Säkerhetskopia</div>
          <div className="text-[15px] leading-normal text-mute">Träningen finns bara i den här telefonen. Spara en kopia i Filer ibland. {s.lastBackupAt ? `Senast ${when(s.lastBackupAt)}.` : 'Du har inte sparat någon än.'}</div>
          <Button kind="outline" onClick={async () => (await exportFile()) && (await saveSettings({ lastBackupAt: new Date().toISOString() }), toast('Kopian är sparad'))}>
            Spara kopia
          </Button>
          <Button kind="outline" onClick={() => file.current?.click()}>
            Återställ från kopia
          </Button>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              try {
                const json = JSON.parse(await f.text());
                if (!(await ask('Kopian ersätter all träning i appen. Fortsätta?', { ok: 'Ersätt', danger: true }))) return;
                await importAll(db, json);
                toast('Kopian är återställd');
              } catch (x) {
                toast(x instanceof SyntaxError ? 'Filen gick inte att läsa' : (x as Error).message);
              }
            }}
          />
        </Card>
      </div>
    </div>
  );
}

/** Visar vilken version appen kör och låter dig söka efter en ny. */
export function UpdateCard() {
  const [state, setState] = useState<'' | 'söker' | 'ny' | 'senaste' | 'fel'>('');
  const built = BUILD_TIME ? new Date(BUILD_TIME) : null;
  const label = built ? `${built.toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' })} kl. ${built.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' })}` : 'okänd';
  return (
    <Card className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="text-[17px] font-semibold">Appversion</div>
        <div className="text-sm text-mute">{label}</div>
        {state === 'senaste' && <div className="text-sm font-semibold text-ok">Du har senaste versionen.</div>}
        {state === 'ny' && <div className="text-sm font-semibold text-ok">Ny version hittad – appen laddas om…</div>}
        {state === 'fel' && <div className="text-sm font-semibold text-warn">Kunde inte söka just nu (saknas nät?).</div>}
      </div>
      <Button
        kind="soft"
        className="shrink-0 text-sm"
        disabled={state === 'söker'}
        onClick={async () => {
          setState('söker');
          const r = await checkForUpdate();
          setState(r);
          if (r === 'ny') setTimeout(() => location.reload(), 4000);
        }}
      >
        {state === 'söker' ? 'Söker…' : 'Sök efter uppdatering'}
      </Button>
    </Card>
  );
}
