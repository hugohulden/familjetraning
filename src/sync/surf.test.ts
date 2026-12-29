import 'fake-indexeddb/auto';
import { afterEach, expect, it, vi } from 'vitest';
import { loadPlanData, loadSettings, logPlanned, replaceWithSurf, saveSettings, weekFrom } from '../db/store';
import { sendPlan } from './sync';

afterEach(() => vi.unstubAllGlobals());

it('surf tar bort dagens pass från klockan, ett gjort pass ligger kvar', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-05T10:00:00') });
  await saveSettings({ intervalsApiKey: 'k', onboarded: true });
  const week = weekFrom(1, await loadSettings(), await loadPlanData()).sessions;
  const run = week.find((x) => x.slotId === 'lop-kort')!;
  const swim = week.find((x) => x.slotId === 'sim')!;
  await replaceWithSurf(run, 60);
  await logPlanned(swim, { minutes: 30, date: '2027-01-05' });
  const removed: string[] = [];
  vi.stubGlobal('fetch', async (u: RequestInfo | URL, o?: RequestInit) => {
    const m = o?.method ?? 'GET';
    if (m === 'DELETE' || /bulk-delete/.test(String(u))) removed.push(`${u} ${o?.body ?? ''}`);
    const body = m === 'GET' ? [run, swim].map((x, i) => ({ id: 71 + i, external_id: `familjetraning:${x.key}`, start_date_local: `${x.date}T00:00:00` })) : {};
    return new Response(JSON.stringify(body), { status: 200 });
  });
  await sendPlan();
  expect((await loadSettings()).lastPlanError).toBeNull();
  expect(removed.join()).toContain('71');
  expect(removed.join()).not.toContain('72');
  vi.useRealTimers();
});
