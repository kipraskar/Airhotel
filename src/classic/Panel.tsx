import { useEffect, useMemo, useState } from 'react';
import { addStaff, ensureLoaded, parseKey, roomDay, roomView, setActive, setPin, todayKey, useDB } from '../data/store';
import { ROOMS } from '../data/rooms';
import type { Cleaning, DB, Lang, Role, Staff } from '../data/types';
import { LANG_NAMES } from './strings';
import { Av, hms, useC, useHost, useModal } from './ctx';

type Kind = 'pending' | 'occupied' | 'dirty';
const kindOf = (c: Cleaning): Kind => (c.task === 'arrival' ? 'pending' : c.task === 'stayover' ? 'occupied' : 'dirty');
const VIP = new Set(ROOMS.filter(r => r.type.includes('VIP')).map(r => r.num));
const counted = (c: Cleaning) => c.status === 'done' || c.status === 'approved';
const secs = (c: Cleaning) => (c.finishedAt && c.finishedAt - c.startedAt > 60000 ? (c.finishedAt - c.startedAt) / 1000 : null);

interface Tot { pending: number; occupied: number; dirty: number; pets: number; vip: number; total: number; time: number; timed: number; bad: number }
const zero = (): Tot => ({ pending: 0, occupied: 0, dirty: 0, pets: 0, vip: 0, total: 0, time: 0, timed: 0, bad: 0 });
function tally(db: DB, list: Cleaning[]) {
  const by = new Map<string, Tot>(); const all = zero();
  for (const c of list) {
    const t = by.get(c.cleanerId) ?? zero(); by.set(c.cleanerId, t);
    if (c.status === 'rejected') { t.bad++; all.bad++; continue; }
    if (!counted(c)) continue;
    for (const x of [t, all]) {
      x[kindOf(c)]++; x.total++;
      if (roomDay(db, c.date, c.room).pets) x.pets++;
      if (VIP.has(c.room)) x.vip++;
      const sec = secs(c); if (sec) { x.time += sec; x.timed++; }
    }
  }
  return { by, all };
}
const avg = (t?: Tot) => (t && t.timed ? Math.round(t.time / t.timed) : null);

export default function Panel({ date, onClose }: { date: string; onClose: () => void }) {
  const { s, me } = useC();
  useModal(onClose);
  return (
    <div className="overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal wide" role="dialog" aria-label={s.t('panelTitle')}>
        <div className="modal-header">
          <div className="modal-title">{s.t('panelTitle')}</div>
          <button className="modal-close" onClick={onClose} aria-label={s.t('cancel')}>✕</button>
        </div>
        <div className="modal-body">
          <DayReport date={date} />
          <Monthly date={date} />
          {me.role === 'admin' && <StaffAdmin />}
        </div>
      </div>
    </div>
  );
}

function CleanerRows({ list, by, max }: { list: Staff[]; by: Map<string, Tot>; max: number }) {
  const { s } = useC();
  return (
    <>
      {list.map(u => {
        const t = by.get(u.id); const a = avg(t);
        return (
          <div className="report-row" key={u.id}>
            <Av s={u} size={32} cls="report-av" />
            <div className="report-info">
              <div className="report-name">{u.name}</div>
              <div className="progress-wrap"><div className="progress-bar" style={{ width: `${((t?.total ?? 0) / max) * 100}%`, background: u.color }} /></div>
              <div className="report-detail">{t?.total ?? 0} {s.t('rooms')}{a ? ` · ${s.t('avgLbl')} ${hms(a)}` : ''}{t?.bad ? ` · ❌ ${t.bad}` : ''}</div>
            </div>
            <span className="report-count">{t?.total ?? 0}</span>
            {a && <span className="report-time">{hms(a)}</span>}
          </div>
        );
      })}
    </>
  );
}

function Fastest({ title, by, cleaners, showSlowest }: { title: string; by: Map<string, Tot>; cleaners: Staff[]; showSlowest?: boolean }) {
  const { s } = useC();
  const ranked = cleaners.filter(u => avg(by.get(u.id))).sort((a, b) => avg(by.get(a.id))! - avg(by.get(b.id))!);
  if (!ranked.length) return <p className="small-note" style={{ textAlign: 'center', padding: '8px 0' }}>{s.t('noTimes')}</p>;
  const row = (u: Staff, badge: string) => (
    <div className="report-row">
      <Av s={u} size={38} cls="report-av" />
      <div className="report-info"><div className="report-name">{u.name}</div>
        <div className="report-detail">{s.t('avgLbl')} <b>{hms(avg(by.get(u.id))!)}</b> · {by.get(u.id)!.timed} {s.t('rooms')}</div></div>
      <span className="small-note">{badge}</span>
    </div>
  );
  return (
    <div className="report-card">
      <div className="report-title">{title}</div>
      {row(ranked[0], s.t('fastest'))}
      {showSlowest && ranked.length > 1 && row(ranked[ranked.length - 1], s.t('slowest'))}
    </div>
  );
}

