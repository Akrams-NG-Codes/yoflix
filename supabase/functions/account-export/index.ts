import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.119.2'

Deno.serve(async (request) => {
  const auth = request.headers.get('Authorization')
  if (!auth) return new Response('Unauthorized', { status: 401 })
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } })
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })
  const tables = ['profiles', 'profiles_watchlist', 'watch_history', 'subscriptions', 'payment_transactions', 'loyalty_accounts', 'loyalty_transactions', 'rentals', 'purchases', 'support_tickets']
  const payload: Record<string, unknown> = { exported_at: new Date().toISOString(), account_id: user.id }
  for (const table of tables) {
    const { data, error } = await supabase.from(table).select('*')
    if (error) {
      console.error('Account export query failed', { table, code: error.code })
      return new Response(JSON.stringify({ error: `Unable to export ${table}` }), {
        status: 500,
        headers: { 'content-type': 'application/json' },
      })
    }
    payload[table] = data
  }
  const { error: auditError } = await supabase.rpc('request_account_export')
  if (auditError) {
    console.error('Account export audit could not be recorded', { code: auditError.code })
    return new Response('Unable to record export request', { status: 500 })
  }
  return new Response(JSON.stringify(payload), { headers: { 'content-type': 'application/json', 'content-disposition': 'attachment; filename="yoflix-account-export.json"' } })
})
