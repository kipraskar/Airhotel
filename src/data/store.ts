// Demo backend: keeps everything in this browser (localStorage) and syncs open tabs.
// The real version will talk to Supabase with the same action names, so screens don't change.
import { useSyncExternalStore } from 'react';
import { ROOMS } from './rooms';
import type { Cleaning, DB, EventKind, Lang, RoomDay, RoomState, Staff, Task } from './types';

const KEY = 'airhotel-demo-v1';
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

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

// ---------- seed ----------
const COLORS = ['#0F766E', '#7C3AED', '#C2410C', '#BE185D', '#1D4ED8', '#4D7C0F', '#A16207', '#0E7490'];

function seed(): DB {
  const staff: Staff[] = [
    { id: 'admin', name: 'Administratorius', role: 'admin', color: '#14532D', lang: 'lt', active: true },
    { id: 'manager', name: 'Vadyba', role: 'manager', color: '#1E3A8A', lang: 'lt', active: true },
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
      const task: Task = x < 0.38 ? 'checkout' : x < 0.66 ? 'stayover' : x < 0.71 ? 'deep' : 'none';
      plan[r.num] = { task, guestOut: task === 'checkout' && rand() < 0.75, babyCot: rand() < 0.04, pets: rand() < 0.05, note: '' };
    });
    days[date] = plan;
    const base = new Date(parseKey(date)); base.setHours(9, 0, 0, 0);
    let t = base.getTime();
    ROOMS.forEach(r => {
      const p = plan[r.num];
      if (p.task === 'none') return;
      if (back === 0 && rand() < 0.55) return; // today: still to do
      if (p.task === 'checkout' && !p.guestOut) return;
      const mins = p.task === 'deep' ? 45 + rand() * 30 : p.task === 'checkout' ? 22 + rand() * 15 : 10 + rand() * 8;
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
  const free = ROOMS.filter(r => todayPlan[r.num].task === 'checkout' && todayPlan[r.num].guestOut && !cleanings.some(c => c.date === today && c.room === r.num));
  if (free[0]) cleanings.push({ id: uid(), date: today, room: free[0].num, cleanerId: 'c2', task: 'checkout', startedAt: Date.now() - 11 * 60000, status: 'active' });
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
  };
}

// ---------- store plumbing ----------
function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DB;
  } catch { /* storage unavailable */ }
  return seed();
}

let db: DB = load();
const listeners = new Set<() => void>();
let channel: BroadcastChannel | null = null;
try { channel = new BroadcastChannel(KEY); } catch { /* not supported */ }
channel?.addEventListener('message', () => { db = load(); listeners.forEach(l => l()); });

