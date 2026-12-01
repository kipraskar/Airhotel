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
  all: [], left: ['todo', 'guest_in', 'dnd'], cleaning: ['cleaning'], done: ['done', 'approved'], redo: ['redo'],
};

function Board() {
  const { i } = useApp();
  const db = useDB();
  const toast = useToast();
  const [date, setDate] = useState(todayKey());
  const [building, setBuilding] = useState<'all' | 'A' | 'B'>('all');
  const [sf, setSf] = useState<SF>('all');
  const [q, setQ] = useState('');
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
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

  const toggleSel = (num: string) => setSel(s => { const n = new Set(s); if (n.has(num)) n.delete(num); else n.add(num); return n; });
  const applyTask = (task: Task) => {
    setRoomPlan(date, [...sel], { task, ...(task !== 'checkout' ? { guestOut: false } : {}) });
    toast({ text: `${sel.size} → ${i.t(`task_${task}`)}` });
    setSel(new Set()); setSelecting(false);
  };

  return (
    <main className="page">
      <div className="datebar">
        <button className="btn" onClick={() => setDate(shiftDate(date, -1))} aria-label="-1"><ChevronLeft size={20} /></button>
        <div className="d">{isToday ? i.t('today') + ' · ' : ''}{i.date(parseKey(date))}</div>
        {!isToday && <button className="btn" onClick={() => setDate(todayKey())}>{i.t('today')}</button>}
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
      <div className="muted small" style={{ marginTop: 4 }}>{i.t('progress')}: {doneN}/{needed}</div>

      <div className="row wrap" style={{ marginTop: 14 }}>
        <input className="input grow" style={{ minWidth: 140, flexBasis: 160 }} value={q} onChange={e => setQ(e.target.value)} placeholder={i.t('search')} aria-label={i.t('search')} />
        <div className="chips">
          {(['all', 'A', 'B'] as const).map(b => (
            <button key={b} className="chip" aria-pressed={building === b} onClick={() => setBuilding(b)}>{b === 'all' ? i.t('allBuildings') : `${i.t('building')} ${b}`}</button>
          ))}
          <button className="chip" aria-pressed={selecting} onClick={() => { setSelecting(v => !v); setSel(new Set()); }}><CheckSquare size={16} />{i.t('select')}</button>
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
                    selecting={selecting} selected={sel.has(x.r.num)}
                    onClick={() => selecting ? toggleSel(x.r.num) : setOpen(x.r)} />
                ))}
              </div>
            </section>
          );
        })
      ))}
      {!shown.length && <div className="empty">{i.t('noRooms')}</div>}

      {selecting && (
        <div className="selbar">
          <div className="card">
            <div className="row">
              <b className="grow">{i.t('selected', { n: sel.size })}</b>
              <button className="btn ghost" onClick={() => { setSelecting(false); setSel(new Set()); }} aria-label={i.t('cancel')}><X size={20} /></button>
            </div>
            <div className="seg" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
              {(['checkout', 'stayover', 'deep', 'none'] as Task[]).map(t => (
                <button key={t} disabled={!sel.size} onClick={() => applyTask(t)} style={{ fontSize: 13 }}>{i.t(`task_${t}`)}</button>
              ))}
            </div>
          </div>
        </div>
      )}
      {open && <AdminRoomSheet room={open} date={date} onClose={() => setOpen(null)} />}
    </main>
  );
}
