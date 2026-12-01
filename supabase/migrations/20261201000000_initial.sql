-- AIRHOTEL housekeeping: initial schema.
-- Phones never see PINs. Cleaners change data only through the functions at the bottom;
-- admins and the manager may edit plans and cleanings directly (row level security).

create extension if not exists pgcrypto with schema extensions;

create type public.role_t as enum ('cleaner', 'admin', 'manager');
create type public.task_t as enum ('none', 'checkout', 'stayover', 'deep');
create type public.cleaning_status as enum ('active', 'done', 'approved', 'rejected');
create type public.event_kind as enum ('dnd', 'problem', 'guest_out');

-- ---------- tables ----------
create table public.room (
  num text primary key,
  building text not null check (building in ('A', 'B')),
  floor int not null,
  type text not null default ''
);

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users on delete set null,
  name text not null check (length(name) between 1 and 40),
  role public.role_t not null default 'cleaner',
  color text not null default '#0F766E',
  lang text not null default 'lt' check (lang in ('lt', 'uk', 'ru')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Only the server (service role) can read this: no policies.
create table public.staff_secret (
  staff_id uuid primary key references public.staff on delete cascade,
  pin_hash text not null,
  email text not null,
  password text not null
);

create table public.login_attempt (
  id bigint generated always as identity primary key,
  staff_id uuid not null,
  ok boolean not null,
  at timestamptz not null default now()
);
create index on public.login_attempt (staff_id, at);

create table public.room_day (
  date date not null,
  room text not null references public.room,
  task public.task_t not null default 'none',
  guest_out boolean not null default false,
  baby_cot boolean not null default false,
  pets boolean not null default false,
  note text not null default '' check (length(note) <= 200),
  updated_at timestamptz not null default now(),
  primary key (date, room)
);

create table public.cleaning (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  room text not null references public.room,
  cleaner_id uuid not null references public.staff,
  task public.task_t not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status public.cleaning_status not null default 'active',
  inspect_note text check (length(inspect_note) <= 300),
  inspected_by uuid references public.staff
);
create index on public.cleaning (date);
create unique index cleaning_one_active_per_cleaner on public.cleaning (cleaner_id) where status = 'active';
create unique index cleaning_one_active_per_room on public.cleaning (date, room) where status = 'active';

create table public.room_event (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  room text not null references public.room,
  by uuid not null references public.staff,
  kind public.event_kind not null,
  note text check (length(note) <= 500),
  photo text,
  at timestamptz not null default now(),
  resolved boolean not null default false
);
create index on public.room_event (date);

create table public.chat_message (
  id uuid primary key default gen_random_uuid(),
  by uuid not null references public.staff,
  text text not null check (length(text) between 1 and 1000),
  at timestamptz not null default now()
);
create index on public.chat_message (at);

create table public.chat_read (
  staff_id uuid primary key references public.staff on delete cascade,
  at timestamptz not null default now()
);

-- ---------- who am I ----------
create function public.my_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.staff where user_id = auth.uid() and active
$$;

create function public.my_role() returns public.role_t
language sql stable security definer set search_path = public as $$
  select role from public.staff where user_id = auth.uid() and active
$$;

create function public.is_boss() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('admin', 'manager'), false)
$$;

-- ---------- row level security ----------
alter table public.room enable row level security;
alter table public.staff enable row level security;
alter table public.staff_secret enable row level security;
alter table public.login_attempt enable row level security;
alter table public.room_day enable row level security;
alter table public.cleaning enable row level security;
alter table public.room_event enable row level security;
alter table public.chat_message enable row level security;
alter table public.chat_read enable row level security;

create policy "signed-in staff read rooms" on public.room for select to authenticated using (public.my_id() is not null);
create policy "signed-in staff read staff" on public.staff for select to authenticated using (public.my_id() is not null);

create policy "staff read plans" on public.room_day for select to authenticated using (public.my_id() is not null);
create policy "bosses write plans" on public.room_day for all to authenticated using (public.is_boss()) with check (public.is_boss());

create policy "staff read cleanings" on public.cleaning for select to authenticated using (public.my_id() is not null);
create policy "bosses write cleanings" on public.cleaning for all to authenticated using (public.is_boss()) with check (public.is_boss());

create policy "staff read events" on public.room_event for select to authenticated using (public.my_id() is not null);
create policy "bosses update events" on public.room_event for update to authenticated using (public.is_boss()) with check (public.is_boss());
create policy "bosses delete events" on public.room_event for delete to authenticated using (public.is_boss());

create policy "staff read chat" on public.chat_message for select to authenticated using (public.my_id() is not null);
create policy "staff post as themselves" on public.chat_message for insert to authenticated with check (by = public.my_id());

