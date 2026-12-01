import { LogOut, X } from 'lucide-react';
import { setLang } from '../data/store';
import type { Lang } from '../data/types';
import { LANG_NAMES } from '../i18n';
import { Avatar, Sheet, useApp } from '../ui';

export default function SettingsSheet({ onClose, onLogout }: { onClose: () => void; onLogout: () => void }) {
  const { i, me } = useApp();
  return (
    <Sheet onClose={onClose} label={i.t('language')}>
      <div className="sheet-head">
        <Avatar s={me} />
        <div className="grow">
          <div style={{ fontWeight: 800, fontSize: 20 }}>{me.name}</div>
          <div className="muted small">{i.t(`role_${me.role}`)}</div>
        </div>
        <button className="btn ghost" onClick={onClose} aria-label={i.t('cancel')}><X size={22} /></button>
      </div>
      <div className="sheet-section">
        <div className="label">{i.t('language')}</div>
        <div className="seg" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
          {(Object.keys(LANG_NAMES) as Lang[]).map(l => (
            <button key={l} aria-pressed={me.lang === l} onClick={() => setLang(me.id, l)}>{LANG_NAMES[l]}</button>
          ))}
        </div>
      </div>
      <div className="sheet-section">
        <button className="btn block danger" onClick={onLogout}><LogOut size={20} />{i.t('logout')}</button>
      </div>
    </Sheet>
  );
}
