import { useEffect, useState } from 'react';
import { REMOTE, loadLoginList, login, resetDemo, useDB, type LoginResult } from '../data/store';
import type { Lang, Staff } from '../data/types';
import { LANG_NAMES, strings } from './strings';
import { initials, useHost } from './ctx';

const ROLE_ORDER = { admin: 0, manager: 1, cleaner: 2 };

export default function Login({ onIn }: { onIn: (id: string) => void }) {
  const db = useDB();
  const { ask } = useHost();
  const [lang, setLang] = useState<Lang>(() => { try { return (localStorage.getItem('airhotel-lang') as Lang) || 'lt'; } catch { return 'lt'; } });
  const [who, setWho] = useState<Staff | null>(null);
  const [pin, setPin] = useState('');
  const [err, setErr] = useState<LoginResult | null>(null);
  const [busy, setBusy] = useState(false);
  const s = strings(who?.lang ?? lang);

  const close = () => { setWho(null); setPin(''); setErr(null); };
  useEffect(() => { void loadLoginList(); }, []);
  useEffect(() => {
    if (!who || pin.length !== 4) return;
    let alive = true;
    setBusy(true);
    login(who.id, pin).then(r => {
      if (!alive) return;
      setBusy(false);
      if (r === 'ok') onIn(who.id);
      else { setErr(r); setTimeout(() => setPin(''), 300); }
    });
    return () => { alive = false; };
  }, [pin, who, onIn]);
  useEffect(() => {
    if (!who) return;
    const k = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) { setErr(null); setPin(p => (p.length < 4 ? p + e.key : p)); }
      else if (e.key === 'Backspace') setPin(p => p.slice(0, -1));
      else if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [who]);

  const pickLang = (l: Lang) => { setLang(l); try { localStorage.setItem('airhotel-lang', l); } catch { /* ignore */ } };
  const press = (d: string) => { if (busy) return; setErr(null); setPin(p => (p.length < 4 ? p + d : p)); };
  const people = db.staff.filter(u => u.active).sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]);
  const msg = busy ? s.t('checking') : err === 'bad' ? s.t('wrongPin') : err === 'locked' ? s.t('tooMany') : err === 'error' ? s.t('loginError') : '';

  return (
    <div id="login-screen">
      <div className="lang-row" role="group" aria-label="Language">
        {(Object.keys(LANG_NAMES) as Lang[]).map(l => <button key={l} aria-pressed={lang === l} onClick={() => pickLang(l)}>{LANG_NAMES[l]}</button>)}
      </div>
      <div className="login-card">
        <div className="login-logo">
          <span className="logo-icon" aria-hidden>🏨</span>
          <h2>AIRHOTEL</h2>
          <p>{s.t('chooseUser')}</p>
        </div>
        <div className="user-grid">
          {people.map(u => (
            <button key={u.id} className="user-btn" onClick={() => { setWho(u); setPin(''); setErr(null); }}>
              <div className="u-avatar" style={{ background: u.color + '20', color: u.color }}>{initials(u.name)}</div>
              <div className="u-name">{u.name}</div>
              <div className="u-role">{s.t(`role_${u.role}`)}</div>
            </button>
          ))}
        </div>
      </div>
      {!REMOTE && (
        <div className="demo-note">
          {s.t('demoHint')}<br />
          <button onClick={async () => { if (await ask(s.t('resetDemo') + '?', s.t('resetDemo'), s.t('cancel'), true)) resetDemo(); }}>{s.t('resetDemo')}</button>
        </div>
      )}

      {who && (
        <div className="overlay" onClick={e => e.target === e.currentTarget && close()}>
          <div className="pin-modal" role="dialog" aria-label={who.name}>
            <div className="pin-top">
              <div className="av" style={{ background: who.color + '25', color: who.color }}>{initials(who.name)}</div>
              <div><div className="nm">{who.name}</div><div className="rl">{s.t(`role_${who.role}`)}</div></div>
              <button className="x-btn" onClick={close} aria-label={s.t('cancel')}>✕</button>
            </div>
            <span className="pin-label">{s.t('pinCode')}</span>
            <div className={'pin-dots' + (err ? ' shake' : '')} aria-label={`${pin.length}/4`}>
              {[0, 1, 2, 3].map(n => <div key={n} className={'pin-dot' + (n < pin.length ? ' filled' : '')} />)}
            </div>
            <div className="pin-pad">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => <button key={d} className="pin-key" onClick={() => press(d)}>{d}</button>)}
              <button className="pin-key" style={{ fontSize: 14 }} onClick={() => setPin('')}>{s.t('clearKey')}</button>
              <button className="pin-key" onClick={() => press('0')}>0</button>
              <button className="pin-key" onClick={() => setPin(p => p.slice(0, -1))} aria-label="⌫">⌫</button>
            </div>
            <div className="pin-error" role="alert">{msg}</div>
          </div>
        </div>
      )}
    </div>
  );
}
