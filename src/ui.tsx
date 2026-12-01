import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { BedSingle, PawPrint, Crown, Ban, MessageSquareWarning } from 'lucide-react';
import type { I18n } from './i18n';
import type { RoomDay, RoomState, Staff } from './data/types';
import type { Room } from './data/rooms';
import { photoUrl } from './data/remote';

// ---------- i18n + current user ----------
export interface Ctx { i: I18n; me: Staff }
export const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);

// ---------- clock ----------
export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(id); }, [ms]);
  return now;
}
export const fmtDuration = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(ss)}` : `${p(m)}:${p(ss)}`;
};
export const fmtMinutes = (ms: number) => `${Math.round(ms / 60000)}`;

// ---------- toast with optional action ----------
interface ToastMsg { id: number; text: string; action?: { label: string; run: () => void }; ms: number }
const ToastCtx = createContext<(t: Omit<ToastMsg, 'id' | 'ms'> & { ms?: number }) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastHost({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const timer = useRef<number>(0);
  const show = useCallback((t: Omit<ToastMsg, 'id' | 'ms'> & { ms?: number }) => {
    clearTimeout(timer.current);
    const m = { ...t, id: Date.now(), ms: t.ms ?? (t.action ? 8000 : 2500) };
    setMsg(m);
    timer.current = window.setTimeout(() => setMsg(null), m.ms);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg && (
        <div className="toast-wrap" role="status" aria-live="polite">
          <div className="toast" key={msg.id}>
            <span className="grow">{msg.text}</span>
            {msg.action && (
              <button className="btn" onClick={() => { msg.action!.run(); setMsg(null); }}>{msg.action.label}</button>
            )}
          </div>
        </div>
      )}
    </ToastCtx.Provider>
  );
}

// ---------- in-app confirm (browser confirm() is blocked in some views and looks bad on phones) ----------
interface Ask { text: string; ok: string; cancel: string; danger?: boolean; resolve: (v: boolean) => void }
const ConfirmCtx = createContext<(text: string, ok: string, cancel: string, danger?: boolean) => Promise<boolean>>(async () => false);
export const useConfirm = () => useContext(ConfirmCtx);

export function ConfirmHost({ children }: { children: ReactNode }) {
  const [ask, setAsk] = useState<Ask | null>(null);
  const fn = useCallback((text: string, ok: string, cancel: string, danger?: boolean) =>
    new Promise<boolean>(resolve => setAsk({ text, ok, cancel, danger, resolve })), []);
  const done = (v: boolean) => { ask?.resolve(v); setAsk(null); };
  return (
    <ConfirmCtx.Provider value={fn}>
      {children}
      {ask && (
        <Sheet onClose={() => done(false)} label={ask.text}>
          <p style={{ fontSize: 18, fontWeight: 600, margin: '4px 0 18px' }}>{ask.text}</p>
          <div className="stack">
            <button className={'btn big ' + (ask.danger ? 'danger' : 'primary')} onClick={() => done(true)} autoFocus>{ask.ok}</button>
            <button className="btn block" onClick={() => done(false)}>{ask.cancel}</button>
          </div>
        </Sheet>
      )}
    </ConfirmCtx.Provider>
  );
}

// ---------- bottom sheet ----------
export function Sheet({ onClose, children, label }: { onClose: () => void; children: ReactNode; label: string }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="scrim" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label}>
        <div className="grip" />
        {children}
      </div>
    </div>
  );
}

// ---------- small pieces ----------
export function Avatar({ s, sm }: { s?: Staff; sm?: boolean }) {
  if (!s) return null;
  const initials = s.name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  return <span className={'avatar' + (sm ? ' sm' : '')} style={{ background: s.color }} aria-hidden>{initials}</span>;
}

export function StatePill({ state }: { state: RoomState }) {
  const { i } = useApp();
  return <span className={`pill st-${state}`}>{i.t(`st_${state}`)}</span>;
}

export function Toggle({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="toggle-row" onClick={() => onChange(!on)}>
      {children}<span className="sw" />
    </button>
  );
}

export function ExtrasIcons({ plan, room, size = 15 }: { plan: RoomDay; room?: Room; size?: number }) {
  const { i } = useApp();
  return (
    <>
      {plan.babyCot && <BedSingle size={size} aria-label={i.t('babyCot')} />}
      {plan.pets && <PawPrint size={size} aria-label={i.t('pets')} />}
      {room?.type.includes('VIP') && <Crown size={size} aria-label="VIP" />}
      {plan.note && <MessageSquareWarning size={size} aria-label={plan.note} />}
    </>
  );
}

export function RoomTile({ room, plan, state, who, onClick, marking }: {
  room: Room; plan: RoomDay; state: RoomState; who?: string; onClick: () => void; marking?: boolean;
}) {
  const { i } = useApp();
  // While marking, every tile shows its task so admins see what they've set.
  const shownState = marking ? (plan.task === 'none' ? 'none' : 'todo') : state;
  const line = shownState === 'todo' || shownState === 'none' ? i.t(`task_${plan.task}`) : i.t(`st_${state}`);
  const free = !marking && state === 'todo' && plan.guestOut && plan.task !== 'stayover';
  return (
    <button className={`tile st-${shownState} task-${plan.task}${marking ? ' marking' : ''}`} onClick={onClick}
      aria-label={`${room.num}, ${line}${who ? ', ' + who : ''}${free ? ', ' + i.t('free') : ''}`}>
      <span className="num">{room.num}</span>
      <span className="tline">{shownState === 'dnd' && <Ban size={13} />}{line}</span>
      {!marking && state !== 'todo' && state !== 'none' && plan.task !== 'none' && <span className="tline" style={{ opacity: .75, fontWeight: 600 }}>{i.t(`task_${plan.task}`)}</span>}
      {free && <span className="free-tag">{i.t('free')}</span>}
      {who && !marking && <span className="who">{who}</span>}
      <span className="icons"><ExtrasIcons plan={plan} room={room} size={14} /></span>
    </button>
  );
}

// ---------- photos ----------
export function Photo({ path, ...rest }: { path: string } & Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'>) {
  const [src, setSrc] = useState(path.startsWith('data:') ? path : '');
  useEffect(() => { let on = true; photoUrl(path).then(u => on && setSrc(u)); return () => { on = false; }; }, [path]);
  return src ? <img src={src} alt="" {...rest} /> : <span style={{ display: 'inline-block', width: 64, height: 64, borderRadius: 10, background: 'var(--border)' }} />;
}
export const photoUrlNow = photoUrl;
export function usePhotoUrl(path?: string | null) {
  const [src, setSrc] = useState('');
  useEffect(() => { if (!path) return; let on = true; photoUrl(path).then(u => on && setSrc(u)); return () => { on = false; }; }, [path]);
  return src;
}

// shrink before storing
export async function compressImage(file: File, maxSide = 1280, quality = 0.75): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', quality);
  } finally { URL.revokeObjectURL(url); }
}
