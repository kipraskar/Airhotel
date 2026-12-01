import { useMemo, useState } from 'react';
import { getSession, logout, staffById, useDB } from './data/store';
import { makeT } from './i18n';
import { AppCtx, ConfirmHost, ToastHost } from './ui';
import Login from './screens/Login';
import Cleaner from './screens/Cleaner';
import Admin from './screens/Admin';

export default function App() {
  const db = useDB();
  const [sessionId, setSessionId] = useState<string | null>(getSession);
  const me = staffById(db, sessionId ?? undefined);
  const ctx = useMemo(() => (me ? { i: makeT(me.lang), me } : null), [me]);

  const out = () => { logout(); setSessionId(null); };

  if (!me || !me.active || !ctx) return <ToastHost><ConfirmHost><Login onIn={setSessionId} /></ConfirmHost></ToastHost>;
  return (
    <AppCtx.Provider value={ctx}>
      <ToastHost>
        <ConfirmHost>
          <div lang={me.lang}>
            {me.role === 'cleaner' ? <Cleaner onLogout={out} /> : <Admin onLogout={out} />}
          </div>
        </ConfirmHost>
      </ToastHost>
    </AppCtx.Provider>
  );
}
