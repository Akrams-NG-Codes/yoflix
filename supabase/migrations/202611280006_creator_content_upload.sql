create policy "Partners upload artwork for owned submissions"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'public-artwork'
  and public.is_partner()
  and exists (
    select 1
    from public.titles
    where titles.id::text = (storage.foldername(name))[1]
      and titles.owner_id = auth.uid()
      and titles.status in ('draft', 'pending')
  )
);
