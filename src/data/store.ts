// App data. Every action updates the screen at once, then (when Supabase is configured) saves to the server.
// Without Supabase (or with ?demo in the address) it runs as a demo that keeps data only in this browser.
import { useSyncExternalStore } from 'react';
import { ROOMS } from './rooms';
import type { Cleaning, DB, EventKind, Lang, LongStay, RoomDay, RoomState, Staff, Task } from './types';
import {
  REMOTE, callFn, fromChat, fromCleaning, fromDay, fromEvent, fromStaff, supa, toCleaning, toDay, uploadPhoto,
} from './remote';
export { REMOTE } from './remote';

// Bump when the demo data's meaning changes, so browsers drop data saved by an older version.
const KEY = 'airhotel-demo-v5';
try { ['airhotel-demo-v1', 'airhotel-demo-v2', 'airhotel-demo-v3', 'airhotel-demo-v4'].forEach(k => localStorage.removeItem(k)); } catch { /* ignore */ }
const SESSION_KEY = 'airhotel-session';

// ---------- dates ----------
const pad = (n: number) => String(n).padStart(2, '0');
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayKey = () => dateKey(new Date());
export const shiftDate = (key: string, days: number) => {
  const [y, m, d] = key.split('-').map(Number);
  return dateKey(new Date(y, m - 1, d + days));
};
export const parseKey = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const uid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto)
  ? crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => { const r = Math.random() * 16 | 0; return (ch === 'x' ? r : (r & 3) | 8).toString(16); });

// ---------- seed ----------
const COLORS = ['#0F766E', '#7C3AED', '#C2410C', '#BE185D', '#1D4ED8', '#4D7C0F', '#A16207', '#0E7490'];

function seed(): DB {
  const staff: Staff[] = [
    { id: 'admin', name: 'Administratorius', role: 'admin', color: '#14532D', lang: 'lt', active: true },
    { id: 'boss', name: 'Vadovas', role: 'admin', color: '#1E3A8A', lang: 'lt', active: true },
    { id: 'c1', name: 'Ona', role: 'cleaner', color: COLORS[0], lang: 'lt', active: true },
    { id: 'c2', name: 'Olena', role: 'cleaner', color: COLORS[1], lang: 'uk', active: true },
    { id: 'c3', name: 'Iryna', role: 'cleaner', color: COLORS[2], lang: 'uk', active: true },
    { id: 'c4', name: 'Natalja', role: 'cleaner', color: COLORS[3], lang: 'ru', active: true },
    { id: 'c5', name: 'Daiva', role: 'cleaner', color: COLORS[4], lang: 'lt', active: true },
  ];
  const pins = Object.fromEntries(staff.map(s => [s.id, '1111']));
  const cleaners = staff.filter(s => s.role === 'cleaner').map(s => s.id);
  let rnd = 7;
  const rand = () => ((rnd = (rnd * 9301 + 49297) % 233280) / 233280);
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];

  const days: DB['days'] = {};
  const cleanings: Cleaning[] = [];
  const today = todayKey();
  for (let back = 24; back >= 0; back--) {
    const date = shiftDate(today, -back);
    const plan: Record<string, RoomDay> = {};
    ROOMS.forEach(r => {
      const x = rand();
      const task: Task = x < 0.25 ? 'arrival' : x < 0.4 ? 'deep' : x < 0.66 ? 'stayover' : 'none';
      plan[r.num] = { task, guestOut: task !== 'stayover' && rand() < 0.6, babyCot: rand() < 0.04, pets: rand() < 0.05, note: '' };
    });
    days[date] = plan;
    const base = new Date(parseKey(date)); base.setHours(9, 0, 0, 0);
    let t = base.getTime();
    ROOMS.forEach(r => {
      const p = plan[r.num];
      if (p.task === 'none') return;
      if (back === 0 && rand() < 0.55) return; // today: still to do
      const mins = p.task === 'stayover' ? 10 + rand() * 8 : 22 + rand() * 20;
      t += 4 * 60000 + rand() * 6 * 60000;
      const startedAt = back === 0 ? Math.min(t, Date.now() - 3600000) : t;
      cleanings.push({
        id: uid(), date, room: r.num, cleanerId: pick(cleaners), task: p.task,
        startedAt, finishedAt: startedAt + mins * 60000,
        status: back === 0 ? 'done' : rand() < 0.04 ? 'rejected' : 'approved',
      });
    });
  }
  // Today: one active, one rejected
  const todayPlan = days[today];
  const free = ROOMS.filter(r => todayPlan[r.num].task === 'arrival' && !cleanings.some(c => c.date === today && c.room === r.num));
  if (free[0]) cleanings.push({ id: uid(), date: today, room: free[0].num, cleanerId: 'c2', task: 'arrival', startedAt: Date.now() - 11 * 60000, status: 'active' });
  const doneToday = cleanings.filter(c => c.date === today && c.status === 'done');
  if (doneToday[0]) { doneToday[0].status = 'rejected'; doneToday[0].cleanerId = 'c1'; doneToday[0].inspectNote = 'Nenuvalytas veidrodis vonioje'; doneToday[0].inspectedBy = 'admin'; }

  const stay = ROOMS.find(r => todayPlan[r.num].task === 'stayover' && !cleanings.some(c => c.date === today && c.room === r.num));
  const events: DB['events'] = [];
  if (stay) events.push({ id: uid(), date: today, room: stay.num, by: 'c4', kind: 'dnd', at: Date.now() - 40 * 60000 });
  events.push({ id: uid(), date: today, room: ROOMS[5].num, by: 'c3', kind: 'problem', note: 'Neveikia lemputė vonioje', at: Date.now() - 25 * 60000 });

  return {
    staff, pins, days, cleanings, events,
    chat: [
      { id: uid(), by: 'admin', text: 'Labas rytas! Šiandien daug išvykimų A korpuse.', at: Date.now() - 3 * 3600000 },
      { id: uid(), by: 'c2', text: 'Добре, починаю з другого поверху.', at: Date.now() - 2.8 * 3600000 },
    ],
    chatRead: {},
    notifRead: {},
    longStays: [],
  };
}

