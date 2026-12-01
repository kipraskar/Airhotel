import { useMemo, useState } from 'react';
import { MessageCircle, Menu, CheckCircle2, Play, AlertTriangle, DoorOpen, Ban, RotateCcw, Camera, X } from 'lucide-react';
import {
  activeCleaningOf, addEvent, cleaningsFor, finishCleaning, roomDay, roomState, startCleaning, staffById,
  todayKey, undoCleaning, useDB,
} from '../data/store';
import { ROOMS, type Room } from '../data/rooms';
import type { RoomState } from '../data/types';
import { ExtrasIcons, RoomTile, Sheet, StatePill, compressImage, fmtDuration, useApp, useNow, useToast } from '../ui';
import Chat, { useChatUnread } from './Chat';
import SettingsSheet from './Settings';

type Filter = 'all' | 'A' | 'B';
const ORDER: Record<RoomState, number> = { redo: 0, todo: 1, guest_in: 2, dnd: 3, cleaning: 4, done: 5, approved: 6, none: 7 };
const numeric = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

export default function Cleaner({ onLogout }: { onLogout: () => void }) {
  const { i, me } = useApp();
  const db = useDB();
  const toast = useToast();
  const date = todayKey();
  const [open, setOpen] = useState<Room | null>(null);
  const [problemFor, setProblemFor] = useState<Room | null>(null);
  const [filter, setFilter] = useState<Filter>(() => (sessionStorage.getItem('f') as Filter) || 'all');
  const [showAll, setShowAll] = useState(false);
  const [page, setPage] = useState<'home' | 'chat'>('home');
  const [menu, setMenu] = useState(false);
  const unread = useChatUnread();

  const active = activeCleaningOf(db, me.id);
  const mine = cleaningsFor(db, date).filter(c => c.cleanerId === me.id);
  const redo = mine.filter(c => c.status === 'rejected' && roomState(db, date, c.room).state === 'redo');
  const done = mine.filter(c => c.status === 'done' || c.status === 'approved');

  const rooms = useMemo(() => ROOMS
    .filter(r => filter === 'all' || r.building === filter)
    .map(r => ({ r, ...roomState(db, date, r.num), plan: roomDay(db, date, r.num) }))
    .filter(x => showAll || ['todo', 'dnd'].includes(x.state))
    .sort((a, b) => ORDER[a.state] - ORDER[b.state] || a.r.floor - b.r.floor || numeric(a.r.num, b.r.num)),
  [db, date, filter, showAll]);
  // Rooms with a guest arriving today come first; free ones (guest already left) at the very top.
  const arrivals = rooms.filter(x => x.plan.task === 'arrival' && (x.state === 'todo' || x.state === 'dnd'))
    .sort((a, b) => Number(b.plan.guestOut) - Number(a.plan.guestOut) || numeric(a.r.num, b.r.num));
  const others = rooms.filter(x => !arrivals.includes(x));

  const doStart = async (room: Room) => {
    const res = startCleaning(date, room.num, me.id);
    if (res === 'busy') { toast({ text: i.t('finishCurrentFirst', { room: active?.room ?? '' }) }); return; }
    if (res === 'taken') return;
    setOpen(null);
    navigator.vibrate?.(30);
    toast({ text: i.t('startedRoom', { room: room.num }) });
  };
  const doFinish = (id: string, room: string) => {
    finishCleaning(id);
    setOpen(null);
    navigator.vibrate?.([30, 60, 30]);
    toast({ text: i.t('markedDone', { room }), action: { label: i.t('undo'), run: () => undoCleaning(id, 'unfinish') } });
  };

  if (page === 'chat') return <Chat onBack={() => setPage('home')} />;

  const setF = (f: Filter) => { setFilter(f); sessionStorage.setItem('f', f); };

  return (
    <div className="shell">
      <header className="topbar">
        <div>
          <h1>{i.t('hello')}, {me.name}</h1>
          <div className="sub">{i.date(new Date())}</div>
        </div>
        <span className="spacer" />
        <button className="icon-btn" onClick={() => setPage('chat')} aria-label={i.t('chat')}>
          <MessageCircle size={22} />{unread > 0 && <span className="badge">{unread}</span>}
        </button>
        <button className="icon-btn" onClick={() => setMenu(true)} aria-label={i.t('language')}><Menu size={22} /></button>
      </header>

      <main className="page" style={{ paddingBottom: 100 }}>
        {active && <NowCard id={active.id} room={active.room} startedAt={active.startedAt}
          onFinish={() => doFinish(active.id, active.room)}
          onOpen={() => setOpen(ROOMS.find(r => r.num === active.room) ?? null)} />}

        {redo.length > 0 && (
          <>
            <div className="section-title">{i.t('redoTitle')}<span className="count">{redo.length}</span></div>
            <div className="stack">
              {redo.map(c => (
                <button key={c.id} className="redo-card" onClick={() => setOpen(ROOMS.find(r => r.num === c.room) ?? null)}>
                  <AlertTriangle size={26} color="var(--s-redo-bd)" />
                  <div className="grow">
                    <div className="room">{c.room}</div>
                    {c.inspectNote && <div>{c.inspectNote}</div>}
                  </div>
                  <RotateCcw size={22} />
                </button>
              ))}
            </div>
          </>
        )}

        <div className="section-title">{i.t('freeRooms')}<span className="count">{rooms.length}</span></div>
        <div className="chips" role="group">
          <button className="chip" aria-pressed={filter === 'all'} onClick={() => setF('all')}>{i.t('allBuildings')}</button>
          <button className="chip" aria-pressed={filter === 'A'} onClick={() => setF('A')}>{i.t('building')} A</button>
          <button className="chip" aria-pressed={filter === 'B'} onClick={() => setF('B')}>{i.t('building')} B</button>
          <button className="chip" aria-pressed={showAll} onClick={() => setShowAll(v => !v)}>{i.t('showAll')}</button>
        </div>
        {arrivals.length > 0 && (
          <section>
            <div className="floor-label prio-title">{i.t('arrivalsFirst')} ({arrivals.length})</div>
            <div className="tiles">
              {arrivals.map(x => (
                <RoomTile key={x.r.num} room={x.r} plan={x.plan} state={x.state} onClick={() => setOpen(x.r)} />
              ))}
            </div>
          </section>
        )}
        {arrivals.length > 0 && others.length > 0 && <div className="floor-label" style={{ marginTop: 24 }}>{i.t('otherRooms')}</div>}
        {[1, 2].map(floor => {
          const list = others.filter(x => x.r.floor === floor);
          if (!list.length) return null;
          return (
            <section key={floor}>
              <div className="floor-label">{floor} {i.t('floor')}</div>
              <div className="tiles">
                {list.map(x => (
                  <RoomTile key={x.r.num} room={x.r} plan={x.plan} state={x.state}
                    who={x.last && (x.state === 'cleaning' || showAll) ? staffById(db, x.last.cleanerId)?.name : undefined}
                    onClick={() => setOpen(x.r)} />
                ))}
              </div>
            </section>
          );
        })}
        {!rooms.length && <div className="empty">{i.t('noRooms')}</div>}

        <div className="section-title">{i.t('myDone')}<span className="count">{done.length}</span></div>
        {done.length ? (
          <div className="done-list">
            {done.map(c => (
              <button key={c.id} className="done-chip" onClick={() => setOpen(ROOMS.find(r => r.num === c.room) ?? null)}>
                <CheckCircle2 size={16} color="#16A34A" />{c.room}
                <span className="muted small">{c.finishedAt ? Math.round((c.finishedAt - c.startedAt) / 60000) + ' ' + i.t('minutes') : ''}</span>
              </button>
            ))}
          </div>
        ) : <div className="muted small" style={{ padding: '0 2px' }}>{i.t('noneYet')}</div>}

      </main>

      {open && <CleanerRoomSheet room={open} onClose={() => setOpen(null)} onStart={doStart} onFinish={doFinish}
        onProblem={() => { setProblemFor(open); setOpen(null); }} />}
      {problemFor && <ProblemSheet room={problemFor} onClose={() => setProblemFor(null)} />}
      {menu && <SettingsSheet onClose={() => setMenu(false)} onLogout={onLogout} />}
    </div>
  );
}

