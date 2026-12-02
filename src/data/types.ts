export type Role = 'cleaner' | 'admin' | 'manager';
export type Lang = 'lt' | 'uk' | 'ru';

export interface Staff {
  id: string;
  name: string;
  role: Role;
  color: string;
  lang: Lang;
  active: boolean;
}

/** What a room needs today. Set by admins. */
/** arrival = a guest arrives today, clean first. deep = full clean, nobody arriving. */
export type Task = 'none' | 'arrival' | 'stayover' | 'deep' | 'unset'; // unset = new day, admin hasn't chosen yet

/** Per-room, per-day plan. */
export interface RoomDay {
  task: Task;
  guestOut: boolean;
  babyCot: boolean;
  pets: boolean;
  note: string;
  /** When the task was last set. A cleaning that starts after this shows the room as clean. */
  taskAt?: number;
}

export type CleaningStatus = 'active' | 'done' | 'approved' | 'rejected';

/** One cleaning of one room by one person. Reports are built from these. */
export interface Cleaning {
  id: string;
  date: string; // YYYY-MM-DD
  room: string;
  cleanerId: string;
  task: Task;
  startedAt: number;
  finishedAt?: number;
  status: CleaningStatus;
  inspectNote?: string;
  inspectedBy?: string;
}

export type EventKind = 'dnd' | 'problem' | 'guest_out' | 'comment' | 'photo';

export interface RoomEvent {
  id: string;
  date: string;
  room: string;
  by: string;
  kind: EventKind;
  note?: string;
  photo?: string;
  at: number;
  resolved?: boolean;
}

/** A guest staying a long time: the room is cleaned every N days, starting on firstClean. */
export interface LongStay {
  id: string;
  room: string;
  start: string;      // YYYY-MM-DD, check-in
  end: string;        // YYYY-MM-DD, check-out (room gets a full clean that day)
  every: number;      // clean every N days
  firstClean: string; // first cleaning day
  note: string;
}

export interface ChatMsg {
  id: string;
  by: string;
  text: string;
  at: number;
}

export interface DB {
  staff: Staff[];
  /** Demo only. In production PINs live on the server and are never sent to phones. */
  pins: Record<string, string>;
  days: Record<string, Record<string, RoomDay>>;
  cleanings: Cleaning[];
  events: RoomEvent[];
  chat: ChatMsg[];
  chatRead: Record<string, number>;
  notifRead: Record<string, number>;
  longStays: LongStay[];
}

/** What the board shows for a room. Derived, never stored. */
export type RoomState = 'none' | 'todo' | 'guest_in' | 'dnd' | 'cleaning' | 'done' | 'approved' | 'redo';
