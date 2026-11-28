import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.119.2'

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const authorization = request.headers.get('Authorization')
  if (!authorization) return new Response('Unauthorized', { status: 401 })

  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !anonKey || !serviceKey) return new Response('Supabase function configuration is incomplete', { status: 503 })
  const caller = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } })
  const service = createClient(url, serviceKey)
  const { data: { user }, error: userError } = await caller.auth.getUser()
  if (userError || !user) return new Response('Unauthorized', { status: 401 })

  const { data: admin, error: adminError } = await caller.rpc('has_admin_access')
  if (adminError) {
    console.error('Content upload role check failed', { userId: user.id, code: adminError.code })
    return new Response('Unable to verify administrator access', { status: 503 })
  }

  let titleId = ''
  let action = 'create_upload'
  try {
    const body = await request.json()
    titleId = String(body.title_id ?? '')
    action = String(body.action ?? 'create_upload')
  } catch {
    return new Response('Invalid JSON body', { status: 400 })
  }
  if (!titleId) return new Response('title_id is required', { status: 400 })

  if (admin !== true) {
    const { data: partner, error: partnerError } = await caller.rpc('is_content_partner')
    if (partnerError) {
      console.error('Content upload partner check failed', { userId: user.id, code: partnerError.code })
      return new Response('Unable to verify content partner access', { status: 503 })
    }
    if (partner !== true) return new Response('Forbidden', { status: 403 })

    const { data: ownedTitle, error: ownershipError } = await caller.from('titles')
      .select('id')
      .eq('id', titleId)
      .eq('owner_id', user.id)
      .maybeSingle()
    if (ownershipError) {
      console.error('Content upload ownership check failed', { userId: user.id, titleId, code: ownershipError.code })
      return new Response('Unable to verify title ownership', { status: 503 })
    }
    if (!ownedTitle) return new Response('Forbidden', { status: 403 })
  }

  const { data: title, error: titleError } = await service.from('titles')
    .select('id,title,status')
    .eq('id', titleId)
    .maybeSingle()
  if (titleError || !title) return new Response('Title not found', { status: 404 })
  if (title.status === 'published' || title.status === 'archived') return new Response('Only draft or pending titles can receive an upload', { status: 409 })

  const accountId = Deno.env.get('CLOUDFLARE_ACCOUNT_ID')
  const token = Deno.env.get('CLOUDFLARE_STREAM_TOKEN')
  if (!accountId || !token) return new Response(JSON.stringify({ error: 'Cloudflare Stream is not configured' }), { status: 503, headers: { 'content-type': 'application/json' } })

  if (action === 'check_status') {
    const { data: asset, error: assetError } = await service.from('video_assets')
      .select('provider_asset_id,status')
      .eq('title_id', titleId)
      .eq('provider', 'cloudflare_stream')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (assetError || !asset) return new Response('Video asset not found', { status: 404 })
    const statusResponse = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/stream/${asset.provider_asset_id}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const statusBody = await statusResponse.json()
    if (!statusResponse.ok || !statusBody?.result) {
      console.error('Cloudflare asset status lookup failed', { titleId, status: statusResponse.status })
      return new Response('Could not check Cloudflare processing status', { status: 502 })
    }
    const cloudflareAsset = statusBody.result
    const status = cloudflareAsset.readyToStream ? 'ready' : cloudflareAsset.status?.errorReasonCode ? 'failed' : 'processing'
    const { error: updateError } = await service.from('video_assets')
      .update({ status, metadata: { created_by: user.id, cloudflare_status: cloudflareAsset.status?.state ?? null } })
      .eq('provider_asset_id', asset.provider_asset_id)
    if (updateError) {
      console.error('Cloudflare asset status could not be saved', { titleId, code: updateError.code })
      return new Response('Asset status could not be saved', { status: 500 })
    }
    return new Response(JSON.stringify({ status }), { headers: { 'content-type': 'application/json' } })
  }
  if (action !== 'create_upload') return new Response('Unsupported action', { status: 400 })

  const cloudflareResponse = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/stream/direct_upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      maxDurationSeconds: 43200,
      requireSignedURLs: true,
      meta: { name: title.title, title_id: title.id },
    }),
  })
  const cloudflareBody = await cloudflareResponse.json()
  const result = cloudflareBody?.result
  if (!cloudflareResponse.ok || !result?.uid || !result?.uploadURL) {
    console.error('Cloudflare direct upload creation failed', { titleId, status: cloudflareResponse.status })
    return new Response(JSON.stringify({ error: 'Could not create a Cloudflare upload' }), { status: 502, headers: { 'content-type': 'application/json' } })
  }

  const { error: assetError } = await service.from('video_assets').insert({
    title_id: title.id,
    provider_asset_id: result.uid,
    provider: 'cloudflare_stream',
    status: 'pending',
    metadata: { created_by: user.id },
  })
  if (assetError) {
    console.error('Cloudflare asset record could not be saved', { titleId, code: assetError.code })
    return new Response('Upload was provisioned but the asset record could not be saved', { status: 500 })
  }

  return new Response(JSON.stringify({ upload_url: result.uploadURL, asset_id: result.uid }), {
    headers: { 'content-type': 'application/json' },
  })
})
