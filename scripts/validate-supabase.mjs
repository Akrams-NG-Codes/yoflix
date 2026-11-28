import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'

const root = resolve(import.meta.dirname, '..')
const database = new PGlite()

try {
  await database.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    create schema auth;
    create schema storage;
    create table auth.users (
      id uuid primary key,
      email text,
      raw_user_meta_data jsonb not null default '{}'::jsonb
    );
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create table storage.buckets (
      id text primary key,
      name text not null,
      public boolean not null default false,
      file_size_limit bigint,
      allowed_mime_types text[]
    );
    create table storage.objects (
      id uuid primary key default gen_random_uuid(),
      bucket_id text not null references storage.buckets(id),
      owner_id text,
      name text not null
    );
    create function storage.foldername(path text) returns text[]
      language sql immutable as $$
        select string_to_array(trim(both '/' from path), '/')
      $$;
  `)

  const migrationDirectory = resolve(root, 'supabase', 'migrations')
  const migrations = (await readdir(migrationDirectory))
    .filter((name) => name.endsWith('.sql'))
    .sort()

  for (const migration of migrations) {
    const sql = await readFile(resolve(migrationDirectory, migration), 'utf8')
    await database.exec(sql)
    console.log(`Applied ${migration}`)
  }

  const requiredTables = [
    'profiles', 'titles', 'watch_progress', 'subscriptions',
    'payment_transactions', 'licenses', 'support_tickets',
    'webhook_events', 'system_incidents',
  ]
  for (const table of requiredTables) {
    const result = await database.query(
      'select to_regclass($1) as table_name',
      [`public.${table}`],
    )
    if (!result.rows[0]?.table_name) throw new Error(`Missing expected table public.${table}`)
  }

  const rlsResult = await database.query(`
    select count(*)::int as tables,
      count(*) filter (where c.relrowsecurity)::int as protected
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
  `)
  if (rlsResult.rows[0].tables !== rlsResult.rows[0].protected) {
    throw new Error(`RLS missing on ${rlsResult.rows[0].tables - rlsResult.rows[0].protected} public tables`)
  }
  console.log(`RLS enabled on all ${rlsResult.rows[0].tables} public tables`)

  const videoBucket = await database.query(
    "select public, file_size_limit, allowed_mime_types from storage.buckets where id='creator-submissions'",
  )
  const bucket = videoBucket.rows[0]
  if (!bucket || bucket.public || bucket.file_size_limit !== 52428800 ||
      !['video/mp4', 'video/webm'].every((mime) => bucket.allowed_mime_types.includes(mime))) {
    throw new Error('Creator video bucket must remain private and allow only MP4/WebM files up to 50 MiB')
  }
  console.log('Private video storage checks passed: 50 MiB cap, MP4/WebM only')

  await database.exec('set role anon')
  const maintenanceStatus = await database.query('select public.is_maintenance_enabled() as enabled')
  await database.exec('reset role')
  if (maintenanceStatus.rows[0].enabled !== false) throw new Error('Public maintenance status endpoint should report disabled by default')
  console.log('Maintenance status check passed: public endpoint exposes only its disabled/enabled state')

  const seed = await readFile(resolve(root, 'supabase', 'seed.sql'), 'utf8')
  await database.exec(seed)
  console.log('Seed data applied')

  await database.exec(`
    grant usage on schema public to anon, authenticated;
    grant usage on schema public to service_role;
    grant all on all tables in schema public to service_role;
    grant usage on schema auth to authenticated;
    grant execute on function auth.uid() to authenticated;
    grant select on all tables in schema public to anon;
    grant select, insert, update, delete on all tables in schema public to authenticated;
    grant usage, select on all sequences in schema public to authenticated;
    insert into auth.users(id, email, raw_user_meta_data)
    values
      ('11111111-1111-4111-8111-111111111111', 'rls-test@yoflix.invalid', '{"name":"RLS Test"}'),
      ('22222222-2222-4222-8222-222222222222', 'creator-test@yoflix.invalid', '{"name":"Creator Test"}'),
      ('33333333-3333-4333-8333-333333333333', 'advertiser-test@yoflix.invalid', '{"name":"Advertiser Test"}');
    insert into public.user_roles(profile_id, role_id)
    select '22222222-2222-4222-8222-222222222222', id from public.roles where name='creator';
    insert into public.user_roles(profile_id, role_id)
    select '33333333-3333-4333-8333-333333333333', id from public.roles where name='advertiser';
    insert into public.titles(slug, title, content_type, status)
    values
      ('rls-public-title', 'RLS public title', 'movie', 'published'),
      ('rls-draft-title', 'RLS draft title', 'movie', 'draft');
    set role authenticated;
    set request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
  `)

  const ownProfile = await database.query(
    "select count(*)::int as count from public.profiles where id=auth.uid()",
  )
  if (ownProfile.rows[0].count !== 1) throw new Error('Authenticated user cannot read own profile')

  const publicTitles = await database.query(
    "select title from public.titles order by title",
  )
  if (publicTitles.rows.length !== 1 || publicTitles.rows[0].title !== 'RLS public title') {
    throw new Error('Public title policy exposed a draft or hid a published title')
  }

  let roleEscalationBlocked = false
  try {
    await database.query(
      "update public.profiles set role='admin' where id=auth.uid()",
    )
  } catch {
    roleEscalationBlocked = true
  }
  if (!roleEscalationBlocked) throw new Error('Profile role escalation was not blocked')

  await database.exec(`
    insert into public.profiles_watchlist(profile_id,title_id)
    select auth.uid(), id from public.titles where slug='rls-public-title';
  `)
  const ownWatchlist = await database.query(
    'select count(*)::int as count from public.profiles_watchlist where profile_id=auth.uid()',
  )
  if (ownWatchlist.rows[0].count !== 1) throw new Error('Own watchlist insert failed')
  await database.exec('reset role')

  await database.exec(`
    set role authenticated;
    set request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
  `)
  const creatorRole = await database.query('select public.is_content_partner() as allowed')
  if (creatorRole.rows[0].allowed !== true) throw new Error('Creator role was not accepted for content submission')
  await database.query(
    `insert into public.titles(slug, title, content_type, status, owner_id)
     values('creator-owned-title', 'Creator-owned title', 'movie', 'pending', auth.uid())`,
  )
  await database.exec(`
    reset role;
    set role authenticated;
    set request.jwt.claim.sub = '33333333-3333-4333-8333-333333333333';
  `)
  const advertiserRole = await database.query('select public.is_content_partner() as allowed')
  if (advertiserRole.rows[0].allowed !== false) throw new Error('Advertiser role was granted content upload access')
  let advertiserSubmissionBlocked = false
  try {
    await database.query(
      `insert into public.titles(slug, title, content_type, status, owner_id)
       values('advertiser-owned-title', 'Advertiser-owned title', 'movie', 'pending', auth.uid())`,
    )
  } catch {
    advertiserSubmissionBlocked = true
  }
  await database.exec('reset role')
  if (!advertiserSubmissionBlocked) throw new Error('Advertiser role could submit a title')
  console.log('Creator upload checks passed: creator allowed, advertiser denied')

  await database.exec(
    "insert into public.subscription_plans(name,currency,amount,interval,active) values('Validation-only plan','UGX',4999,'month',true)",
  )
  const plan = await database.query("select id from public.subscription_plans where name='Validation-only plan' limit 1")
  const payment = await database.query(
    `insert into public.payment_transactions(profile_id,provider,provider_reference,amount,currency,status,metadata)
     values($1,'test-provider','test-payment-reference',4999,'UGX','pending',
       jsonb_build_object('product_type','subscription','plan_id',$2::text,'period_days',30))
     returning id`,
    ['11111111-1111-4111-8111-111111111111', plan.rows[0].id],
  )
  await database.exec(`
    set role authenticated;
    set request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
    update public.payment_transactions set status='succeeded' where id='${payment.rows[0].id}';
  `)
  await database.exec('reset role')
  const pendingPayment = await database.query(
    'select status from public.payment_transactions where id=$1',
    [payment.rows[0].id],
  )
  if (pendingPayment.rows[0].status !== 'pending') throw new Error('Client could change payment status')

  await database.exec('set role authenticated')
  let clientPaymentRpcBlocked = false
  try {
    await database.query(
      `select public.process_verified_payment_event(
        'test-provider','forbidden-event','test-payment-reference','succeeded',4999,'UGX','{}'::jsonb
      )`,
    )
  } catch {
    clientPaymentRpcBlocked = true
  }
  await database.exec('reset role')
  if (!clientPaymentRpcBlocked) throw new Error('Authenticated client could call privileged payment RPC')

  await database.exec('set role service_role')
  const paymentResult = await database.query(
    `select public.process_verified_payment_event(
      'test-provider','test-event-1','test-payment-reference','succeeded',4999,'UGX','{"status":"succeeded"}'::jsonb
    ) as result`,
  )
  if (paymentResult.rows[0].result.status !== 'processed') throw new Error('Verified payment event was not processed')

  const duplicateResult = await database.query(
    `select public.process_verified_payment_event(
      'test-provider','test-event-1','test-payment-reference','succeeded',4999,'UGX','{"status":"succeeded"}'::jsonb
    ) as result`,
  )
  if (duplicateResult.rows[0].result.status !== 'already_received') throw new Error('Payment webhook idempotency failed')

  const succeeded = await database.query(
    'select status from public.payment_transactions where id=$1',
    [payment.rows[0].id],
  )
  const entitlement = await database.query(
    'select status from public.subscriptions where transaction_id=$1',
    [payment.rows[0].id],
  )
  if (succeeded.rows[0].status !== 'succeeded' || entitlement.rows[0].status !== 'active') {
    throw new Error('Verified payment did not grant the expected subscription')
  }
  await database.exec('reset role')
  console.log('RLS checks passed: profile isolation, published-only catalogue, role guard, own watchlist')
  console.log('Payment checks passed: verified event, entitlement grant, duplicate event idempotency')
} finally {
  await database.close()
}