function DayReport({ date }: { date: string }) {
  const { s } = useC();
  const db = useDB();
  const cleaners = db.staff.filter(u => u.role === 'cleaner');
  const views = ROOMS.map(r => roomView(db, date, r.num));
  const n = (st: string) => views.filter(v => v.status === st).length;
  const needed = views.filter(v => (v.task !== 'none' && v.task !== 'unset') || v.done).length;
  const cleanedN = views.filter(v => v.done).length;
  const { by, all } = tally(db, db.cleanings.filter(c => c.date === date));
  const max = Math.max(1, ...[...by.values()].map(t => t.total));
  return (
    <div className="ap-section">
      <h4>{s.t('dayReport')} · {s.date(parseKey(date), { day: 'numeric', month: 'long' })}</h4>
      <div className="report-summary">
        <div className="report-sum-card"><div className="report-sum-val">{all.total}</div><div className="report-sum-label">{s.t('cleaned')}</div></div>
        <div className="report-sum-card"><div className="report-sum-val" style={{ color: '#C2410C' }}>{n('pending') + n('dirty') + n('occupied')}</div><div className="report-sum-label">{s.t('left')}</div></div>
        <div className="report-sum-card"><div className="report-sum-val" style={{ color: '#DC2626' }}>{n('pending')}</div><div className="report-sum-label">🚗 {s.t('pending')}</div></div>
        <div className="report-sum-card"><div className="report-sum-val">{avg(all) ? hms(avg(all)!) : '—'}</div><div className="report-sum-label">{s.t('avgTime')}</div></div>
      </div>
      <div className="small-note" style={{ display: 'flex', justifyContent: 'space-between' }}><span>{s.t('progress')}</span><span>{needed ? Math.round((cleanedN / needed) * 100) : 0}%</span></div>
      <div className="progress-wrap" style={{ marginBottom: 12 }}><div className="progress-bar" style={{ width: `${needed ? (cleanedN / needed) * 100 : 0}%` }} /></div>
      <Fastest title={s.t('fastestToday')} by={by} cleaners={cleaners} showSlowest />
      <div className="report-title" style={{ marginTop: 6 }}>{s.t('typesToday')}</div>
      <div className="types-grid" style={{ marginBottom: 12 }}>
        <div className="type-card t-pending">🚗 {s.t('pending')}<b>{all.pending}/{all.pending + n('pending')}</b></div>
        <div className="type-card t-occupied">🏠 {s.t('occupied')}<b>{all.occupied}/{all.occupied + n('occupied')}</b></div>
        <div className="type-card t-dirty">🔧 {s.t('dirty')}<b>{all.dirty}/{all.dirty + n('dirty')}</b></div>
        <div className="type-card t-pets">🐾 {s.t('pets')}<b>{all.pets}/{views.filter(v => v.plan.pets).length}</b></div>
      </div>
      <div className="report-title">{s.t('productivity')}</div>
      <CleanerRows list={cleaners.filter(u => u.active || by.has(u.id))} by={by} max={max} />
    </div>
  );
}

