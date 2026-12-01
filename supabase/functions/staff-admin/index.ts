// Staff management for admins: add a person, change a PIN, switch an account on/off.
// "bootstrap" creates the very first admin and only works while there is no staff at all.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { cors, json, PIN, UUID } from '../_shared/http.ts';

const URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const COLORS = ['#0F766E', '#7C3AED', '#C2410C', '#BE185D', '#1D4ED8', '#4D7C0F', '#A16207', '#0E7490'];
const ROLES = ['cleaner', 'admin', 'manager'];
const LANGS = ['lt', 'uk', 'ru'];

const randomPassword = () => {
  const b = new Uint8Array(32); crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b));
};

async function createPerson(db: SupabaseClient, name: string, role: string, pin: string, lang: string) {
  const { count } = await db.from('staff').select('id', { count: 'exact', head: true });
  const color = role === 'admin' ? '#14532D' : role === 'manager' ? '#1E3A8A' : COLORS[(count ?? 0) % COLORS.length];
  const { data: staff, error } = await db.from('staff').insert({ name, role, lang, color }).select('id').single();
  if (error || !staff) throw new Error('insert staff: ' + error?.message);
  const email = `${staff.id}@staff.airhotel.local`;
  const password = randomPassword();
  const { data: user, error: uErr } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (uErr || !user.user) { await db.from('staff').delete().eq('id', staff.id); throw new Error('create user: ' + uErr?.message); }
  const { data: hash } = await db.rpc('hash_pin', { p_pin: pin });
  await db.from('staff').update({ user_id: user.user.id }).eq('id', staff.id);
  const { error: sErr } = await db.from('staff_secret').insert({ staff_id: staff.id, pin_hash: hash, email, password });
  if (sErr) throw new Error('secret: ' + sErr.message);
  return staff.id as string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const db = createClient(URL, SERVICE, { auth: { persistSession: false } });

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: 'bad_request' }, 400); }
  const action = body.action as string;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const pin = typeof body.pin === 'string' ? body.pin : '';

  try {
    if (action === 'bootstrap') {
      const { count } = await db.from('staff').select('id', { count: 'exact', head: true });
      if ((count ?? 0) > 0) return json({ error: 'already_set_up' }, 403);
      if (!name || !PIN.test(pin)) return json({ error: 'bad_request' }, 400);
      const id = await createPerson(db, name.slice(0, 40), 'admin', pin, 'lt');
      return json({ id });
    }

    // Everything else: caller must be an active admin.
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: who } = await db.auth.getUser(token);
    if (!who.user) return json({ error: 'not_signed_in' }, 401);
    const { data: me } = await db.from('staff').select('id, role, active').eq('user_id', who.user.id).single();
    if (!me || !me.active || me.role !== 'admin') return json({ error: 'not_allowed' }, 403);

    if (action === 'create') {
      const role = String(body.role ?? 'cleaner'); const lang = String(body.lang ?? 'lt');
      if (!name || !PIN.test(pin) || !ROLES.includes(role) || !LANGS.includes(lang)) return json({ error: 'bad_request' }, 400);
      return json({ id: await createPerson(db, name.slice(0, 40), role, pin, lang) });
    }

    const staffId = String(body.staff_id ?? '');
    if (!UUID.test(staffId)) return json({ error: 'bad_request' }, 400);

    if (action === 'set_pin') {
      if (!PIN.test(pin)) return json({ error: 'bad_request' }, 400);
      const { data: hash } = await db.rpc('hash_pin', { p_pin: pin });
      await db.from('staff_secret').update({ pin_hash: hash }).eq('staff_id', staffId);
      await db.from('login_attempt').delete().eq('staff_id', staffId);
      return json({ ok: true });
    }

    if (action === 'set_active') {
      if (staffId === me.id) return json({ error: 'not_yourself' }, 400);
      const active = body.active === true;
      const { data: s } = await db.from('staff').update({ active }).eq('id', staffId).select('user_id').single();
      if (s?.user_id) await db.auth.admin.updateUserById(s.user_id, { ban_duration: active ? 'none' : '876000h' });
      return json({ ok: true });
    }

    return json({ error: 'unknown_action' }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: 'server' }, 500);
  }
});
