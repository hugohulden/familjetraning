import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const srv = { rows: new Map<string, string>(), down: false, calls: [] as unknown[] };
vi.mock('./client', () => ({
  client: async () => ({
    from: () => ({
      upsert: async (r: { key: string; value: string }[]) => (srv.down ? { error: new Error('nät') } : (r.forEach((x) => srv.rows.set(x.key, x.value)), { error: null })),
      select: async () => (srv.down ? { error: new Error('nät') } : { data: [...srv.rows].map(([key, value]) => ({ key, value })), error: null }),
    }),
    functions: { invoke: async (_: string, a: unknown) => srv.calls.push(a) },
  }),
}));
const { db } = await import('../db/db');
const { saveSettings } = await import('../db/store');
const { loadShared, saveTimes, syncTimes } = await import('./times');

beforeEach(async () => {
  await db.kv.clear();
  Object.assign(srv, { rows: new Map(), down: false, calls: [] });
  await saveSettings({ profile: 'pappa', member: { userId: 'p', familyId: 'f' } });
});

describe('delade tider', () => {
  it('delas och meddelar den andra', async () => {
    expect(await saveTimes({ '1:styrka-b': '17:00' }, 1)).toBe(true);
    expect(srv.rows.get('tid:1:styrka-b')).toBe('17:00');
    expect(srv.rows.get('roll:pappa')).toBe('p');
    await vi.waitFor(() => expect(srv.calls).toEqual([{ body: { type: 'times', id: '1' } }]));
  });
  it('utan nät sparas tiden här, skickas senare och skrivs inte över', async () => {
    srv.rows.set('tid:1:styrka-b', '16:00');
    srv.down = true;
    expect(await saveTimes({ '1:styrka-b': '18:15' }, 1)).toBe(false);
    expect((await loadShared()).times['1:styrka-b']).toBe('18:15');
    srv.down = false;
    expect(await syncTimes()).toBe(true);
    expect(srv.rows.get('tid:1:styrka-b')).toBe('18:15');
    expect((await loadShared()).dirty).toEqual([]);
  });
  it('hämtar den andras tider och hoppar över trasiga värden', async () => {
    srv.rows.set('tid:2:styrka-a', '18:00').set('tid:2:sim', 'hej').set('simstart', '2027-01-08').set('roll:mamma', 'm');
    await syncTimes();
    expect(await loadShared()).toEqual({ times: { '2:styrka-a': '18:00' }, dirty: [], simStart: '2027-01-08', roles: { pappa: 'p', mamma: 'm' } });
  });
  it('utan familj stannar tiderna i telefonen', async () => {
    await saveSettings({ member: null });
    expect(await saveTimes({ '1:styrka-b': '17:00' }, 1)).toBe(false);
    expect((await loadShared()).times['1:styrka-b']).toBe('17:00');
    expect(srv.rows.size).toBe(0);
  });
});
