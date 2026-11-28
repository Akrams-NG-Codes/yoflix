import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.119.2'

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const auth = request.headers.get('Authorization')
  if (!auth) return new Response('Unauthorized', { status: 401 })
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } })
  const service = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })
  const body = await request.json()
  const titleId = String(body.title_id ?? '')
  if (!titleId) return new Response('title_id is required', { status: 400 })

  const { data: title, error: titleError } = await supabase.from('titles')
    .select('id,status')
    .eq('id', titleId)
    .eq('status', 'published')
    .maybeSingle()
  if (titleError || !title) return new Response('Published title not found', { status: 404 })

  const { data: ownedAsset, error: assetError } = await service.from('video_assets')
    .select('provider,provider_asset_id,metadata')
    .eq('title_id', titleId)
    .eq('status', 'ready')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (assetError || !ownedAsset) return new Response('Ready media asset not found for this title', { status: 404 })

  if (Deno.env.get('YOFLIX_FREE_PLAYBACK') !== 'true') {
    const rentalId = body.rental_id ? String(body.rental_id) : null
    const checks = await Promise.all([
      supabase.rpc('subscription_entitled', { p_profile: user.id }),
      supabase.rpc('purchase_entitled', { p_profile: user.id, p_title: titleId }),
      rentalId
        ? supabase.rpc('rent_entitled', { p_profile: user.id, p_title: titleId, p_rental: rentalId })
        : Promise.resolve({ data: false, error: null }),
    ])
    if (checks.some(result => result.error)) {
      console.error('Playback entitlement check failed', { userId: user.id, titleId })
      return new Response('Unable to verify playback entitlement', { status: 503 })
    }
    if (!checks.some(result => result.data === true)) {
      return new Response(JSON.stringify({ error: 'A verified subscription, purchase or rental is required' }), { status: 403, headers: { 'content-type': 'application/json' } })
    }
  }

  if (ownedAsset.provider === 'supabase_storage') {
    const metadata = ownedAsset.metadata as { bucket?: unknown; path?: unknown } | null
    const bucket = metadata?.bucket
    const path = metadata?.path
    if (bucket !== 'creator-submissions' || typeof path !== 'string' || !path.startsWith(`${titleId}/`)) {
      console.error('Stored video asset metadata is invalid', { titleId })
      return new Response('Video asset configuration is invalid', { status: 500 })
    }
    const { data: signedVideo, error: signedVideoError } = await service.storage
      .from(bucket)
      .createSignedUrl(path, 21600)
    if (signedVideoError || !signedVideo?.signedUrl) {
      console.error('Private video URL could not be created', { titleId, code: signedVideoError?.name })
      return new Response('Could not create a private video URL', { status: 502 })
    }
    return new Response(JSON.stringify({ url: signedVideo.signedUrl }), { headers: { 'content-type': 'application/json' } })
  }
  if (ownedAsset.provider !== 'cloudflare_stream') return new Response('Unsupported media provider', { status: 502 })

  const accountId = Deno.env.get('CLOUDFLARE_ACCOUNT_ID')
  const token = Deno.env.get('CLOUDFLARE_STREAM_TOKEN')
  if (!accountId || !token) return new Response(JSON.stringify({ error: 'Cloudflare Stream is not configured' }), { status: 503, headers: { 'content-type': 'application/json' } })

  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/stream/${ownedAsset.provider_asset_id}/token`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }) })
  const result = await response.json()
  return new Response(JSON.stringify(result), { status: response.status, headers: { 'content-type': 'application/json' } })
})