create policy "staff read chat_read" on public.chat_read for select to authenticated using (public.my_id() is not null);
create policy "staff mark own read" on public.chat_read for insert to authenticated with check (staff_id = public.my_id());
create policy "staff update own read" on public.chat_read for update to authenticated using (staff_id = public.my_id()) with check (staff_id = public.my_id());

-- ---------- actions ----------
-- Make sure a day has a plan row for every room. Rooms whose latest plan was "stayover" stay "stayover".
create function public.ensure_day(d date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_id() is null then raise exception 'not allowed'; end if;
  insert into public.room_day (date, room, task)
  select d, r.num, case when prev.task = 'stayover' then 'stayover'::public.task_t else 'none'::public.task_t end
  from public.room r
  left join lateral (select x.task from public.room_day x where x.room = r.num and x.date < d order by x.date desc limit 1) prev on true
  on conflict do nothing;
end $$;

create function public.start_cleaning(p_id uuid, d date, p_room text) returns text
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.my_id();
  t public.task_t;
begin
  if me is null then raise exception 'not allowed'; end if;
  if not public.is_boss() and abs(d - current_date) > 1 then raise exception 'only today'; end if;
  if exists (select 1 from public.cleaning where cleaner_id = me and status = 'active') then return 'busy'; end if;
  if exists (select 1 from public.cleaning where date = d and room = p_room and status = 'active') then return 'taken'; end if;
  perform public.ensure_day(d);
  update public.room_day set guest_out = true, updated_at = now() where date = d and room = p_room and task = 'checkout';
  select task into t from public.room_day where date = d and room = p_room;
  insert into public.cleaning (id, date, room, cleaner_id, task)
  values (p_id, d, p_room, me, case when t is null or t = 'none' then 'checkout'::public.task_t else t end);
  return 'ok';
exception when unique_violation then
  return 'taken';
end $$;

create function public.finish_cleaning(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.cleaning set status = 'done', finished_at = now()
  where id = p_id and status = 'active' and (cleaner_id = public.my_id() or public.is_boss());
end $$;

-- mode 'cancel': remove a started cleaning. mode 'unfinish': undo "Done" within 15 minutes.
create function public.undo_cleaning(p_id uuid, mode text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if mode = 'cancel' then
    delete from public.cleaning where id = p_id and status = 'active' and (cleaner_id = public.my_id() or public.is_boss());
  elsif mode = 'unfinish' then
    update public.cleaning set status = 'active', finished_at = null
    where id = p_id and status = 'done' and finished_at > now() - interval '15 minutes'
      and (cleaner_id = public.my_id() or public.is_boss());
  end if;
end $$;

create function public.report_event(p_id uuid, d date, p_room text, p_kind public.event_kind, p_note text, p_photo text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.my_id();
begin
  if me is null then raise exception 'not allowed'; end if;
  insert into public.room_event (id, date, room, by, kind, note, photo) values (p_id, d, p_room, me, p_kind, nullif(p_note, ''), p_photo);
  if p_kind = 'guest_out' then
    perform public.ensure_day(d);
    update public.room_day set guest_out = true, updated_at = now() where date = d and room = p_room;
  end if;
end $$;

create function public.set_my_lang(l text) returns void
language sql security definer set search_path = public as $$
  update public.staff set lang = l where id = public.my_id() and l in ('lt', 'uk', 'ru');
$$;

-- Names on the login screen (no PINs, nothing else).
create function public.login_list() returns table (id uuid, name text, role public.role_t, color text, lang text)
language sql stable security definer set search_path = public as $$
  select id, name, role, color, lang from public.staff where active order by role, name
$$;

-- Server-only PIN check with lockout after 5 wrong tries in 15 minutes.
create function public.pin_login_check(p_staff uuid, p_pin text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  h text;
  good boolean;
begin
  if (select count(*) from public.login_attempt where staff_id = p_staff and not ok and at > now() - interval '15 minutes') >= 5 then
    return 'locked';
  end if;
  select x.pin_hash into h from public.staff s join public.staff_secret x on x.staff_id = s.id where s.id = p_staff and s.active;
  good := h is not null and h = crypt(p_pin, h);
  insert into public.login_attempt (staff_id, ok) values (p_staff, good);
  return case when good then 'ok' else 'bad' end;
end $$;

create function public.hash_pin(p_pin text) returns text
language sql security definer set search_path = public, extensions as $$
  select crypt(p_pin, gen_salt('bf', 8))
$$;

-- Lock down: only what the app needs is callable by phones.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.my_id, public.my_role, public.is_boss, public.ensure_day, public.start_cleaning,
  public.finish_cleaning, public.undo_cleaning, public.report_event, public.set_my_lang to authenticated;
grant execute on function public.login_list to anon, authenticated;
grant execute on function public.pin_login_check, public.hash_pin to service_role;
revoke all on public.staff_secret, public.login_attempt from anon, authenticated;

-- ---------- photos ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "staff upload photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.my_id() is not null);
create policy "staff view photos" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.my_id() is not null);

-- ---------- live updates ----------
alter publication supabase_realtime add table public.room_day, public.cleaning, public.room_event,
  public.chat_message, public.chat_read, public.staff;

-- ---------- rooms ----------
insert into public.room (num, building, floor, type) values
('101A','A',1,'TWI'),
  ('102A','A',1,'TWI'),
  ('103A','A',1,'TWIV'),
  ('104A','A',1,'TWI'),
  ('105A','A',1,'TWIV'),
  ('106A','A',1,'TWIV'),
  ('107A','A',1,'TWIV'),
  ('108A','A',1,'TWIV'),
  ('109A','A',1,'TWIV'),
  ('110A','A',1,'TWIV'),
  ('111A','A',1,'TWIV'),
  ('112A','A',1,'TWIV'),
  ('114A','A',1,'TWIV'),
  ('115A','A',1,'TWIV'),
  ('116A','A',1,'TWIDV'),
  ('117A','A',1,'TWIDV'),
  ('118A','A',1,'TWID'),
  ('119A','A',1,'TWID'),
  ('121A','A',1,'TWI'),
  ('122A','A',1,'TWI'),
  ('123A','A',1,'TWI'),
  ('124A','A',1,'TRPLN-V'),
  ('125A','A',1,'TWI'),
  ('127A','A',1,'TRPLN'),
  ('201A','A',2,'TWI'),
  ('202A','A',2,'TWI'),
  ('203A','A',2,'TWIV'),
  ('204A','A',2,'TWI'),
  ('205A','A',2,'TWIV'),
  ('206A','A',2,'TWIV'),
  ('207A','A',2,'TWIV'),
  ('208A','A',2,'TWIV'),
  ('209-211A','A',2,'QUAD'),
  ('210-212A','A',2,'QUAD'),
  ('214A','A',2,'TWIV'),
  ('215A','A',2,'TWIV'),
  ('216A','A',2,'TWIDV'),
  ('217A','A',2,'TWIDV'),
  ('218A','A',2,'TWID'),
  ('219A','A',2,'TWID'),
  ('220A','A',2,'TWI'),
  ('221A','A',2,'TWI'),
  ('222A','A',2,'TWI'),
  ('223A','A',2,'TWI'),
  ('224A','A',2,'TWI'),
  ('225A','A',2,'TWI'),
  ('226A','A',2,'TWI'),
  ('227A','A',2,'TRPLN'),
  ('228A','A',2,'TWI'),
  ('230A','A',2,'TRPLN-V'),
  ('101B','B',1,'TWI'),
  ('102B','B',1,'TWI'),
  ('103B','B',1,'TWI'),
  ('104B','B',1,'TWI'),
  ('105B','B',1,'TWI'),
  ('106B','B',1,'TWI'),
  ('107B','B',1,'TWIDV'),
  ('108B','B',1,'TWIDV'),
  ('109B','B',1,'TWID'),
  ('110B','B',1,'TWID'),
  ('111B','B',1,'TWIV'),
  ('112B','B',1,'TWIV'),
  ('114B','B',1,'TWIDV'),
  ('115B','B',1,'TWIDV'),
  ('116B','B',1,'TWID'),
  ('117B','B',1,'TWID'),
  ('118B','B',1,'TRPLN'),
  ('119B','B',1,'TWI'),
  ('120B','B',1,'TWIN'),
  ('121B','B',1,'TWI'),
  ('122B','B',1,'TRPLN'),
  ('123B','B',1,'TWI'),
  ('201B','B',2,'TWIV'),
  ('202B','B',2,'TWIV'),
  ('203B','B',2,'TWIV'),
  ('204B','B',2,'TWIV'),
  ('205B','B',2,'TWIV'),
  ('206B','B',2,'TWIV'),
  ('207B','B',2,'TWIV'),
  ('208B','B',2,'TWIV'),
  ('209B','B',2,'TWI'),
  ('210B','B',2,'TWI'),
  ('211B','B',2,'VIP'),
  ('212B','B',2,'VIP'),
  ('214B','B',2,'VIP'),
  ('215B','B',2,'VIP'),
  ('216B','B',2,'TWI'),
  ('217B','B',2,'TWIV'),
  ('218B','B',2,'TWI'),
  ('219B','B',2,'TWIV'),
  ('220B','B',2,'TWIV'),
  ('221B','B',2,'TWIV'),
  ('222B','B',2,'TWIV'),
  ('223B','B',2,'TWIV'),
  ('224B','B',2,'TWIV'),
  ('226B','B',2,'TWIV');
