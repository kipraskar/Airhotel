import { useState } from 'react';
import { Ban, AlertTriangle, DoorOpen, Check } from 'lucide-react';
import { dateKey, parseKey, resolveEvent, shiftDate, staffById, todayKey, useDB } from '../data/store';
import type { RoomEvent } from '../data/types';
import { Avatar, Photo, photoUrlNow, useApp } from '../ui';

const ICON = { dnd: Ban, problem: AlertTriangle, guest_out: DoorOpen };

export function useOpenEventCount() {
  const db = useDB();
  const today = todayKey();
  return db.events.filter(e => e.kind === 'problem' ? !e.resolved : e.kind === 'dnd' && e.date === today).length;
}

export default function Events() {
  const { i } = useApp();
  const db = useDB();
  const [big, setBig] = useState<string | null>(null);
  const since = shiftDate(todayKey(), -14);
  const list = db.events.filter(e => e.date >= since).sort((a, b) => b.at - a.at);
  const open = list.filter(e => e.kind === 'problem' && !e.resolved);
  const rest = list.filter(e => !(e.kind === 'problem' && !e.resolved));

  const Row = ({ e }: { e: RoomEvent }) => {
    const Icon = ICON[e.kind];
    const who = staffById(db, e.by);
    const day = dateKey(new Date(e.at)) === todayKey() ? i.t('today') : i.date(parseKey(e.date), { day: 'numeric', month: 'short' });
    return (
      <div className="event">
        <Icon size={22} color={e.kind === 'guest_out' ? 'var(--muted)' : 'var(--s-redo-bd)'} style={{ flexShrink: 0, marginTop: 2 }} />
        <div className="grow">
          <div><b>{e.room}</b> · {i.t(`ev_${e.kind}`)}</div>
          {e.note && <div style={{ marginTop: 2 }}>{e.note}</div>}
          <div className="row small muted" style={{ marginTop: 4 }}><Avatar s={who} sm />{who?.name} · {day} {i.time(e.at)}</div>
          {e.kind === 'problem' && !e.resolved && (
            <button className="btn" style={{ marginTop: 8 }} onClick={() => resolveEvent(e.id)}><Check size={18} />{i.t('markResolved')}</button>
          )}
          {e.resolved && <div className="small" style={{ color: 'var(--s-done-fg)', fontWeight: 700, marginTop: 4 }}>✓ {i.t('resolved')}</div>}
        </div>
        {e.photo && <button onClick={async () => setBig(await photoUrlNow(e.photo!))} style={{ border: 0, padding: 0, background: 'none' }} aria-label="Photo"><Photo path={e.photo} /></button>}
      </div>
    );
  };

  return (
    <main className="page">
      {open.length > 0 && <>
        <div className="section-title" style={{ marginTop: 4 }}>{i.t('problem')}<span className="count">{open.length}</span></div>
        <div className="card">{open.map(e => <Row key={e.id} e={e} />)}</div>
      </>}
      <div className="section-title">{i.t('events')}</div>
      <div className="card">
        {rest.length ? rest.map(e => <Row key={e.id} e={e} />) : <div className="empty">{i.t('noEvents')}</div>}
      </div>
      {big && (
        <div className="scrim" style={{ alignItems: 'center' }} onClick={() => setBig(null)}>
          <img src={big} alt="" style={{ maxWidth: '94vw', maxHeight: '86dvh', borderRadius: 14 }} />
        </div>
      )}
    </main>
  );
}
