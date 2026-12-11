import { createClient } from 'npm:@supabase/supabase-js@2.117.2'
import {
  ImageMagick, initializeImageMagick, MagickFormat, MagickReadSettings, ResourceLimits,
} from 'npm:@imagemagick/magick-wasm@0.0.47'

const bucket = 'official-media'
const maxBytes = 5 * 1024 * 1024
const url = Deno.env.get('SUPABASE_URL')!
const publishable = Deno.env.get('SUPABASE_ANON_KEY')!
const server = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
})
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
let decoder: Promise<void> | undefined

function error(status: number, code: string) {
  return Response.json({ code }, { status, headers })
}

async function readUpload(body: ReadableStream<Uint8Array> | null) {
  const reader = body?.getReader()
  if (!reader) return new Uint8Array()
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > maxBytes) {
        void reader.cancel().catch(() => {})
        return null
      }
      chunks.push(value)
    }
    const bytes = new Uint8Array(size)
    let offset = 0
    for (const chunk of chunks) {
      bytes.set(chunk, offset)
      offset += chunk.length
    }
    return bytes
  } finally {
    reader.releaseLock()
  }
}

function imageType(bytes: Uint8Array) {
  const has = (offset: number, signature: number[]) => signature.every((byte, i) => bytes[offset + i] === byte)
  if (has(0, [255, 216, 255])) return { mime: 'image/jpeg', format: MagickFormat.Jpeg }
  if (has(0, [137, 80, 78, 71, 13, 10, 26, 10])) return { mime: 'image/png', format: MagickFormat.Png }
  if (has(0, [82, 73, 70, 70]) && has(8, [87, 69, 66, 80])) return { mime: 'image/webp', format: MagickFormat.WebP }
}

async function startDecoder() {
  const wasmPath = new URL('x86/magick.wasm', import.meta.resolve('npm:@imagemagick/magick-wasm@0.0.47'))
  await initializeImageMagick(await Deno.readFile(wasmPath))
  ResourceLimits.memory = 96n * 1024n * 1024n
  ResourceLimits.maxMemoryRequest = ResourceLimits.memory
  ResourceLimits.disk = 0n
  ResourceLimits.width = ResourceLimits.height = 8192n
  ResourceLimits.listLength = 128n
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (request.method !== 'GET' && request.method !== 'POST') return error(405, 'methodNotAllowed')

  try {
    const authorization = request.headers.get('Authorization')
    if (!authorization?.startsWith('Bearer ')) return error(401, 'sessionRequired')
    const userClient = createClient(url, publishable, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data: { user }, error: authError } = await userClient.auth.getUser(authorization.slice(7))
    if (authError || !user) {
      if (authError && ![400, 401, 403].includes(authError.status ?? 0)) return error(503, 'unavailable')
      return error(401, 'sessionRequired')
    }

    if (request.method === 'GET') {
      const id = new URL(request.url).searchParams.get('id')
      if (!id || !uuid.test(id)) return error(404, 'missing')
      const access = await userClient.rpc('admin_read_image', { p_asset_id: id })
      if (access.error) {
        if (access.status === 401 || access.status === 403) return error(access.status, 'accessDenied')
        return access.status === 404 ? error(404, 'missing') : error(503, 'unavailable')
      }
      const asset = access.data as { object_path: string; mime_type: string }
      const object = await server.storage.from(bucket).download(asset.object_path)
      if (object.error) return error(503, 'unavailable')
      return new Response(object.data, { headers: { ...headers, 'Content-Type': asset.mime_type } })
    }

    const actor = user.id
    async function checkAdmin() {
      const { data, error: queryError, status } = await userClient.from('account_access')
        .select('role,status').eq('user_id', actor).maybeSingle()
      if (status === 401 || status === 403) return status
      if (queryError) throw queryError
      return data?.role === 'admin' && data.status === 'active' ? null : 403
    }

    const denied = await checkAdmin()
    if (denied) return error(denied, 'accessDenied')
    const bytes = await readUpload(request.body)
    if (!bytes) return error(413, 'tooLarge')
    const type = imageType(bytes)
    const declared = request.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase()
    if (!type || (declared && declared !== 'application/octet-stream' && declared !== type.mime)) {
      return error(400, 'invalidImage')
    }

    await (decoder ??= startDecoder())
    let dimensions
    try {
      dimensions = ImageMagick.readCollection(bytes, new MagickReadSettings({ format: type.format }), images => {
        const image = images[0]
        if (!image?.width || !image.height) throw new Error('Empty image')
        return { width: image.width, height: image.height }
      })
    } catch {
      return error(400, 'invalidImage')
    }

    const id = crypto.randomUUID()
    const { error: insertError } = await server.from('media_assets').insert({
      id, scope: 'official', bucket_id: bucket, object_path: id, owner_id: actor,
      mime_type: type.mime, size_bytes: bytes.length, ...dimensions,
    })
    if (insertError) throw insertError
    const { error: storageError } = await server.storage.from(bucket).upload(id, bytes, {
      contentType: type.mime, upsert: false,
    })
    if (storageError) throw storageError
    const revoked = await checkAdmin()
    if (revoked) return error(revoked, 'accessDenied')
    const ready = await server.from('media_assets').update({ status: 'ready' })
      .eq('id', id).eq('status', 'pending').select('id').single()
    if (ready.error) throw ready.error
    return Response.json({ id }, { status: 201, headers })
  } catch (cause) {
    console.error('Official media request failed', cause)
    return error(503, 'unavailable')
  }
})
