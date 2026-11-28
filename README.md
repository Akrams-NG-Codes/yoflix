# YOFLIX

YOFLIX is a React, TypeScript, and Vite streaming-platform frontend backed by Supabase.

## Run locally

```powershell
npm install
npm run dev
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local` to connect Supabase. Never put a Supabase service-role key or other server secret in a `VITE_` variable.

## Deploy on Vercel

The repository includes `vercel.json` with the Vite production build, `dist` output directory, and SPA route fallback.

1. Import `https://github.com/Akrams-NG-Codes/yoflix` from the Vercel dashboard.
2. Keep the detected Vite settings or use build command `npm run build` and output directory `dist`.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the Vercel project for **Production**, **Preview**, and **Development** as needed. Use the Supabase project URL and public anon/publishable key.
4. Deploy. Vercel will build and deploy pushes to the connected branch; preview deployments are created for other branches and pull requests.
5. Add the deployed Vercel domain to Supabase Auth's allowed redirect URLs and site URL. Include the production domain and any preview domains you intend to use. The app builds auth callback URLs from the current origin.

The Supabase migrations and Edge Functions are separate from the Vercel frontend deployment. Deploy them as documented in [SUPABASE_SETUP.md](./SUPABASE_SETUP.md). Until the remote database schema and functions are deployed, authentication may respond but catalogue and content-management features will not work.

Vercel environment variables prefixed with `VITE_` are embedded in client-side JavaScript at build time. Do not configure service-role keys, payment webhook secrets, or Cloudflare API tokens as Vercel `VITE_` variables. Provider secrets belong in Supabase Edge Function secrets.

## Checks

```powershell
npm test
npm run lint
npm run build
npm run supabase:validate
```
