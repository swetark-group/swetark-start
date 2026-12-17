import { createClient } from '@supabase/supabase-js'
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
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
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

  test('organisation administrator can propose master data but cannot see configuration', async ({
    page,
  }) => {
    await signIn(page, 'orgadmin@stdp.test')
    await expect(page).toHaveURL(/\/admin$/)
    await expect(page.getByRole('link', { name: 'Configuration' })).toHaveCount(0)
    await page.getByRole('link', { name: 'Master data' }).first().click()
    await expect(page.getByRole('heading', { name: 'Master data', exact: true })).toBeVisible()
    const name = `Journey skill ${Date.now()}`
    await page.getByRole('button', { name: 'Propose record' }).click()
    await page.getByLabel('Name', { exact: true }).fill(name)
    await page.getByRole('button', { name: 'Create proposal' }).click()
    const row = page.getByRole('row').filter({ hasText: name })
    await expect(row).toBeVisible()
    await expect(row.getByText('Proposed', { exact: true })).toBeVisible()
    // Direct navigation to configuration is refused as well.
    await page.goto('/admin/settings')
    await expect(page.getByRole('heading', { name: 'Access not permitted' })).toBeVisible()
  })

  test('super administrator sees configuration with the registration switch', async ({ page }) => {
    await signIn(page, 'superadmin@stdp.test')
    await page.getByRole('link', { name: 'Configuration' }).first().click()
    await expect(page.getByRole('heading', { name: 'Configuration', exact: true })).toBeVisible()
    await expect(page.getByText('registration.enabled', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Change registration.enabled' })).toBeVisible()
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

/**
 * The whole learning flow in the browser: an administrator sets up a course with a final exam, a person asks to enrol,
 * the administrator approves the enrolment, then the person opens the course (and only that course) in My learning,
 * starts a mock test, passes the final exam and is shown the certificate that was issued automatically.
 * Setup and the administrator's decision use the same database functions the screens call.
 */
test.describe('@supabase full flow', () => {
  test('course, enrolment, study material, mock test, final exam and automatic certificate', async ({
    page,
  }) => {
    test.setTimeout(180_000)
    const url = process.env.VITE_SUPABASE_URL!
    const key = process.env.VITE_SUPABASE_ANON_KEY!
    const admin = createClient(url, key, { auth: { persistSession: false } })
    const signedIn = await admin.auth.signInWithPassword({
      email: 'superadmin@stdp.test',
      password: PASSWORD,
    })
    expect(signedIn.error).toBeNull()

    const code = `E2E-${Date.now()}`
    const name = `E2E Flow ${code}`
    const prog = await admin
      .from('programmes')
      .insert({ code, name, status: 'published' })
      .select('id')
      .single()
    expect(prog.error).toBeNull()
    const programmeId = prog.data!.id
    const chapter = await admin.rpc('create_exam_chapter', {
      p_programme_id: programmeId,
      p_title: 'Whole course',
    })
    expect(chapter.error).toBeNull()
    const questions = Array.from({ length: 6 }, (_, n) => ({
      prompt: `Question ${n + 1}: choose the right answer`,
      options: [{ text: 'Right answer', correct: true }, { text: 'Wrong answer' }],
    }))
    const imported = await admin.rpc('import_chapter_questions', {
      p_chapter_id: chapter.data as string,
      p_questions: questions,
    })
    expect(imported.error).toBeNull()
    const settings = await admin.rpc('set_final_exam_settings', {
      p_programme_id: programmeId,
      p_draw_count: 5,
      p_duration_minutes: 30,
      p_pass_percent: 50,
    })
    expect(settings.error).toBeNull()

    // The person finds the course on the Courses page and asks to enrol.
    await signIn(page, 'participant@stdp.test')
    await expect(page).toHaveURL(/\/participant$/)
    await page.goto('/participant/courses')
    const card = page
      .locator('[class*="rounded"]')
      .filter({ hasText: name })
      .filter({ has: page.getByRole('button', { name: 'Request enrolment' }) })
      .last()
    await card.getByRole('button', { name: 'Request enrolment' }).click()
    await expect(page.getByText('Requested', { exact: true }).first()).toBeVisible()

    // The administrator approves the enrolment.
    const enrolment = await admin.from('enrolments').select('id').eq('programme_id', programmeId).single()
    expect(enrolment.error).toBeNull()
    const decided = await admin.rpc('decide_enrolment', {
      p_enrolment_id: enrolment.data!.id,
      p_approve: true,
      p_reason: '',
    })
    expect(decided.error).toBeNull()

    // My learning shows the course; its Study material link is limited to that course.
    await page.goto('/participant/learning')
    await expect(page.getByText(name).first()).toBeVisible()
    await page.locator(`a[href*="study-material?course=${programmeId}"]`).click()
    await expect(page.getByText(/Showing only/)).toBeVisible()
    await expect(page.getByText('1. Whole course')).toBeVisible()

    // Mock test.
    await page.goto(`/participant/mock-tests?course=${programmeId}`)
    await page.getByLabel(/Whole course/).check()
    await page.getByLabel('Number of questions').fill('3')
    await page.getByRole('button', { name: 'Start mock test' }).click()
    await expect(page.getByText(/Question \d: choose the right answer/)).toBeVisible()

    // Final exam: answer every question correctly and submit.
    await page.goto(`/participant/exams?course=${programmeId}`)
    await page.getByRole('button', { name: 'Begin exam' }).click()
    await expect(page.getByRole('heading', { name: 'Instructions' })).toBeVisible()
    await expect(page.getByText('This test consists of')).toBeVisible()
    // The Start exam button only works after the reading time (a few seconds in automated tests).
    await page.getByLabel('I have read and understood these instructions.').check()
    await expect(page.getByRole('button', { name: 'Start exam' })).toBeEnabled({ timeout: 20_000 })
    await page.getByRole('button', { name: 'Start exam' }).click()
    await expect(page).toHaveURL(/\/participant\/exams\/[0-9a-f-]{36}$/)
    for (let i = 0; i < 5; i++) {
      await page.getByLabel(/Right answer/).check()
      if (i < 4) await page.getByRole('button', { name: 'Next', exact: true }).click()
    }
    await page.getByRole('button', { name: 'Review and submit' }).click()
    await page.getByRole('button', { name: 'Submit now' }).click()
    await expect(page.getByText(/Passing the final exam issues your certificate/)).toBeVisible()

    // The certificate was issued without any administrator step and opens with its design.
    await page.goto(`/participant/certification?course=${programmeId}`)
    await page.getByRole('link', { name: 'View / print' }).click()
    await expect(page.getByTestId('certificate-canvas')).toBeVisible()
    await expect(page.getByText(name).first()).toBeVisible()
  })
})
