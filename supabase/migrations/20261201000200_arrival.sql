-- "Įvažiuojantis": a guest arrives today, so the room is cleaned first.
alter type public.task_t add value if not exists 'arrival' before 'checkout';
