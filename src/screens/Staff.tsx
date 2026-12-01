import { useState } from 'react';
import { KeyRound, Power, UserPlus } from 'lucide-react';
import { addStaff, setActive, setPin, useDB } from '../data/store';
import type { Lang, Role } from '../data/types';
import { LANG_NAMES } from '../i18n';
import { Avatar, useApp, useToast } from '../ui';

const PIN_OK = /^\d{4}$/;

export default function StaffScreen() {
  const { i, me } = useApp();
  const db = useDB();
  const toast = useToast();
  const [name, setName] = useState('');
  const [pin, setPinV] = useState('');
  const [role, setRole] = useState<Role>('cleaner');
  const [lang, setLangV] = useState<Lang>('uk');
  const [editing, setEditing] = useState<string | null>(null);
  const [newPin, setNewPin] = useState('');

  const groups: Role[] = ['cleaner', 'manager', 'admin'];

  return (
    <main className="page">
      {groups.map(g => {
        const list = db.staff.filter(s => s.role === g);
        if (!list.length) return null;
        return (
          <section key={g}>
            <div className="section-title">{i.t(`role_${g}`)}<span className="count">{list.length}</span></div>
            <div className="stack">
              {list.map(s => (
                <div key={s.id} className="cl-row" style={{ background: 'var(--surface)', opacity: s.active ? 1 : .55 }}>
                  <Avatar s={s} />
                  <div className="grow">
                    <div style={{ fontWeight: 700 }}>{s.name}</div>
                    <div className="small muted">{LANG_NAMES[s.lang]}{!s.active && ` · ${i.t('inactive')}`}</div>
                  </div>
                  <button className="btn" onClick={() => { setEditing(editing === s.id ? null : s.id); setNewPin(''); }}><KeyRound size={18} />{i.t('changePin')}</button>
                  {s.id !== me.id && (
                    <button className="btn" onClick={() => setActive(s.id, !s.active)} aria-label={s.active ? i.t('deactivate') : i.t('activate')}>
                      <Power size={18} />{s.active ? i.t('deactivate') : i.t('activate')}
                    </button>
                  )}
                  {editing === s.id && (
                    <form className="row" style={{ width: '100%' }} onSubmit={e => {
                      e.preventDefault();
                      if (!PIN_OK.test(newPin)) { toast({ text: i.t('pinInvalid') }); return; }
                      setPin(s.id, newPin).then(ok => toast({ text: ok ? `✓ ${s.name}` : i.t('failed') })); setEditing(null);
                    }}>
                      <input className="input" inputMode="numeric" maxLength={4} value={newPin} onChange={e => setNewPin(e.target.value.replace(/\D/g, ''))} placeholder={i.t('newPin')} aria-label={i.t('newPin')} autoFocus />
                      <button className="btn primary" type="submit">{i.t('save')}</button>
                    </form>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      })}

      <div className="section-title">{i.t('addStaff')}</div>
      <form className="card stack" style={{ padding: 14 }} onSubmit={e => {
        e.preventDefault();
        if (!name.trim()) return;
        if (!PIN_OK.test(pin)) { toast({ text: i.t('pinInvalid') }); return; }
        const nm = name.trim();
        addStaff(nm, role, pin, lang).then(ok => { toast({ text: ok ? `✓ ${nm}` : i.t('failed') }); if (ok) { setName(''); setPinV(''); } });
      }}>
        <input className="input" value={name} onChange={e => setName(e.target.value)} placeholder={i.t('name')} aria-label={i.t('name')} maxLength={30} />
        <input className="input" inputMode="numeric" maxLength={4} value={pin} onChange={e => setPinV(e.target.value.replace(/\D/g, ''))} placeholder={i.t('pin4')} aria-label={i.t('pin4')} />
        <div className="row">
          <select className="select" value={role} onChange={e => setRole(e.target.value as Role)} aria-label="Role">
            {groups.map(g => <option key={g} value={g}>{i.t(`role_${g}`)}</option>)}
          </select>
          <select className="select" value={lang} onChange={e => setLangV(e.target.value as Lang)} aria-label={i.t('language')}>
            {(Object.keys(LANG_NAMES) as Lang[]).map(l => <option key={l} value={l}>{LANG_NAMES[l]}</option>)}
          </select>
        </div>
        <button className="btn primary" type="submit"><UserPlus size={18} />{i.t('add')}</button>
      </form>
    </main>
  );
}