function Monthly({ date }: { date: string }) {
  const { s } = useC();
  const { toast } = useHost();
  const db = useDB();
  const [ym, setYm] = useState(() => { const d = parseKey(date); return { y: d.getFullYear(), m: d.getMonth() }; });
  const prefix = `${ym.y}-${String(ym.m + 1).padStart(2, '0')}`;
  useEffect(() => { void ensureLoaded(`${prefix}-01`); }, [prefix]);
  const now = new Date();
  const isCurrent = ym.y === now.getFullYear() && ym.m === now.getMonth();
  const list = useMemo(() => db.cleanings.filter(c => c.date.startsWith(prefix)), [db.cleanings, prefix]);
  const { by, all } = useMemo(() => tally(db, list), [db, list]);
  const days = [...new Set(list.filter(counted).map(c => c.date))].sort();
  const cleaners = db.staff.filter(u => u.role === 'cleaner' && by.has(u.id));
  const max = Math.max(1, ...[...by.values()].map(t => t.total));
  const monthName = s.date(new Date(ym.y, ym.m, 1), { month: 'long', year: 'numeric' });
  const shift = (k: number) => setYm(({ y, m }) => { const d = new Date(y, m + k, 1); return { y: d.getFullYear(), m: d.getMonth() }; });

  const exportCsv = () => {
    const q = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const head = [s.t('cleanerCol'), `🚗 ${s.t('pending')}`, `🏠 ${s.t('occupied')}`, `🔧 ${s.t('dirty')}`, `🐾 ${s.t('pets')}`, s.t('vip'), s.t('total'), s.t('badlyN'), s.t('avg')];
    const lines = [q(`${s.t('summary')} — ${monthName}`), '', head.map(q).join(';')];
    cleaners.forEach(u => { const t = by.get(u.id)!; lines.push([q(u.name), t.pending, t.occupied, t.dirty, t.pets, t.vip, t.total, t.bad, q(avg(t) ? hms(avg(t)!) : '')].join(';')); });
    lines.push([q(s.t('total')), all.pending, all.occupied, all.dirty, all.pets, all.vip, all.total, all.bad, q(avg(all) ? hms(avg(all)!) : '')].join(';'));
    lines.push('', q(s.t('dailyList')), '', [q('Data'), '🚗', '🏠', '🔧', '🐾', '⭐', q(s.t('total')), ...cleaners.map(u => q(u.name))].join(';'));
    days.forEach(day => {
      const t = tally(db, list.filter(c => c.date === day));
      lines.push([q(day), t.all.pending, t.all.occupied, t.all.dirty, t.all.pets, t.all.vip, t.all.total, ...cleaners.map(u => t.by.get(u.id)?.total ?? 0)].join(';'));
    });
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `AIRHOTEL_${prefix}.csv`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast(s.t('csvDone'));
  };

  return (
    <div className="ap-section">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
        <h4 style={{ margin: 0 }}>{s.t('monthly')}</h4>
        <div className="mnav">
          <button onClick={() => shift(-1)} aria-label="-1">‹</button>
          <span className="lbl">{monthName}</span>
          <button onClick={() => shift(1)} disabled={isCurrent} aria-label="+1">›</button>
          <button className="xl" onClick={exportCsv} disabled={!list.length}>{s.t('excel')}</button>
        </div>
      </div>
      {!list.length ? <p className="small-note" style={{ textAlign: 'center', padding: 12 }}>{s.t('noMonth')}</p> : (
        <>
          <div className="report-summary">
            <div className="report-sum-card"><div className="report-sum-val">{all.total}</div><div className="report-sum-label">{s.t('totalCleaned')}</div></div>
            <div className="report-sum-card"><div className="report-sum-val">{days.length}</div><div className="report-sum-label">{s.t('activeDays')}</div></div>
            <div className="report-sum-card"><div className="report-sum-val">{avg(all) ? hms(avg(all)!) : '—'}</div><div className="report-sum-label">{s.t('avg')}</div></div>
            <div className="report-sum-card"><div className="report-sum-val" style={{ color: '#DC2626' }}>{all.bad}</div><div className="report-sum-label">{s.t('badlyN')}</div></div>
          </div>
          <Fastest title={s.t('fastestMonth')} by={by} cleaners={cleaners} />
          <CleanerRows list={cleaners} by={by} max={max} />
          <div className="report-title" style={{ marginTop: 12 }}>{s.t('typesMonth')}</div>
          <div className="types-grid">
            <div className="type-card t-pending">🚗 {s.t('pending')}<b>{all.pending}</b></div>
            <div className="type-card t-occupied">🏠 {s.t('occupied')}<b>{all.occupied}</b></div>
            <div className="type-card t-dirty">🔧 {s.t('dirty')}<b>{all.dirty}</b></div>
            <div className="type-card t-pets">🐾 {s.t('pets')}<b>{all.pets}</b></div>
            <div className="type-card t-vip" style={{ gridColumn: '1 / -1' }}>{s.t('vip')}<b>{all.vip}</b></div>
          </div>
          <div className="report-title" style={{ marginTop: 12 }}>{s.t('summary')}</div>
          <div className="table-wrap">
            <table className="rep">
              <thead><tr><th>{s.t('cleanerCol')}</th><th title={s.t('pending')}>🚗</th><th title={s.t('occupied')}>🏠</th><th title={s.t('dirty')}>🔧</th><th title={s.t('pets')}>🐾</th><th>⭐</th><th>{s.t('total')}</th><th>❌</th></tr></thead>
              <tbody>{cleaners.map(u => { const t = by.get(u.id)!; return <tr key={u.id}><td>{u.name}</td><td>{t.pending || '—'}</td><td>{t.occupied || '—'}</td><td>{t.dirty || '—'}</td><td>{t.pets || '—'}</td><td>{t.vip || '—'}</td><td><b>{t.total}</b></td><td>{t.bad || '—'}</td></tr>; })}</tbody>
              <tfoot><tr><td>{s.t('total')}</td><td>{all.pending}</td><td>{all.occupied}</td><td>{all.dirty}</td><td>{all.pets}</td><td>{all.vip}</td><td>{all.total}</td><td>{all.bad}</td></tr></tfoot>
            </table>
          </div>
          <div className="report-title" style={{ marginTop: 12 }}>{s.t('dailyList')}</div>
          {[...days].reverse().map(day => {
            const t = tally(db, list.filter(c => c.date === day));
            return (
              <div className="day-card" key={day}>
                <div className="dh"><span>{s.date(parseKey(day), { weekday: 'short', day: 'numeric', month: 'short' })}{day === todayKey() ? ' ●' : ''}</span>
                  <span>🚗 {t.all.pending} · 🏠 {t.all.occupied} · 🔧 {t.all.dirty} · ✅ {t.all.total}</span></div>
                <div className="du">
                  {db.staff.filter(u => t.by.get(u.id)?.total).map(u => (
                    <div key={u.id} style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Av s={u} size={22} /><span style={{ minWidth: 70, fontWeight: 600 }}>{u.name}</span>
                      <b style={{ color: u.color }}>{t.by.get(u.id)!.total}</b>
                      <span className="small-note">🚗{t.by.get(u.id)!.pending} 🏠{t.by.get(u.id)!.occupied} 🔧{t.by.get(u.id)!.dirty}</span></div>
                  ))}
                </div>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}

function StaffAdmin() {
  const { s, me } = useC();
  const { toast } = useHost();
  const db = useDB();
  const [editing, setEditing] = useState<string | null>(null);
  const [newPin, setNewPin] = useState('');
  const [name, setName] = useState('');
  const [pin, setPinV] = useState('');
  const [role, setRole] = useState<Role>('cleaner');
  const [lang, setLangV] = useState<Lang>('uk');
  const ok = (p: string) => /^\d{4}$/.test(p);
  const order: Record<Role, number> = { admin: 0, manager: 1, cleaner: 2 };
  return (
    <div className="ap-section">
      <h4>{s.t('staffMgmt')}</h4>
      {[...db.staff].sort((a, b) => order[a.role] - order[b.role] || a.name.localeCompare(b.name)).map(u => (
        <div key={u.id} className={'staff-row' + (u.active ? '' : ' off')}>
          <Av s={u} size={32} cls="report-av" />
          <div className="nm"><b>{u.name}</b><span>{s.t(`role_${u.role}`)} · {LANG_NAMES[u.lang]}{u.active ? '' : ` · ${s.t('inactive')}`}</span></div>
          <button className="sm-btn" onClick={() => { setEditing(editing === u.id ? null : u.id); setNewPin(''); }}>{s.t('changePin')}</button>
          {u.id !== me.id && <button className={'sm-btn' + (u.active ? ' danger' : '')} onClick={() => setActive(u.id, !u.active)}>{u.active ? s.t('deactivate') : s.t('activate')}</button>}
          {editing === u.id && (
            <form className="add-form" style={{ width: '100%', marginTop: 4 }} onSubmit={async e => {
              e.preventDefault();
              if (!ok(newPin)) { toast(s.t('pinInvalid')); return; }
              const done = await setPin(u.id, newPin); setEditing(null);
              toast(done ? s.t('pinChanged', { name: u.name }) : s.t('failed'));
            }}>
              <input inputMode="numeric" maxLength={4} autoFocus value={newPin} onChange={e => setNewPin(e.target.value.replace(/\D/g, ''))} placeholder={s.t('newPinQ', { name: u.name })} aria-label={s.t('newPinQ', { name: u.name })} />
              <button className="btn-primary" type="submit">{s.t('save')}</button>
            </form>
          )}
        </div>
      ))}
      <form className="add-form" onSubmit={async e => {
        e.preventDefault();
        const nm = name.trim();
        if (!nm) { toast(s.t('enterName')); return; }
        if (!ok(pin)) { toast(s.t('pinInvalid')); return; }
        const done = await addStaff(nm, role, pin, lang);
        toast(done ? s.t('added', { name: nm }) : s.t('failed'));
        if (done) { setName(''); setPinV(''); }
      }}>
        <input value={name} onChange={e => setName(e.target.value)} placeholder={s.t('name')} aria-label={s.t('name')} maxLength={30} />
        <input inputMode="numeric" maxLength={4} value={pin} onChange={e => setPinV(e.target.value.replace(/\D/g, ''))} placeholder={s.t('pin4')} aria-label={s.t('pin4')} style={{ maxWidth: 110 }} />
        <select value={role} onChange={e => setRole(e.target.value as Role)} aria-label="Role">
          {(['cleaner', 'manager', 'admin'] as Role[]).map(r => <option key={r} value={r}>{s.t(`role_${r}`)}</option>)}
        </select>
        <select value={lang} onChange={e => setLangV(e.target.value as Lang)} aria-label={s.t('language')}>
          {(Object.keys(LANG_NAMES) as Lang[]).map(l => <option key={l} value={l}>{LANG_NAMES[l]}</option>)}
        </select>
        <button className="btn-primary" type="submit">{s.t('add')}</button>
      </form>
    </div>
  );
}
