import { useState } from 'react';
import { saveSettings } from '../db/store';
import { useData, useNav } from '../nav';
import { maxPulse } from '../engine/pulse';
import { syncIntervals } from '../sync/sync';
import { ask } from '../ui/confirm';
import { Watch } from '../ui/icons';
import { toast } from '../ui/toast';
import { Button, Card, Field, Row, Segmented, SubHeader, Switch, inputCls } from '../ui/ui';
import { when } from './Family';

/** Kortet på Mer och överst på undersidan. */
export function GarminCard({ onOpen }: { onOpen?: () => void }) {
  const { s } = useData();
  const [busy, setBusy] = useState(false);
  const on = !!s.intervalsApiKey;
  const bad = s.lastSyncError || !!s.lastPlanError;
  const status = !on
    ? 'Koppla klockan så bockas löpning, simning och styrka av automatiskt.'
    : s.lastSyncError
      ? s.lastSyncMessage
      : `Löpning, simning och styrka från klockan kommer in av sig själva. ${s.lastSyncAt ? `Senast hämtat ${when(s.lastSyncAt)}.` : ''}${s.lastPlanError ? ` Planen kunde inte skickas: ${s.lastPlanError}` : ''}`;
  return (
    <Card className="flex flex-col gap-3">
      <button className="flex items-center gap-3 text-left" onClick={onOpen} disabled={!onOpen}>
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ink text-bg">
          <Watch />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-bold">Garmin-klocka</span>
          <span className="block text-sm text-mute">via Intervals.icu</span>
        </span>
        <span className={`rounded-full px-3 py-1.5 text-sm font-bold ${!on ? 'bg-line2 text-mute' : bad ? 'bg-warnbg text-warn' : 'bg-okbg text-ok'}`}>{!on ? 'Inte kopplad' : bad ? 'Kontrollera' : 'Kopplad'}</span>
      </button>
      <div className="text-[15px] leading-normal text-ink2">{status}</div>
      {on ? (
        <Button
          kind="outline"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            toast((await syncIntervals(true)).message);
            setBusy(false);
          }}
        >
          {busy ? 'Hämtar…' : 'Hämta nu'}
        </Button>
      ) : (
        onOpen && (
          <Button kind="outline" onClick={onOpen}>
            Koppla klockan
          </Button>
        )
      )}
    </Card>
  );
}

const STEPS = [
  'Gå till intervals.icu i Safari och skapa ett gratis konto.',
  'Öppna Settings (kugghjulet) och tryck Connect vid Garmin. Logga in på Garmin och godkänn allt, även kalender/träningspass.',
  'I samma Garmin-ruta: bocka i "Upload planned workouts". Då skickas appens pass vidare till klockan.',
  'Kontrollera under Settings att maxpuls och tröskelpuls (LTHR) för löpning ser rimliga ut. Klockans pulsmål räknas därifrån.',
  'Längst ner i Settings, under Developer Settings: kopiera Athlete ID (börjar med i) och skapa en API-nyckel.',
  'Klistra in båda här nedanför och tryck Spara.',
];

