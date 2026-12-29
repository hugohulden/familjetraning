import { useEffect, useState } from 'react';
import { today } from '../lib/dates';

export function useToday(): string {
  const [d, setD] = useState(today());
  useEffect(() => {
    const go = () => setD(today());
    const t = setInterval(go, 60_000);
    document.addEventListener('visibilitychange', go);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', go);
    };
  }, []);
  return d;
}
