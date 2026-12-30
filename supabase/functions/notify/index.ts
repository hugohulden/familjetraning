// Skickar notiser till familjen vid nytt inlägg och ny reaktion.
// Anropas av appen: { type: 'key' } | { type: 'post', id } | { type: 'reaction', id, emoji } | { type: 'times', id: vecka }
// Anropas av Supabase Cron på måndagar: { type: 'monday' }
// Secrets: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:…). Resten finns redan i Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const env = (k: string) => Deno.env.get(k) ?? '';
/** Supabase lägger in den själv. Nyare projekt har den under SUPABASE_SECRET_KEYS. */
function serviceKey(): string {
  if (env('SUPABASE_SERVICE_ROLE_KEY')) return env('SUPABASE_SERVICE_ROLE_KEY');
  try {
    return JSON.parse(env('SUPABASE_SECRET_KEYS')).default ?? '';
  } catch {
    return '';
  }
}

const REACTION: Record<string, string> = { eld: 'eld', hjarta: 'ett hjärta', tumme: 'tummen upp', applad: 'en applåd' };
/** Bara riktiga push-tjänster, så att ingen kan få servern att anropa valfria adresser. */
const PUSH_HOSTS = [/\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];

function allowed(endpoint: string): boolean {
  try {
    const u = new URL(endpoint);
    return u.protocol === 'https:' && PUSH_HOSTS.some((h) => h.test(u.hostname));
  } catch {
    return false;
  }
}

export async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const body = await req.json().catch(() => ({}));
  if (body.type === 'key') return json({ key: env('VAPID_PUBLIC_KEY') });

  const db = createClient(env('SUPABASE_URL'), serviceKey(), { auth: { persistSession: false } });
  if (body.type === 'monday') return monday(db);
  const { data: auth } = await db.auth.getUser((req.headers.get('Authorization') ?? '').replace('Bearer ', ''));
  if (!auth?.user) return json({ error: 'not signed in' }, 401);
  const me = auth.user.id;
  const { data: member } = await db.from('members').select('name, family_id').eq('user_id', me).maybeSingle();
  if (!member) return json({ error: 'not a member' }, 403);

  // "notified" sätts i samma steg som raden läses: varje händelse ger högst en notis.
  let to: string[] = [];
  let text = '';
  if (body.type === 'post') {
    const { data: p } = await db.from('posts').update({ notified: true }).eq('id', body.id).eq('user_id', me).eq('notified', false).select('title').maybeSingle();
    if (!p) return json({ sent: 0 });
    const { data: others } = await db.from('members').select('user_id').eq('family_id', member.family_id).neq('user_id', me);
    to = (others ?? []).map((m: { user_id: string }) => m.user_id);
    text = `${member.name} körde ${p.title}`;
  } else if (body.type === 'reaction') {
    const { data: r } = await db.from('reactions').update({ notified: true }).eq('post_id', body.id).eq('user_id', me).eq('emoji', body.emoji).eq('notified', false).select('emoji').maybeSingle();
    if (!r) return json({ sent: 0 });
    const { data: p } = await db.from('posts').select('user_id, title').eq('id', body.id).maybeSingle();
    if (!p || p.user_id === me) return json({ sent: 0 });
    to = [p.user_id];
    text = `${member.name} gav ${REACTION[r.emoji] ?? 'en reaktion'} på ditt pass: ${p.title}`;
  } else if (body.type === 'times') {
    const { data: roles } = await db.from('shared').select('value').eq('family_id', member.family_id).like('key', 'roll:%');
    const ids = (roles ?? []).map((r: { value: string }) => r.value);
    if (!ids.includes(me)) return json({ sent: 0 });
    // Bara de som fortfarande är med i familjen.
    const { data: others } = await db.from('members').select('user_id').eq('family_id', member.family_id).in('user_id', ids).neq('user_id', me);
    to = (others ?? []).map((m: { user_id: string }) => m.user_id);
    text = `${member.name} har valt tider för veckans gemensamma pass`;
  } else return json({ error: 'unknown type' }, 400);

  return json({ sent: await send(db, to, { title: 'Familjen', body: text, tag: `${body.type}-${body.id}`, tab: body.type === 'times' ? 'idag' : 'familj' }) });
}

/**
 * Måndagens påminnelse till pappa och mamma. Kan inte missbrukas: den skickas bara på måndagar
 * i Sverige och högst en gång per familj och dag, oavsett hur många gånger den anropas.
 */
async function monday(db: Db): Promise<Response> {
  const now = new Date();
  const zone = { timeZone: 'Europe/Stockholm' };
  if (now.toLocaleDateString('en-US', { ...zone, weekday: 'short' }) !== 'Mon') return json({ sent: 0 });
  const day = now.toLocaleDateString('sv-SE', zone);
  const { data: roles } = await db.from('shared').select('family_id, value').like('key', 'roll:%');
  let sent = 0;
  for (const fam of new Set<string>((roles ?? []).map((r: { family_id: string }) => r.family_id))) {
    const { error } = await db.from('reminders').insert({ family_id: fam, day });
    if (error) continue; // redan skickad idag
    const ids = (roles ?? []).filter((r: { family_id: string }) => r.family_id === fam).map((r: { value: string }) => r.value);
    const { data: who } = await db.from('members').select('user_id').eq('family_id', fam).in('user_id', ids);
    sent += await send(db, (who ?? []).map((m: { user_id: string }) => m.user_id), { title: 'Dags att bestämma tider', body: 'Vilken tid kör ni veckans gemensamma pass?', tag: 'monday', tab: 'idag' });
  }
  return json({ sent });
}

interface Sub {
  id: string;
  subscription: { endpoint: string };
}
// deno-lint-ignore no-explicit-any
type Db = any;
async function send(db: Db, to: string[], message: { title: string; body: string; tag: string; tab: string }): Promise<number> {
  if (!to.length) return 0;
  const { data: subs } = await db.from('push_subs').select('id, subscription').in('user_id', to);
  webpush.setVapidDetails(env('VAPID_SUBJECT') || 'mailto:familj@example.com', env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'));
  const payload = JSON.stringify(message);
  let sent = 0;
  await Promise.all(
    (subs ?? [])
      .filter((s: Sub) => allowed(s.subscription?.endpoint))
      .map(async (s: Sub) => {
      try {
        await webpush.sendNotification(s.subscription, payload, { TTL: 86400 });
        sent++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        // Telefonen har stängt av notiser eller tagit bort appen.
        if (status === 404 || status === 410) await db.from('push_subs').delete().eq('id', s.id);
        else console.error('push', status, (e as Error).message);
      }
    }),
  );
  return sent;
}

Deno.serve(handler);