function NowCard({ room, startedAt, onFinish, onOpen }: { id: string; room: string; startedAt: number; onFinish: () => void; onOpen: () => void }) {
  const { i } = useApp();
  const now = useNow();
  return (
    <div className="now-card" role="region" aria-label={i.t('nowCleaning')}>
      <div className="muted small" style={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: .5 }}>{i.t('nowCleaning')}</div>
      <div className="top">
        <button onClick={onOpen} style={{ background: 'none', border: 0, padding: 0 }} className="room">{room}</button>
        <span className="timer" aria-live="off">{fmtDuration(now - startedAt)}</span>
      </div>
      <button className="btn primary big" style={{ marginTop: 12 }} onClick={onFinish}>
        <CheckCircle2 size={24} />{i.t('finish')}
      </button>
    </div>
  );
}

function CleanerRoomSheet({ room, onClose, onStart, onFinish, onProblem }: {
  room: Room; onClose: () => void; onStart: (r: Room) => void; onFinish: (id: string, room: string) => void; onProblem: () => void;
}) {
  const { i, me } = useApp();
  const db = useDB();
  const toast = useToast();
  const date = todayKey();
  const plan = roomDay(db, date, room.num);
  const { state, last } = roomState(db, date, room.num);
  const mineActive = last?.status === 'active' && last.cleanerId === me.id ? last : undefined;
  const otherActive = last?.status === 'active' && last.cleanerId !== me.id ? last : undefined;
  const myActive = activeCleaningOf(db, me.id);

  return (
    <Sheet onClose={onClose} label={room.num}>
      <div className="sheet-head">
        <div className="grow">
          <h2>{room.num}</h2>
          <div className="row wrap" style={{ marginTop: 6 }}>
            <StatePill state={state} />
            <span className="pill st-none" style={{ color: 'var(--text)' }}>{i.t(`task_${plan.task}`)}</span>
            <span className="muted small">{room.type}</span>
          </div>
        </div>
        <button className="btn ghost" onClick={onClose} aria-label={i.t('cancel')}><X size={22} /></button>
      </div>

      {(plan.babyCot || plan.pets || plan.note || room.type.includes('VIP')) && (
        <div className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div className="row"><ExtrasIcons plan={plan} room={room} size={18} />
            <span className="small" style={{ fontWeight: 600 }}>
              {[plan.babyCot && i.t('babyCot'), plan.pets && i.t('pets'), room.type.includes('VIP') && 'VIP'].filter(Boolean).join(' · ')}
            </span>
          </div>
          {plan.note && <div>{plan.note}</div>}
        </div>
      )}
      {state === 'redo' && last?.inspectNote && (
        <div className="card" style={{ padding: 12, background: 'var(--s-redo-bg)', borderColor: 'var(--s-redo-bd)', marginTop: 10 }}>
          <b>{i.t('redoNote')}:</b> {last.inspectNote}
        </div>
      )}

      <div className="stack" style={{ marginTop: 16 }}>
        {mineActive ? (
          <>
            <button className="btn primary big" onClick={() => onFinish(mineActive.id, room.num)}><CheckCircle2 size={24} />{i.t('finish')}</button>
            <button className="btn block" onClick={() => { undoCleaning(mineActive.id, 'cancel'); onClose(); }}>{i.t('cancelStart')}</button>
          </>
        ) : otherActive ? (
          <div className="card" style={{ padding: 14, fontWeight: 700 }}>{i.t('takenBy', { name: staffById(db, otherActive.cleanerId)?.name ?? '' })}</div>
        ) : (
          <button className="btn primary big" disabled={!!myActive} onClick={() => onStart(room)}>
            {state === 'done' || state === 'approved' ? <><RotateCcw size={22} />{i.t('cleanAgain')}</> : <><Play size={22} />{i.t('start')}</>}
          </button>
        )}
        {myActive && !mineActive && <div className="muted small" style={{ textAlign: 'center' }}>{i.t('finishCurrentFirst', { room: myActive.room })}</div>}

        {(plan.task === 'arrival' || plan.task === 'deep') && !plan.guestOut && state === 'todo' && (
          <button className="btn block" onClick={() => { addEvent(date, room.num, me.id, 'guest_out'); toast({ text: i.t('sent') }); onClose(); }}>
            <DoorOpen size={20} />{i.t('guestLeft')}
          </button>
        )}
        {(plan.task === 'stayover' || plan.task === 'deep') && state !== 'done' && state !== 'approved' && !mineActive && (
          <button className="btn block" onClick={() => { addEvent(date, room.num, me.id, 'dnd'); toast({ text: i.t('sent') }); onClose(); }}>
            <Ban size={20} />{i.t('guestRefused')}
          </button>
        )}
        <button className="btn block" onClick={onProblem}><AlertTriangle size={20} />{i.t('problem')}</button>
      </div>
    </Sheet>
  );
}

