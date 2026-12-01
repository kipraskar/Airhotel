import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Send } from 'lucide-react';
import { dateKey, markChatRead, sendChat, staffById, useDB } from '../data/store';
import { Avatar, useApp } from '../ui';

export function useChatUnread() {
  const { me } = useApp();
  const db = useDB();
  const last = db.chatRead[me.id] ?? 0;
  return db.chat.filter(m => m.at > last && m.by !== me.id).length;
}

export default function Chat({ onBack, embedded }: { onBack?: () => void; embedded?: boolean }) {
  const { i, me } = useApp();
  const db = useDB();
  const [text, setText] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const count = db.chat.length;

  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [count]);
  useEffect(() => {
    const last = db.chatRead[me.id] ?? 0;
    if (db.chat.some(m => m.at > last && m.by !== me.id)) markChatRead(me.id);
  }, [count, db.chat, db.chatRead, me.id]);

  let prevDay = '';
  const body = (
    <>
      <main className="page" style={{ paddingBottom: 160 }}>
        <div className="chat">
          {db.chat.map(m => {
            const d = dateKey(new Date(m.at));
            const sep = d !== prevDay ? <div className="day-sep" key={'d' + d}>{i.date(new Date(m.at), { weekday: 'long', day: 'numeric', month: 'long' })}</div> : null;
            prevDay = d;
            const who = staffById(db, m.by);
            const mine = m.by === me.id;
            return [sep,
              <div key={m.id} className={'msg' + (mine ? ' me' : '')}>
                {!mine && <div className="m row" style={{ gap: 6 }}><Avatar s={who} sm />{who?.name}</div>}
                <div className="b">{m.text}</div>
                <div className="m">{i.time(m.at)}</div>
              </div>];
          })}
          <div ref={end} />
        </div>
      </main>
      <div className="composer" style={embedded ? undefined : { bottom: 'env(safe-area-inset-bottom)' }}>
        <form onSubmit={e => { e.preventDefault(); const v = text.trim(); if (!v) return; sendChat(me.id, v); setText(''); }}>
          <input className="input" value={text} onChange={e => setText(e.target.value)} placeholder={i.t('writeMessage')} maxLength={1000} aria-label={i.t('writeMessage')} />
          <button className="btn primary" type="submit" aria-label={i.t('send')} disabled={!text.trim()}><Send size={20} /></button>
        </form>
      </div>
    </>
  );
  if (embedded) return body;
  return (
    <div className="shell">
      <header className="topbar">
        {onBack && <button className="icon-btn" onClick={onBack} aria-label={i.t('back')}><ArrowLeft size={22} /></button>}
        <h1>{i.t('chat')}</h1>
      </header>
      {body}
    </div>
  );
}
