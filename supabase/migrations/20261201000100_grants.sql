-- New projects don't expose tables to the API by default: grant exactly what the app uses.
-- Row level security still decides which rows each person may touch.
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant select on public.room, public.staff, public.room_day, public.cleaning, public.room_event,
  public.chat_message, public.chat_read to authenticated;
grant insert, update, delete on public.room_day, public.cleaning to authenticated;
grant update, delete on public.room_event to authenticated;
grant insert on public.chat_message to authenticated;
grant insert, update on public.chat_read to authenticated;
