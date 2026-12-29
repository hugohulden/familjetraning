import type { SupabaseClient } from '@supabase/supabase-js';
import { loadSettings, saveSettings } from '../db/store';
import type { AppSettings } from '../plan/settings';

export const familyConfig = (s: AppSettings) => ({
  url: (s.supabaseUrl || import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, ''),
  key: (s.supabaseKey || import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim(),
});
export const familyConfigured = (s: AppSettings) => !!familyConfig(s).url && !!familyConfig(s).key;

let cached: { id: string; client: SupabaseClient } | null = null;

export async function client(): Promise<SupabaseClient> {
  const c = familyConfig(await loadSettings());
  if (!c.url || !c.key) throw new Error('Familjeflödet är inte inkopplat än.');
  const id = c.url + c.key;
  if (cached?.id !== id) {
    // Laddas först när det behövs, så att träningsdelen startar snabbt och funkar utan nät.
    const { createClient } = await import('@supabase/supabase-js');
    cached = { id, client: createClient(c.url, c.key, { auth: { storageKey: 'familj-inloggning', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }) };
  }
  return cached!.client;
}

export type JoinResult = 'ok' | 'taken' | 'wrong_code';

export async function joinFamily(code: string, name: string, color: string, takeOver = false): Promise<JoinResult> {
  const sb = await client();
  const { data } = await sb.auth.getSession();
  if (!data.session) {
    const { error } = await sb.auth.signInAnonymously();
    if (error) throw error;
  }
  const res = await sb.rpc('join_family', { family_code: code, member_name: name, member_color: color, take_over: takeOver });
  if (res.error) throw res.error;
  const r = res.data as { status: JoinResult; family_id: string; user_id: string };
  if (r.status === 'ok') await saveSettings({ member: { userId: r.user_id, familyId: r.family_id } });
  return r.status;
}

/** Namn och färg syns i allas flöden. */
export async function updateMember(patch: { name?: string; color?: string; goal?: string | null }): Promise<void> {
  const { member } = await loadSettings();
  if (!member) return;
  const { error } = await (await client()).from('members').update(patch).eq('user_id', member.userId);
  if (error) throw error;
}
