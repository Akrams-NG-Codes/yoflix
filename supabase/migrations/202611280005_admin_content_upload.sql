create policy "Administrators upload public artwork"
on storage.objects
for insert
to authenticated
with check (bucket_id = 'public-artwork' and public.has_admin_access());

create policy "Administrators update public artwork"
on storage.objects
for update
to authenticated
using (bucket_id = 'public-artwork' and public.has_admin_access())
with check (bucket_id = 'public-artwork' and public.has_admin_access());
