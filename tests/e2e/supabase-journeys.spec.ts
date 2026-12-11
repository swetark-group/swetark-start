import { expect, test, type Page } from '@playwright/test'

/**
 * Journeys against a seeded LOCAL Supabase (supabase/seed.sql). Run with:
 *   supabase start && supabase db reset
 *   E2E_SUPABASE=1 VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_ANON_KEY=<local anon key> npm run test:e2e
 * Synthetic accounts only. Never point these at production.
 */
const PASSWORD = 'Stdp-Local-Dev-2026!'

async function signIn(page: Page, email: string) {
  await page.goto('/login')
  await page.getByLabel('E-mail address').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

test.describe('@supabase journeys', () => {
  test('participant signs in to the participant dashboard and cannot open administration', async ({
    page,
  }) => {
    await signIn(page, 'participant@stdp.test')
    await expect(page).toHaveURL(/\/participant$/)
    await expect(page.getByText(/STDP-\d{8}/).first()).toBeVisible()
    await page.goto('/admin')
    await expect(page.getByRole('heading', { name: 'Access not permitted' })).toBeVisible()
  })

  test('organisation administrator sees people and roles for their organisation only', async ({ page }) => {
    await signIn(page, 'orgadmin@stdp.test')
    await expect(page).toHaveURL(/\/admin$/)
    await page.getByRole('link', { name: 'People & roles' }).first().click()
    await expect(page.getByText('participant@stdp.test')).toBeVisible()
    // The organisation selector offers only organisations this admin may manage.
    await expect(page.getByRole('combobox', { name: 'Organisation' })).not.toContainText(
      'Demo Partner University',
    )
    // unistudent@stdp.test belongs to both organisations (every registrant joins the
    // participant community). This admin must see only this organisation's roles.
    const row = page.getByRole('row').filter({ hasText: 'unistudent@stdp.test' })
    await expect(row.getByText('Participant', { exact: true })).toBeVisible()
    // The person's display name contains "Student"; match the role badge exactly.
    await expect(row.getByText('Student', { exact: true })).toHaveCount(0)
  })

  test('multi-role person switches between participant and faculty workspaces', async ({ page }) => {
    await signIn(page, 'faculty@stdp.test')
    await page.getByRole('button', { name: 'Switch workspace' }).click()
    await page.getByRole('menuitem', { name: 'Faculty' }).click()
    await expect(page.getByRole('heading', { name: 'Faculty workspace' })).toBeVisible()
  })

  test('session survives a page refresh and sign-out ends it', async ({ page }) => {
    await signIn(page, 'participant@stdp.test')
    await expect(page).toHaveURL(/\/participant$/)
    await page.reload()
    await expect(page).toHaveURL(/\/participant$/)
    await page.getByRole('button', { name: 'Open user menu' }).click()
    await page.getByRole('menuitem', { name: 'Sign out' }).click()
    await expect(page).toHaveURL(/\/login$/)
    await page.goto('/participant')
    await expect(page).toHaveURL(/\/login$/)
  })
})
