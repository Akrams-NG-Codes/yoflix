create or replace function public.is_maintenance_enabled()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select enabled from public.maintenance_state where id = true), false);
$$;

revoke all on function public.is_maintenance_enabled() from public;
grant execute on function public.is_maintenance_enabled() to anon, authenticated;