export function ProblemSheet({ room, onClose }: { room: Room; onClose: () => void }) {
  const { i, me } = useApp();
  const toast = useToast();
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<string>();
  const [busy, setBusy] = useState(false);
  return (
    <Sheet onClose={onClose} label={i.t('problem')}>
      <div className="sheet-head"><h2 className="grow">{room.num}</h2>
        <button className="btn ghost" onClick={onClose} aria-label={i.t('cancel')}><X size={22} /></button></div>
      <div className="stack">
        <label className="small muted" htmlFor="pnote" style={{ fontWeight: 700 }}>{i.t('problem')}</label>
        <textarea id="pnote" className="textarea" value={note} onChange={e => setNote(e.target.value)} placeholder={i.t('problemPlaceholder')} maxLength={500} />
        {photo ? (
          <div style={{ position: 'relative' }}>
            <img src={photo} alt="" style={{ width: '100%', maxHeight: 260, objectFit: 'cover', borderRadius: 12 }} />
            <button className="btn" style={{ position: 'absolute', top: 8, right: 8 }} onClick={() => setPhoto(undefined)} aria-label={i.t('delete')}><X size={18} /></button>
          </div>
        ) : (
          <label className="btn block" style={{ cursor: 'pointer' }}>
            <Camera size={20} />{i.t('addPhoto')}
            <input type="file" accept="image/*" capture="environment" hidden onChange={async e => {
              const f = e.target.files?.[0]; if (!f) return;
              setBusy(true); try { setPhoto(await compressImage(f)); } finally { setBusy(false); }
            }} />
          </label>
        )}
        <button className="btn primary big" disabled={busy || (!note.trim() && !photo)} onClick={() => {
          addEvent(todayKey(), room.num, me.id, 'problem', note.trim(), photo);
          toast({ text: i.t('sent') }); onClose();
        }}>{i.t('send')}</button>
      </div>
    </Sheet>
  );
}