function commit(mutate: (d: DB) => void) {
  const next = structuredClone(db);
  mutate(next);
  db = next;
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* full or unavailable */ }
  channel?.postMessage('changed');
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
export function login(staffId: string, pin: string): boolean {
  const s = db.staff.find(x => x.id === staffId && x.active);
  if (!s || db.pins[staffId] !== pin) return false;
  try { localStorage.setItem(SESSION_KEY, staffId); } catch { /* ignore */ }
  return true;
}
export function logout() {
  try { localStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
}

// ---------- reads ----------
const EMPTY_DAY: RoomDay = { task: 'none', guestOut: false, babyCot: false, pets: false, note: '' };

export function dayPlan(d: DB, date: string): Record<string, RoomDay> {
  return d.days[date] ?? {};
}
export function roomDay(d: DB, date: string, room: string): RoomDay {
  return d.days[date]?.[room] ?? (d.days[date] ? EMPTY_DAY : carryOver(d, date, room));
}
/** A day nobody has planned yet: guests who were staying yesterday are still staying. */
function carryOver(d: DB, date: string, room: string): RoomDay {
  const prev = d.days[shiftDate(date, -1)]?.[room];
  return prev?.task === 'stayover' ? { ...EMPTY_DAY, task: 'stayover' } : EMPTY_DAY;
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
  if (plan.task === 'checkout' && !plan.guestOut) return { state: 'guest_in' };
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

export function setRoomPlan(date: string, rooms: string[], patch: Partial<RoomDay>) {
  commit(d => {
    ensureDay(d, date);
    rooms.forEach(r => { d.days[date][r] = { ...(d.days[date][r] ?? EMPTY_DAY), ...patch }; });
  });
}

export function startCleaning(date: string, room: string, cleanerId: string): 'ok' | 'busy' | 'taken' {
  if (activeCleaningOf(db, cleanerId)) return 'busy';
  const cur = cleaningsFor(db, date, room).find(c => c.status === 'active');
  if (cur) return 'taken';
  commit(d => {
    ensureDay(d, date);
    const plan = d.days[date][room];
    // Starting means the guest is out.
    if (plan.task === 'checkout') plan.guestOut = true;
    d.cleanings.push({
      id: uid(), date, room, cleanerId, startedAt: Date.now(), status: 'active',
      task: plan.task === 'none' ? 'checkout' : plan.task,
    });
  });
  return 'ok';
}

export function finishCleaning(id: string) {
  commit(d => {
    const c = d.cleanings.find(x => x.id === id);
    if (c && c.status === 'active') { c.status = 'done'; c.finishedAt = Date.now(); }
  });
}

/** Undo a finish (back to running) or cancel a start (removes it). */
export function undoCleaning(id: string, mode: 'unfinish' | 'cancel') {
  commit(d => {
    if (mode === 'cancel') { d.cleanings = d.cleanings.filter(x => x.id !== id); return; }
    const c = d.cleanings.find(x => x.id === id);
    if (c) { c.status = 'active'; delete c.finishedAt; }
  });
}

export function inspect(id: string, by: string, ok: boolean, note?: string) {
  commit(d => {
    const c = d.cleanings.find(x => x.id === id);
    if (!c) return;
    c.status = ok ? 'approved' : 'rejected';
    c.inspectedBy = by;
    c.inspectNote = ok ? undefined : note;
  });
}

export function updateCleaning(id: string, patch: Partial<Pick<Cleaning, 'cleanerId' | 'task'>>) {
  commit(d => { const c = d.cleanings.find(x => x.id === id); if (c) Object.assign(c, patch); });
}

export function deleteCleaning(id: string) {
  commit(d => { d.cleanings = d.cleanings.filter(x => x.id !== id); });
}

/** Admin adds a cleaning someone forgot to record. */
export function addManualCleaning(date: string, room: string, cleanerId: string, minutes: number) {
  commit(d => {
    ensureDay(d, date);
    const task = d.days[date][room].task;
    const finishedAt = date === todayKey() ? Date.now() : parseKey(date).getTime() + 12 * 3600000;
    d.cleanings.push({
      id: uid(), date, room, cleanerId, task: task === 'none' ? 'checkout' : task,
      startedAt: finishedAt - minutes * 60000, finishedAt, status: 'done',
    });
  });
}

export function addEvent(date: string, room: string, by: string, kind: EventKind, note?: string, photo?: string) {
  commit(d => {
    ensureDay(d, date);
    if (kind === 'guest_out') d.days[date][room].guestOut = true;
    d.events.push({ id: uid(), date, room, by, kind, note, photo, at: Date.now() });
  });
}

export function resolveEvent(id: string) {
  commit(d => { const e = d.events.find(x => x.id === id); if (e) e.resolved = true; });
}

export function removeEvent(id: string) {
  commit(d => { d.events = d.events.filter(x => x.id !== id); });
}

export function sendChat(by: string, text: string) {
  commit(d => { d.chat.push({ id: uid(), by, text, at: Date.now() }); if (d.chat.length > 500) d.chat.shift(); d.chatRead[by] = Date.now(); });
}
export function markChatRead(by: string) {
  commit(d => { d.chatRead[by] = Date.now(); });
}

export function setLang(staffId: string, lang: Lang) {
  commit(d => { const s = d.staff.find(x => x.id === staffId); if (s) s.lang = lang; });
}

export function addStaff(name: string, role: Staff['role'], pin: string, lang: Lang) {
  commit(d => {
    const id = 's' + uid();
    d.staff.push({ id, name, role, lang, active: true, color: COLORS[d.staff.length % COLORS.length] });
    d.pins[id] = pin;
  });
}
export function setPin(staffId: string, pin: string) {
  commit(d => { d.pins[staffId] = pin; });
}
export function setActive(staffId: string, active: boolean) {
  commit(d => { const s = d.staff.find(x => x.id === staffId); if (s) s.active = active; });
}
