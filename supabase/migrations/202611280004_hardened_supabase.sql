-- YOFLIX Supabase hardening, storage, roles, entitlements, and automation

insert into public.roles(name,permissions)
values
('super_admin','{"*":true}'::jsonb),('admin','{"content":true,"users":true,"billing":true,"support":true}'::jsonb),
('content_manager','{"content":true,"video":true,"licensing":true}'::jsonb),('finance_manager','{"billing":true,"refunds":true,"reports":true}'::jsonb),
('customer_support','{"support":true,"users":"limited"}'::jsonb),('moderator','{"moderation":true}'::jsonb),('analyst','{"analytics":true}'::jsonb),
('vj','{"portfolio":true,"submissions":true,"earnings":"own"}'::jsonb),('creator','{"portfolio":true,"submissions":true,"earnings":"own"}'::jsonb),
('advertiser','{"campaigns":"own","reports":"own"}'::jsonb),('enterprise','{"organization":"own","reports":"own"}'::jsonb)
 on conflict(name) do update set permissions=excluded.permissions;

create or replace function public.has_role(required text)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.user_roles ur join public.roles r on r.id=ur.role_id where ur.profile_id=auth.uid() and r.name=required)
  or exists(select 1 from public.profiles p where p.id=auth.uid() and p.role=required);
$$;

create or replace function public.has_admin_access()
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.user_roles ur join public.roles r on r.id=ur.role_id where ur.profile_id=auth.uid() and r.name in ('super_admin','admin'))
  or exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin');
$$;

create or replace function public.is_partner()
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.user_roles ur join public.roles r on r.id=ur.role_id where ur.profile_id=auth.uid() and r.name in ('vj','creator','advertiser','enterprise'));
$$;

create or replace function public.guard_profile_role_changes()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.role is distinct from old.role and not public.has_admin_access() then
    raise exception 'Only an administrator can change a profile role';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_profile_role_changes on public.profiles;
create trigger guard_profile_role_changes before update on public.profiles
for each row execute function public.guard_profile_role_changes();

alter table public.user_roles enable row level security;
alter table public.roles enable row level security;
create policy "Roles readable to authenticated users" on public.roles for select to authenticated using(true);
create policy "Users can view own assigned roles" on public.user_roles for select to authenticated using(profile_id=auth.uid());
create policy "Administrators manage role assignments" on public.user_roles for all to authenticated
  using(public.has_admin_access()) with check(public.has_admin_access());

create policy "Administrators manage titles" on public.titles for all to authenticated
  using(public.has_admin_access()) with check(public.has_admin_access());
create policy "Partners view owned titles" on public.titles for select to authenticated using(owner_id=auth.uid());
create policy "Partners submit owned titles" on public.titles for insert to authenticated
  with check(owner_id=auth.uid() and status in ('draft','pending') and public.is_partner());
create policy "Partners update owned submissions" on public.titles for update to authenticated
  using(owner_id=auth.uid() and status in ('draft','pending') and public.is_partner())
  with check(owner_id=auth.uid() and status in ('draft','pending') and public.is_partner());

do $$
declare table_name text;
begin
  foreach table_name in array array[
    'movies','seasons','episodes','genres','categories','countries','languages','movie_versions',
    'vjs','creators','studios','cast_members','directors','content_assets','audio_tracks','subtitles',
    'ratings','reviews','comments','comment_reports','streaming_sessions','playback_events',
    'payment_methods','payment_events','refunds','event_tickets','vouchers','advertisements',
    'ad_impressions','ad_clicks','referrals','referral_codes','creator_earnings','creator_payouts',
    'enterprise_contracts','notification_delivery','notification_preferences','support_messages',
    'content_reports','upload_jobs','video_assets','live_programmes','webhook_events','system_incidents',
    'app_settings','licenses','user_profiles','rentals','purchases','gift_cards','loyalty_accounts',
    'loyalty_transactions','live_channels','live_events','watch_parties','watch_party_members',
    'ad_campaigns','enterprise_clients','staff_roles','audit_logs','support_tickets','devices','sessions',
    'watchlists','watchlist_items','watch_progress'
  ] loop
    if to_regclass(format('public.%I', table_name)) is not null then
      execute format('alter table public.%I enable row level security', table_name);
      execute format(
        'create policy %I on public.%I for all to authenticated using(public.has_admin_access()) with check(public.has_admin_access())',
        'Admin access ' || table_name, table_name
      );
    end if;
  end loop;
