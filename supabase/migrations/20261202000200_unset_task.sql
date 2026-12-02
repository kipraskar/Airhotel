-- "Nepasirinkta": a new day's room whose task the admin still has to choose.
alter type public.task_t add value if not exists 'unset';
