create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  role text not null default 'customer' check (role in ('customer','vj','creator','advertiser','enterprise','staff','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.titles (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  description text,
  content_type text not null check (content_type in ('movie','series','live','event','documentary')),
  status text not null default 'draft' check (status in ('draft','pending','published','archived')),
  release_year integer,
  age_rating text,
  country text,
  poster_url text,
  artwork_url text,
  owner_id uuid references public.profiles(id),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles_watchlist (
  profile_id uuid references public.profiles(id) on delete cascade,
  title_id uuid references public.titles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(profile_id,title_id)
);

create table if not exists public.watch_history (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete cascade,
  title_id uuid references public.titles(id) on delete cascade,
  progress_seconds integer not null default 0,
  duration_seconds integer,
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  unique(profile_id,title_id)
);

create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  currency text not null default 'UGX',
  amount integer not null,
  interval text not null default 'month',
  external_price_id text,
  active boolean not null default true
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete cascade,
  plan_id uuid references public.subscription_plans(id),
  status text not null check (status in ('pending','active','cancelled','expired','past_due')),
  external_subscription_id text,
  current_period_end timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id),
  provider text not null,
  provider_reference text unique,
  amount integer not null,
  currency text not null,
  status text not null check (status in ('pending','succeeded','failed','refunded','cancelled')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.titles enable row level security;
alter table public.profiles_watchlist enable row level security;
alter table public.watch_history enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payment_transactions enable row level security;

create policy "Published titles are public" on public.titles for select using (status='published');
create policy "Profiles are readable by owner" on public.profiles for select using (auth.uid()=id);
create policy "Profiles are updated by owner" on public.profiles for update using (auth.uid()=id);
create policy "Watchlist is private" on public.profiles_watchlist for all using (auth.uid()=profile_id) with check (auth.uid()=profile_id);
create policy "History is private" on public.watch_history for all using (auth.uid()=profile_id) with check (auth.uid()=profile_id);
create policy "Subscription plans are public" on public.subscription_plans for select using (active=true);
create policy "Subscriptions are private" on public.subscriptions for select using (auth.uid()=profile_id);
create policy "Transactions are private" on public.payment_transactions for select using (auth.uid()=profile_id);

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into public.profiles(id,display_name) values(new.id,coalesce(new.raw_user_meta_data->>'name',split_part(new.email,'@',1))); return new; end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
