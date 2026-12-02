import { useEffect, useMemo, useRef, useState } from 'react';
import {
  STATUS_TASK, setAllRooms, stayFor, stayTask, dateKey, ensureLoaded, markChatRead, markNotifRead, parseKey, roomView, sendChat, setLang, setRoomPlan,
  shiftDate, staffById, todayKey, useDB, type RoomView, type Status,
} from '../data/store';
import { ROOMS, type Room } from '../data/rooms';
import type { Lang, RoomEvent } from '../data/types';
import { Photo } from './photo';
import { LANG_NAMES, esc } from './strings';
import { hms, initials, useC, useHost } from './ctx';
import RoomModal from './RoomModal';
import LongStays from './LongStays';
import Panel from './Panel';

type Tab = 'A' | 'B' | 'all';
const BADGE: Record<Status, string> = { clean: 'badge-clean', pending: 'badge-pending', dirty: 'badge-dirty', occupied: 'badge-occupied', unset: 'badge-unset' };
const ICON: Record<Status, string> = { clean: '✅', pending: '🚗', dirty: '🔧', occupied: '🏠', unset: '❔' };
const NOTIF_KINDS = ['comment', 'photo', 'dnd', 'problem', 'guest_out'];

export default function Main({ onLogout }: { onLogout: () => void }) {
  const { s, me } = useC();
  const { toast, ask } = useHost();
  const db = useDB();
  const boss = me.role !== 'cleaner';
  const today = todayKey();
  const [date, setDate] = useState(today);
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('tab') as Tab) || 'A');
  const [filter, setFilter] = useState<Status | null>(null);
  const [q, setQ] = useState('');
  const [mine, setMine] = useState(false);
  const [open, setOpen] = useState<Room | null>(null);
  const [panel, setPanel] = useState(false);
  const [stays, setStays] = useState(false);
  const [drop, setDrop] = useState<'notif' | 'chat' | 'user' | null>(null);
  const [marking, setMarking] = useState(false);
  const [markAs, setMarkAs] = useState<Status>('pending');
  const [lightbox, setLightbox] = useState<string | null>(null);
  const isToday = date === today;
  useEffect(() => { void ensureLoaded(shiftDate(date, -1)); }, [date]);
  useEffect(() => { sessionStorage.setItem('tab', tab); }, [tab]);

  const views = useMemo(() => new Map(ROOMS.map(r => [r.num, roomView(db, date, r.num)])), [db, date]);
  const counts = (st: Status) => [...views.values()].filter(v => v.status === st).length;

  // notifications
  const lastRead = db.notifRead[me.id] ?? 0;
  const cleanerIds = new Set(db.staff.filter(u => u.role === 'cleaner').map(u => u.id));
  const bossNotifs = boss ? db.events.filter(e => NOTIF_KINDS.includes(e.kind) && cleanerIds.has(e.by) && e.at > Date.now() - 3 * 864e5).sort((a, b) => b.at - a.at) : [];
  const myRejected = !boss ? db.cleanings.filter(c => c.cleanerId === me.id && c.status === 'rejected' && c.date === today && views.get(c.room)?.rejected?.id === c.id) : [];
  const unread = boss ? bossNotifs.filter(e => e.at > lastRead).length : myRejected.length;
  const unreadRooms = new Set(boss ? bossNotifs.filter(e => e.at > lastRead && e.date === date && (e.kind === 'comment' || e.kind === 'photo')).map(e => e.room) : []);
  const chatUnread = db.chat.filter(m => m.at > (db.chatRead[me.id] ?? 0) && m.by !== me.id).length;

  const shown = ROOMS.filter(r => {
    const v = views.get(r.num)!;
    if (tab !== 'all' && r.building !== tab) return false;
    if (filter && v.status !== filter) return false;
    if (q && !r.num.toLowerCase().includes(q.trim().toLowerCase())) return false;
    if (mine) {
      const c = v.active ?? v.done ?? v.rejected;
      if (c?.cleanerId !== me.id) return false;
    }
    return true;
  });

  const tapRoom = (r: Room) => {
    if (marking) {
      const v = views.get(r.num)!;
      const target = v.status === markAs && !v.done ? 'clean' : markAs;
      setRoomPlan(date, [r.num], { task: STATUS_TASK[target], guestOut: false, forceTaskTime: true });
      navigator.vibrate?.(15);
      return;
    }
    if (!boss && !isToday) return;
    setOpen(r);
  };
  const setAll = async (st: Status) => {
    if (!(await ask(s.t('allQ', { s: s.t(st) }), s.t('yes'), s.t('cancel'), st !== 'clean'))) return;
    setAllRooms(date, STATUS_TASK[st]);
    const kept = ROOMS.filter(r => stayFor(db, r.num, date)).map(r => r.num);
    if (kept.length) { toast(s.t('lsSkipped', { rooms: kept.join(', ') })); return; }
    toast(`${ICON[st]} ${s.t(st)}: ${ROOMS.length}`);
  };

  // close dropdowns when tapping elsewhere (and don't let that tap open a room)
  const headRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!drop) return;
    const h = (e: MouseEvent) => {
      if (headRef.current?.contains(e.target as Node)) return;
      e.preventDefault(); e.stopPropagation(); setDrop(null);
    };
    document.addEventListener('click', h, true);
    return () => document.removeEventListener('click', h, true);
  }, [drop]);
  useEffect(() => { if (drop === 'chat') markChatRead(me.id); }, [drop, db.chat.length, me.id]);

  const d = parseKey(date);
  const roleLabel = s.t(`role_${me.role}`);

  return (
    <div>
      <header className="c-head" ref={headRef}>
        <div className="header-top">
          <div className="header-icon" aria-hidden>🏨</div>
          <div>
            <h1>AIRHOTEL</h1>
            <p className="hdate">{s.date(d)}</p>
          </div>
          <div className="header-stats">
            <div className="stat-pill" title={s.t('clean')}><span className="dot" style={{ background: '#74C69D' }} />{counts('clean')}</div>
            <div className="stat-pill" title={s.t('pending')}><span className="dot" style={{ background: '#EF4444' }} />{counts('pending')}</div>
            <div className="stat-pill" title={s.t('dirty')}><span className="dot" style={{ background: '#F4A261' }} />{counts('dirty')}</div>
            <div className="stat-pill" title={s.t('occupied')}><span className="dot" style={{ background: '#FCD34D' }} />{counts('occupied')}</div>
            {counts('unset') > 0 && <div className="stat-pill" title={s.t('unset')}><span className="dot" style={{ background: '#CBD5E1' }} />{counts('unset')}</div>}
            {!boss && <button className={'hbtn' + (mine ? ' on' : '')} onClick={() => setMine(m => !m)} aria-pressed={mine}>🏠<span className="txt">{s.t('mine')}</span></button>}
            <div className="drop-wrap">
              <button className="hbtn" onClick={() => { setDrop(drop === 'notif' ? null : 'notif'); }} aria-label={s.t('notifications')}>
                🔔{unread > 0 && <span className="badge">{unread}</span>}
              </button>
              {drop === 'notif' && (
                <div className="dropdown">
                  <div className="drop-head"><span>{s.t('notifications')}</span>
                    <span>{boss && <button onClick={() => { markNotifRead(me.id); setDrop(null); }}>{s.t('allRead')}</button>}
                      <button className="drop-x" onClick={() => setDrop(null)} aria-label={s.t('cancel')}>✕</button></span></div>
                  <div className="drop-list">
                    {boss ? (bossNotifs.length ? bossNotifs.slice(0, 40).map(e => (
                      <NotifRow key={e.id} e={e} read={e.at <= lastRead} onOpen={() => { setDate(e.date); setOpen(ROOMS.find(r => r.num === e.room) ?? null); setDrop(null); }} onPhoto={setLightbox} />
                    )) : <div className="empty-note">{s.t('noNotifs')}</div>)
                      : (myRejected.length ? myRejected.map(c => (
                        <button key={c.id} className="notif-item rej" onClick={() => { setOpen(ROOMS.find(r => r.num === c.room) ?? null); setDrop(null); }}>
                          <span className="notif-dot" />
                          <span className="notif-text" dangerouslySetInnerHTML={{ __html: '❌ ' + s.t('n_rejected', { room: esc(c.room), text: esc(c.inspectNote ?? '') }) }} />
                        </button>
                      )) : <div className="empty-note">{s.t('noNotifs')}</div>)}
                  </div>
                </div>
              )}
            </div>
            <div className="drop-wrap">
              <button className="hbtn" onClick={() => setDrop(drop === 'chat' ? null : 'chat')} aria-label={s.t('chatTitle')}>
                💬{chatUnread > 0 && drop !== 'chat' && <span className="badge">{chatUnread}</span>}
              </button>
              {drop === 'chat' && <ChatDrop onClose={() => setDrop(null)} />}
            </div>
            <div className="drop-wrap">
              <button className="user-badge" onClick={() => setDrop(drop === 'user' ? null : 'user')} aria-label={me.name}>
                <span className="cu-av" style={{ background: me.color + '30', color: '#fff' }}>{initials(me.name)}</span>
                <span><span className="cu-l">{roleLabel}</span><span className="cu-n">{me.name}</span></span>
              </button>
              {drop === 'user' && (
                <div className="dropdown" style={{ width: 240 }}>
                  <div className="drop-head"><span>{s.t('language')}</span><button className="drop-x" onClick={() => setDrop(null)} aria-label={s.t('cancel')}>✕</button></div>
                  <div style={{ display: 'flex', gap: 6, padding: 12 }}>
                    {(Object.keys(LANG_NAMES) as Lang[]).map(l => (
                      <button key={l} className={'filter-btn' + (me.lang === l ? ' af-clean' : '')} style={{ flex: 1 }} onClick={() => setLang(me.id, l)}>{LANG_NAMES[l]}</button>
                    ))}
                  </div>
                  <div style={{ padding: '0 12px 12px' }}>
                    <button className="btn-danger" style={{ width: '100%' }} onClick={onLogout}>{s.t('logout')}</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {boss && <div className="cal-bar">
        <div className="cal-inner">
          {Array.from({ length: 10 }, (_, k) => shiftDate(today, k - 6)).map(key => {
            const dt = parseKey(key);
            const fut = key > today;
            const dd = db.days[key];
            const dayCl = db.cleanings.filter(c => c.date === key && c.status !== 'active').length;
            const dayPending = dd ? Object.values(dd).filter(x => x.task === 'arrival').length : 0;
            return (
              <button key={key} className={'cal-day' + (key === today ? ' today' : '') + (key === date ? ' active' : '')}
                disabled={fut && !boss} onClick={() => { setDate(key); setFilter(null); setQ(''); }} aria-pressed={key === date}>
                <div className="cal-wd">{s.date(dt, { weekday: 'short' })}</div>
                <div className="cal-num">{dt.getDate()}</div>
                <div className="cal-mo">{s.mon(dt)}</div>
                <div className="cal-dots">
                  {dayCl > 0 && <span className="cal-dot" style={{ background: '#74C69D' }} />}
                  {dayPending > 0 && <span className="cal-dot" style={{ background: '#EF4444' }} />}
                </div>
              </button>
            );
          })}
        </div>
      </div>}
      <div className="tabs-bar">
        <div className="tabs-inner" role="tablist">
          {(['A', 'B', 'all'] as Tab[]).map(x => (
            <button key={x} role="tab" aria-selected={tab === x} className={'tab-btn' + (tab === x ? ' active' : '')} onClick={() => setTab(x)}>
              {x === 'A' ? s.t('corpA') : x === 'B' ? s.t('corpB') : s.t('all')}
            </button>
          ))}
        </div>
      </div>

      <div className="wrapw">
        {boss && !marking && (
          <div className="admin-bar">
            <div className="admin-bar-inner">
              <span className="admin-label">{me.role === 'admin' ? s.t('admin') : s.t('mgmt')}</span>
              <button className="admin-btn mark" onClick={() => { setMarking(true); setFilter(null); }}>{s.t('mark')}</button>
              <button className="admin-btn" onClick={() => setPanel(true)}>{me.role === 'admin' ? s.t('panelAdmin') : s.t('panelMgr')}</button>
              <button className="admin-btn green" onClick={() => setAll('clean')}>{s.t('allClean')}</button>
              <button className="admin-btn red" onClick={() => setAll('dirty')}>{s.t('allDirty')}</button>
              <button className="admin-btn" onClick={() => setStays(true)}>{s.t('longStays')}{db.longStays.some(x => x.end >= today) ? ` (${db.longStays.filter(x => x.end >= today).length})` : ''}</button>
            </div>
          </div>
        )}
        {!isToday && <div className="past-banner">{s.t(date < today ? 'pastDay' : 'futureDay', { d: s.date(d) })}</div>}
        <div className="controls">
          <input className="search-box" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={s.t('search')} aria-label={s.t('search')} />
          {((counts('unset') > 0 || filter === 'unset' ? ['unset'] : []).concat(['clean', 'pending', 'dirty', 'occupied']) as Status[]).map(st => (
            <button key={st} className={'filter-btn' + (filter === st ? ` af-${st}` : '')} aria-pressed={filter === st} onClick={() => setFilter(filter === st ? null : st)}>
              {ICON[st]} {s.t(st)}
            </button>
          ))}
        </div>
      </div>

      <main className="c-main" style={marking ? { paddingBottom: 300 } : undefined}>
        {[1, 2].map(floor => {
          const list = shown.filter(r => r.floor === floor);
          if (!list.length) return null;
          return (
            <section key={floor}>
              <div className="floor-label">{s.t(floor === 1 ? 'floor1' : 'floor2')}</div>
              <div className="rooms-grid">
                {list.map(r => <Tile key={r.num} r={r} v={views.get(r.num)!} unread={unreadRooms.has(r.num)} marking={marking} onClick={() => tapRoom(r)} />)}
              </div>
            </section>
          );
        })}
        {!shown.length && <p className="empty-msg">{s.t('noRooms')}</p>}
        {boss && <DndHistory />}
        <History date={date} />
      </main>

      {marking && (
        <div className="mark-bar">
          <div className="inner">
            <div className="hint">{s.t('markHint')}</div>
            <div className="mark-opts">
              {(['pending', 'dirty', 'occupied', 'clean'] as Status[]).map(st => (
                <button key={st} className={'status-opt' + (markAs === st ? ` sel-${st}` : '')} aria-pressed={markAs === st} onClick={() => setMarkAs(st)}>
                  <span className="s-icon">{ICON[st]}</span><span>{s.t(st)} ({counts(st)})</span>
                </button>
              ))}
            </div>
            <button className="btn-primary" onClick={() => setMarking(false)}>{s.t('finishMarking')}</button>
          </div>
        </div>
      )}

      {open && <RoomModal room={open} date={date} onClose={() => setOpen(null)} />}
      {panel && <Panel date={date} onClose={() => setPanel(false)} />}
      {stays && <LongStays onClose={() => setStays(false)} />}
      {lightbox && <div className="lightbox" onClick={() => setLightbox(null)}><Photo path={lightbox} /></div>}
    </div>
  );
}

function Tile({ r, v, unread, marking, onClick }: { r: Room; v: RoomView; unread: boolean; marking: boolean; onClick: () => void }) {
  const { s, me } = useC();
  const db = useDB();
  const boss = me.role !== 'cleaner';
  const c = v.active ?? v.done ?? v.rejected;
  const cleaner = c ? staffById(db, c.cleanerId) : undefined;
  const rejected = !!v.rejected && (boss || v.rejected.cleanerId === me.id);
  const ready = v.plan.guestOut && (v.status === 'pending' || v.status === 'dirty') && !v.active;
  const stay = stayFor(db, r.num, v.date);
  const longStay = !!stay;
  // 🏠 = this long-stay room is done today: a cleaner finished it, or it was a cleaning day and it's marked Tvarkinga.
  const stayDone = !!stay && v.status === 'clean' && (!!v.done || stayTask(stay, v.date) === 'stayover');
  const cls = ['room-tile', `s-${v.status}`, v.active ? 'cleaning' : '', rejected ? 'rejected' : '', unread ? 'unread' : '', v.dnd && v.status === 'occupied' ? 'dnd' : '', marking ? 'marking-on' : ''].join(' ');
  const label = rejected ? s.t('rejected') : v.active ? s.t('cleaning') : s.t(v.status);
  return (
    <button className={cls} onClick={onClick} aria-label={`${r.num}, ${label}${cleaner ? ', ' + cleaner.name : ''}`}>
      {v.dnd && v.status === 'occupied' && <span className="tile-dnd">🔴 {s.t('dnd')}</span>}
      {longStay && <span className="tile-key" title={stayDone ? s.t('lsCleaned') : s.t('lsBadge')}>{stayDone ? '🔑🏠' : '🔑'}</span>}
      <span className="tile-number">{r.num}</span>
      <span className="tile-icon">{rejected ? '❌' : v.active ? '⏱' : ICON[v.status]}{ready && <span className="ready-dot" title={s.t('guestLeft')} />}</span>
      {r.type && <span className={`tile-type type-${r.type.replace(/[^A-Z]/g, '')}`}>{r.type}</span>}
      <span className={'tile-badge ' + (rejected ? 'badge-rejected' : v.active ? 'badge-cleaning' : BADGE[v.status])}>{label}</span>
      {cleaner && <span className="tile-cleaner" style={{ color: cleaner.color, background: cleaner.color + '18' }}>{cleaner.name}</span>}
      {v.plan.babyCot && <span className="tile-extra">🛏️ {s.t('babyCot')}</span>}
      {v.plan.pets && <span className="tile-extra">🐾 {s.t('pets')}</span>}
      <span className="tile-meta">
        {v.plan.note && <span>{unread ? '🔴' : '💬'}</span>}
        {v.done?.finishedAt && <span>{s.time(v.done.finishedAt)}</span>}
        {boss && v.done?.finishedAt && v.done.finishedAt - v.done.startedAt > 60000 && <span>⏱{Math.round((v.done.finishedAt - v.done.startedAt) / 60000)}′</span>}
      </span>
    </button>
  );
}

function NotifRow({ e, read, onOpen, onPhoto }: { e: RoomEvent; read: boolean; onOpen: () => void; onPhoto: (p: string) => void }) {
  const { s } = useC();
  const db = useDB();
  const name = esc(staffById(db, e.by)?.name ?? '');
  const html = s.t(`n_${e.kind as 'comment'}`, { room: esc(e.room), name, text: esc(e.note ?? '') });
  const icon = e.kind === 'photo' ? '📎' : e.kind === 'dnd' ? '🔴' : e.kind === 'guest_out' ? '🚪' : e.kind === 'problem' ? '⚠️' : '💬';
  const day = dateKey(new Date(e.at)) === todayKey() ? '' : s.date(new Date(e.at), { day: 'numeric', month: 'short' }) + ' ';
  return (
    <div className={'notif-item' + (read ? ' read' : '')}>
      <span className="notif-dot" />
      <button style={{ flex: 1, background: 'none', border: 0, textAlign: 'left', padding: 0 }} onClick={onOpen}>
        <span className="notif-text" dangerouslySetInnerHTML={{ __html: `${icon} ${html}` }} />
      </button>
      {e.photo && <button style={{ border: 0, padding: 0, background: 'none' }} onClick={() => onPhoto(e.photo!)} aria-label="photo"><Photo path={e.photo} /></button>}
      <span className="notif-time">{day}{s.time(e.at)}</span>
    </div>
  );
}

function ChatDrop({ onClose }: { onClose: () => void }) {
  const { s, me } = useC();
  const db = useDB();
  const [text, setText] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [db.chat.length]);
  let prev = '';
  return (
    <div className="dropdown">
      <div className="drop-head"><span>{s.t('chatTitle')}</span><button className="drop-x" onClick={onClose} aria-label={s.t('cancel')}>✕</button></div>
      <div className="chat-list">
        {!db.chat.length && <div className="empty-note">{s.t('noMsgs')}</div>}
        {db.chat.map(m => {
          const k = dateKey(new Date(m.at));
          const sep = k !== prev ? <div className="chat-day" key={'d' + k}>{s.date(new Date(m.at), { day: 'numeric', month: 'long' })}</div> : null;
          prev = k;
          const mineMsg = m.by === me.id;
          return [sep, (
            <div key={m.id} className={'chat-msg' + (mineMsg ? ' mine' : '')}>
              <div className="chat-bubble">{m.text}</div>
              <div className="chat-meta">{mineMsg ? '' : (staffById(db, m.by)?.name ?? '') + ' · '}{s.time(m.at)}</div>
            </div>
          )];
        })}
        <div ref={end} />
      </div>
      <form className="chat-form" onSubmit={e => { e.preventDefault(); const t = text.trim(); if (t) { sendChat(me.id, t); setText(''); } }}>
        <input value={text} onChange={e => setText(e.target.value)} placeholder={s.t('writeMsg')} maxLength={1000} aria-label={s.t('writeMsg')} />
        <button type="submit" aria-label={s.t('send')}>➤</button>
      </form>
    </div>
  );
}