// ---------- store plumbing ----------
const emptyDB = (): DB => ({ staff: [], pins: {}, days: {}, cleanings: [], events: [], chat: [], chatRead: {}, notifRead: {}, longStays: [] });

function load(): DB {
  if (REMOTE) return emptyDB();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const d = JSON.parse(raw) as DB; d.notifRead ??= {}; d.longStays ??= []; return d; }
  } catch { /* storage unavailable */ }
  return seed();
}

let db: DB = load();
const listeners = new Set<() => void>();
let channel: BroadcastChannel | null = null;
try { channel = new BroadcastChannel(KEY); } catch { /* not supported */ }
if (!REMOTE) channel?.addEventListener('message', () => { db = load(); listeners.forEach(l => l()); });

function commit(mutate: (d: DB) => void) {
  const next = structuredClone(db);
  mutate(next);
  db = next;
  if (!REMOTE) {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* full or unavailable */ }
    channel?.postMessage('changed');
  }
  listeners.forEach(l => l());
}

export function useDB(): DB {
  return useSyncExternalStore(cb => { listeners.add(cb); return () => listeners.delete(cb); }, () => db);
}

export function resetDemo() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  db = seed();
  commit(() => {});
}

// ---------- session ----------
export function getSession(): string | null {
  try { return localStorage.getItem(SESSION_KEY); } catch { return null; }
}
export type LoginResult = 'ok' | 'bad' | 'locked' | 'error';
export async function login(staffId: string, pin: string): Promise<LoginResult> {
  if (!REMOTE) {
    const s = db.staff.find(x => x.id === staffId && x.active);
    if (!s || db.pins[staffId] !== pin) return 'bad';
    try { localStorage.setItem(SESSION_KEY, staffId); } catch { /* ignore */ }
    return 'ok';
  }
  try {
    const r = await callFn<{ access_token?: string; refresh_token?: string }>('pin-login', { staff_id: staffId, pin });
    if (r.status === 429) return 'locked';
    if (r.status === 401) return 'bad';
    if (r.status !== 200 || !r.data.access_token) return 'error';
    const { error } = await supa!.auth.setSession({ access_token: r.data.access_token, refresh_token: r.data.refresh_token! });
    if (error) return 'error';
    try { localStorage.setItem(SESSION_KEY, staffId); } catch { /* ignore */ }
    await hydrate();
    return 'ok';
  } catch { return 'error'; }
}
export function logout() {
  try { localStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
  if (REMOTE) {
    void supa!.auth.signOut();
    live?.unsubscribe(); live = null;
    db = emptyDB(); listeners.forEach(l => l());
    void loadLoginList();
  }
}

// ---------- server sync (only with Supabase) ----------
const errorListeners = new Set<(msg: string) => void>();
export const onSyncError = (fn: (msg: string) => void) => { errorListeners.add(fn); return () => { errorListeners.delete(fn); }; };
function failed(e: unknown) {
  console.error(e);
  errorListeners.forEach(f => f(String((e as { message?: string })?.message ?? e)));
  void hydrate(); // put the screen back to what the server has
}
/** Run a server call after the screen was already updated. */
function save(fn: () => PromiseLike<{ error: unknown } | unknown>) {
  if (!REMOTE) return;
  Promise.resolve(fn()).then(r => { const err = (r as { error?: unknown })?.error; if (err) failed(err); }, failed);
}

let loadedFrom = '';
let live: ReturnType<NonNullable<typeof supa>['channel']> | null = null;
let visibilityHooked = false;

/** Names for the login screen (no PINs). */
export async function loadLoginList() {
  if (!REMOTE) return;
  const { data } = await supa!.rpc('login_list');
  if (data) commit(d => { d.staff = (data as unknown[]).map(fromStaff); });
}

/** After the app opens: is there a saved login? Returns the staff id or null. */
export async function restoreSession(): Promise<string | null> {
  if (!REMOTE) return getSession();
  const { data } = await supa!.auth.getSession();
  const id = getSession();
  if (!data.session || !id) { await loadLoginList(); return null; }
  const ok = await hydrate();
  if (!ok || !db.staff.find(s => s.id === id && s.active)) { logout(); return null; }
  return id;
}

async function hydrate(): Promise<boolean> {
  if (!REMOTE) return true;
  const today = todayKey();
  const from = shiftDate(today, -45);
  await supa!.rpc('ensure_day', { d: today });
  const [staff, days, cl, ev, chat, reads, nreads, stays] = await Promise.all([
    supa!.from('staff').select('*'),
    supa!.from('room_day').select('*').gte('date', from),
    supa!.from('cleaning').select('*').gte('date', from),
    supa!.from('room_event').select('*').gte('date', shiftDate(today, -30)),
    supa!.from('chat_message').select('*').order('at', { ascending: false }).limit(300),
    supa!.from('chat_read').select('*'),
    supa!.from('notif_read').select('*'),
    supa!.from('long_stay').select('*').gte('end_date', shiftDate(today, -60)),
  ]);
  if (staff.error || !staff.data?.length) return false;
  loadedFrom = from;
  commit(d => {
    d.staff = staff.data.map(fromStaff);
    d.days = {};
    (days.data ?? []).forEach(r => { (d.days[r.date] ??= {})[r.room] = fromDay(r); });
    d.cleanings = (cl.data ?? []).map(fromCleaning);
    d.events = (ev.data ?? []).map(fromEvent);
    d.chat = (chat.data ?? []).map(fromChat).reverse();
    d.chatRead = Object.fromEntries((reads.data ?? []).map(r => [r.staff_id, new Date(r.at).getTime()]));
    d.notifRead = Object.fromEntries((nreads.data ?? []).map(r => [r.staff_id, new Date(r.at).getTime()]));
    d.longStays = (stays.data ?? []).map(fromStay);
  });
  subscribe();
  return true;
}

/** Make sure older days are loaded (board history, reports). */
export async function ensureLoaded(fromDate: string) {
  if (!REMOTE || !loadedFrom || fromDate >= loadedFrom) return;
  const until = loadedFrom;
  loadedFrom = fromDate;
  const [days, cl, ev] = await Promise.all([
    supa!.from('room_day').select('*').gte('date', fromDate).lt('date', until),
    supa!.from('cleaning').select('*').gte('date', fromDate).lt('date', until),
    supa!.from('room_event').select('*').gte('date', fromDate).lt('date', until),
  ]);
  commit(d => {
    const haveEv = new Set(d.events.map(e => e.id));
    (ev.data ?? []).forEach(r => { if (!haveEv.has(r.id)) d.events.push(fromEvent(r)); });
    (days.data ?? []).forEach(r => { (d.days[r.date] ??= {})[r.room] = fromDay(r); });
    const have = new Set(d.cleanings.map(c => c.id));
    (cl.data ?? []).forEach(r => { if (!have.has(r.id)) d.cleanings.push(fromCleaning(r)); });
  });
}

function subscribe() {
  if (live) return;
  type Row = Record<string, unknown>;
  type Change = { eventType: string; new: Row; old: Row };
  const upsert = <T extends { id: string }>(list: T[], item: T) => { const i = list.findIndex(x => x.id === item.id); if (i >= 0) list[i] = item; else list.push(item); };
  live = supa!.channel('airhotel')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'cleaning' }, (p: Change) => commit(d => {
      if (p.eventType === 'DELETE') d.cleanings = d.cleanings.filter(c => c.id !== p.old.id);
      else upsert(d.cleanings, fromCleaning(p.new));
    }))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'room_day' }, (p: Change) => commit(d => {
      if (p.eventType === 'DELETE') { delete d.days[p.old.date as string]?.[p.old.room as string]; return; }
      (d.days[p.new.date as string] ??= {})[p.new.room as string] = fromDay(p.new);
    }))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'room_event' }, (p: Change) => commit(d => {
      if (p.eventType === 'DELETE') d.events = d.events.filter(e => e.id !== p.old.id);
      else { const e = fromEvent(p.new); const old = d.events.find(x => x.id === e.id); if (old?.photo?.startsWith('data:') && e.photo) e.photo = old.photo; upsert(d.events, e); }
    }))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_message' }, (p: Change) => commit(d => {
      if (!d.chat.some(m => m.id === p.new.id)) d.chat.push(fromChat(p.new));
    }))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_read' }, (p: Change) => commit(d => {
      if (p.new?.staff_id) d.chatRead[p.new.staff_id as string] = new Date(p.new.at as string).getTime();
    }))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'long_stay' }, (p: Change) => commit(d => {
      if (p.eventType === 'DELETE') d.longStays = d.longStays.filter(x => x.id !== p.old.id);
      else upsert(d.longStays, fromStay(p.new));
    }))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'notif_read' }, (p: Change) => commit(d => {
      if (p.new?.staff_id) d.notifRead[p.new.staff_id as string] = new Date(p.new.at as string).getTime();
    }))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'staff' }, (p: Change) => commit(d => {
      if (p.eventType === 'DELETE') d.staff = d.staff.filter(s => s.id !== p.old.id);
      else upsert(d.staff, fromStaff(p.new));
    }))
    .subscribe();
  // Coming back to the app after the phone slept: refresh everything.
  if (!visibilityHooked) {
    visibilityHooked = true;
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && getSession() && live) void hydrate(); });
  }
}

