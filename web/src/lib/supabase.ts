import { createClient } from '@supabase/supabase-js'
import { readConfig } from './config.ts'

export const supabaseConfig = readConfig(import.meta.env, import.meta.env.MODE)
export const adminSessionKey = `nihongo-admin:${new URL(supabaseConfig.url).host}:auth`
export const supabase = createClient(supabaseConfig.url, supabaseConfig.key, {
  auth: { storageKey: adminSessionKey },
})
