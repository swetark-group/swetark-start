import { z } from 'zod'

/**
 * Public (browser) configuration. Only VITE_-prefixed values are available to
 * the client bundle, and every one of them is PUBLIC. Never place secrets
 * (service_role key, database password, API secrets) in VITE_ variables.
 */
const envSchema = z.object({
  VITE_SUPABASE_URL: z.url(),
  VITE_SUPABASE_ANON_KEY: z.string().min(10),
  VITE_APP_URL: z.url().optional(),
  VITE_APP_ENV: z.enum(['development', 'preview', 'production']).optional(),
})

export type AppEnv = {
  supabaseUrl: string
  supabaseAnonKey: string
  appUrl: string
  appEnv: 'development' | 'preview' | 'production'
}

export type EnvResult = { ok: true; env: AppEnv } | { ok: false; issues: string[] }

export function parseEnv(raw: Record<string, unknown>, origin?: string): EnvResult {
  const result = envSchema.safeParse(raw)
  if (!result.success) {
    return {
      ok: false,
      issues: result.error.issues.map((i) => `${i.path.join('.') || 'env'}: ${i.message}`),
    }
  }
  const e = result.data
  if (/service_role/i.test(e.VITE_SUPABASE_ANON_KEY) || e.VITE_SUPABASE_ANON_KEY.startsWith('sb_secret_')) {
    return {
      ok: false,
      issues: [
        'VITE_SUPABASE_ANON_KEY appears to be a secret/service-role key. Use the anon/publishable key.',
      ],
    }
  }
  return {
    ok: true,
    env: {
      supabaseUrl: e.VITE_SUPABASE_URL,
      supabaseAnonKey: e.VITE_SUPABASE_ANON_KEY,
      appUrl: (e.VITE_APP_URL ?? origin ?? 'http://localhost:5173').replace(/\/+$/, ''),
      appEnv: e.VITE_APP_ENV ?? 'development',
    },
  }
}

export const envResult: EnvResult = parseEnv(
  import.meta.env as unknown as Record<string, unknown>,
  typeof window !== 'undefined' ? window.location.origin : undefined,
)