function History({ date }: { date: string }) {
  const { s } = useC();
  const db = useDB();
  const name = (id: string) => staffById(db, id)?.name ?? '';
  type H = { at: number; text: string; color: string };
  const items: H[] = [];
  db.cleanings.filter(c => c.date === date).forEach(c => {
    items.push({ at: c.startedAt, text: s.t('h_start', { room: c.room, name: name(c.cleanerId) }), color: '#3B82F6' });
    if (c.finishedAt) items.push({ at: c.finishedAt, text: s.t('h_done', { room: c.room, name: name(c.cleanerId), t: hms((c.finishedAt - c.startedAt) / 1000) }), color: '#52B788' });
    if (c.status === 'rejected') items.push({ at: (c.finishedAt ?? c.startedAt) + 1, text: s.t('h_rejected', { room: c.room, name: name(c.cleanerId) }), color: '#DC2626' });
  });
  db.events.filter(e => e.date === date).forEach(e => {
    items.push({ at: e.at, text: s.t(`h_${e.kind}`, { room: e.room, name: name(e.by) }), color: e.kind === 'dnd' ? '#DC2626' : '#8B5CF6' });
  });
  items.sort((a, b) => b.at - a.at);
  return (
    <>
      <div className="section-label">{s.t('history')}</div>
      <div className="history-box">
        {items.length ? items.slice(0, 40).map((h, k) => (
          <div className="history-item" key={k}>
            <span className="history-dot" style={{ background: h.color }} />
            <span className="history-text">{h.text}</span>
            <span className="history-time">{s.time(h.at)}</span>
          </div>
        )) : <p className="small-note" style={{ textAlign: 'center', padding: 8 }}>{s.t('noHistory')}</p>}
      </div>
    </>
  );
}

function DndHistory() {
  const { s } = useC();
  const db = useDB();
  const byRoom = new Map<string, string[]>();
  db.events.filter(e => e.kind === 'dnd').forEach(e => { byRoom.set(e.room, [...(byRoom.get(e.room) ?? []), e.date]); });
  if (!byRoom.size) return null;
  return (
    <>
      <div className="section-label">{s.t('dndHistory')}</div>
      <div className="history-box">
        {[...byRoom.entries()].sort().map(([room, dates]) => (
          <div className="history-item" key={room}>
            <span className="history-dot" style={{ background: '#DC2626' }} />
            <span className="history-text">{s.t('dndLine', { room, n: dates.length, dates: [...new Set(dates)].map(x => x.slice(5)).join(', ') })}</span>
          </div>
        ))}
      </div>
    </>
  );
}

