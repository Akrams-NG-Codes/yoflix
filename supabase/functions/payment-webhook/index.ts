import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.119.2'

async function verifySignature(secret: string, payload: string, signature: string) {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const result = await crypto.subtle.sign('HMAC', key, encoder.encode(payload))
  const actual = Array.from(new Uint8Array(result)).map(v => v.toString(16).padStart(2, '0')).join('')
  const expected = signature.replace(/^sha256=/, '').toLowerCase()
  if (expected.length !== actual.length) return false
  let mismatch = 0
  for (let index = 0; index < actual.length; index += 1) {
    mismatch |= actual.charCodeAt(index) ^ expected.charCodeAt(index)
  }
  return mismatch === 0
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const secret = Deno.env.get('PAYMENT_WEBHOOK_SECRET')
  if (!secret) return new Response('Webhook secret unavailable', { status: 503 })
  const payload = await request.text()
  const signature = request.headers.get('x-webhook-signature') ?? ''
  if (!await verifySignature(secret, payload, signature)) return new Response('Invalid signature', { status: 401 })
  let body: Record<string, unknown>
  try { body = JSON.parse(payload) } catch { return new Response('Invalid JSON', { status: 400 }) }
  const eventId = String(body.event_id ?? body.id ?? '')
  const reference = String(body.reference ?? body.transaction_reference ?? '')
  const provider = String(body.provider ?? '')
  const status = String(body.status ?? '')
  const amount = Number(body.amount)
  const currency = String(body.currency ?? '')
  if (!eventId || !reference || !provider || !Number.isSafeInteger(amount) || !currency) {
    return new Response('Missing or invalid event, provider, transaction, amount or currency', { status: 400 })
  }

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data, error } = await supabase.rpc('process_verified_payment_event', {
    p_provider: provider,
    p_event_id: eventId,
    p_reference: reference,
    p_status: status,
    p_amount: amount,
    p_currency: currency,
    p_payload: body,
  })
  if (error) {
    console.error('Payment webhook processing failed', { eventId, code: error.code })
    return new Response(JSON.stringify({ error: 'Payment event could not be verified and applied' }), {
      status: error.code === 'P0002' ? 404 : 422,
      headers: { 'content-type': 'application/json' },
    })
  }
  return new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } })
})
