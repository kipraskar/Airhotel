-- Long-stay guests: a room is cleaned every N days between check-in and check-out.
create table public.long_stay (
  id uuid primary key default gen_random_uuid(),
  room text not null references public.room,
  start_date date not null,
  end_date date not null,
  every_days int not null default 3 check (every_days between 1 and 30),
  first_clean date not null,
  note text not null default '' check (length(note) <= 100),
  created_by uuid references public.staff,
  created_at timestamptz not null default now(),
  check (end_date > start_date),
  check (first_clean >= start_date and first_clean <= end_date)
);
create index on public.long_stay (room, end_date);
alter table public.long_stay enable row level security;
create policy "staff read long stays" on public.long_stay for select to authenticated using (public.my_id() is not null);
create policy "bosses write long stays" on public.long_stay for all to authenticated using (public.is_boss()) with check (public.is_boss());
grant select, insert, update, delete on public.long_stay to authenticated;
grant all on public.long_stay to service_role;
alter publication supabase_realtime add table public.long_stay;
