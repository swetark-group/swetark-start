import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database.types'
import { envResult } from './env'

export type StdpSupabaseClient = SupabaseClient<Database>

/**
 * The single Supabase client for the whole application (one backend, one
 * auth system). null when environment configuration is missing — the app
 * then renders a configuration screen instead of failing at runtime.
 */
export const supabase: StdpSupabaseClient | null = envResult.ok
  ? createClient<Database>(envResult.env.supabaseUrl, envResult.env.supabaseAnonKey, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

export function requireSupabase(): StdpSupabaseClient {
  if (!supabase) throw new Error('Supabase is not configured. See .env.example.')
  return supabase
}

/** Absolute URL inside this deployment, used for auth e-mail redirects. */
export function appUrl(path: string): string {
  const base = envResult.ok ? envResult.env.appUrl : window.location.origin
  return `${base}${path.startsWith('/') ? path : `/${path}`}`
}
