import { useEffect, useMemo, useState } from 'react';
import { logout, onSyncError, restoreSession, staffById, useDB } from './data/store';
import { makeT } from './i18n';
import { AppCtx, ConfirmHost, ToastHost, useApp, useToast } from './ui';
import Login from './screens/Login';
import Cleaner from './screens/Cleaner';
import Admin from './screens/Admin';

function SyncErrors() {
  const toast = useToast();
  const { i } = useApp();
  useEffect(() => onSyncError(() => toast({ text: i.t('syncError') })), [toast, i]);
  return null;
}

export default function App() {
  const db = useDB();
  const [booting, setBooting] = useState(true);
  const [sessionId, setSessionId] = useState<string | null>(null);
  useEffect(() => { restoreSession().then(id => { setSessionId(id); setBooting(false); }); }, []);
  const me = staffById(db, sessionId ?? undefined);
  const ctx = useMemo(() => (me ? { i: makeT(me.lang), me } : null), [me]);

  const out = () => { logout(); setSessionId(null); };

  if (booting) return <div className="login" aria-busy="true"><h1>AIRHOTEL</h1></div>;
  if (!me || !me.active || !ctx) return <ToastHost><ConfirmHost><Login onIn={setSessionId} /></ConfirmHost></ToastHost>;
  return (
    <AppCtx.Provider value={ctx}>
      <ToastHost>
        <ConfirmHost>
          <SyncErrors />
          <div lang={me.lang}>
            {me.role === 'cleaner' ? <Cleaner onLogout={out} /> : <Admin onLogout={out} />}
          </div>
        </ConfirmHost>
      </ToastHost>
    </AppCtx.Provider>
  );
}
