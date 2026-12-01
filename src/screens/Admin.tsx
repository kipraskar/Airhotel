import { useEffect, useMemo, useState } from 'react';
import { LayoutGrid, Bell, BarChart3, Users, MessageCircle, Menu, ChevronLeft, ChevronRight, CheckSquare, X } from 'lucide-react';
import { ensureLoaded, parseKey, roomDay, roomState, setRoomPlan, shiftDate, staffById, todayKey, useDB } from '../data/store';
import { ROOMS, type Room } from '../data/rooms';
import type { RoomState, Task } from '../data/types';
import { RoomTile, useApp, useToast } from '../ui';
import Chat, { useChatUnread } from './Chat';
import SettingsSheet from './Settings';
import AdminRoomSheet from './AdminRoom';
import Events, { useOpenEventCount } from './Events';
import Reports from './Reports';
import StaffScreen from './Staff';

type Tab = 'board' | 'events' | 'reports' | 'staff' | 'chat';

export default function Admin({ onLogout }: { onLogout: () => void }) {
  const { i, me } = useApp();
  const [tab, setTab] = useState<Tab>('board');
  const [menu, setMenu] = useState(false);
  const unread = useChatUnread();
  const openEvents = useOpenEventCount();
  const tabs: { id: Tab; icon: typeof Bell; label: string; badge?: number }[] = [
    { id: 'board', icon: LayoutGrid, label: i.t('board') },
    { id: 'events', icon: Bell, label: i.t('events'), badge: openEvents },
    { id: 'reports', icon: BarChart3, label: i.t('reports') },
    ...(me.role === 'admin' ? [{ id: 'staff' as Tab, icon: Users, label: i.t('staff') }] : []),
    { id: 'chat', icon: MessageCircle, label: i.t('chat'), badge: unread },
  ];

  return (
    <div className="shell">
      <header className="topbar">
        <h1>AIRHOTEL</h1>
        <span className="sub">{tabs.find(t => t.id === tab)?.label}</span>
        <span className="spacer" />
        <button className="icon-btn" onClick={() => setMenu(true)} aria-label={me.name}><Menu size={22} /><span className="small" style={{ fontWeight: 700 }}>{me.name}</span></button>
      </header>

      {tab === 'board' && <Board />}
      {tab === 'events' && <Events />}
      {tab === 'reports' && <Reports />}
      {tab === 'staff' && <StaffScreen />}
      {tab === 'chat' && <Chat embedded />}

      <nav className="bottomnav" aria-label="Main">
        <div className="bottomnav-inner">
          {tabs.map(t => (
            <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
              <t.icon size={22} />{t.label}
              {!!t.badge && <span className="badge">{t.badge}</span>}
            </button>
          ))}
        </div>
      </nav>
      {menu && <SettingsSheet onClose={() => setMenu(false)} onLogout={onLogout} />}
    </div>
  );
}

type SF = 'all' | 'left' | 'cleaning' | 'done' | 'redo';
const IN: Record<SF, RoomState[]> = {
  all: [], left: ['todo', 'dnd'], cleaning: ['cleaning'], done: ['done', 'approved'], redo: ['redo'],
};