// ---------- reads ----------
const EMPTY_DAY: RoomDay = { task: 'none', guestOut: false, babyCot: false, pets: false, note: '' };

export function dayPlan(d: DB, date: string): Record<string, RoomDay> {
  return d.days[date] ?? {};
}
export function roomDay(d: DB, date: string, room: string): RoomDay {
  return d.days[date]?.[room] ?? carryOver(d, date, room);
}
/** A day nobody has planned yet: every room starts as "Kapitalinis", long-stay rooms follow their schedule. */
function carryOver(d: DB, date: string, room: string): RoomDay {
  const st = stayFor(d, room, date);
  return { ...EMPTY_DAY, task: st ? stayTask(st, date)! : 'unset', taskAt: parseKey(date).getTime() };
}

export function cleaningsFor(d: DB, date: string, room?: string): Cleaning[] {
  return d.cleanings.filter(c => c.date === date && (!room || c.room === room)).sort((a, b) => a.startedAt - b.startedAt);
}

export function roomState(d: DB, date: string, room: string): { state: RoomState; last?: Cleaning } {
  const list = cleaningsFor(d, date, room);
  const last = list[list.length - 1];
  if (last) {
    if (last.status === 'active') return { state: 'cleaning', last };
    if (last.status === 'rejected') return { state: 'redo', last };
    if (last.status === 'approved') return { state: 'approved', last };
    return { state: 'done', last };
  }
  const plan = roomDay(d, date, room);
  if (plan.task === 'none') return { state: 'none' };
  if (d.events.some(e => e.date === date && e.room === room && e.kind === 'dnd')) return { state: 'dnd' };
  return { state: 'todo' };
}

