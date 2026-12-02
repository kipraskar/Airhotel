-- New days start with every room "Nepasirinkta" (unset); long-stay rooms follow their schedule.
create or replace function public.prepare_day(d date) returns void
language sql security definer set search_path = public as $$
  insert into public.room_day (date, room, task, task_at)
  select d, r.num,
         coalesce((
           select (case
                     when d = ls.end_date then 'deep'
                     when d < ls.first_clean then 'none'
                     when (d - ls.first_clean) % ls.every_days = 0 then 'stayover'
                     else 'none' end)::public.task_t
           from public.long_stay ls
           where ls.room = r.num and d between ls.start_date and ls.end_date
           order by ls.start_date desc limit 1), 'unset'::public.task_t),
         (d::timestamp at time zone 'Europe/Vilnius')
  from public.room r
  on conflict do nothing;
$$;
revoke execute on function public.prepare_day(date) from public, anon, authenticated;

-- A cleaner may still clean an undecided room; it then counts as a full clean ("Kapitalinis").
create or replace function public.start_cleaning(p_id uuid, d date, p_room text) returns text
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
  update public.room_day set guest_out = true, updated_at = now() where date = d and room = p_room and task <> 'stayover';
  select task into t from public.room_day where date = d and room = p_room;
  insert into public.cleaning (id, date, room, cleaner_id, task)
  values (p_id, d, p_room, me, case when t is null or t in ('none', 'unset') then 'deep'::public.task_t else t end);
  return 'ok';
exception when unique_violation then
  return 'taken';
end $$;
