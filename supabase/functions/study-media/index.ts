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

  const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  if (!token) return error(401, 'sessionRequired')
  const params = new URL(request.url).searchParams
  const item = params.get('item')
  const asset = params.get('id')
  if (!item || !asset || !uuid.test(item) || !uuid.test(asset)) return error(404, 'missing')

  try {
    const { data: { user }, error: authError } = await server.auth.getUser(token)
    if (authError || !user) {
      if (authError && ![400, 401, 403].includes(authError.status ?? 0)) return error(503, 'unavailable')
      return error(401, 'sessionRequired')
    }
    const access = await server.rpc('resolve_official_study_image', {
      p_user_id: user.id, p_item_id: item, p_asset_id: asset,
    })
    if (access.error?.code === 'PT403') return error(403, 'accessDenied')
    if (access.error?.code === 'PT404') return error(404, 'missing')
    if (access.error?.code === 'PT410') return error(410, access.error.message)
    if (access.error) throw access.error
    const object = await server.storage.from('official-media').download(access.data.object_path)
    if (object.error) throw object.error
    return new Response(object.data, { headers: { ...headers, 'Content-Type': access.data.mime_type } })
  } catch (cause) {
    console.error('Study image request failed', cause)
    return error(503, 'unavailable')
  }
})