export const staffById = (d: DB, id?: string) => d.staff.find(s => s.id === id);
export const activeCleaningOf = (d: DB, staffId: string) =>
  d.cleanings.find(c => c.cleanerId === staffId && c.status === 'active');

// ---------- actions ----------
function ensureDay(d: DB, date: string) {
  if (!d.days[date]) {
    d.days[date] = {};
    ROOMS.forEach(r => { d.days[date][r.num] = carryOver(d, date, r.num); });
  }
}

export function setRoomPlan(date: string, rooms: string[], patch: Partial<RoomDay> & { forceTaskTime?: boolean }) {
  commit(d => {
    ensureDay(d, date);
    rooms.forEach(r => {
      const cur = d.days[date][r] ?? EMPTY_DAY;
      const taskChanged = patch.task !== undefined && (patch.task !== cur.task || patch.forceTaskTime);
      const { forceTaskTime: _f, ...rest } = patch; void _f;
      d.days[date][r] = { ...cur, ...rest, ...(taskChanged ? { taskAt: Date.now() } : {}) };
    });
  });
  save(() => supa!.from('room_day').upsert(rooms.map(r => toDay(date, r, db.days[date][r]))));
}

export function startCleaning(date: string, room: string, cleanerId: string): 'ok' | 'busy' | 'taken' {
  if (activeCleaningOf(db, cleanerId)) return 'busy';
  const cur = cleaningsFor(db, date, room).find(c => c.status === 'active');
  if (cur) return 'taken';
  const id = uid();
  commit(d => {
    ensureDay(d, date);
    const plan = d.days[date][room];
    // Starting means the guest is out.
    if (plan.task !== 'stayover') plan.guestOut = true;
    d.cleanings.push({
      id, date, room, cleanerId, startedAt: Date.now(), status: 'active',
      task: plan.task === 'none' || plan.task === 'unset' ? 'deep' : plan.task,
    });
  });
  if (REMOTE) {
    supa!.rpc('start_cleaning', { p_id: id, d: date, p_room: room }).then(({ data, error }) => {
      if (error) failed(error);
      else if (data !== 'ok') failed(new Error(data === 'taken' ? 'taken' : 'busy'));
    }, failed);
  }
  return 'ok';
}

