/** Ljust/mörkt läge. Valet speglas i localStorage för att undvika blink vid start. */
import { useEffect } from 'react';

export type ThemePref = 'auto' | 'dark' | 'light';
const KEY = 'familj-tema';
const BG = { dark: '#111418', light: '#f6f4ef' };

const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

export function applyTheme(pref: ThemePref) {
  const t = pref === 'auto' ? (systemDark() ? 'dark' : 'light') : pref;
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BG[t]);
  try {
    localStorage.setItem(KEY, pref);
  } catch {
    /* privat läge */
  }
}

/** Körs före första renderingen. */
export function applyStoredTheme() {
  let pref: ThemePref = 'light';
  try {
    pref = (localStorage.getItem(KEY) as ThemePref) || 'light';
  } catch {
    /* ignorera */
  }
  applyTheme(pref);
}

export function useTheme(pref: ThemePref | undefined) {
  useEffect(() => {
    if (!pref) return;
    applyTheme(pref);
    if (pref !== 'auto') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyTheme('auto');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [pref]);
}