end
$$;

create or replace function public.update_updated_at()
returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end; $$;

alter table public.profiles add column if not exists deleted_at timestamptz;
alter table public.profiles add column if not exists data_export_requested_at timestamptz;
alter table public.profiles add column if not exists profile_pin_hash text;

create table if not exists public.login_history(id uuid primary key default gen_random_uuid(),profile_id uuid references public.profiles(id) on delete cascade,ip_hash text,user_agent text,country text,suspicious boolean default false,success boolean default true,created_at timestamptz default now());
create table if not exists public.notification_delivery(id uuid primary key default gen_random_uuid(),profile_id uuid references public.profiles(id) on delete cascade,channel text not null,template text not null,status text default 'pending',provider_reference text,error text,metadata jsonb default '{}'::jsonb,created_at timestamptz default now(),updated_at timestamptz default now());
create table if not exists public.referral_rewards(id uuid primary key default gen_random_uuid(),referral_id uuid references public.referrals(id),reward_profile_id uuid references public.profiles(id),points integer,currency text,amount integer,status text default 'pending',created_at timestamptz default now());
create table if not exists public.idempotency_keys(key text primary key,operation text not null,result jsonb not null,expires_at timestamptz not null,created_at timestamptz default now());
create table if not exists public.maintenance_state(id boolean primary key default true,enabled boolean not null default false,message text,updated_at timestamptz default now());
insert into public.maintenance_state(id,enabled,message) values(true,false,'Maintenance is inactive') on conflict(id) do nothing;
alter table public.maintenance_state enable row level security;
alter table public.idempotency_keys enable row level security;
create policy "Administrators view login history" on public.login_history for select to authenticated using(public.has_admin_access());
create policy "Administrators view notification deliveries" on public.notification_delivery for select to authenticated using(public.has_admin_access());
create policy "Administrators manage referral rewards" on public.referral_rewards for all to authenticated
  using(public.has_admin_access()) with check(public.has_admin_access());
create policy "Administrators manage maintenance state" on public.maintenance_state for all to authenticated
  using(public.has_admin_access()) with check(public.has_admin_access());

alter table public.subscriptions add column if not exists transaction_id uuid references public.payment_transactions(id);
alter table public.rentals add column if not exists transaction_id uuid references public.payment_transactions(id);
alter table public.purchases add column if not exists transaction_id uuid references public.payment_transactions(id);
create unique index if not exists subscriptions_transaction_id_idx on public.subscriptions(transaction_id) where transaction_id is not null;
create unique index if not exists rentals_transaction_id_idx on public.rentals(transaction_id) where transaction_id is not null;
create unique index if not exists purchases_transaction_id_idx on public.purchases(transaction_id) where transaction_id is not null;