export function finishCleaning(id: string) {
  commit(d => {
    const c = d.cleanings.find(x => x.id === id);
    if (c && c.status === 'active') { c.status = 'done'; c.finishedAt = Date.now(); }
  });
  save(() => supa!.rpc('finish_cleaning', { p_id: id }));
}

/** Undo a finish (back to running) or cancel a start (removes it). */
export function undoCleaning(id: string, mode: 'unfinish' | 'cancel') {
  commit(d => {
    if (mode === 'cancel') { d.cleanings = d.cleanings.filter(x => x.id !== id); return; }
    const c = d.cleanings.find(x => x.id === id);
    if (c) { c.status = 'active'; delete c.finishedAt; }
  });
  save(() => supa!.rpc('undo_cleaning', { p_id: id, mode }));
}

export function inspect(id: string, by: string, ok: boolean, note?: string) {
  commit(d => {
    const c = d.cleanings.find(x => x.id === id);
    if (!c) return;
    c.status = ok ? 'approved' : 'rejected';
    c.inspectedBy = by;
    c.inspectNote = ok ? undefined : note;
  });
  save(() => supa!.from('cleaning').update({ status: ok ? 'approved' : 'rejected', inspected_by: by, inspect_note: ok ? null : note ?? null }).eq('id', id));
}

