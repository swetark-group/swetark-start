import { defineConfig, devices } from '@playwright/test'

/**
 * E2E configuration.
 *  - Smoke specs (tests/e2e/*.spec.ts) run against a production build served by
 *    `vite preview` and need no backend.
 *  - Specs tagged @supabase need a seeded local Supabase (`supabase start` +
 *    `supabase db reset`) and run only when E2E_SUPABASE=1.
 * Set PW_CHANNEL=chrome to use an installed Google Chrome instead of the
 * Playwright-managed Chromium.
 */
const withSupabase = process.env.E2E_SUPABASE === '1'
const port = 4173

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  grepInvert: withSupabase ? undefined : /@supabase/,
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'retain-on-failure',
    channel: process.env.PW_CHANNEL || undefined,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL || undefined } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel: process.env.PW_CHANNEL || undefined } },
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${port} --strictPort`,
    url: `http://localhost:${port}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL ?? 'http://127.0.0.1:54321',
      VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY ?? 'e2e-placeholder-anon-key',
      VITE_APP_URL: `http://localhost:${port}`,
      VITE_APP_ENV: 'development',
      // Real use is five minutes of reading time before an exam can start; browser tests do not wait that long.
      VITE_EXAM_READ_SECONDS: '3',
    },
  },
})
