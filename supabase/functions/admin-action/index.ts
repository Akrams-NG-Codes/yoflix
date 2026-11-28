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
  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return new Response('Invalid JSON body', { status: 400 })
  }
  const action = String(body.action ?? '')
  const target = String(body.target_id ?? '')
  const allowed = ['list_users','set_content_role','suspend_user','restore_user','publish_title','unpublish_title','archive_title','takedown_title','maintenance_on','maintenance_off']
  if (!allowed.includes(action)) return new Response('Action not allowed', { status: 400 })
  if (action !== 'list_users' && !target) return new Response('target_id is required', { status: 400 })
  if (action === 'list_users') {
    const page = Math.max(1, Math.floor(Number(body.page) || 1))
    const { data: userPage, error: usersError } = await supabase.auth.admin.listUsers({ page, perPage: 100 })
    if (usersError) {
      console.error('Admin user list failed', { page, message: usersError.message })
      return new Response('Unable to load users', { status: 502 })
    }
    const ids = userPage.users.map((user) => user.id)
    const [profilesResult, rolesResult] = await Promise.all([
      ids.length ? supabase.from('profiles').select('id,display_name,role').in('id', ids) : Promise.resolve({ data: [], error: null }),
      ids.length ? supabase.from('user_roles').select('profile_id,roles(name)').in('profile_id', ids) : Promise.resolve({ data: [], error: null }),
    ])
    if (profilesResult.error || rolesResult.error) {
      console.error('Admin user profile/role lookup failed', { page, profileCode: profilesResult.error?.code, roleCode: rolesResult.error?.code })
      return new Response('Unable to load user profiles and roles', { status: 502 })
    }
    const profiles = new Map((profilesResult.data ?? []).map((profile) => [profile.id, profile]))
    const rolesByUser = new Map<string, string[]>()
    for (const assignment of rolesResult.data ?? []) {
      const assignedRoles = rolesByUser.get(assignment.profile_id) ?? []
      const relation = assignment.roles
      const roleName = Array.isArray(relation) ? relation[0]?.name : relation?.name
      if (roleName) assignedRoles.push(roleName)
      rolesByUser.set(assignment.profile_id, assignedRoles)
    }
    const users = userPage.users.map((user) => {
      const profile = profiles.get(user.id)
      return {
        id: user.id,
        email: user.email ?? null,
        display_name: profile?.display_name ?? null,
        profile_role: profile?.role ?? 'customer',
        assigned_roles: rolesByUser.get(user.id) ?? [],
        created_at: user.created_at,
        last_sign_in_at: user.last_sign_in_at ?? null,
        banned_until: user.banned_until ?? null,
        is_suspended: Boolean(user.banned_until && new Date(user.banned_until).getTime() > Date.now()),
        email_confirmed_at: user.email_confirmed_at ?? null,
      }
    })
    return new Response(JSON.stringify({ users, page, has_more: userPage.users.length === 100 }), { headers: { 'content-type': 'application/json' } })
  }
  if (action === 'set_content_role') {
    const roleName = String(body.role ?? '')
    if (!['customer', 'creator', 'vj'].includes(roleName)) return new Response('Only customer, creator, and vj roles can be assigned here', { status: 400 })
    const { data: profile, error: profileError } = await supabase.from('profiles').select('id').eq('id', target).maybeSingle()
    if (profileError) {
      console.error('Content role profile lookup failed', { target, code: profileError.code })
      return new Response('Unable to verify user', { status: 502 })
    }
    if (!profile) return new Response('User not found', { status: 404 })
    const { data: contentRoles, error: roleLookupError } = await supabase.from('roles').select('id,name').in('name', ['creator', 'vj'])
    if (roleLookupError) {
      console.error('Content role lookup failed', { target, code: roleLookupError.code })
      return new Response('Unable to load content roles', { status: 502 })
    }
    const partnerRoleIds = (contentRoles ?? []).map((role) => role.id)
    if (partnerRoleIds.length) {
      const { error: deleteError } = await supabase.from('user_roles').delete().eq('profile_id', target).in('role_id', partnerRoleIds)
      if (deleteError) {
        console.error('Existing content role could not be removed', { target, code: deleteError.code })
        return new Response('Unable to update content role', { status: 502 })
      }
    }
    if (roleName !== 'customer') {
      const selectedRole = contentRoles?.find((role) => role.name === roleName)
      if (!selectedRole) return new Response('Selected content role is not configured', { status: 409 })
      const { error: insertError } = await supabase.from('user_roles').insert({ profile_id: target, role_id: selectedRole.id })
      if (insertError) {
        console.error('New content role could not be assigned', { target, roleName, code: insertError.code })
        return new Response('Unable to assign content role', { status: 502 })
      }
    }
    const { error: auditError } = await supabase.from('audit_logs').insert({ actor_id: user.id, action: 'set_content_role', entity_type: 'profile', entity_id: target, metadata: { role: roleName } })
    if (auditError) {
      console.error('Content role audit failed', { target, code: auditError.code })
      return new Response('Role updated but audit logging failed; contact support immediately', { status: 500 })
    }
    return new Response(JSON.stringify({ status: 'completed', action, role: roleName }), { headers: { 'content-type': 'application/json' } })
  }
  if (action === 'suspend_user' || action === 'restore_user') {
    if (target === user.id) return new Response('You cannot change your own sign-in status from the admin panel', { status: 409 })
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