export function updateCleaning(id: string, patch: Partial<Pick<Cleaning, 'cleanerId' | 'task'>>) {
  commit(d => { const c = d.cleanings.find(x => x.id === id); if (c) Object.assign(c, patch); });
  save(() => supa!.from('cleaning').update({ ...(patch.cleanerId ? { cleaner_id: patch.cleanerId } : {}), ...(patch.task ? { task: patch.task } : {}) }).eq('id', id));
}

export function deleteCleaning(id: string) {
  commit(d => { d.cleanings = d.cleanings.filter(x => x.id !== id); });
  save(() => supa!.from('cleaning').delete().eq('id', id));
}

/** Admin adds a cleaning someone forgot to record. */
export function addManualCleaning(date: string, room: string, cleanerId: string, minutes: number) {
  commit(d => {
    ensureDay(d, date);
    const task = d.days[date][room].task;
    const finishedAt = date === todayKey() ? Date.now() : parseKey(date).getTime() + 12 * 3600000;
    d.cleanings.push({
      id: uid(), date, room, cleanerId, task: task === 'none' || task === 'unset' ? 'deep' : task,
      startedAt: finishedAt - minutes * 60000, finishedAt, status: 'done',
    });
  });
  const added = db.cleanings[db.cleanings.length - 1];
  save(() => supa!.from('cleaning').insert(toCleaning(added)));
}

export function addEvent(date: string, room: string, by: string, kind: EventKind, note?: string, photo?: string) {
  const id = uid();
  commit(d => {
    ensureDay(d, date);
    if (kind === 'guest_out') d.days[date][room].guestOut = true;
    d.events.push({ id, date, room, by, kind, note, photo, at: Date.now() });
  });
  save(async () => {
    const path = photo ? await uploadPhoto(id, photo) : null;
    return supa!.rpc('report_event', { p_id: id, d: date, p_room: room, p_kind: kind, p_note: note ?? '', p_photo: path });
  });
}

export function resolveEvent(id: string) {
  commit(d => { const e = d.events.find(x => x.id === id); if (e) e.resolved = true; });
  save(() => supa!.from('room_event').update({ resolved: true }).eq('id', id));
}

export function removeEvent(id: string) {
  const photo = db.events.find(x => x.id === id)?.photo;
  commit(d => { d.events = d.events.filter(x => x.id !== id); });
  save(async () => {
    const r = await supa!.from('room_event').delete().eq('id', id);
    if (!r.error && photo && !photo.startsWith('data:')) await supa!.storage.from('photos').remove([photo]);
    return r;
  });
}

export function sendChat(by: string, text: string) {
  const id = uid();
  commit(d => { d.chat.push({ id, by, text, at: Date.now() }); if (d.chat.length > 500) d.chat.shift(); d.chatRead[by] = Date.now(); });
  save(async () => {
    const r = await supa!.from('chat_message').insert({ id, by, text });
    if (!r.error) await supa!.from('chat_read').upsert({ staff_id: by, at: new Date().toISOString() });
    return r;
  });
}
export function markChatRead(by: string) {
  commit(d => { d.chatRead[by] = Date.now(); });
  save(() => supa!.from('chat_read').upsert({ staff_id: by, at: new Date().toISOString() }));
}

export function setLang(staffId: string, lang: Lang) {
  commit(d => { const s = d.staff.find(x => x.id === staffId); if (s) s.lang = lang; });
  save(() => supa!.rpc('set_my_lang', { l: lang }));
}

