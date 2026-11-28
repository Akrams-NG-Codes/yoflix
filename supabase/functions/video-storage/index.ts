import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.119.2'

const bucket = 'creator-submissions'
const maxBytes = 50 * 1024 * 1024
const jsonHeaders = { 'content-type': 'application/json' }

function respond(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: jsonHeaders })
}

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

  let action: string
  let titleId: string
  let path = ''
  let contentType = ''
  try {
    const body = await request.json()
    action = String(body.action ?? '')
    titleId = String(body.title_id ?? '')
    path = String(body.path ?? '')
    contentType = String(body.content_type ?? '')
  } catch {
    return new Response('Invalid JSON body', { status: 400 })
  }
  if (!titleId) return new Response('title_id is required', { status: 400 })
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(titleId)) {
    return new Response('title_id must be a UUID', { status: 400 })
  }
  if (!['create_upload', 'complete_upload', 'check_status'].includes(action)) {
    return new Response('Unsupported action', { status: 400 })
  }

  const { data: admin, error: adminError } = await caller.rpc('has_admin_access')
  if (adminError) {
    console.error('Video upload role check failed', { userId: user.id, code: adminError.code })
    return new Response('Unable to verify administrator access', { status: 503 })
  }

  if (admin !== true) {
    const { data: partner, error: partnerError } = await caller.rpc('is_content_partner')
    if (partnerError) {
      console.error('Video upload partner check failed', { userId: user.id, code: partnerError.code })
      return new Response('Unable to verify content partner access', { status: 503 })
    }
    if (partner !== true) return new Response('Forbidden', { status: 403 })

    const { data: ownedTitle, error: ownershipError } = await caller.from('titles')
      .select('id')
      .eq('id', titleId)
      .eq('owner_id', user.id)
      .maybeSingle()
    if (ownershipError) {
      console.error('Video upload ownership check failed', { userId: user.id, titleId, code: ownershipError.code })
      return new Response('Unable to verify title ownership', { status: 503 })
    }
    if (!ownedTitle) return new Response('Forbidden', { status: 403 })
  }

  const { data: title, error: titleError } = await service.from('titles')
    .select('id,status')
    .eq('id', titleId)
    .maybeSingle()
  if (titleError) {
    console.error('Video upload title lookup failed', { titleId, code: titleError.code })
    return new Response('Unable to load title', { status: 503 })
  }
  if (!title) return new Response('Title not found', { status: 404 })
  if (title.status === 'published' || title.status === 'archived') {
    return new Response('Only draft or pending titles can receive an upload', { status: 409 })
  }

  if (action === 'check_status') {
    const { data: asset, error: assetError } = await service.from('video_assets')
      .select('status')
      .eq('title_id', titleId)
      .eq('provider', 'supabase_storage')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (assetError) {
      console.error('Video asset status lookup failed', { titleId, code: assetError.code })
      return new Response('Unable to load video asset status', { status: 503 })
    }
    if (!asset) return new Response('Video asset not found', { status: 404 })
    return respond({ status: asset.status })
  }

  if (action === 'create_upload') {
    if (!['video/mp4', 'video/webm'].includes(contentType)) {
      return new Response('Video must be MP4 or WebM', { status: 400 })
    }
    const extension = contentType === 'video/webm' ? 'webm' : 'mp4'
    path = `${titleId}/${crypto.randomUUID()}.${extension}`
    const { data: signedUpload, error: signedUploadError } = await service.storage
      .from(bucket)
      .createSignedUploadUrl(path, { upsert: false })
    if (signedUploadError || !signedUpload?.token) {
      console.error('Signed video upload URL could not be created', { titleId, code: signedUploadError?.name })
      return new Response('Could not create a video upload URL', { status: 502 })
    }
    return respond({ path, token: signedUpload.token })
  }

  const validPath = new RegExp(`^${titleId}/[0-9a-f-]{36}\\.(mp4|webm)$`, 'i')
  if (!validPath.test(path)) return new Response('Invalid video upload path', { status: 400 })
  if (!['video/mp4', 'video/webm'].includes(contentType)) {
    return new Response('Video must be MP4 or WebM', { status: 400 })
  }

  const fileName = path.split('/').at(-1)!
  const { data: files, error: listError } = await service.storage.from(bucket).list(titleId, {
    limit: 100,
    search: fileName,
  })
  if (listError) {
    console.error('Uploaded video could not be verified', { titleId, code: listError.name })
    return new Response('Could not verify uploaded video', { status: 502 })
  }
  const file = files?.find((item) => item.name === fileName)
  const size = Number(file?.metadata?.size ?? 0)
  const storedType = String(file?.metadata?.mimetype ?? '')
  if (!file || size <= 0 || size > maxBytes || storedType !== contentType) {
    return new Response('Uploaded video is missing or does not meet the supported size and format limits', { status: 400 })
  }

  const { error: assetError } = await service.from('video_assets').upsert({
    title_id: titleId,
    provider_asset_id: path,
    provider: 'supabase_storage',
    status: 'ready',
    metadata: { bucket, path, content_type: contentType, file_size: size, created_by: user.id },
  }, { onConflict: 'provider_asset_id' })
  if (assetError) {
    console.error('Video asset record could not be saved', { titleId, code: assetError.code })
    return new Response('Uploaded video could not be registered', { status: 500 })
  }

  return respond({ status: 'ready' })
})
