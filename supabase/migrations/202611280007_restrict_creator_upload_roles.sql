create or replace function public.is_content_partner()
returns boolean language sql stable security definer set search_path=public as $$
  select public.has_role('creator') or public.has_role('vj');
$$;

drop policy if exists "Partners submit owned titles" on public.titles;
create policy "Content partners submit owned titles" on public.titles
for insert to authenticated
with check (
  owner_id = auth.uid()
  and status in ('draft', 'pending')
  and public.is_content_partner()
);

drop policy if exists "Partners update owned submissions" on public.titles;
create policy "Content partners update owned submissions" on public.titles
for update to authenticated
using (
  owner_id = auth.uid()
  and status in ('draft', 'pending')
  and public.is_content_partner()
)
with check (
  owner_id = auth.uid()
  and status in ('draft', 'pending')
  and public.is_content_partner()
);

drop policy if exists "Partners upload artwork for owned submissions" on storage.objects;
create policy "Content partners upload artwork for owned submissions"
on storage.objects
for insert to authenticated
with check (
  bucket_id = 'public-artwork'
  and public.is_content_partner()
  and exists (
    select 1
    from public.titles
    where titles.id::text = (storage.foldername(name))[1]
      and titles.owner_id = auth.uid()
      and titles.status in ('draft', 'pending')
  )
);
