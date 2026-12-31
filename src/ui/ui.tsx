import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Back, Right } from './icons';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[20px] bg-card p-4 ${className}`}>{children}</div>;
}

type Kind = 'primary' | 'outline' | 'soft' | 'quiet' | 'danger';
const BTN: Record<Kind, string> = {
  primary: 'bg-fill text-white font-bold text-[19px] min-h-[58px] rounded-[18px]',
  outline: 'bg-card text-accent font-semibold text-[17px] min-h-[50px] rounded-[14px] border-2 border-line',
  soft: 'bg-soft text-accent font-bold text-[16px] min-h-[48px] rounded-[14px]',
  quiet: 'bg-bg text-ink2 font-semibold text-[17px] min-h-[52px] rounded-[18px]',
  danger: 'bg-card text-bad font-semibold text-[17px] min-h-[50px] rounded-[14px] border-2 border-line',
};
export function Button({ children, onClick, kind = 'primary', className = '', disabled, type = 'button' }: { children: ReactNode; onClick?: () => void; kind?: Kind | 'ghost'; className?: string; disabled?: boolean; type?: 'button' | 'submit' }) {
  return (
    <button type={type} disabled={disabled} onClick={onClick} className={`flex items-center justify-center gap-2 px-4 active:opacity-80 disabled:opacity-40 ${BTN[kind === 'ghost' ? 'outline' : kind]} ${className}`}>
      {children}
    </button>
  );
}

/** Sidhuvud på flikarna. */
export function Title({ children, over }: { children: ReactNode; over?: ReactNode }) {
  return (
    <div className="top px-5 pb-3">
      {over && <div className="mb-1 text-[15px] font-medium text-mute">{over}</div>}
      <h1 className="text-[32px] font-extrabold leading-tight tracking-[-0.5px]">{children}</h1>
    </div>
  );
}

/** Sidhuvud på undersidor, med tillbakaknapp. */
export function SubHeader({ title, sub, onBack, right }: { title: ReactNode; sub?: ReactNode; onBack: () => void; right?: ReactNode }) {
  return (
    <div className="sticky top-0 z-20 flex items-center gap-3 bg-bg px-4 pb-3 pt-[max(env(safe-area-inset-top),22px)]">
      <button onClick={onBack} aria-label="Tillbaka" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-card">
        <Back />
      </button>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-2xl font-extrabold">{title}</h1>
        {sub && <div className="text-sm text-mute">{sub}</div>}
      </div>
      {right}
    </div>
  );
}

export function Sheet({ onClose, children, label }: { onClose: () => void; children: ReactNode; label: string }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', key);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Portal till <body>: annars kan arket hamna under kort som skapar egna lager.
  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label={label}>
      <div className="absolute inset-0 touch-none bg-black/45" onClick={onClose} />
      <div className="bottom relative mx-auto flex max-h-[94dvh] w-full max-w-[520px] flex-col gap-4 overflow-y-auto overscroll-contain rounded-t-[28px] bg-card px-5 pt-3">
        <button onClick={onClose} aria-label="Stäng" className="-my-3 flex h-8 w-24 shrink-0 items-center justify-center self-center">
          <span className="h-[5px] w-11 rounded-full bg-line" />
        </button>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-[15px] font-semibold">
      {label}
      {children}
      {hint && <span className="text-sm font-normal text-mute">{hint}</span>}
    </label>
  );
}
export const inputCls = 'w-full min-w-0 h-[52px] rounded-[14px] border-2 border-line bg-card px-3.5 text-[17px] font-normal outline-none placeholder:text-mute focus:border-accent';

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="grid gap-1 rounded-[14px] bg-line2 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button key={o.value} aria-pressed={o.value === value} onClick={() => onChange(o.value)} className={`h-11 rounded-[10px] text-[15px] ${o.value === value ? 'bg-card font-bold text-accent' : 'font-semibold text-ink2'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ on, onChange, label, sub }: { on: boolean; onChange: (v: boolean) => void; label: ReactNode; sub?: ReactNode }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-[52px] w-full items-center gap-3 py-1.5 text-left">
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-semibold">{label}</span>
        {sub && <span className="block text-sm text-mute">{sub}</span>}
      </span>
      <span className={`relative h-8 w-[54px] shrink-0 rounded-full transition-colors ${on ? 'bg-okfill' : 'bg-line'}`}>
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-white transition-all ${on ? 'left-[26px]' : 'left-1'}`} />
      </span>
    </button>
  );
}

export function Row({ title, sub, onClick, left }: { title: ReactNode; sub?: ReactNode; onClick: () => void; left?: ReactNode }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 border-b border-line2 px-4 py-3.5 text-left last:border-0 active:bg-bg">
      {left}
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-semibold">{title}</span>
        {sub && <span className="block truncate text-sm text-mute">{sub}</span>}
      </span>
      <span className="text-mute">
        <Right />
      </span>
    </button>
  );
}

export function Avatar({ name, color, size = 40 }: { name: string; color: string; size?: number }) {
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full font-bold text-white" style={{ background: color, width: size, height: size, fontSize: size * 0.4 }}>
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}

/** Plus/minus med stora knappar. Siffran går också att skriva. */
export function Stepper({ value, step, min = 0, max = 9999, onChange, unit, label }: { value: number; step: number; min?: number; max?: number; onChange: (v: number) => void; unit?: string; label: string }) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v * 100) / 100)));
  const btn = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-card text-[22px] font-bold active:bg-line2';
  return (
    <div className="flex items-center gap-2">
      <button aria-label={`Minska ${label}`} className={btn} onClick={() => set(value - step)}>
        −
      </button>
      <input
        key={value}
        aria-label={label}
        inputMode="decimal"
        defaultValue={String(value).replace('.', ',')}
        onFocus={(e) => e.target.select()}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        onBlur={(e) => {
          const v = Number(e.target.value.replace(',', '.'));
          if (e.target.value.trim() && !isNaN(v)) set(v);
          else e.target.value = String(value).replace('.', ',');
        }}
        className="w-[62px] min-w-0 rounded-lg bg-transparent text-center text-[22px] font-extrabold outline-none focus:bg-card"
      />
      <button aria-label={`Öka ${label}`} className={btn} onClick={() => set(value + step)}>
        +
      </button>
      {unit && <span className="text-base text-mute">{unit}</span>}
    </div>
  );
}
