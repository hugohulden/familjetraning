import { useState } from 'react';
import { saveSettings } from '../db/store';
import { familyConfig, familyConfigured, joinFamily, updateMember } from '../family/client';
import { useCachedFeed } from '../family/feed';
import { disablePush, enablePush } from '../family/push';
import { useData, useNav } from '../nav';
import { PERSON_COLORS } from '../plan/profiles';
import { ask } from '../ui/confirm';
import { toast } from '../ui/toast';
import { Button, Card, Field, SubHeader, Switch, inputCls } from '../ui/ui';

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2.5" role="group" aria-label="Färg">
      {PERSON_COLORS.map((c, i) => (
        <button key={c} aria-label={`Färg ${i + 1}`} aria-pressed={c === value} onClick={() => onChange(c)} className={`h-12 w-12 rounded-full border-4 ${c === value ? 'border-ink' : 'border-card'}`} style={{ background: c }} />
      ))}
    </div>
  );
}

/** Går med i familjen med koden. onDone anropas när det gått bra. */
export function JoinForm({ onDone, who }: { onDone?: () => void; who?: { name: string; color: string } }) {
  const data = useData() as ReturnType<typeof useData> | null;
  const me = who ?? { name: data!.s.name, color: data!.s.color };
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async () => {
    setBusy(true);
    setErr('');
    try {
      let r = await joinFamily(code, me.name, me.color);
      if (r === 'taken') {
        if (!(await ask(`${me.name} finns redan i familjen. Är det du, på en ny telefon? Då flyttar dina inlägg med hit och den gamla telefonen kopplas bort.`, { ok: 'Ja, det är jag' }))) {
          setErr('Byt namn under Mer → Familj och försök igen.');
          return;
        }
        r = await joinFamily(code, me.name, me.color, true);
      }
      if (r === 'wrong_code') setErr('Koden stämmer inte. Kontrollera den och försök igen.');
      else if (r === 'ok') {
        toast('Välkommen till familjen!');
        onDone?.();
      }
    } catch {
      setErr('Kunde inte ansluta just nu. Försök igen om en stund.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col gap-3">
      <Field label="Familjekod">
        <input className={`${inputCls} uppercase tracking-widest`} autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} />
      </Field>
      {err && (
        <div role="alert" className="font-semibold text-bad">
          {err}
        </div>
      )}
      <Button disabled={code.trim().length < 6 || busy} onClick={() => void go()}>
        {busy ? 'Ansluter…' : 'Gå med i familjen'}
      </Button>
    </div>
  );
}

const PUSH_TEXT = {
  ok: 'Notiser är på',
  nekad: 'Notiser är avstängda för appen. Slå på dem i telefonens Inställningar → Notiser → Träning.',
  'stöds-inte': 'Öppna appen från ikonen på hemskärmen för att kunna få notiser (iOS 16.4 eller senare).',
  fel: 'Notiserna kunde inte slås på just nu.',
};

export function FamilySettings() {
  const { s } = useData();
  const nav = useNav();
  const goal = useCachedFeed()?.members.find((m) => m.user_id === s.member?.userId)?.goal ?? '';
  const [name, setName] = useState(s.name);
  const [aim, setAim] = useState(goal);
  const [color, setColor] = useState(s.color);
  const [msg, setMsg] = useState('');
  const [adv, setAdv] = useState(!familyConfigured(s));
  const [url, setUrl] = useState(s.supabaseUrl);
  const [key, setKey] = useState(s.supabaseKey);
  const cfg = familyConfig(s);

  const save = async () => {
    try {
      await updateMember({ name: name.trim(), color, goal: aim.trim() || null });
      await saveSettings({ name: name.trim(), color });
      toast('Sparat');
    } catch (e) {
      toast((e as { code?: string }).code === '23505' ? 'Någon annan i familjen heter så redan' : 'Kunde inte spara just nu');
    }
  };

  return (
    <div className="pb-10">
      <SubHeader title="Familj" onBack={nav.pop} />
      <div className="flex flex-col gap-3 px-4">
        <Card className="flex flex-col gap-4">
          <Field label="Ditt namn">
            <input className={inputCls} maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <ColorPicker value={color} onChange={setColor} />
          {s.member && (
            <Field label="Mål (syns i din profil)">
              <input className={inputCls} maxLength={80} placeholder="Vältränad och hel" value={aim} onChange={(e) => setAim(e.target.value)} />
            </Field>
          )}
          <Button kind="outline" disabled={!name.trim()} onClick={() => void save()}>
            Spara
          </Button>
        </Card>
        {s.member ? (
          <Card>
            <Switch
              on={s.pushOn}
              label="Notiser"
              sub="När någon delar ett pass eller reagerar på ditt"
              onChange={async (v) => {
                setMsg('');
                if (!v) return disablePush();
                const r = await enablePush();
                if (r !== 'ok') setMsg(PUSH_TEXT[r]);
              }}
            />
            {msg && <div className="mt-2 font-semibold text-warn">{msg}</div>}
          </Card>
        ) : (
          familyConfigured(s) && (
            <Card>
              <JoinForm />
            </Card>
          )
        )}
        <button className="min-h-11 text-[15px] font-semibold text-mute" onClick={() => setAdv(!adv)}>
          {adv ? 'Dölj anslutning' : 'Anslutning (för den som sköter appen)'}
        </button>
        {adv && (
          <Card className="flex flex-col gap-3">
            <div className="text-[15px] text-mute">{cfg.url ? `Ansluten till ${cfg.url.replace('https://', '')}` : 'Klistra in Supabase-adressen och anon-nyckeln. Se docs/supabase-setup.md.'}</div>
            <Field label="Supabase-adress">
              <input className={inputCls} inputMode="url" autoCapitalize="none" placeholder="https://….supabase.co" value={url} onChange={(e) => setUrl(e.target.value)} />
            </Field>
            <Field label="Anon-nyckel" hint="Den publika nyckeln. Klistra aldrig in service_role.">
              <input className={inputCls} autoCapitalize="none" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} />
            </Field>
            <Button
              kind="outline"
              onClick={async () => {
                if (/service_role|^sb_secret/.test(key) || jwtRole(key) === 'service_role') return toast('Det där är den hemliga nyckeln. Använd anon-nyckeln.');
                await saveSettings({ supabaseUrl: url.trim(), supabaseKey: key.trim(), ...(url.trim() !== s.supabaseUrl ? { member: null } : {}) });
                toast('Sparat');
              }}
            >
              Spara anslutning
            </Button>
          </Card>
        )}
      </div>
    </div>
  );
}

function jwtRole(key: string): string | null {
  try {
    return JSON.parse(atob(key.trim().split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role;
  } catch {
    return null;
  }
}
