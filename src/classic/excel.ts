// Monthly report as a real Excel (.xlsx) file with four sheets. The library is loaded only when someone exports.
import { roomDay, stayFor } from '../data/store';
import { ROOMS } from '../data/rooms';
import type { Cleaning, DB } from '../data/types';
import type { S } from './strings';

type Cell = { value?: string | number | null; type?: StringConstructor | NumberConstructor; fontWeight?: 'bold'; backgroundColor?: string; wrap?: boolean } | null;
const head = (v: string): Cell => ({ value: v, fontWeight: 'bold', backgroundColor: '#D8F3DC' });
const txt = (v: string | undefined | null): Cell => ({ value: v ?? '', type: String });
const num = (v: number | null | undefined): Cell => (v == null ? null : { value: v, type: Number });
const bold = (c: Cell): Cell => (c ? { ...c, fontWeight: 'bold' } : c);
const ROOM = new Map(ROOMS.map(r => [r.num, r]));

export async function exportMonthXlsx(db: DB, s: S, prefix: string, monthName: string) {
  const { default: writeExcelFile } = await import('write-excel-file/browser');
  const name = (id: string) => db.staff.find(u => u.id === id)?.name ?? '';
  const work = (c: Cleaning) => (c.task === 'arrival' ? s.t('pending') : c.task === 'stayover' ? s.t('occupied') : s.t('dirty'));
  const kind = (c: Cleaning) => (c.task === 'arrival' ? 'pending' : c.task === 'stayover' ? 'occupied' : 'dirty') as 'pending' | 'occupied' | 'dirty';
  const mins = (c: Cleaning) => (c.finishedAt ? Math.round((c.finishedAt - c.startedAt) / 60000) : null);
  const counted = (c: Cleaning) => c.status === 'done' || c.status === 'approved';
  const list = db.cleanings.filter(c => c.date.startsWith(prefix)).sort((a, b) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt);
  const cleanerIds = [...new Set(list.map(c => c.cleanerId))].sort((a, b) => name(a).localeCompare(name(b)));

  // 1. Summary per cleaner
  type T = { pending: number; occupied: number; dirty: number; pets: number; vip: number; total: number; bad: number; mins: number; timed: number };
  const z = (): T => ({ pending: 0, occupied: 0, dirty: 0, pets: 0, vip: 0, total: 0, bad: 0, mins: 0, timed: 0 });
  const by = new Map<string, T>(); const all = z();
  for (const c of list) {
    const t = by.get(c.cleanerId) ?? z(); by.set(c.cleanerId, t);
    if (c.status === 'rejected') { t.bad++; all.bad++; continue; }
    if (!counted(c)) continue;
    for (const x of [t, all]) {
      x[kind(c)]++; x.total++;
      if (roomDay(db, c.date, c.room).pets) x.pets++;
      if (ROOM.get(c.room)?.type.includes('VIP')) x.vip++;
      const m = mins(c); if (m && m > 0) { x.mins += m; x.timed++; }
    }
  }
  const avg = (t: T) => (t.timed ? Math.round(t.mins / t.timed) : null);
  const summary: Cell[][] = [
    [bold(txt(`AIRHOTEL — ${monthName}`))], [],
    [s.t('cleanerCol'), s.t('pending'), s.t('occupied'), s.t('dirty'), s.t('pets'), 'VIP', s.t('total'), s.t('badly'), s.t('x_avgMin')].map(head),
    ...cleanerIds.map(id => { const t = by.get(id)!; return [txt(name(id)), num(t.pending), num(t.occupied), num(t.dirty), num(t.pets), num(t.vip), bold(num(t.total)), num(t.bad), num(avg(t))]; }),
    [txt(s.t('total')), num(all.pending), num(all.occupied), num(all.dirty), num(all.pets), num(all.vip), num(all.total), num(all.bad), num(avg(all))].map(bold),
  ];

  // 2. Per day
  const days = [...new Set(list.map(c => c.date))];
  const perDay: Cell[][] = [[s.t('x_date'), s.t('pending'), s.t('occupied'), s.t('dirty'), s.t('total'), ...cleanerIds.map(name)].map(head)];
  for (const d of days) {
    const dl = list.filter(c => c.date === d && counted(c));
    perDay.push([txt(d), num(dl.filter(c => kind(c) === 'pending').length), num(dl.filter(c => kind(c) === 'occupied').length),
      num(dl.filter(c => kind(c) === 'dirty').length), bold(num(dl.length)), ...cleanerIds.map(id => num(dl.filter(c => c.cleanerId === id).length))]);
  }

  // 3. Every cleaning
  const result = (c: Cleaning) => (c.status === 'rejected' ? s.t('badly') : c.status === 'approved' ? s.t('x_approved') : c.status === 'active' ? s.t('x_running') : s.t('x_done'));
  const every: Cell[][] = [[s.t('x_date'), s.t('x_room'), s.t('x_building'), s.t('x_type'), s.t('x_work'), s.t('cleanerCol'), s.t('x_start'), s.t('x_end'),
    s.t('x_minutes'), s.t('x_result'), s.t('x_note'), s.t('pets'), s.t('x_long')].map(head)];
  for (const c of list) {
    every.push([txt(c.date), txt(c.room), txt(ROOM.get(c.room)?.building), txt(ROOM.get(c.room)?.type), txt(work(c)), txt(name(c.cleanerId)),
      txt(s.time(c.startedAt)), txt(c.finishedAt ? s.time(c.finishedAt) : ''), num(mins(c)), txt(result(c)), txt(c.inspectNote),
      txt(roomDay(db, c.date, c.room).pets ? s.t('x_yes') : ''), txt(stayFor(db, c.room, c.date) ? s.t('x_yes') : '')]);
  }

  // 4. Events
  const evs = db.events.filter(e => e.date.startsWith(prefix)).sort((a, b) => a.at - b.at);
  const events: Cell[][] = [[s.t('x_date'), s.t('x_time'), s.t('x_room'), s.t('x_who'), s.t('x_event'), s.t('x_text')].map(head),
    ...evs.map(e => [txt(e.date), txt(s.time(e.at)), txt(e.room), txt(name(e.by)), txt(s.t(`ev_${e.kind}` as 'ev_comment')), txt(e.note)])];

  const w = (...n: number[]) => n.map(width => ({ width }));
  await writeExcelFile([
    { data: summary, sheet: s.t('x_summary'), columns: w(22, 14, 12, 12, 12, 8, 10, 14, 16), stickyRowsCount: 3 },
    { data: perDay, sheet: s.t('x_days'), columns: w(12, 14, 12, 12, 10, ...cleanerIds.map(() => 12)), stickyRowsCount: 1 },
    { data: every, sheet: s.t('x_all'), columns: w(12, 10, 9, 10, 14, 18, 9, 9, 12, 14, 30, 11, 11), stickyRowsCount: 1 },
    { data: events, sheet: s.t('x_events'), columns: w(12, 8, 10, 18, 16, 50), stickyRowsCount: 1 },
  ] as never, { fontFamily: 'Calibri', fontSize: 11 } as never).toFile(`AIRHOTEL_${prefix}.xlsx`);
}
