-- Rows created automatically for a day count as planned at the start of that day.
create or replace function public.ensure_day(d date) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_id() is null then raise exception 'not allowed'; end if;
  insert into public.room_day (date, room, task, task_at)
  select d, r.num, case when prev.task = 'stayover' then 'stayover'::public.task_t else 'none'::public.task_t end,
         (d::timestamp at time zone 'Europe/Vilnius')
  from public.room r
  left join lateral (select x.task from public.room_day x where x.room = r.num and x.date < d order by x.date desc limit 1) prev on true
  on conflict do nothing;
end $$;
update public.room_day set task_at = (date::timestamp at time zone 'Europe/Vilnius') where task = 'none' and task_at > (date::timestamp at time zone 'Europe/Vilnius');
