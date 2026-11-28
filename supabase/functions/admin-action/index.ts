import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.119.2'

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const auth = request.headers.get('Authorization')
  if (!auth) return new Response('Unauthorized', { status: 401 })
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const caller = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } })
  const { data: { user } } = await caller.auth.getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })
  const { data: adminRoles, error: roleError } = await supabase.from('user_roles').select('roles(name)').eq('profile_id', user.id)
  if (roleError) {
    console.error('Admin role lookup failed', { userId: user.id, code: roleError.code })
    return new Response('Unable to verify administrator role', { status: 503 })
  }
  const isAdmin = Array.isArray(adminRoles) && adminRoles.some((row: any) => row.roles?.name === 'super_admin' || row.roles?.name === 'admin')
  if (!isAdmin) return new Response('Forbidden', { status: 403 })
  const body = await request.json()
  const action = String(body.action ?? '')
  const target = String(body.target_id ?? '')
  if (!action || !target) return new Response('action and target_id are required', { status: 400 })
  const allowed = ['suspend_user','restore_user','publish_title','unpublish_title','archive_title','takedown_title','maintenance_on','maintenance_off']
  if (!allowed.includes(action)) return new Response('Action not allowed', { status: 400 })
  if (action === 'suspend_user' || action === 'restore_user') {
    const { error } = await supabase.auth.admin.updateUserById(target, { ban_duration: action === 'suspend_user' ? '876000h' : 'none' })
    if (error) {
      console.error('Admin user action failed', { action, target, message: error.message })
      return new Response('Unable to update user', { status: 502 })
    }
  }
  if (action.includes('title') || action === 'takedown_title') {
    const status = action === 'publish_title' ? 'published' : action === 'unpublish_title' ? 'draft' : 'archived'
    if (action === 'publish_title') {
      const { data: assets, error: assetError } = await supabase.from('video_assets')
        .select('id')
        .eq('title_id', target)
        .eq('status', 'ready')
        .in('provider', ['cloudflare_stream', 'supabase_storage'])
        .limit(1)
      if (assetError) {
        console.error('Title publication asset check failed', { target, code: assetError.code })
        return new Response('Unable to verify that the title has ready media', { status: 503 })
      }
      if (!assets?.length) return new Response('A ready video asset is required before publication', { status: 409 })
    }
    const { error } = await supabase.from('titles').update({ status }).eq('id', target)
    if (error) {
      console.error('Admin title action failed', { action, target, code: error.code })
      return new Response('Unable to update title', { status: 502 })
    }
  }
  if (action.startsWith('maintenance_')) {
    const { error } = await supabase.from('maintenance_state').update({ enabled: action === 'maintenance_on', updated_at: new Date().toISOString() }).eq('id', true)
    if (error) {
      console.error('Maintenance mode update failed', { action, code: error.code })
      return new Response('Unable to update maintenance mode', { status: 502 })
    }
  }
  const { error: auditError } = await supabase.from('audit_logs').insert({ actor_id: user.id, action, entity_type: action.includes('user') ? 'profile' : action.startsWith('maintenance_') ? 'system' : 'title', entity_id: target, metadata: body })
  if (auditError) {
    console.error('Admin action audit failed', { action, code: auditError.code })
    return new Response('Action completed but audit logging failed; contact support immediately', { status: 500 })
  }
  return new Response(JSON.stringify({ status: 'completed', action }), { headers: { 'content-type': 'application/json' } })
})