function Board() {
  const { i } = useApp();
  const db = useDB();
  const toast = useToast();
  const [date, setDate] = useState(todayKey());
  const [building, setBuilding] = useState<'all' | 'A' | 'B'>('all');
  const [sf, setSf] = useState<SF>('all');
  const [q, setQ] = useState('');
  const [marking, setMarking] = useState(false);
  const [markTask, setMarkTask] = useState<Task>('arrival');
  const [open, setOpen] = useState<Room | null>(null);
  const isToday = date === todayKey();
  useEffect(() => { void ensureLoaded(shiftDate(date, -1)); }, [date]);

  const all = useMemo(() => ROOMS.map(r => ({ r, plan: roomDay(db, date, r.num), ...roomState(db, date, r.num) })), [db, date]);
  const count = (f: SF) => all.filter(x => IN[f].includes(x.state)).length;
  const needed = all.filter(x => x.plan.task !== 'none' || x.last).length;
  const doneN = count('done');
  const shown = all.filter(x =>
    (building === 'all' || x.r.building === building) &&
    (sf === 'all' || IN[sf].includes(x.state)) &&
    (!q || x.r.num.toLowerCase().includes(q.toLowerCase())));

  // Marking mode: tap a room to give it the chosen task; tap again to clear it. Saved at once.
  const mark = (num: string, current: Task) => {
    const task = current === markTask ? 'none' : markTask;
    setRoomPlan(date, [num], { task, guestOut: false });
    navigator.vibrate?.(15);
  };
  const arrivalsLeft = all.filter(x => x.plan.task === 'arrival' && ['todo', 'dnd', 'cleaning', 'redo'].includes(x.state)).length;
  void toast;

  return (
    <main className="page">
      <div className="datebar">
        <button className="btn" onClick={() => setDate(shiftDate(date, -1))} aria-label="-1"><ChevronLeft size={20} /></button>
        <div className="d">{isToday ? i.t('today') + ' · ' : ''}{i.date(parseKey(date))}</div>
        {!isToday && <button className="btn" onClick={() => setDate(todayKey())}>{i.t('today')}</button>}
        {isToday && <button className="btn" onClick={() => setDate(shiftDate(date, 1))}>{i.t('tomorrow')}</button>}
        <button className="btn" onClick={() => setDate(shiftDate(date, 1))} aria-label="+1"><ChevronRight size={20} /></button>
      </div>
      {!isToday && <div className="past-banner">{i.t('pastDay')}</div>}

      <div className="summary" style={{ marginTop: 12 }}>
        {(['left', 'cleaning', 'done', 'redo'] as SF[]).map(f => (
          <button key={f} className="card" style={{ textAlign: 'left', outline: sf === f ? '3px solid var(--focus)' : undefined }}
            onClick={() => setSf(sf === f ? 'all' : f)} aria-pressed={sf === f}>
            <div className="v">{count(f)}</div>
            <div className="l">{i.t(f === 'left' ? 'summary_todo' : `summary_${f as 'cleaning' | 'done' | 'redo'}`)}</div>
          </button>
        ))}
      </div>
      <div className="progress" aria-label={i.t('progress')}><div style={{ width: `${needed ? (doneN / needed) * 100 : 0}%` }} /></div>
      <div className="row small" style={{ marginTop: 4, justifyContent: 'space-between' }}>
        <span className="muted">{i.t('progress')}: {doneN}/{needed}</span>
        {arrivalsLeft > 0 && <span className="pill task-arrival-pill">{i.t('arrivalsLeft', { n: arrivalsLeft })}</span>}
      </div>

      {!marking && (
        <button className="btn primary big" style={{ marginTop: 14 }} onClick={() => { setMarking(true); setSf('all'); }}>
          <CheckSquare size={22} />{i.t('markRooms')}
        </button>
      )}

      <div className="row wrap" style={{ marginTop: 14 }}>
        <input className="input grow" style={{ minWidth: 140, flexBasis: 160 }} value={q} onChange={e => setQ(e.target.value)} placeholder={i.t('search')} aria-label={i.t('search')} />
        <div className="chips">
          {(['all', 'A', 'B'] as const).map(b => (
            <button key={b} className="chip" aria-pressed={building === b} onClick={() => setBuilding(b)}>{b === 'all' ? i.t('allBuildings') : `${i.t('building')} ${b}`}</button>
          ))}
        </div>
      </div>

      {(['A', 'B'] as const).filter(b => building === 'all' || building === b).map(b => (
        [1, 2].map(floor => {
          const list = shown.filter(x => x.r.building === b && x.r.floor === floor);
          if (!list.length) return null;
          return (
            <section key={b + floor}>
              <div className="floor-label">{i.t('building')} {b} · {floor} {i.t('floor')}</div>
              <div className="tiles">
                {list.map(x => (
                  <RoomTile key={x.r.num} room={x.r} plan={x.plan} state={x.state}
                    who={x.last ? staffById(db, x.last.cleanerId)?.name : undefined}
                    marking={marking}
                    onClick={() => marking ? mark(x.r.num, x.plan.task) : setOpen(x.r)} />
                ))}
              </div>
            </section>
          );
        })
      ))}
      {!shown.length && <div className="empty">{i.t('noRooms')}</div>}

      {marking && (
        <div className="selbar">
          <div className="card">
            <div className="small muted">{i.t('markHint')}</div>
            <div className="seg markseg">
              {(['arrival', 'deep', 'stayover', 'none'] as Task[]).map(t => (
                <button key={t} aria-pressed={markTask === t} className={`mk-${t}`} onClick={() => setMarkTask(t)}>
                  {i.t(`task_${t}`)} <span className="small">({all.filter(x => x.plan.task === t).length})</span>
                </button>
              ))}
            </div>
            <button className="btn primary block" onClick={() => setMarking(false)}><X size={18} />{i.t('done')}</button>
          </div>
        </div>
      )}
      {open && <AdminRoomSheet room={open} date={date} onClose={() => setOpen(null)} />}
    </main>
  );
}