alter table public.login_history enable row level security;
alter table public.notification_delivery enable row level security;
alter table public.referral_rewards enable row level security;
create policy "Own login history" on public.login_history for select using(auth.uid()=profile_id);
create policy "Own notification deliveries" on public.notification_delivery for select using(auth.uid()=profile_id);
create policy "Own referral rewards" on public.referral_rewards for select using(auth.uid()=reward_profile_id);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values
('public-artwork','public-artwork',true,10485760,array['image/jpeg','image/png','image/webp']),
('creator-submissions','creator-submissions',false,536870912,null),
('licensing-documents','licensing-documents',false,20971520,array['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
 on conflict(id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

create policy "Public artwork read" on storage.objects for select using(bucket_id='public-artwork');
create policy "Authenticated artwork upload" on storage.objects for insert to authenticated with check(bucket_id='public-artwork' and public.is_partner());
create policy "Creator owns submission" on storage.objects for all to authenticated using(bucket_id='creator-submissions' and owner_id=auth.uid()::text) with check(bucket_id='creator-submissions' and owner_id=auth.uid()::text);
create policy "Partner owns license document" on storage.objects for all to authenticated using(bucket_id='licensing-documents' and owner_id=auth.uid()::text) with check(bucket_id='licensing-documents' and owner_id=auth.uid()::text);

create or replace function public.request_account_export()
returns jsonb language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 update public.profiles set data_export_requested_at=now() where id=auth.uid();
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata) values(auth.uid(),'request_data_export','profile',auth.uid()::text,'{}'::jsonb);
 return jsonb_build_object('status','queued');
end;$$;

create or replace function public.request_account_deletion()
returns jsonb language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 update public.profiles set deleted_at=now() where id=auth.uid();
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata) values(auth.uid(),'request_account_deletion','profile',auth.uid()::text,'{}'::jsonb);
 return jsonb_build_object('status','requested');
end;$$;

create or replace function public.record_watch_progress(p_profile uuid,p_title uuid,p_version uuid,p_episode uuid,p_position integer,p_duration integer,p_completed boolean)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_result jsonb; begin
 if auth.uid() is distinct from p_profile then raise exception 'Cannot update another profile watch state'; end if;
 insert into public.watch_progress(profile_id,title_id,version_id,episode_id,position_seconds,duration_seconds,completed)
 values(p_profile,p_title,p_version,p_episode,greatest(p_position,0),greatest(p_duration,0),p_completed)
 on conflict(profile_id,title_id,episode_id) do update set position_seconds=greatest(public.watch_progress.position_seconds,excluded.position_seconds),duration_seconds=excluded.duration_seconds,completed=excluded.completed,updated_at=now();
 v_result=(select row_to_json(w) from public.watch_progress w where w.profile_id=p_profile and w.title_id=p_title and w.episode_id is not distinct from p_episode);
 return coalesce(v_result,'{}'::jsonb);end;$$;

create or replace function public.rent_entitled(p_profile uuid,p_title uuid,p_rental uuid)
returns boolean language sql stable security definer set search_path=public as $$
 select auth.uid() is not distinct from p_profile and exists(select 1 from public.rentals r where r.profile_id=p_profile and r.title_id=p_title and r.id=p_rental and r.status='active' and r.expires_at>now());
$$;

create or replace function public.purchase_entitled(p_profile uuid,p_title uuid)
returns boolean language sql stable security definer set search_path=public as $$
 select auth.uid() is not distinct from p_profile and exists(select 1 from public.purchases p where p.profile_id=p_profile and p.title_id=p_title and p.status='active');
$$;

create or replace function public.subscription_entitled(p_profile uuid)
returns boolean language sql stable security definer set search_path=public as $$
 select auth.uid() is not distinct from p_profile and exists(select 1 from public.subscriptions s where s.profile_id=p_profile and s.status='active' and (s.current_period_end is null or s.current_period_end>now()));
$$;

create or replace function public.process_verified_payment_event(
  p_provider text, p_event_id text, p_reference text, p_status text,
  p_amount integer, p_currency text, p_payload jsonb
)
returns jsonb language plpgsql security definer set search_path=public as $$
declare
  v_event_id uuid;
  v_transaction public.payment_transactions%rowtype;
  v_product text;
  v_title_id uuid;
  v_period_days integer;
  v_rental_hours integer;
begin
  if p_status not in ('pending','succeeded','failed','refunded','cancelled') then
    raise exception 'Unsupported payment status';
  end if;

  insert into public.webhook_events(provider,provider_event_id,signature_verified,processed,body)
  values(p_provider,p_event_id,true,false,p_payload)
  on conflict(provider_event_id) do nothing
  returning id into v_event_id;

  if v_event_id is null then
    return jsonb_build_object('status','already_received');
  end if;

  select * into v_transaction from public.payment_transactions
    where provider_reference=p_reference and provider=p_provider for update;
  if not found then raise exception 'Payment transaction not found'; end if;
  if v_transaction.amount <> p_amount or upper(v_transaction.currency) <> upper(p_currency) then
    raise exception 'Payment amount or currency mismatch';
  end if;

  if v_transaction.status='succeeded' and p_status not in ('succeeded','refunded') then
    update public.webhook_events set processed=true where id=v_event_id;
    return jsonb_build_object('status','stale_event_ignored');
  end if;
  if v_transaction.status='succeeded' and p_status='succeeded' then
    update public.webhook_events set processed=true where id=v_event_id;
    return jsonb_build_object('status','already_applied');
  end if;

  update public.payment_transactions set status=p_status where id=v_transaction.id;
  v_product := v_transaction.metadata->>'product_type';
  v_title_id := nullif(v_transaction.metadata->>'title_id','')::uuid;

  if p_status='succeeded' and v_product='subscription' then
    if nullif(v_transaction.metadata->>'plan_id','') is null then raise exception 'Missing subscription plan'; end if;
    v_period_days := greatest(coalesce(nullif(v_transaction.metadata->>'period_days','')::integer,30),1);
    insert into public.subscriptions(profile_id,plan_id,status,transaction_id,current_period_end)
    values(v_transaction.profile_id,(v_transaction.metadata->>'plan_id')::uuid,'active',v_transaction.id,now()+make_interval(days=>v_period_days))
    on conflict(transaction_id) where transaction_id is not null do update
      set status='active',current_period_end=excluded.current_period_end;
  elsif p_status='succeeded' and v_product='rental' then
    if v_title_id is null then raise exception 'Missing rental title'; end if;
    v_rental_hours := greatest(coalesce(nullif(v_transaction.metadata->>'rental_hours','')::integer,48),1);
    insert into public.rentals(profile_id,title_id,amount,currency,expires_at,status,transaction_id)
    values(v_transaction.profile_id,v_title_id,v_transaction.amount,v_transaction.currency,now()+make_interval(hours=>v_rental_hours),'active',v_transaction.id)
    on conflict(transaction_id) where transaction_id is not null do update set status='active',expires_at=excluded.expires_at;
  elsif p_status='succeeded' and v_product='purchase' then
    if v_title_id is null then raise exception 'Missing purchase title'; end if;
    insert into public.purchases(profile_id,title_id,amount,currency,status,transaction_id)
    values(v_transaction.profile_id,v_title_id,v_transaction.amount,v_transaction.currency,'active',v_transaction.id)
    on conflict(transaction_id) where transaction_id is not null do update set status='active';
  elsif p_status='succeeded' then
    raise exception 'Unsupported payment product type';
  elsif p_status='refunded' then
    update public.subscriptions set status='cancelled' where transaction_id=v_transaction.id;
    update public.rentals set status='refunded' where transaction_id=v_transaction.id;
    update public.purchases set status='refunded' where transaction_id=v_transaction.id;
  end if;

  update public.webhook_events set processed=true where id=v_event_id;
  return jsonb_build_object('status','processed','transaction_id',v_transaction.id);
end;
$$;
revoke all on function public.process_verified_payment_event(text,text,text,text,integer,text,jsonb) from public, anon, authenticated;
grant execute on function public.process_verified_payment_event(text,text,text,text,integer,text,jsonb) to service_role;

create index if not exists titles_status_idx on public.titles(status,release_year);
create index if not exists titles_slug_idx on public.titles(slug);
create index if not exists watch_progress_profile_idx on public.watch_progress(profile_id,updated_at desc);
create index if not exists payment_transactions_reference_idx on public.payment_transactions(provider_reference);
create index if not exists subscriptions_profile_status_idx on public.subscriptions(profile_id,status,current_period_end);
create index if not exists rentals_profile_expiry_idx on public.rentals(profile_id,status,expires_at);
create index if not exists audit_logs_created_idx on public.audit_logs(created_at desc);
create index if not exists support_tickets_status_idx on public.support_tickets(status,priority);
