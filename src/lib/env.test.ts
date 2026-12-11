import { describe, expect, it } from 'vitest'
import { parseEnv } from './env'

// Fake value, assembled so secret scanners do not flag it.
const FAKE_SECRET_KEY = 'sb_' + 'secret_' + 'abcdefghijklmnop'

describe('environment validation', () => {
  it('reports missing Supabase configuration instead of crashing', () => {
    const r = parseEnv({})
    expect(r.ok).toBe(false)
  })

  it('refuses a secret/service-role key in the browser bundle', () => {
    const r = parseEnv({
      VITE_SUPABASE_URL: 'https://x.supabase.co',
      VITE_SUPABASE_ANON_KEY: FAKE_SECRET_KEY,
    })
    expect(r.ok).toBe(false)
  })

  it('normalises the application URL', () => {
    const r = parseEnv({
      VITE_SUPABASE_URL: 'https://x.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'sb_publishable_abcdefghij',
      VITE_APP_URL: 'https://stdp.swetark.com/',
      VITE_APP_ENV: 'production',
    })
    expect(r.ok && r.env.appUrl).toBe('https://stdp.swetark.com')
    expect(r.ok && r.env.appEnv).toBe('production')
  })

  it('falls back to the browser origin when VITE_APP_URL is absent', () => {
    const r = parseEnv(
      { VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_ANON_KEY: 'sb_publishable_abcdefghij' },
      'https://preview.example.app',
    )
    expect(r.ok && r.env.appUrl).toBe('https://preview.example.app')
  })
})
