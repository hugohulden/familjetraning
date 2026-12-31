import { useState } from 'react';
import { saveSettings, useSettings } from '../db/store';
import { SWIM_STARTS } from '../engine/calendar';
import { familyConfigured } from '../family/client';
import { formatShort } from '../lib/dates';
import { PROFILES, TYPE_NAMES, type ProfileId } from '../plan/profiles';
import type { PlanType } from '../plan/types';
import { Avatar, Button, Card, Field, Segmented, Switch, Title, inputCls } from '../ui/ui';
import { ColorPicker, JoinForm } from './FamilySettings';
import { DayRows, toggleType } from './Settings';

export function Onboarding() {
  const s = useSettings();
  const [step, setStep] = useState(0);
  const [id, setId] = useState<ProfileId>('pappa');
  const [name, setName] = useState('');
  const [color, setColor] = useState('');
  const [cfg, setCfg] = useState({ types: PROFILES.pappa.types, slots: PROFILES.pappa.slots });
  const [swim, setSwim] = useState('');
  if (!s) return null;
  const p = PROFILES[id];
  const pick = (x: ProfileId) => {
    setId(x);
    setColor(PROFILES[x].color);
    setCfg({ types: PROFILES[x].types, slots: PROFILES[x].slots });
    setStep(1);
  };
  const asksSwim = cfg.types.sim && cfg.slots.some((x) => x.type === 'sim' && x.everyOther);
  const hasFamily = familyConfigured(s) && !s.member;
  const finish = () => saveSettings({ onboarded: true });
  const savePlan = async () => {
    await saveSettings({ profile: id, name: name.trim(), color, ...cfg, shortSwim: p.shortSwim, foot: p.foot, swimStart: asksSwim ? swim : null });
    if (hasFamily) setStep(4);
    else await finish();
  };
  const Next = ({ onClick, disabled, children = 'Fortsätt' }: { onClick: () => void; disabled?: boolean; children?: string }) => (
    <Button disabled={disabled} onClick={onClick}>
      {children}
    </Button>
  );
  const back = (
    <Button kind="quiet" onClick={() => setStep(step - 1)}>
      Tillbaka
    </Button>
  );

  return (
    <div className="mx-auto min-h-dvh max-w-[520px] pb-12">
      {step === 0 && (
        <>
          <Title over="Familjeträning">Vem är du?</Title>
          <div className="flex flex-col gap-3 px-4">
            {(['pappa', 'mamma'] as const).map((x) => (
              <button key={x} onClick={() => pick(x)} className="flex items-center gap-4 rounded-[20px] bg-card p-5 text-left active:opacity-80">
                <Avatar name={PROFILES[x].name} color={PROFILES[x].color} size={56} />
                <span>
                  <span className="block text-[22px] font-extrabold">{PROFILES[x].name}</span>
                  <span className="block leading-snug text-mute">{PROFILES[x].blurb}</span>
                </span>
              </button>
            ))}
            <p className="px-1 text-[15px] text-mute">Allt går att ändra senare. Målet är att bli vältränad och hel.</p>
          </div>
        </>
      )}
      {step === 1 && (
        <>
          <Title>Namn och färg</Title>
          <div className="flex flex-col gap-3 px-4">
            <Card className="flex flex-col gap-4">
              <Field label="Vad heter du?" hint="Så här syns du för familjen.">
                <input className={inputCls} placeholder="Ditt namn" autoComplete="given-name" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <ColorPicker value={color} onChange={setColor} />
            </Card>
            <Next disabled={!name.trim()} onClick={() => setStep(2)} />
            {back}
          </div>
        </>
      )}
      {step === 2 && (
        <>
          <Title>Vilka pass kör du?</Title>
          <div className="flex flex-col gap-3 px-4">
            <Card className="flex flex-col divide-y divide-line2 !py-1">
              {(Object.keys(TYPE_NAMES) as PlanType[]).map((t) => (
                <Switch key={t} on={cfg.types[t]} label={TYPE_NAMES[t]} sub={t === 'fast' ? 'Yoga, Cross Challenge och annat med klockslag' : t === 'springga' ? 'Växla mellan gång och lugn löpning' : undefined} onChange={(v) => setCfg(toggleType(cfg, t, v))} />
              ))}
            </Card>
            {asksSwim && (
              <Card className="flex flex-col gap-3">
                <div className="text-[17px] font-bold">Vilken fredag börjar du simma?</div>
                <Segmented value={swim} onChange={setSwim} options={SWIM_STARTS.map((d) => ({ value: d, label: `Fredag ${formatShort(d)}` }))} />
                <span className="text-sm text-mute">Sedan varannan vecka.</span>
              </Card>
            )}
            <Next disabled={!Object.values(cfg.types).some(Boolean) || (asksSwim && !swim)} onClick={() => setStep(3)} />
            {back}
          </div>
        </>
      )}
      {step === 3 && (
        <>
          <Title>Vilka dagar?</Title>
          <div className="flex flex-col gap-3 px-4">
            <DayRows slots={cfg.slots} types={cfg.types} onChange={(slots) => setCfg({ ...cfg, slots })} />
            <Next onClick={() => void savePlan()}>{hasFamily ? 'Fortsätt' : 'Kom igång'}</Next>
            {back}
          </div>
        </>
      )}
      {step === 4 && (
        <>
          <Title>Gå med i familjen</Title>
          <div className="flex flex-col gap-3 px-4">
            <Card>
              <JoinForm who={{ name: name.trim() || s.name, color: color || s.color }} onDone={() => void finish()} />
            </Card>
            <Button kind="quiet" onClick={() => void finish()}>
              Gör det senare
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
