import { createClient } from 'npm:@supabase/supabase-js@2.117.2'

const server = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
})
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
}

function error(status: number, code: string) {
  return Response.json({ code }, { status, headers })
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (request.method !== 'GET') return error(405, 'methodNotAllowed')

  const params = new URL(request.url).searchParams
  const deck = params.get('deck')
  const asset = params.get('id')
  if (!deck || !asset || !uuid.test(deck) || !uuid.test(asset)) return error(404, 'missing')

  try {
    const access = await server.rpc('resolve_public_image', { p_deck_id: deck, p_asset_id: asset })
    if (access.error?.code === 'PT404') return error(404, 'missing')
    if (access.error) throw access.error
    const object = await server.storage.from('official-media').download(access.data.object_path)
    if (object.error) throw object.error
    return new Response(object.data, { headers: { ...headers, 'Content-Type': access.data.mime_type } })
  } catch (cause) {
    console.error('Public image request failed', cause)
    return error(503, 'unavailable')
  }
})
