# Supabase Deployment Setup

Project URL: `https://ljiajddjqhpffjgvvzsz.supabase.co`

## Frontend configuration
The project URL and public anon key are configured in the ignored local `.env.local` file. Do not copy its key into source control.

Only the public anon/publishable key belongs in VITE variables. Never place service-role credentials in frontend files.

## Deploy database
The migrations and seed have been executed against an embedded PostgreSQL engine with RLS and payment-idempotency checks. The configured Supabase Auth API responds successfully. The remote REST API currently reports that `public.titles` is absent, so the schema is **not deployed remotely**.

Remote deployment requires a Supabase management login and database password. The anon key is intentionally insufficient for schema deployment. Authenticate interactively in the terminal:

```powershell
npx supabase login
npx supabase link --project-ref ljiajddjqhpffjgvvzsz
npm run supabase:push
```

The CLI will request the database password when needed. Do not paste either credential in chat or commit them into files.

Migrations are in `supabase/migrations` and seed data is in `supabase/seed.sql`.
Run `npm run supabase:validate` to replay the SQL locally in embedded PostgreSQL and exercise RLS/payment behavior. `supabase start` additionally requires Docker Desktop or Podman.

## Configure Auth
In Supabase Dashboard, enable email confirmation, Google OAuth if required, and add production redirect URLs:
- `https://yoflix-lemon.vercel.app/auth`
- `https://yoflix-lemon.vercel.app/verify-email`

The production Site URL and redirect allow list have been configured for `https://yoflix-lemon.vercel.app`. Add any Vercel preview domains you need to the redirect URL allow list. The frontend sets OAuth and verification redirect URLs to the current deployment origin.

## Configure Google sign-in
Google sign-in must be enabled separately; the frontend cannot enable a Supabase OAuth provider. Create a Google OAuth 2.0 Web client in Google Cloud Console, then:

1. In Supabase Dashboard → Authentication → Sign In / Providers → Google, enable Google and enter the Google client ID and client secret. Keep the secret in Supabase; do not put it in Vercel or a `VITE_` variable.
2. In Google Cloud Console, add this Supabase callback URL as an authorized redirect URI: `https://ljiajddjqhpffjgvvzsz.supabase.co/auth/v1/callback`.
3. Configure the Google OAuth consent screen and publish/authorize the app as required for your intended audience.
4. Save the provider settings, then retry **Continue with Google** on the production site.

The app's Google OAuth redirect returns to the current YOFLIX origin. Supabase already has `https://yoflix-lemon.vercel.app` as its Site URL and `/auth` and `/verify-email` in its redirect allow list.

## Configure Edge Function secrets
Use Supabase Dashboard or `npx supabase secrets set` after authenticating the CLI:

```text
PAYMENT_WEBHOOK_SECRET
CLOUDFLARE_ACCOUNT_ID
CLOUDFLARE_STREAM_TOKEN
```

The Supabase URL, anon key, and service-role key are automatically available to deployed Edge Functions.

## Deploy Edge Functions
Run:

```bash
npx supabase functions deploy payment-webhook --project-ref ljiajddjqhpffjgvvzsz
npx supabase functions deploy cloudflare-sign --project-ref ljiajddjqhpffjgvvzsz
npx supabase functions deploy cloudflare-upload --project-ref ljiajddjqhpffjgvvzsz
npx supabase functions deploy account-export --project-ref ljiajddjqhpffjgvvzsz
npx supabase functions deploy admin-action --project-ref ljiajddjqhpffjgvvzsz
```

The admin content dashboard is available at `/admin`. An administrator must be assigned the `admin` or `super_admin` role before access is granted. The content workflow creates a draft title, uploads artwork to the `public-artwork` bucket, and requests a Cloudflare Stream direct-upload URL for the video. The `CLOUDFLARE_STREAM_TOKEN` must have Stream write/read permissions. Video files are currently limited to 200 MB per browser upload; larger files require a resumable/TUS upload workflow. After upload, use **Check video status** and publish only after Cloudflare reports the asset ready.

## Security verification before launch
- Confirm RLS is enabled on every table.
- Grant an initial super-admin role through a server-only SQL operation.
- Configure payment webhook signatures and idempotency.
- Configure Cloudflare signed playback and DRM only after provider setup.
- Test registration, email confirmation, password recovery, RLS, storage uploads, account export/deletion, and admin actions.

## What remains blocked
- Remote schema deployment and Edge Function deployment until the project owner authenticates the Supabase CLI and provides the database password locally.
- Real email/OAuth, payment, and Cloudflare operation until those provider credentials and merchant approvals are configured.
- The project is not commercially production-ready until live migrations, security tests, provider verification, backup/restore, monitoring, and legal review are complete.
