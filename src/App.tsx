import { useEffect, useMemo, useState } from 'react';
import { logout, onSyncError, restoreSession, staffById, useDB } from './data/store';
import { strings } from './classic/strings';
import { C, Host, useHost } from './classic/ctx';
import Login from './classic/Login';
import Main from './classic/Main';

function SyncErrors({ msg }: { msg: string }) {
  const { toast } = useHost();
  useEffect(() => onSyncError(() => toast(msg)), [toast, msg]);
  return null;
}

export default function App() {
  const db = useDB();
  const [booting, setBooting] = useState(true);
  const [sessionId, setSessionId] = useState<string | null>(null);
  useEffect(() => { restoreSession().then(id => { setSessionId(id); setBooting(false); }); }, []);
  const me = staffById(db, sessionId ?? undefined);
  const ctx = useMemo(() => (me ? { s: strings(me.lang), me } : null), [me]);
  const out = () => { logout(); setSessionId(null); };

  if (booting) {
    const s = strings('lt');
    return (
      <div className="c-loading" aria-busy="true">
        <div className="logo" aria-hidden>🏨</div><div className="name">AIRHOTEL</div>
        <div className="sub">{s.t('connecting')}</div><div className="c-spin" />
      </div>
    );
  }
  if (!me || !me.active || !ctx) return <Host><Login onIn={setSessionId} /></Host>;
  return (
    <C.Provider value={ctx}>
      <Host>
        <SyncErrors msg={ctx.s.t('syncError')} />
        <div lang={me.lang}><Main onLogout={out} /></div>
      </Host>
    </C.Provider>
  );
}