export function GarminScreen() {
  const { s } = useData();
  const nav = useNav();
  const [id, setId] = useState(s.intervalsAthleteId);
  const [key, setKey] = useState(s.intervalsApiKey);
  const [proxy, setProxy] = useState(s.intervalsProxyUrl);
  const [busy, setBusy] = useState(false);
  const [adv, setAdv] = useState(!!s.intervalsProxyUrl);
  const [msg, setMsg] = useState('');
  return (
    <div className="pb-10">
      <SubHeader title="Garmin-klocka" onBack={nav.pop} />
      <div className="flex flex-col gap-3 px-4">
        {s.intervalsApiKey && <GarminCard />}
        <Card className="flex flex-col gap-4">
          <div className="text-lg font-bold">Så kopplar du</div>
          <ol className="flex flex-col gap-3">
            {STEPS.map((t, i) => (
              <li key={i} className="flex gap-3 leading-snug">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-soft font-bold text-accent">{i + 1}</span>
                <span className="pt-1">{t}</span>
              </li>
            ))}
          </ol>
          <Field label="Athlete ID">
            <input className={inputCls} autoCapitalize="none" autoComplete="off" placeholder="i123456" value={id} onChange={(e) => setId(e.target.value)} />
          </Field>
          <Field label="API-nyckel" hint="Sparas bara i den här telefonen.">
            <input className={inputCls} type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} />
          </Field>
          {adv ? (
            <Field label="Mellanserver" hint="Behövs bara om Intervals.icu blockerar appen.">
              <input className={inputCls} inputMode="url" autoCapitalize="none" placeholder="https://….workers.dev" value={proxy} onChange={(e) => setProxy(e.target.value)} />
            </Field>
          ) : (
            <button className="min-h-11 self-start text-[15px] font-semibold text-mute" onClick={() => setAdv(true)}>
              Fler inställningar
            </button>
          )}
          {msg && (
            <div role="status" className="font-semibold">
              {msg}
            </div>
          )}
          <Button
            disabled={!key.trim() || !id.trim() || busy}
            onClick={async () => {
              setBusy(true);
              setMsg('Hämtar…');
              await saveSettings({ intervalsApiKey: key.trim(), intervalsAthleteId: id.trim(), intervalsProxyUrl: proxy.trim(), lastSyncAt: null, lastPlanError: null });
              setMsg((await syncIntervals(true)).message);
              setBusy(false);
            }}
          >
            {busy ? 'Kopplar…' : 'Spara'}
          </Button>
        </Card>
        {s.types.styrka && (
          <div className="overflow-hidden rounded-[20px] bg-card">
            <Row title="Styrka på klockan" sub="Övningar och reps på klockan, utan telefon" onClick={() => nav.push({ name: 'styrkaklocka' })} />
          </div>
        )}
        {s.intervalsApiKey && (s.types.lop || s.types.springga) && <PulseSettings />}
        <Card className="flex flex-col gap-3">
          <Switch on={s.sendPlan} label="Skicka pass till klockan" sub="Löpning, springgå och sim två veckor framåt. Styrkan läggs in en gång, se Styrka på klockan." onChange={(v) => void saveSettings({ sendPlan: v })} />
          <div className="text-[15px] leading-normal text-mute">Intervals.icu skickar ungefär en vecka i taget vidare till Garmin, så pass längre fram dyker upp på klockan när det närmar sig.</div>
          <Field label="Bassängens längd">
            <Segmented value={String(s.poolLength) as '25' | '50'} onChange={(v) => void saveSettings({ poolLength: v === '50' ? 50 : 25 })} options={[{ value: '25', label: '25 m' }, { value: '50', label: '50 m' }]} />
          </Field>
        </Card>
        {s.intervalsApiKey && (
          <Button
            kind="danger"
            onClick={async () => {
              if (!(await ask('Koppla bort klockan? Pass som redan hämtats finns kvar.', { ok: 'Koppla bort', danger: true }))) return;
              await saveSettings({ intervalsApiKey: '', lastSyncAt: null, lastSyncMessage: null, lastSyncError: false, lastPlanError: null });
              setKey('');
            }}
          >
            Koppla bort
          </Button>
        )}
      </div>
    </div>
  );
}

function PulseSettings() {
  const { s, today } = useData();
  const max = maxPulse(s, Number(today.slice(0, 4)));
  const num = (v: string, lo: number, hi: number) => {
    const n = Number(v);
    return n >= lo && n <= hi ? n : null;
  };
  return (
    <Card className="flex flex-col gap-4">
      <div>
        <div className="text-lg font-bold">Puls</div>
        <div className="text-[15px] leading-normal text-mute">{max ? `Räknar med maxpuls ${max}. Pulsmålet justeras sedan efter dina pass.` : 'Skriv födelseår eller maxpuls så får du ett pulsmål till löpningen.'}</div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Födelseår">
          <input className={inputCls} inputMode="numeric" maxLength={4} placeholder="t.ex. 1973" defaultValue={s.birthYear ?? ''} onBlur={(e) => void saveSettings({ birthYear: num(e.target.value, 1920, 2015) })} />
        </Field>
        <Field label="Maxpuls (valfritt)">
          <input className={inputCls} inputMode="numeric" maxLength={3} placeholder={s.remoteMaxHr ? String(s.remoteMaxHr) : 'om du vet'} defaultValue={s.maxHr ?? ''} onBlur={(e) => void saveSettings({ maxHr: num(e.target.value, 120, 220) })} />
        </Field>
      </div>
    </Card>
  );
}
