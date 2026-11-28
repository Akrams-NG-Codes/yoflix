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

  const accountId = Deno.env.get('CLOUDFLARE_ACCOUNT_ID')
  const token = Deno.env.get('CLOUDFLARE_STREAM_TOKEN')
  if (!accountId || !token) return new Response(JSON.stringify({ error: 'Cloudflare Stream is not configured' }), { status: 503, headers: { 'content-type': 'application/json' } })

  const { data: title, error: titleError } = await supabase.from('titles')
    .select('id,status')
    .eq('id', titleId)
    .eq('status', 'published')
    .maybeSingle()
  if (titleError || !title) return new Response('Published title not found', { status: 404 })

  const { data: ownedAsset, error: assetError } = await service.from('video_assets')
    .select('provider_asset_id')
    .eq('title_id', titleId)
    .eq('provider', 'cloudflare_stream')
    .eq('status', 'ready')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (assetError || !ownedAsset) return new Response('Ready media asset not found for this title', { status: 404 })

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

  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/stream/${ownedAsset.provider_asset_id}/token`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }) })
  const result = await response.json()
  return new Response(JSON.stringify(result), { status: response.status, headers: { 'content-type': 'application/json' } })
})
