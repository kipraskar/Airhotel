// Supabase connection. If no project is configured the app runs in demo mode (data only in this browser).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Cleaning, ChatMsg, RoomDay, RoomEvent, Staff } from './types';

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_KEY as string | undefined;
const DEMO = typeof location !== 'undefined' && new URLSearchParams(location.search).has('demo');

export const supa: SupabaseClient | null = URL && KEY && !DEMO ? createClient(URL, KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'airhotel-auth' },
}) : null;
export const REMOTE = !!supa;

// ---------- row <-> app shapes ----------
const ms = (t: string | null | undefined) => (t ? new Date(t).getTime() : undefined);
const iso = (n: number | undefined) => (n == null ? null : new Date(n).toISOString());

/* eslint-disable @typescript-eslint/no-explicit-any */
export const fromStaff = (r: any): Staff => ({ id: r.id, name: r.name, role: r.role, color: r.color, lang: r.lang, active: r.active ?? true });
export const fromDay = (r: any): RoomDay => ({ task: r.task, guestOut: r.guest_out, babyCot: r.baby_cot, pets: r.pets, note: r.note ?? '', taskAt: ms(r.task_at) });
export const toDay = (date: string, room: string, d: RoomDay) => ({
  date, room, task: d.task, guest_out: d.guestOut, baby_cot: d.babyCot, pets: d.pets, note: d.note, updated_at: new Date().toISOString(),
  ...(d.taskAt ? { task_at: new Date(d.taskAt).toISOString() } : {}),
});
export const fromCleaning = (r: any): Cleaning => ({
  id: r.id, date: r.date, room: r.room, cleanerId: r.cleaner_id, task: r.task, startedAt: ms(r.started_at)!,
  finishedAt: ms(r.finished_at), status: r.status, inspectNote: r.inspect_note ?? undefined, inspectedBy: r.inspected_by ?? undefined,
});
export const toCleaning = (c: Cleaning) => ({
  id: c.id, date: c.date, room: c.room, cleaner_id: c.cleanerId, task: c.task, started_at: iso(c.startedAt),
  finished_at: iso(c.finishedAt), status: c.status, inspect_note: c.inspectNote ?? null, inspected_by: c.inspectedBy ?? null,
});
export const fromEvent = (r: any): RoomEvent => ({
  id: r.id, date: r.date, room: r.room, by: r.by, kind: r.kind, note: r.note ?? undefined, photo: r.photo ?? undefined,
  at: ms(r.at)!, resolved: r.resolved,
});
export const fromChat = (r: any): ChatMsg => ({ id: r.id, by: r.by, text: r.text, at: ms(r.at)! });
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---------- photos ----------
export async function uploadPhoto(id: string, dataUrl: string): Promise<string> {
  if (!supa) return dataUrl;
  const blob = await (await fetch(dataUrl)).blob();
  const path = `events/${id}.jpg`;
  const { error } = await supa.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', upsert: true });
  if (error) throw error;
  return path;
}

const signed = new Map<string, { url: string; until: number }>();
export async function photoUrl(path: string): Promise<string> {
  if (!supa || path.startsWith('data:')) return path;
  const hit = signed.get(path);
  if (hit && hit.until > Date.now()) return hit.url;
  const { data } = await supa.storage.from('photos').createSignedUrl(path, 3600);
  if (!data) return '';
  signed.set(path, { url: data.signedUrl, until: Date.now() + 50 * 60000 });
  return data.signedUrl;
}

// ---------- server functions ----------
export async function callFn<T = unknown>(name: string, body: unknown): Promise<{ status: number; data: T }> {
  if (!supa) throw new Error('no backend');
  const { data: s } = await supa.auth.getSession();
  const r = await fetch(`${URL}/functions/v1/${name}`, {
    method: 'POST',
    headers: { apikey: KEY!, 'Content-Type': 'application/json', ...(s.session ? { Authorization: `Bearer ${s.session.access_token}` } : {}) },
    body: JSON.stringify(body),
  });
  return { status: r.status, data: await r.json().catch(() => ({})) as T };
}
