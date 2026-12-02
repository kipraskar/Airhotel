import { useMemo, useState } from 'react';
import { deleteLongStay, nextCleaning, parseKey, saveLongStay, shiftDate, stayCleaningDays, todayKey, useDB } from '../data/store';
import { ROOMS } from '../data/rooms';
import type { LongStay } from '../data/types';
import { useC, useHost, useModal } from './ctx';

type Draft = Omit<LongStay, 'id'> & { id?: string };
const blank = (room = ''): Draft => {
  const start = todayKey();
  return { room, start, end: shiftDate(start, 30), every: 3, firstClean: shiftDate(start, 3), note: '' };
};

/** List of long-stay guests with a form. Opened from the admin bar or from a room window. */
export default function LongStays({ onClose, room }: { onClose: () => void; room?: string }) {
  const { s, me } = useC();
  const { toast, ask } = useHost();
  const db = useDB();
  useModal(onClose);
  const today = todayKey();
  const existing = room ? db.longStays.find(x => x.room === room && x.end >= today) : undefined;
  const [draft, setDraft] = useState<Draft | null>(room ? (existing ?? blank(room)) : null);
  const fmt = (k: string) => s.date(parseKey(k), { day: 'numeric', month: 'long' }).toLowerCase();
  const current = [...db.longStays].filter(x => x.end >= today).sort((a, b) => a.room.localeCompare(b.room, undefined, { numeric: true }));
  const past = db.longStays.filter(x => x.end < today).sort((a, b) => b.end.localeCompare(a.end)).slice(0, 10);

  const days = useMemo(() => (draft ? stayCleaningDays(draft) : []), [draft]);
  const valid = !!draft && ROOMS.some(r => r.num === draft.room) && draft.end > draft.start && draft.firstClean >= draft.start && draft.firstClean <= draft.end && draft.every >= 1 && draft.every <= 30;
  const overlap = !!draft && db.longStays.some(x => x.id !== draft.id && x.room === draft.room && x.start <= draft.end && draft.start <= x.end);

  const set = (patch: Partial<Draft>) => setDraft(d => {
    if (!d) return d;
    const next = { ...d, ...patch };
    // Moving check-in or the interval moves the first cleaning along with it.
    if ((patch.start || patch.every) && !patch.firstClean) next.firstClean = shiftDate(next.start, next.every);
    if (next.firstClean > next.end) next.firstClean = next.end;
    return next;
  });

  const save = () => {
    if (!draft || !valid) { toast(s.t('lsBad')); return; }
    saveLongStay(draft, me.id);
    toast(s.t('lsSaved', { room: draft.room }));
    if (room) onClose(); else setDraft(null);
  };
  const remove = async (x: LongStay) => {
    if (!(await ask(s.t('lsDeleteQ', { room: x.room }), s.t('delete'), s.t('cancel'), true))) return;
    deleteLongStay(x.id);
    toast(s.t('lsDeleted'));
    if (room) onClose(); else setDraft(null);
  };

  const Row = ({ x }: { x: LongStay }) => {
    const next = nextCleaning(x, today);
    return (
      <div className="staff-row">
        <div className="nm">
          <b>🔑 {x.room}{x.note ? ` · ${x.note}` : ''}</b>
          <span>{s.t('lsStay', { from: fmt(x.start), to: fmt(x.end), n: x.every })}</span>
          {x.end >= today && <span style={{ display: 'block', fontWeight: 600, color: next === today ? '#B45309' : undefined }}>
            {next === today ? s.t('lsToday') : next ? s.t('lsNext', { d: fmt(next) }) : s.t('lsCheckout', { d: fmt(x.end) })}
          </span>}
        </div>
        <button className="sm-btn" onClick={() => setDraft({ ...x })}>{s.t('lsEdit')}</button>
        <button className="sm-btn danger" onClick={() => remove(x)} aria-label={s.t('delete')}>✕</button>
      </div>
    );
  };

  return (
    <div className="overlay" style={{ zIndex: 300 }} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal wide" role="dialog" aria-label={s.t('longTitle')}>
        <div className="modal-header">
          <div className="modal-title">{room ? `${s.t('lsForRoom')} · ${room}` : s.t('longTitle')}</div>
          <button className="modal-close" onClick={onClose} aria-label={s.t('cancel')}>✕</button>
        </div>
        <div className="modal-body">
          {draft ? (
            <div className="ap-section" style={{ marginBottom: 0 }}>
              <div className="ls-form">
                <label>{s.t('lsRoom')}
                  <input list="ls-rooms" value={draft.room} disabled={!!room} onChange={e => set({ room: e.target.value.toUpperCase().trim() })} />
                  <datalist id="ls-rooms">{ROOMS.map(r => <option key={r.num} value={r.num} />)}</datalist>
                </label>
                <label>{s.t('lsNote')}<input value={draft.note} maxLength={100} onChange={e => set({ note: e.target.value })} /></label>
                <label>{s.t('lsFrom')}<input type="date" value={draft.start} onChange={e => e.target.value && set({ start: e.target.value })} /></label>
                <label>{s.t('lsTo')}<input type="date" value={draft.end} min={shiftDate(draft.start, 1)} onChange={e => e.target.value && set({ end: e.target.value })} /></label>
                <label>{s.t('lsEvery')}<input type="number" inputMode="numeric" min={1} max={30} value={draft.every} onChange={e => set({ every: Math.max(1, Math.min(30, Number(e.target.value) || 1)) })} /></label>
                <label>{s.t('lsFirst')}<input type="date" value={draft.firstClean} min={draft.start} max={draft.end} onChange={e => e.target.value && set({ firstClean: e.target.value })} /></label>
              </div>
              {overlap && <div className="past-banner" style={{ marginTop: 10 }}>{s.t('lsOverlap')}</div>}
              <span className="field-label" style={{ marginTop: 14 }}>{s.t('lsDays', { n: days.length })}</span>
              <div className="ls-days">
                {days.map(k => <span key={k} className={'ls-day' + (k < today ? ' past' : k === today ? ' today' : '')}>🧹 {fmt(k)}</span>)}
                {valid && <span className="ls-day out">🔧 {s.t('lsCheckout', { d: fmt(draft.end) })}</span>}
              </div>
              <div className="modal-footer" style={{ padding: '14px 0 0', borderTop: 0 }}>
                {draft.id && <button className="btn-danger" style={{ marginRight: 'auto' }} onClick={() => remove(draft as LongStay)}>{s.t('delete')}</button>}
                <button className="btn-secondary" onClick={() => (room ? onClose() : setDraft(null))}>{s.t('cancel')}</button>
                <button className="btn-primary" onClick={save} disabled={!valid}>{s.t('lsSave')}</button>
              </div>
            </div>
          ) : (
            <>
              <button className="btn-primary" onClick={() => setDraft(blank())}>{s.t('lsAdd')}</button>
              {current.length ? current.map(x => <Row key={x.id} x={x} />) : <p className="small-note" style={{ textAlign: 'center' }}>{s.t('lsNone')}</p>}
              {past.length > 0 && <>
                <span className="field-label" style={{ marginTop: 8 }}>{s.t('lsPast')}</span>
                {past.map(x => <Row key={x.id} x={x} />)}
              </>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
