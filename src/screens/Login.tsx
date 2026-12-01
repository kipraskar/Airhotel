import { useEffect, useState } from 'react';
import { ArrowLeft, Delete } from 'lucide-react';
import { REMOTE, loadLoginList, login, resetDemo, useDB } from '../data/store';
import type { Lang, Staff } from '../data/types';
import { LANG_NAMES, makeT } from '../i18n';
import { useConfirm } from '../ui';

export default function Login({ onIn }: { onIn: (id: string) => void }) {
  const db = useDB();
  const [lang, setLang] = useState<Lang>(() => {
    try { return (localStorage.getItem('airhotel-lang') as Lang) || 'lt'; } catch { return 'lt'; }
  });
  const [who, setWho] = useState<Staff | null>(null);
  const [pin, setPin] = useState('');
  const [err, setErr] = useState<false | 'bad' | 'locked' | 'error'>(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { void loadLoginList(); }, []);
  const { t } = makeT(who?.lang ?? lang);
  const ask = useConfirm();

  const pickLang = (l: Lang) => { setLang(l); try { localStorage.setItem('airhotel-lang', l); } catch { /* ignore */ } };

  useEffect(() => {
    if (pin.length !== 4 || !who) return;
    let alive = true;
    setBusy(true);
    login(who.id, pin).then(r => {
      if (!alive) return;
      setBusy(false);
      if (r === 'ok') onIn(who.id);
      else { setErr(r); setTimeout(() => setPin(''), 350); }
    });
    return () => { alive = false; };
  }, [pin, who, onIn]);

  useEffect(() => {
    if (!who) return;
    const k = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) { setErr(false); setPin(p => (p.length < 4 ? p + e.key : p)); }
      if (e.key === 'Backspace') setPin(p => p.slice(0, -1));
      if (e.key === 'Escape') { setWho(null); setPin(''); }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [who]);

  const people = db.staff.filter(s => s.active);
  const admins = people.filter(s => s.role !== 'cleaner');
  const cleaners = people.filter(s => s.role === 'cleaner');
  const press = (d: string) => { setErr(false); setPin(p => (p.length < 4 ? p + d : p)); };

  return (
    <div className="login">
      <div className="row" role="group" aria-label="Language" style={{ gap: 6 }}>
        {(Object.keys(LANG_NAMES) as Lang[]).map(l => (
          <button key={l} className="chip" aria-pressed={lang === l} onClick={() => pickLang(l)}
            style={lang === l ? { background: '#fff', color: '#14532D', borderColor: '#fff' } : { background: 'transparent', color: '#fff', borderColor: 'rgba(255,255,255,.4)' }}>
            {LANG_NAMES[l]}
          </button>
        ))}
      </div>
      <h1>AIRHOTEL</h1>

      <div className="login-card">
        {!who ? (
          <>
            <div className="section-title" style={{ marginTop: 0 }}>{t('staffCleaners')}</div>
            <div className="people">
              {cleaners.map(s => <Person key={s.id} s={s} onClick={() => { setWho(s); setPin(''); setErr(false); }} />)}
            </div>
            <div className="section-title">{t('staffAdmins')}</div>
            <div className="people">
              {admins.map(s => <Person key={s.id} s={s} onClick={() => { setWho(s); setPin(''); setErr(false); }} />)}
            </div>
          </>
        ) : (
          <>
            <div className="row">
              <button className="btn ghost" onClick={() => { setWho(null); setPin(''); }} aria-label={t('back')}><ArrowLeft size={20} /></button>
              <span className="avatar" style={{ background: who.color }}>{who.name.slice(0, 2).toUpperCase()}</span>
              <div>
                <div style={{ fontWeight: 800, fontSize: 18 }}>{who.name}</div>
                <div className="muted small">{t('enterPin')}</div>
              </div>
            </div>
            <div className={'pin-dots' + (err ? ' shake' : '')} aria-label={`${pin.length}/4`}>
              {[0, 1, 2, 3].map(n => <span key={n} className={n < pin.length ? 'on' : ''} />)}
            </div>
            <div className="pinpad">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => <button key={d} onClick={() => press(d)}>{d}</button>)}
              <button onClick={() => setPin('')} style={{ fontSize: 15 }}>{t('clear')}</button>
              <button onClick={() => press('0')}>0</button>
              <button onClick={() => setPin(p => p.slice(0, -1))} aria-label="⌫"><Delete size={24} /></button>
            </div>
            <div className="pin-error" role="alert">
              {busy ? <span className="muted">{t('loading')}</span> : err === 'bad' ? t('wrongPin') : err === 'locked' ? t('tooMany') : err === 'error' ? t('loginError') : ''}
            </div>
          </>
        )}
      </div>

      {!REMOTE && <div className="demo-note">
        {t('demoHint')}
        <br />
        <button onClick={async () => { if (await ask(t('resetDemo') + '?', t('resetDemo'), t('cancel'), true)) resetDemo(); }}>{t('resetDemo')}</button>
      </div>}
    </div>
  );
}

function Person({ s, onClick }: { s: Staff; onClick: () => void }) {
  return (
    <button className="person" onClick={onClick}>
      <span className="avatar" style={{ background: s.color }}>{s.name.slice(0, 2).toUpperCase()}</span>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.name}</span>
    </button>
  );
}
