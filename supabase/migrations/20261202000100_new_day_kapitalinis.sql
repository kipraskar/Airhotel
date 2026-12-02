-- Every new day starts with all rooms "Kapitalinis", except long-stay rooms, which follow their schedule.
-- Rows already set for that day (e.g. marked by the night shift before midnight) are kept.
create extension if not exists pg_cron;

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
           order by ls.start_date desc limit 1), 'deep'::public.task_t),
         (d::timestamp at time zone 'Europe/Vilnius')
  from public.room r
  on conflict do nothing;
$$;
revoke execute on function public.prepare_day(date) from public, anon, authenticated;

create or replace function public.ensure_day(d date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_id() is null then raise exception 'not allowed'; end if;
  perform public.prepare_day(d);
end $$;

-- Runs just after midnight Lithuanian time (21:01 UTC in summer, 22:01 UTC in winter; the other run is a no-op).
select cron.schedule('airhotel-new-day', '1 21,22 * * *',
  $$select public.prepare_day((now() at time zone 'Europe/Vilnius')::date)$$);
