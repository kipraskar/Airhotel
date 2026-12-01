import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Staff } from '../data/types';
import type { S } from './strings';

export interface Ctx { s: S; me: Staff }
export const C = createContext<Ctx>(null as unknown as Ctx);
export const useC = () => useContext(C);

export const initials = (name: string) => name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();

export function Av({ s, size = 26, cls = 'co-av' }: { s?: Staff; size?: number; cls?: string }) {
  if (!s) return null;
  return <span className={cls} style={{ width: size, height: size, background: s.color + '25', color: s.color }} aria-hidden>{initials(s.name)}</span>;
}

export const hms = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
};

export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(id); }, [ms]);
  return now;
}

// ---------- toast (with optional Undo) + confirm ----------
type Toast = { text: string; action?: { label: string; run: () => void } };
type Ask = { text: string; ok: string; cancel: string; danger?: boolean; res: (v: boolean) => void };
const HostCtx = createContext<{ toast: (t: Toast | string) => void; ask: (text: string, ok: string, cancel: string, danger?: boolean) => Promise<boolean> }>(null as never);
export const useHost = () => useContext(HostCtx);

export function Host({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<(Toast & { id: number }) | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const timer = useRef(0);
  const show = useCallback((t: Toast | string) => {
    const x = typeof t === 'string' ? { text: t } : t;
    clearTimeout(timer.current);
    setToast({ ...x, id: Date.now() });
    timer.current = window.setTimeout(() => setToast(null), x.action ? 8000 : 2600);
  }, []);
  const confirm = useCallback((text: string, ok: string, cancel: string, danger?: boolean) =>
    new Promise<boolean>(res => setAsk({ text, ok, cancel, danger, res })), []);
  const answer = (v: boolean) => { ask?.res(v); setAsk(null); };
  return (
    <HostCtx.Provider value={{ toast: show, ask: confirm }}>
      {children}
      {toast && (
        <div className="toast-wrap" role="status" aria-live="polite">
          <div className="toast" key={toast.id}>
            <span>{toast.text}</span>
            {toast.action && <button onClick={() => { toast.action!.run(); setToast(null); }}>{toast.action.label}</button>}
          </div>
        </div>
      )}
      {ask && (
        <div className="overlay" style={{ zIndex: 600 }} onClick={e => e.target === e.currentTarget && answer(false)}>
          <div className="modal" role="alertdialog" aria-label={ask.text} style={{ maxWidth: 360 }}>
            <div className="modal-body"><p style={{ fontSize: 16, fontWeight: 600, lineHeight: 1.4 }}>{ask.text}</p></div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => answer(false)}>{ask.cancel}</button>
              <button className={ask.danger ? 'btn-danger' : 'btn-primary'} onClick={() => answer(true)} autoFocus>{ask.ok}</button>
            </div>
          </div>
        </div>
      )}
    </HostCtx.Provider>
  );
}

/** Close on Escape and lock page scroll while a window is open. */
export function useModal(onClose: () => void) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [onClose]);
}
