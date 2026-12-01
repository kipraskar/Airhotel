// Checks a staff member's PIN on the server and returns a normal Supabase session.
// The phone never sees anyone's PIN. 5 wrong tries lock that person for 15 minutes.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { cors, json, PIN, UUID } from '../_shared/http.ts';

const URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  let body: { staff_id?: string; pin?: string };
  try { body = await req.json(); } catch { return json({ error: 'bad_request' }, 400); }
  const { staff_id, pin } = body;
  if (!staff_id || !UUID.test(staff_id) || !pin || !PIN.test(pin)) return json({ error: 'bad_request' }, 400);

  const admin = createClient(URL, SERVICE, { auth: { persistSession: false } });
  const { data: verdict, error } = await admin.rpc('pin_login_check', { p_staff: staff_id, p_pin: pin });
  if (error) return json({ error: 'server' }, 500);
  if (verdict === 'locked') return json({ error: 'locked' }, 429);
  if (verdict !== 'ok') return json({ error: 'wrong_pin' }, 401);

  const { data: secret } = await admin.from('staff_secret').select('email, password').eq('staff_id', staff_id).single();
  if (!secret) return json({ error: 'server' }, 500);

  const anon = createClient(URL, ANON, { auth: { persistSession: false } });
  const { data, error: signErr } = await anon.auth.signInWithPassword({ email: secret.email, password: secret.password });
  if (signErr || !data.session) return json({ error: 'server' }, 500);

  return json({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
});
