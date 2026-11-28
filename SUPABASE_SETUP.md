# YOFLIX Supabase Production Setup

Project URL: `https://ljiajddjqhpffjgvvzsz.supabase.co`
Project reference: `ljiajddjqhpffjgvvzsz`

## Current deployed state

- Migrations `202611280001` through `202611280008` are applied to the production database. Local migration `202611280009` adds the public maintenance-status check required by the admin maintenance gate; it must be validated and applied before that gate works in production.
- The six Edge Functions `payment-webhook`, `cloudflare-sign`, `cloudflare-upload`, `video-storage`, `account-export`, and `admin-action` are active.
- Supabase Auth Site URL is `https://yoflix-lemon.vercel.app`, with production `/auth` and `/verify-email` redirects allowed.
- The verified `plusmycode@gmail.com` user has the `admin` role. Sign in and open `/admin` to manage content.
- Vercel Production has `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` configured for this project. The anon key is public; it is not an administrative credential.
- There are currently no titles in the production catalogue.
- Published content is temporarily free for signed-in users while payment checkout is unavailable. `YOFLIX_FREE_PLAYBACK=true` enables this mode; remove or set it to `false` after configuring and testing payment entitlements.

## Google OAuth

The Google provider was still shown as **DISABLED** in the YOFLIX Supabase dashboard when last checked. To enable it:

1. Create a Google OAuth 2.0 Web client in Google Cloud Console.
2. In Supabase Dashboard → Authentication → Sign In / Providers → Google, enter its client ID and client secret, enable Google, and save.
3. In Google Cloud Console, add this authorized redirect URI:
   `https://ljiajddjqhpffjgvvzsz.supabase.co/auth/v1/callback`
4. Configure the OAuth consent screen and audience as appropriate.
5. Test **Continue with Google** on the production YOFLIX site.

Keep the Google client secret in Supabase; never put it in Vercel `VITE_` variables, source files, or chat. Supabase already allows the production app origin for post-login redirects.

## Edge Function provider secrets

The payment webhook secret is not configured in the production Supabase project yet:

```text
PAYMENT_WEBHOOK_SECRET
```

Set them in Supabase Dashboard → Edge Functions → Secrets, or use `npx supabase secrets set` after authenticating the CLI. Configure only credentials for providers you have selected and created. Never expose these secrets to the frontend or Vercel `VITE_` environment.

## Content upload

The `/admin` page is protected by the server-checked `admin`/`super_admin` role. The verified administrator account is `plusmycode@gmail.com`. Verified `creator` and `vj` partners can submit their own titles from `/creator` → **Submit title**; database policies and the upload function limit access to their own pending submissions. Videos use the existing private `creator-submissions` bucket and signed upload URLs, limited to MP4/WebM files up to 50 MiB. This interim path does not transcode or create adaptive streams; uploaded videos must use a browser-supported codec, and storage/egress are subject to your Supabase plan and quotas. Publish only after playback has been verified and rights to distribute the content have been confirmed.

## Repeatable deployment and validation

From the project directory:

```powershell
npx supabase login
npx supabase link --project-ref ljiajddjqhpffjgvvzsz
npx supabase db push --remote
npx supabase functions deploy payment-webhook --remote=ljiajddjqhpffjgvvzsz
npx supabase functions deploy cloudflare-sign --remote=ljiajddjqhpffjgvvzsz
npx supabase functions deploy cloudflare-upload --remote=ljiajddjqhpffjgvvzsz
npx supabase functions deploy video-storage --remote=ljiajddjqhpffjgvvzsz
npx supabase functions deploy account-export --remote=ljiajddjqhpffjgvvzsz
npx supabase functions deploy admin-action --remote=ljiajddjqhpffjgvvzsz
npm run supabase:validate
```

Do not use the CLI `--yes` flag casually against production; review migrations and provider configuration changes first.

## Production acceptance still required

Configure Google OAuth and payment vendors, then test account registration/confirmation/recovery, Google sign-in, admin upload/publish, RLS with a non-admin account, free signed-in playback, payment webhooks, account export/deletion, backups/restores, monitoring, accessibility, browser compatibility, security, and load behavior against the real production services. Disable `YOFLIX_FREE_PLAYBACK` when paid entitlements are enabled.
