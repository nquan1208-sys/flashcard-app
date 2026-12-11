import { supabase, supabaseConfig } from './supabase.ts'

export type ImageChoice = File | null | undefined
export const maxImageBytes = 5 * 1024 * 1024

export class ImageRequestError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super(code)
  }
}

async function imageRequest(id?: string, file?: File, signal?: AbortSignal) {
  const { data: { session }, error } = await supabase.auth.getSession()
  if (error) throw error
  if (!session) throw new ImageRequestError(401, 'sessionRequired')
  const endpoint = new URL('/functions/v1/admin-media', supabaseConfig.url)
  if (id) endpoint.searchParams.set('id', id)
  const headers = { apikey: supabaseConfig.key, Authorization: 'Bearer ' + session.access_token }
  const response = await fetch(endpoint, {
    method: file ? 'POST' : 'GET', headers, body: file, signal, cache: 'no-store',
  })
  if (!response.ok) {
    const failure = await response.json().catch(() => null)
    const code = failure?.code
    throw new ImageRequestError(response.status, code === 'invalidImage' || code === 'tooLarge' ? code : 'unavailable')
  }
  return response
}

export async function uploadImage(choice: ImageChoice): Promise<string | null | undefined> {
  if (!(choice instanceof File)) return choice
  const response = await imageRequest(undefined, choice)
  const { id } = await response.json() as { id: string }
  return id
}

export async function downloadImage(id: string, signal: AbortSignal) {
  return (await imageRequest(id, undefined, signal)).blob()
}
