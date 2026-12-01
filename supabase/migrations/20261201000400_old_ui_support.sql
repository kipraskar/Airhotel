-- Support for the classic screen layout.
alter type public.event_kind add value if not exists 'comment';
alter type public.event_kind add value if not exists 'photo';
