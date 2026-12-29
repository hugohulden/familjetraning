import { useEffect, useRef, useState } from 'react';
import { statsOf, statsText } from '../db/store';
import { share } from '../family/feed';
import { useData, useNav } from '../nav';
import { Camera, Check, Close, Picture } from '../ui/icons';
import { toast } from '../ui/toast';
import { Button, Field, Sheet, inputCls } from '../ui/ui';

export function ShareSheet({ id }: { id: string }) {
  const { s, plan } = useData();
  const nav = useNav();
  const w = plan.workouts.find((x) => x.id === id);
  const [files, setFiles] = useState<{ file: File; url: string }[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const cam = useRef<HTMLInputElement>(null);
  const lib = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);
  if (!w) return null;
  const stats = statsOf(w);
  const add = (l: FileList | null) => {
    const next = [...(l ?? [])].map((file) => ({ file, url: URL.createObjectURL(file) }));
    urls.current.push(...next.map((n) => n.url));
    setFiles((f) => [...f, ...next].slice(0, 4));
  };
  const tile = 'flex aspect-square flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-bar bg-card text-sm font-semibold text-accent';

  return (
    <Sheet onClose={nav.close} label="Dela med familjen">
      <div className="flex flex-col items-center gap-1.5 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-okbg text-ok">
          <Check size={30} />
        </span>
        <h2 className="text-[26px] font-extrabold">Bra jobbat!</h2>
        <span className="text-base text-mute">{s.member ? 'Dela passet med familjen?' : 'Passet är sparat.'}</span>
      </div>
      <div className="flex flex-col gap-1.5 rounded-[18px] bg-bg px-4 py-3.5">
        <span className="text-[19px] font-extrabold">{w.title}</span>
        <span className="text-base text-ink2">{statsText(stats)}</span>
        {stats.highlight && <span className="text-[15px] font-semibold text-ok">{stats.highlight}</span>}
      </div>
      {s.member ? (
        <>
          <div className="grid grid-cols-3 gap-2.5">
            {files.map((f, i) => (
              <div key={f.url} className="relative aspect-square overflow-hidden rounded-2xl bg-soft">
                <img src={f.url} alt={`Vald bild ${i + 1}`} className="h-full w-full object-cover" />
                <button aria-label="Ta bort bilden" onClick={() => setFiles(files.filter((x) => x !== f))} className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white">
                  <Close size={18} />
                </button>
              </div>
            ))}
            {files.length < 4 && (
              <>
                <button className={tile} onClick={() => cam.current?.click()}>
                  <Camera />
                  Ta bild
                </button>
                <button className={tile} onClick={() => lib.current?.click()}>
                  <Picture />
                  Välj bild
                </button>
              </>
            )}
            <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => (add(e.target.files), (e.target.value = ''))} />
            <input ref={lib} type="file" accept="image/*" multiple hidden onChange={(e) => (add(e.target.files), (e.target.value = ''))} />
          </div>
          <Field label="Egen rad (valfritt)">
            <input className={inputCls} maxLength={300} placeholder="Tungt men kul!" value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
          <div className="flex flex-col gap-2.5">
            <Button
              disabled={busy}
              className="min-h-[60px] text-[20px]"
              onClick={async () => {
                setBusy(true);
                try {
                  const r = await share(w, text, files.map((f) => f.file));
                  toast(r === 'delad' ? 'Delat med familjen' : 'Delas så fort det finns nät');
                  nav.close();
                } catch (e) {
                  toast((e as Error).message || 'Det gick inte att dela');
                  setBusy(false);
                }
              }}
            >
              {busy ? 'Delar…' : 'Dela med familjen'}
            </Button>
            <Button kind="quiet" onClick={nav.close}>
              Inte nu
            </Button>
          </div>
          <span className="text-center text-[13px] text-mute">Bara familjen ser det du delar. Bilden kan läggas till senare.</span>
        </>
      ) : (
        <Button onClick={nav.close}>Klar</Button>
      )}
    </Sheet>
  );
}
