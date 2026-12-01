-- When the room's status (task) was last set; a cleaning after this time shows the room as "Tvarkinga".
alter table public.room_day add column if not exists task_at timestamptz not null default now();
alter table public.room_day drop constraint if exists room_day_note_check;
alter table public.room_day add constraint room_day_note_check check (length(note) <= 500);

-- Per-person "notifications read up to" marker (the old app marked them read for everyone).
create table if not exists public.notif_read (
  staff_id uuid primary key references public.staff on delete cascade,
  at timestamptz not null default now()
);
alter table public.notif_read enable row level security;
create policy "staff read notif_read" on public.notif_read for select to authenticated using (public.my_id() is not null);
create policy "staff mark own notif" on public.notif_read for insert to authenticated with check (staff_id = public.my_id());
create policy "staff update own notif" on public.notif_read for update to authenticated using (staff_id = public.my_id()) with check (staff_id = public.my_id());
grant select, insert, update on public.notif_read to authenticated;
grant all on public.notif_read to service_role;
alter publication supabase_realtime add table public.notif_read;

-- Anyone on staff can write the room comment and extras (baby cot, pets). A changed comment notifies admins.
create or replace function public.save_room_info(d date, p_room text, p_note text, p_baby_cot boolean, p_pets boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.my_id();
  old_note text;
begin
  if me is null then raise exception 'not allowed'; end if;
  perform public.ensure_day(d);
  select note into old_note from public.room_day where date = d and room = p_room;
  update public.room_day set note = left(coalesce(p_note, ''), 500), baby_cot = p_baby_cot, pets = p_pets, updated_at = now()
  where date = d and room = p_room;
  if coalesce(p_note, '') <> '' and coalesce(p_note, '') <> coalesce(old_note, '') then
    insert into public.room_event (date, room, by, kind, note) values (d, p_room, me, 'comment', left(p_note, 500));
  end if;
end $$;

-- Cleaner removes her own "Neįsileista" mark for a room on a day.
create or replace function public.clear_dnd(d date, p_room text) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.room_event where date = d and room = p_room and kind = 'dnd' and (by = public.my_id() or public.is_boss());
end $$;

grant execute on function public.save_room_info, public.clear_dnd to authenticated;
revoke execute on function public.save_room_info, public.clear_dnd from anon, public;
