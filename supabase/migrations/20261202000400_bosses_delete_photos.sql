-- Admins/manager may delete photos (the app removes the file when a photo is removed from a room).
create policy "bosses delete photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and public.is_boss());
