import { useMemo, useState } from 'react';
import {
  STATUS_TASK, nextCleaning, parseKey, stayFor, activeCleaningOf, addEvent, addManualCleaning, cleaningsFor, clearDnd, deleteCleaning, finishCleaning,
  inspect, removeEvent, roomView, saveRoomInfo, setRoomPlan, staffById, startCleaning, todayKey, undoCleaning,
  updateCleaning, useDB, type Status,
} from '../data/store';
import type { Room } from '../data/rooms';
import { Photo, compressImage } from './photo';
import { Av, hms, useC, useHost, useModal, useNow } from './ctx';
import LongStays from './LongStays';

type Sel = Status | 'rejected';
const ICON: Record<Sel, string> = { clean: '✅', pending: '🚗', dirty: '🔧', occupied: '🏠', unset: '❔', rejected: '❌' };

export default function RoomModal({ room, date, onClose }: { room: Room; date: string; onClose: () => void }) {
  const { s, me } = useC();
  const { toast, ask } = useHost();
  const db = useDB();
  const now = useNow();
  useModal(onClose);
  const boss = me.role !== 'cleaner';
  const v = roomView(db, date, room.num);
  const plan = v.plan;
  const myActive = activeCleaningOf(db, me.id);
  const cleaners = db.staff.filter(u => u.role === 'cleaner' && u.active);
  const photos = db.events.filter(e => e.date === date && e.room === room.num && e.photo);
  const today = cleaningsFor(db, date, room.num);

  const startSel: Sel = v.rejected ? 'rejected' : v.status;
  const [sel, setSel] = useState<Sel>(startSel);
  const [who, setWho] = useState<string | null>((v.done ?? v.active ?? v.rejected)?.cleanerId ?? null);
  const [note, setNote] = useState(plan.note);
  const [babyCot, setBabyCot] = useState(plan.babyCot);
  const [pets, setPets] = useState(plan.pets);
  const [newPhotos, setNewPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [staysOpen, setStaysOpen] = useState(false);
  const stay = stayFor(db, room.num, date) ?? db.longStays.find(x => x.room === room.num && x.start > date);
  const fmtD = (k: string) => s.date(parseKey(k), { day: 'numeric', month: 'long' }).toLowerCase();

  const lastMine = useMemo(() => [...today].reverse().find(c => c.cleanerId === me.id && c.status !== 'active'), [today, me.id]);

  // ---------- cleaner actions (saved immediately) ----------
  const doStart = () => {
    const r = startCleaning(date, room.num, me.id);
    if (r === 'busy') { toast(s.t('finishFirst', { room: myActive?.room ?? '' })); return; }
    if (r === 'taken') return;
    navigator.vibrate?.(30);
    toast(s.t('started', { room: room.num }));
  };
  const doFinish = (id: string) => {
    finishCleaning(id);
    navigator.vibrate?.([30, 60, 30]);
    toast({ text: s.t('markedDone', { room: room.num }), action: { label: s.t('undo'), run: () => undoCleaning(id, 'unfinish') } });
  };
  const toggleDnd = () => {
    if (v.dnd) { clearDnd(date, room.num); return; }
    // Guest said no after she had already pressed Pradėti: drop that start, the room wasn't cleaned.
    if (v.active && v.active.cleanerId === me.id) undoCleaning(v.active.id, 'cancel');
    addEvent(date, room.num, me.id, 'dnd');
    toast(s.t('dndBtn'));
  };
  const toggleGuestLeft = () => {
    if (boss) setRoomPlan(date, [room.num], { guestOut: !plan.guestOut });
    else if (!plan.guestOut) addEvent(date, room.num, me.id, 'guest_out');
  };

  // ---------- save (comment, extras, photos; status for admins) ----------
  const save = async () => {
    setBusy(true);
    try {
      if (boss) {
        const current = v.done ?? v.active;
        if (sel === 'rejected') {
          const target = v.done ?? v.rejected;
          if (target) {
            if (who && who !== target.cleanerId) updateCleaning(target.id, { cleanerId: who });
            inspect(target.id, me.id, false, note.trim() || s.t('badly'));
          }
        } else if (sel === 'clean') {
          if (v.active) { finishCleaning(v.active.id); if (who && who !== v.active.cleanerId) updateCleaning(v.active.id, { cleanerId: who }); }
          else if (v.done) { if (who && who !== v.done.cleanerId) updateCleaning(v.done.id, { cleanerId: who }); }
          else if (v.rejected && who) { inspect(v.rejected.id, me.id, true); if (who !== v.rejected.cleanerId) updateCleaning(v.rejected.id, { cleanerId: who }); }
          else if (who) addManualCleaning(date, room.num, who, 0);
          else setRoomPlan(date, [room.num], { task: 'none', forceTaskTime: true });
        } else {
          const task = STATUS_TASK[sel];
          if (task !== plan.task || v.status === 'clean' || v.rejected) setRoomPlan(date, [room.num], { task, forceTaskTime: true });
          else if (current && who && who !== current.cleanerId) updateCleaning(current.id, { cleanerId: who });
        }
      }
      if (note.trim() !== plan.note || babyCot !== plan.babyCot || pets !== plan.pets) {
        saveRoomInfo(date, room.num, me.id, { note: sel === 'rejected' ? plan.note : note.trim(), babyCot, pets });
      }
      for (const p of newPhotos) addEvent(date, room.num, me.id, 'photo', undefined, p);
      toast(s.t('saved', { room: room.num }));
      onClose();
    } finally { setBusy(false); }
  };

  const addFiles = async (files: FileList | null) => {
    if (!files) return;
    for (const f of Array.from(files)) {
      if (!f.type.startsWith('image/')) continue;
      const data = await compressImage(f);
      setNewPhotos(p => [...p, data]);
    }
  };

  const isToday = date === todayKey();
  const otherActive = v.active && v.active.cleanerId !== me.id ? v.active : undefined;
  const nowWho = (v.active ?? v.done ?? v.rejected)?.cleanerId; // for cleaners: who is on this room right now
  // A guest is in the room: a stay-over, or a long-stay guest (whatever the room is marked today).
  const hasGuest = v.task === 'stayover' || !!stayFor(db, room.num, date);
  const mineNow = v.active && v.active.cleanerId === me.id ? v.active : undefined;

  return (
    <div className="overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-label={s.t('room', { room: room.num })}>
        <div className="modal-header">
          <div>
            <div className="modal-title">{s.t('room', { room: room.num })}</div>
            <div className="modal-subtitle">{s.t('corpFloor', { b: room.building, f: room.floor })} · {room.type}</div>
          </div>
          <button className="modal-close" onClick={onClose} aria-label={s.t('cancel')}>✕</button>
        </div>
        <div className="modal-body">
          {stay && (() => {
            const next = nextCleaning(stay, date);
            return (
              <div className="ls-info">
                <b>🔑 {s.t('lsBadge')}</b>
                <span>{s.t('lsStay', { from: fmtD(stay.start), to: fmtD(stay.end), n: stay.every })}{stay.note ? ` · ${stay.note}` : ''}</span>
                <span style={{ fontWeight: 700 }}>{next === date ? s.t('lsToday') : next ? s.t('lsNext', { d: fmtD(next) }) : s.t('lsCheckout', { d: fmtD(stay.end) })}</span>
                {boss && <button className="sm-btn" style={{ marginLeft: 'auto' }} onClick={() => setStaysOpen(true)}>{s.t('lsEdit')}</button>}
              </div>
            );
          })()}
          {boss && !stay && <button className="sm-btn" style={{ alignSelf: 'flex-start' }} onClick={() => setStaysOpen(true)}>{s.t('lsForRoom')}</button>}
          {!boss && isToday && (
            <div>
              <span className="field-label">{s.t('time')}</span>
              <div className="timer-box">
                {mineNow ? (
                  <>
                    <div className="timer-display running">{hms((now - mineNow.startedAt) / 1000)}</div>
                    <div className="timer-btns">
                      <button className="tbtn finish" onClick={() => doFinish(mineNow.id)}>{s.t('finish')}</button>
                    </div>
                    <button className="btn-secondary" onClick={() => undoCleaning(mineNow.id, 'cancel')}>{s.t('cancelStart')}</button>
                  </>
                ) : otherActive ? (
                  <div className="timer-note">{s.t('busyOther', { name: staffById(db, otherActive.cleanerId)?.name ?? '' })}</div>
                ) : lastMine && v.status === 'clean' ? (
                  <>
                    <div className="timer-display done">{hms(((lastMine.finishedAt ?? lastMine.startedAt) - lastMine.startedAt) / 1000)}</div>
                    <div className="timer-result">{s.t('cleanedIn', { t: hms(((lastMine.finishedAt ?? lastMine.startedAt) - lastMine.startedAt) / 1000) })}</div>
                    <div className="timer-btns"><button className="tbtn light" style={{ flex: 1 }} disabled={!!myActive} onClick={doStart}>{s.t('again')}</button></div>
                  </>
                ) : (
                  <>
                    <div className="timer-display">00:00:00</div>
                    <div className="timer-btns"><button className="tbtn start" disabled={!!myActive} onClick={doStart}>{s.t('start')}</button></div>
                    {myActive && <div className="timer-note">{s.t('finishFirst', { room: myActive.room })}</div>}
                  </>
                )}
              </div>
              {hasGuest && v.status !== 'clean' && (
                <button className={'dnd-btn' + (v.dnd ? ' on' : '')} style={{ marginTop: 10 }} onClick={toggleDnd}>{v.dnd ? s.t('dndOn') : s.t('dndBtn')}</button>
              )}
              {(v.status === 'pending' || v.status === 'dirty') && !v.active && (
                <button className="ready-row" onClick={toggleGuestLeft} disabled={plan.guestOut}>
                  <span className={'ready-circle' + (plan.guestOut ? ' on' : '')} />{s.t('guestLeft')}
                </button>
              )}
            </div>
          )}

          {boss && (
            <div>
              <span className="field-label">{s.t('status')}</span>
              <div className="status-row">
                {(['clean', 'pending', 'dirty', 'occupied', 'rejected'] as Sel[]).map(x => (
                  (x !== 'rejected' || v.done || v.rejected) && (
                    <button key={x} className={'status-opt' + (sel === x ? ` sel-${x}` : '')} aria-pressed={sel === x} onClick={() => setSel(x)}>
                      <span className="s-icon">{ICON[x]}</span><span>{s.t(x)}</span>
                    </button>
                  )
                ))}
              </div>
              {(sel === 'pending' || sel === 'dirty') && (
                <button className="ready-row" onClick={toggleGuestLeft}>
                  <span className={'ready-circle' + (plan.guestOut ? ' on' : '')} />{s.t('guestLeft')}
                </button>
              )}
              {hasGuest && v.status !== 'clean' && (
                <button className={'dnd-btn' + (v.dnd ? ' on' : '')} style={{ marginTop: 10 }} onClick={toggleDnd}>{v.dnd ? s.t('dndOn') : s.t('dndBtn')}</button>
              )}
              {v.active && <div className="small-note" style={{ marginTop: 6 }}>⏱ {s.t('cleaning')}: {staffById(db, v.active.cleanerId)?.name} · {hms((now - v.active.startedAt) / 1000)}</div>}
            </div>
          )}

          <div>
            <span className="field-label">{s.t('who')}</span>
            <div className="cleaner-row">
              {boss ? (
                <>
                  <button className={'cleaner-opt none' + (!who ? ' sel' : '')} onClick={() => setWho(null)}>{s.t('unassigned')}</button>
                  {cleaners.map(u => (
                    <button key={u.id} className={'cleaner-opt' + (who === u.id ? ' sel' : '')} onClick={() => setWho(u.id)}>
                      <Av s={u} />{u.name}
                    </button>
                  ))}
                </>
              ) : (
                <span className={'cleaner-opt' + (nowWho ? ' sel' : ' none')}>{nowWho ? <><Av s={staffById(db, nowWho)} />{staffById(db, nowWho)?.name}</> : s.t('unassigned')}</span>
              )}
            </div>
          </div>

          {boss && today.length > 0 && (
            <div>
              <span className="field-label">{s.t('cleaningsToday')}</span>
              {today.map(c => (
                <div key={c.id} className="history-item">
                  <span className="history-dot" style={{ background: c.status === 'rejected' ? '#DC2626' : c.status === 'active' ? '#3B82F6' : '#52B788' }} />
                  <span className="history-text">{staffById(db, c.cleanerId)?.name} · {s.time(c.startedAt)}{c.finishedAt ? `–${s.time(c.finishedAt)} (${hms((c.finishedAt - c.startedAt) / 1000)})` : ''}{c.status === 'rejected' ? ` · ❌ ${c.inspectNote ?? ''}` : ''}</span>
                  <button className="sm-btn danger" onClick={async () => { if (await ask(s.t('deleteQ'), s.t('delete'), s.t('cancel'), true)) deleteCleaning(c.id); }} aria-label={s.t('delete')}>✕</button>
                </div>
              ))}
            </div>
          )}

          <div>
            <label className="field-label" htmlFor="room-comment">{s.t('comment')}</label>
            <textarea id="room-comment" className="comment-box" value={note} maxLength={500} onChange={e => setNote(e.target.value)}
              placeholder={boss && sel === 'rejected' ? s.t('rejectPh') : s.t('commentPh')} />
          </div>

          <div>
            <span className="field-label">{s.t('extras')}</span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className={'extra-toggle' + (babyCot ? ' active' : '')} aria-pressed={babyCot} onClick={() => setBabyCot(b => !b)}>🛏️ {s.t('babyCot')}{babyCot ? ' ✓' : ''}</button>
              <button className={'extra-toggle' + (pets ? ' active' : '')} aria-pressed={pets} onClick={() => setPets(b => !b)}>🐾 {s.t('pets')}{pets ? ' ✓' : ''}</button>
            </div>
          </div>

          <div>
            <span className="field-label">{s.t('files')}</span>
            <div className="file-btns">
              <label className="file-btn"><span>📷</span><span>{s.t('takePhoto')}</span>
                <input type="file" accept="image/*" capture="environment" multiple hidden onChange={e => { void addFiles(e.target.files); e.target.value = ''; }} /></label>
              <label className="file-btn"><span>🖼️</span><span>{s.t('gallery')}</span>
                <input type="file" accept="image/*" multiple hidden onChange={e => { void addFiles(e.target.files); e.target.value = ''; }} /></label>
            </div>
            {(photos.length > 0 || newPhotos.length > 0) && (
              <div className="photo-grid">
                {photos.map(e => (
                  <div className="ph" key={e.id}>
                    <Photo path={e.photo!} />
                    {boss && <button className="rm" onClick={() => removeEvent(e.id)} aria-label={s.t('delete')}>×</button>}
                  </div>
                ))}
                {newPhotos.map((p, i) => (
                  <div className="ph" key={'n' + i}>
                    <img src={p} alt="" />
                    <button className="rm" onClick={() => setNewPhotos(x => x.filter((_, j) => j !== i))} aria-label={s.t('delete')}>×</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>{s.t('cancel')}</button>
          <button className="btn-primary" onClick={save} disabled={busy}>{s.t('save')}</button>
        </div>
      </div>
      {staysOpen && <LongStays room={room.num} onClose={() => setStaysOpen(false)} />}
    </div>
  );
}