export async function addStaff(name: string, role: Staff['role'], pin: string, lang: Lang): Promise<boolean> {
  if (REMOTE) {
    const r = await callFn('staff-admin', { action: 'create', name, role, pin, lang });
    if (r.status !== 200) return false;
    const { data } = await supa!.from('staff').select('*');
    if (data) commit(d => { d.staff = data.map(fromStaff); });
    return true;
  }
  commit(d => {
    const id = 's' + uid();
    d.staff.push({ id, name, role, lang, active: true, color: COLORS[d.staff.length % COLORS.length] });
    d.pins[id] = pin;
  });
  return true;
}
export async function setPin(staffId: string, pin: string): Promise<boolean> {
  if (REMOTE) return (await callFn('staff-admin', { action: 'set_pin', staff_id: staffId, pin })).status === 200;
  commit(d => { d.pins[staffId] = pin; });
  return true;
}
export function setActive(staffId: string, active: boolean) {
  commit(d => { const s = d.staff.find(x => x.id === staffId); if (s) s.active = active; });
  if (REMOTE) callFn('staff-admin', { action: 'set_active', staff_id: staffId, active }).then(r => { if (r.status !== 200) failed(new Error('staff')); }, failed);
}

// ---------- classic-screen helpers ----------
export type Status = 'clean' | 'pending' | 'dirty' | 'occupied' | 'unset';
const TASK_STATUS: Record<Task, Status> = { none: 'clean', arrival: 'pending', deep: 'dirty', stayover: 'occupied', unset: 'unset' };
export const STATUS_TASK: Record<Status, Task> = { clean: 'none', pending: 'arrival', dirty: 'deep', occupied: 'stayover', unset: 'unset' };
/** While a room is being cleaned or was sent back, show what it needs; an undecided room counts as a full clean. */
const workStatus = (t: Task): Status => (t === 'none' || t === 'unset' ? 'dirty' : TASK_STATUS[t]);

export interface RoomView {
  status: Status;          // what the tile shows
  task: Task;              // what was planned
  active?: Cleaning;       // someone is cleaning it now
  done?: Cleaning;         // last finished cleaning that counts (after the status was set)
  rejected?: Cleaning;     // last cleaning was sent back
  dnd: boolean;            // guest refused entry today
  plan: RoomDay;
  date: string;
}

/** The old app's single status, derived from the plan and the cleanings. */
export function roomView(d: DB, date: string, room: string): RoomView {
  const plan = roomDay(d, date, room);
  const since = plan.taskAt ?? 0;
  const list = cleaningsFor(d, date, room).filter(c => c.startedAt >= since - 1000);
  const last = list[list.length - 1];
  const dnd = d.events.some(e => e.date === date && e.room === room && e.kind === 'dnd');
  const base = { task: plan.task, dnd, plan, date };
  if (last?.status === 'active') return { ...base, status: workStatus(plan.task), active: last };
  if (last?.status === 'rejected') return { ...base, status: workStatus(plan.task), rejected: last };
  if (last) return { ...base, status: 'clean', done: last };
  return { ...base, status: TASK_STATUS[plan.task] };
}

/** Comment and extras: anyone on staff may change them. */
export function saveRoomInfo(date: string, room: string, by: string, info: { note: string; babyCot: boolean; pets: boolean }) {
  const before = roomDay(db, date, room).note;
  commit(d => {
    ensureDay(d, date);
    Object.assign(d.days[date][room], info);
    if (info.note && info.note !== before) d.events.push({ id: uid(), date, room, by, kind: 'comment', note: info.note, at: Date.now() });
  });
  save(() => supa!.rpc('save_room_info', { d: date, p_room: room, p_note: info.note, p_baby_cot: info.babyCot, p_pets: info.pets }));
}

export function clearDnd(date: string, room: string) {
  commit(d => { d.events = d.events.filter(e => !(e.date === date && e.room === room && e.kind === 'dnd')); });
  save(() => supa!.rpc('clear_dnd', { d: date, p_room: room }));
}

export function markNotifRead(by: string) {
  commit(d => { d.notifRead[by] = Date.now(); });
  save(() => supa!.from('notif_read').upsert({ staff_id: by, at: new Date().toISOString() }));
}

// ---------- long-stay guests ----------
/* eslint-disable @typescript-eslint/no-explicit-any */
const fromStay = (r: any): LongStay => ({ id: r.id, room: r.room, start: r.start_date, end: r.end_date, every: r.every_days, firstClean: r.first_clean, note: r.note ?? '' });
/* eslint-enable @typescript-eslint/no-explicit-any */
const daysBetween = (a: string, b: string) => Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 864e5);

