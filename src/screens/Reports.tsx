import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { ensureLoaded, roomDay, useDB } from '../data/store';
import { ROOMS } from '../data/rooms';
import type { Task } from '../data/types';
import { Avatar, useApp } from '../ui';

interface Row { id: string; name: string; arrival: number; stayover: number; deep: number; pets: number; vip: number; total: number; rejected: number; mins: number; timed: number }

export default function Reports() {
  const { i } = useApp();
  const db = useDB();
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const prefix = `${ym.y}-${String(ym.m + 1).padStart(2, '0')}`;
  const isCurrent = ym.y === now.getFullYear() && ym.m === now.getMonth();
  useEffect(() => { void ensureLoaded(`${prefix}-01`); }, [prefix]);
  const vip = useMemo(() => new Set(ROOMS.filter(r => r.type.includes('VIP')).map(r => r.num)), []);

  const rows = useMemo(() => {
    const by = new Map<string, Row>();
    db.staff.filter(s => s.role === 'cleaner').forEach(s => by.set(s.id, { id: s.id, name: s.name, arrival: 0, stayover: 0, deep: 0, pets: 0, vip: 0, total: 0, rejected: 0, mins: 0, timed: 0 }));
    db.cleanings.filter(c => c.date.startsWith(prefix)).forEach(c => {
      const r = by.get(c.cleanerId); if (!r) return;
      if (c.status === 'rejected') { r.rejected++; return; }
      if (c.status === 'active') return;
      const t = (c.task === 'none' ? 'deep' : c.task) as Exclude<Task, 'none'>;
      r[t]++; r.total++;
      if (roomDay(db, c.date, c.room).pets) r.pets++;
      if (vip.has(c.room)) r.vip++;
      if (c.finishedAt) { r.mins += (c.finishedAt - c.startedAt) / 60000; r.timed++; }
    });
    return [...by.values()].filter(r => r.total || r.rejected).sort((a, b) => b.total - a.total);
  }, [db, prefix, vip]);

  const sum = rows.reduce((a, r) => ({ arrival: a.arrival + r.arrival, stayover: a.stayover + r.stayover, deep: a.deep + r.deep, pets: a.pets + r.pets, vip: a.vip + r.vip, total: a.total + r.total, rejected: a.rejected + r.rejected }),
    { arrival: 0, stayover: 0, deep: 0, pets: 0, vip: 0, total: 0, rejected: 0 });
  const avg = (r: Row) => (r.timed ? Math.round(r.mins / r.timed) : 0);
  const monthName = i.date(new Date(ym.y, ym.m, 1), { month: 'long', year: 'numeric' });

  const exportCsv = () => {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const head = [i.t('cleaner'), i.t('task_arrival'), i.t('task_stayover'), i.t('task_deep'), i.t('pets'), 'VIP', i.t('total'), i.t('rejected'), `${i.t('avgTime')} (${i.t('minutes')})`];
    const lines = [head.map(esc).join(';'),
      ...rows.map(r => [r.name, r.arrival, r.stayover, r.deep, r.pets, r.vip, r.total, r.rejected, avg(r)].map(esc).join(';')),
      [i.t('total'), sum.arrival, sum.stayover, sum.deep, sum.pets, sum.vip, sum.total, sum.rejected, ''].map(esc).join(';')];
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `AIRHOTEL_${prefix}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const shift = (d: number) => setYm(({ y, m }) => { const n = new Date(y, m + d, 1); return { y: n.getFullYear(), m: n.getMonth() }; });

  return (
    <main className="page">
      <div className="datebar">
        <button className="btn" onClick={() => shift(-1)} aria-label="-1"><ChevronLeft size={20} /></button>
        <div className="d">{monthName}</div>
        <button className="btn" onClick={() => shift(1)} disabled={isCurrent} aria-label="+1"><ChevronRight size={20} /></button>
      </div>

      <div className="summary" style={{ marginTop: 12 }}>
        <div className="card"><div className="v">{sum.total}</div><div className="l">{i.t('total')}</div></div>
        <div className="card"><div className="v">{sum.arrival}</div><div className="l">{i.t('task_arrival')}</div></div>
        <div className="card"><div className="v">{sum.stayover}</div><div className="l">{i.t('task_stayover')}</div></div>
        <div className="card"><div className="v">{sum.deep}</div><div className="l">{i.t('task_deep')}</div></div>
      </div>

      <div className="section-title">{i.t('staffCleaners')}
        <span className="spacer grow" />
        <button className="btn" onClick={exportCsv} disabled={!rows.length}><Download size={18} />{i.t('exportExcel')}</button>
      </div>
      <div className="card table-wrap">
        <table className="report">
          <thead><tr>
            <th>{i.t('cleaner')}</th><th>{i.t('task_arrival')}</th><th>{i.t('task_stayover')}</th><th>{i.t('task_deep')}</th>
            <th>{i.t('pets')}</th><th>VIP</th><th>{i.t('total')}</th><th>{i.t('rejected')}</th><th>{i.t('avgTime')}</th>
          </tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id}>
                <td><span className="row"><Avatar s={db.staff.find(s => s.id === r.id)} sm />{r.name}</span></td>
                <td>{r.arrival}</td><td>{r.stayover}</td><td>{r.deep}</td><td>{r.pets}</td><td>{r.vip}</td>
                <td><b>{r.total}</b></td><td>{r.rejected || '–'}</td><td>{avg(r) ? `${avg(r)} ${i.t('minutes')}` : '–'}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={9} className="empty">{i.t('noneYet')}</td></tr>}
          </tbody>
          {rows.length > 0 && <tfoot><tr>
            <td>{i.t('total')}</td><td>{sum.arrival}</td><td>{sum.stayover}</td><td>{sum.deep}</td><td>{sum.pets}</td><td>{sum.vip}</td><td>{sum.total}</td><td>{sum.rejected}</td><td />
          </tr></tfoot>}
        </table>
      </div>
    </main>
  );
}
