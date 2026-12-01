import { useState } from 'react';
import { Check, RotateCcw, Trash2, X, Plus } from 'lucide-react';
import {
  addManualCleaning, cleaningsFor, deleteCleaning, inspect, roomDay, roomState, setRoomPlan, staffById,
  updateCleaning, useDB,
} from '../data/store';
import type { Room } from '../data/rooms';
import type { Task } from '../data/types';
import { Avatar, Photo, Sheet, StatePill, Toggle, fmtDuration, useApp, useConfirm, useNow } from '../ui';

export default function AdminRoomSheet({ room, date, onClose }: { room: Room; date: string; onClose: () => void }) {
  const { i, me } = useApp();
  const db = useDB();
  const now = useNow();
  const ask = useConfirm();
  const plan = roomDay(db, date, room.num);
  const { state } = roomState(db, date, room.num);
  const list = cleaningsFor(db, date, room.num);
  const events = db.events.filter(e => e.date === date && e.room === room.num);
  const cleaners = db.staff.filter(s => s.role === 'cleaner' && s.active);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [adding, setAdding] = useState(false);
  const [addWho, setAddWho] = useState(cleaners[0]?.id ?? '');
  const [addMin, setAddMin] = useState(25);
  const [roomNote, setRoomNote] = useState(plan.note);
  const set = (p: Parameters<typeof setRoomPlan>[2]) => setRoomPlan(date, [room.num], p);

  return (
    <Sheet onClose={onClose} label={room.num}>
      <div className="sheet-head">
        <div className="grow">
          <h2>{room.num}</h2>
          <div className="row wrap" style={{ marginTop: 6 }}><StatePill state={state} /><span className="muted small">{room.type} · {i.t('building')} {room.building}</span></div>
        </div>
        <button className="btn ghost" onClick={onClose} aria-label={i.t('cancel')}><X size={22} /></button>
      </div>

      <div className="sheet-section">
        <div className="label">{i.t('todayPlan')}</div>
        <div className="seg">
          {(['arrival', 'deep', 'stayover', 'none'] as Task[]).map(t => (
            <button key={t} aria-pressed={plan.task === t} onClick={() => set({ task: t })}>{i.t(`task_${t}`)}</button>
          ))}
        </div>
        <div className="stack" style={{ marginTop: 10 }}>
          {(plan.task === 'arrival' || plan.task === 'deep') && <Toggle on={plan.guestOut} onChange={v => set({ guestOut: v })}>{i.t('guestLeft')}</Toggle>}
          <Toggle on={plan.babyCot} onChange={v => set({ babyCot: v })}>{i.t('babyCot')}</Toggle>
          <Toggle on={plan.pets} onChange={v => set({ pets: v })}>{i.t('pets')}</Toggle>
          <label className="small muted" htmlFor="rnote" style={{ fontWeight: 700 }}>{i.t('roomNote')}</label>
          <input id="rnote" className="input" value={roomNote} onChange={e => setRoomNote(e.target.value)} onBlur={() => roomNote !== plan.note && set({ note: roomNote.trim() })} maxLength={200} />
        </div>
      </div>

      <div className="sheet-section">
        <div className="label">{i.t('cleaningsToday')}</div>
        <div className="stack">
          {!list.length && <div className="muted">{i.t('noCleanings')}</div>}
          {list.map(c => {
            const who = staffById(db, c.cleanerId);
            const dur = (c.finishedAt ?? now) - c.startedAt;
            return (
              <div key={c.id} className="cl-row">
                <Avatar s={who} sm />
                <select className="select" style={{ width: 'auto', minHeight: 40, flex: 1, minWidth: 120 }} value={c.cleanerId}
                  onChange={e => updateCleaning(c.id, { cleanerId: e.target.value })} aria-label={i.t('who')}>
                  {db.staff.filter(s => s.role === 'cleaner').map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <span className="small" style={{ fontVariantNumeric: 'tabular-nums' }}>{i.time(c.startedAt)} · {fmtDuration(dur)}</span>
                <StatePill state={c.status === 'active' ? 'cleaning' : c.status === 'rejected' ? 'redo' : c.status} />
                {c.status !== 'active' && (
                  <div className="row" style={{ width: '100%' }}>
                    {c.status !== 'approved' && <button className="btn grow" onClick={() => inspect(c.id, me.id, true)}><Check size={18} />{i.t('approve')}</button>}
                    {c.status !== 'rejected' && <button className="btn grow" onClick={() => { setRejecting(c.id); setNote(''); }}><RotateCcw size={18} />{i.t('reject')}</button>}
                    <button className="btn" onClick={async () => { if (await ask(`${i.t('delete')}: ${room.num}, ${staffById(db, c.cleanerId)?.name ?? ''}?`, i.t('delete'), i.t('cancel'), true)) deleteCleaning(c.id); }} aria-label={i.t('delete')}><Trash2 size={18} /></button>
                  </div>
                )}
                {c.inspectNote && <div className="small" style={{ width: '100%' }}>↳ {c.inspectNote}</div>}
                {rejecting === c.id && (
                  <form className="row" style={{ width: '100%' }} onSubmit={e => { e.preventDefault(); inspect(c.id, me.id, false, note.trim() || undefined); setRejecting(null); }}>
                    <input autoFocus className="input" value={note} onChange={e => setNote(e.target.value)} placeholder={i.t('rejectNote')} aria-label={i.t('rejectNote')} />
                    <button className="btn danger" type="submit">{i.t('reject')}</button>
                  </form>
                )}
              </div>
            );
          })}
          {!adding ? (
            <button className="btn block ghost" onClick={() => setAdding(true)}><Plus size={18} />{i.t('addCleaning')}</button>
          ) : (
            <div className="cl-row">
              <select className="select" style={{ flex: 1, minWidth: 120 }} value={addWho} onChange={e => setAddWho(e.target.value)} aria-label={i.t('who')}>
                {cleaners.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <input className="input" type="number" min={1} max={240} value={addMin} onChange={e => setAddMin(Number(e.target.value))} style={{ width: 90 }} aria-label={i.t('duration')} />
              <span className="small">{i.t('minutes')}</span>
              <button className="btn primary" onClick={() => { addManualCleaning(date, room.num, addWho, addMin || 1); setAdding(false); }}>{i.t('add')}</button>
            </div>
          )}
        </div>
      </div>

      {events.length > 0 && (
        <div className="sheet-section">
          <div className="label">{i.t('events')}</div>
          <div className="stack">
            {events.map(e => (
              <div key={e.id} className="cl-row">
                <Avatar s={staffById(db, e.by)} sm />
                <div className="grow small"><b>{staffById(db, e.by)?.name}</b> {i.t(`ev_${e.kind}`)} {e.note && `– ${e.note}`}</div>
                <span className="small muted">{i.time(e.at)}</span>
                {e.photo && <Photo path={e.photo} style={{ width: '100%', borderRadius: 10 }} />}
              </div>
            ))}
          </div>
        </div>
      )}
    </Sheet>
  );
}