/** Every day the room must be cleaned during the stay (check-out day not included). */
export function stayCleaningDays(st: Pick<LongStay, 'start' | 'end' | 'every' | 'firstClean'>): string[] {
  const out: string[] = [];
  if (st.every < 1 || st.firstClean < st.start || st.end <= st.start) return out;
  for (let k = st.firstClean; k < st.end && out.length < 400; k = shiftDate(k, st.every)) out.push(k);
  return out;
}
/** What the stay asks for on a given day, or null if the stay doesn't cover it. */
export function stayTask(st: LongStay, date: string): Task | null {
  if (date < st.start || date > st.end) return null;
  if (date === st.end) return 'deep';
  if (date < st.firstClean) return 'none';
  return daysBetween(st.firstClean, date) % st.every === 0 ? 'stayover' : 'none';
}
export const stayFor = (d: DB, room: string, date: string) => d.longStays.find(x => x.room === room && date >= x.start && date <= x.end);
export const nextCleaning = (st: LongStay, from: string) => stayCleaningDays(st).find(k => k >= from) ?? null;

/** Write the stay's days into the daily plan (from today on; when removing, from tomorrow on so today's work stays). */
function applyStay(d: DB, st: LongStay, clear: boolean): [string, string][] {
  const touched: [string, string][] = [];
  const first = clear ? shiftDate(todayKey(), 1) : todayKey();
  const from = st.start > first ? st.start : first;
  for (let k = from; k <= st.end; k = shiftDate(k, 1)) {
    ensureDay(d, k);
    const want = stayTask(st, k)!;
    const cur = d.days[k][st.room] ?? EMPTY_DAY;
    const task = clear ? (cur.task === want ? 'unset' : cur.task) : want;
    if (task !== cur.task) {
      d.days[k][st.room] = { ...cur, task, guestOut: false, taskAt: k === todayKey() ? Date.now() : parseKey(k).getTime() };
      touched.push([k, st.room]);
    }
  }
  return touched;
}
function saveDays(touched: [string, string][]) {
  // The same day can appear twice (old stay removed, new one added); send each once.
  const unique = [...new Map(touched.map(([k, r]) => [`${k}|${r}`, [k, r] as [string, string]])).values()];
  if (!unique.length) return;
  save(() => supa!.from('room_day').upsert(unique.map(([k, r]) => toDay(k, r, db.days[k][r]))));
}

export function saveLongStay(st: Omit<LongStay, 'id'> & { id?: string }, by: string) {
  const id = st.id ?? uid();
  const old = db.longStays.find(x => x.id === id);
  let touched: [string, string][] = [];
  commit(d => {
    if (old) touched = applyStay(d, old, true);
    const next: LongStay = { ...st, id };
    d.longStays = [...d.longStays.filter(x => x.id !== id), next];
    touched = [...touched, ...applyStay(d, next, false)];
  });
  save(() => supa!.from('long_stay').upsert({
    id, room: st.room, start_date: st.start, end_date: st.end, every_days: st.every, first_clean: st.firstClean, note: st.note, created_by: by,
  }));
  saveDays(touched);
}

export function deleteLongStay(id: string) {
  const old = db.longStays.find(x => x.id === id);
  if (!old) return;
  let touched: [string, string][] = [];
  commit(d => { touched = applyStay(d, old, true); d.longStays = d.longStays.filter(x => x.id !== id); });
  save(() => supa!.from('long_stay').delete().eq('id', id));
  saveDays(touched);
}

/** Bulk "all clean / all deep": long-stay rooms are left exactly as they are (their schedule, and any cleaning already done). */
export function setAllRooms(date: string, task: Task) {
  const touched: [string, string][] = [];
  commit(d => {
    ensureDay(d, date);
    ROOMS.forEach(r => {
      if (stayFor(d, r.num, date)) return;
      const cur = d.days[date][r.num] ?? EMPTY_DAY;
      d.days[date][r.num] = { ...cur, task, guestOut: false, taskAt: Date.now() };
      touched.push([date, r.num]);
    });
  });
  saveDays(touched);
}
