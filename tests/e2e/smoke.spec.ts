import { expect, test } from '@playwright/test'

test.describe('single-URL application shell', () => {
  for (const path of [
    '/admin',
    '/admin/people',
    '/admin/master-data',
    '/admin/settings',
    '/admin/invitations',
    '/admin/approvals',
    '/admin/storage-cleanup',
    '/notifications',
    '/participant/passport',
    '/participant/passport/print',
    '/participant/competency',
    '/participant/learning',
    '/participant/courses',
    '/admin/certificate-designs',
    '/participant/exams',
    '/participant/exams/00000000-0000-0000-0000-000000000000/instructions',
    '/participant/assistant',
    '/admin/schedule',
    '/admin/competency',
    '/admin/programmes',
    '/admin/enrolments',
    '/admin/faculty',
    '/management/overview',
    '/learning',
    '/faculty',
    '/assessment',
    '/certification',
    '/verification',
    '/support',
    '/management/dashboard',
    '/admin/reminders',
    '/admin/email',
    '/partner',
    '/management/kpi',
    '/participant/learning-plan',
    '/management/geography',
    '/employer/verifications',
    '/participant/mock-tests',
    '/participant/invoices',
    '/finance/invoices',
    '/management/trends',
    '/admin/remedial-plans',
    '/finance/quotations',
    '/finance/pricing',
    '/finance/adjustments',
    '/participant/opportunities',
    '/employer/opportunities',
    '/admin/progress',
    '/admin/assessments',
    '/admin/certification',
    '/participant/certification',
    '/admin/partnerships',
    '/participant/faculty',
    '/passport-review',
    '/account/security',
    '/participant/documents',
    '/audit',
    '/audit/trail',
    '/finance',
    '/commercial',
    '/employer',
    '/account/settings',
    '/participant/know-yourself',
    '/admin/applicant-profiles',
    '/admin/applicant-questionnaire',
    '/management/applicant-profiles',
    '/faculty/participants',
    '/admin/programme-assignments',
    '/admin/organisation-settings',
    '/admin/system',
    '/modules/M03',
    '/workspace/faculty',
  ]) {
    test(`deep link ${path} loads the SPA and requires sign-in`, async ({ page }) => {
      const response = await page.goto(path)
      expect(response?.status()).toBe(200)
      await expect(page).toHaveURL(/\/login$/)
      await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
    })
  }

  test('refreshing a public route keeps the route', async ({ page }) => {
    await page.goto('/forgot-password')
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible()
  })

  test('unknown routes show the not-found page', async ({ page }) => {
    await page.goto('/this/does/not/exist')
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  })
})

test.describe('home page', () => {
  test('the opening animation plays on every opening, cannot be skipped and ends by itself', async ({
    page,
  }) => {
    // The app's effects switch does not turn the opening off.
    await page.addInitScript("window.localStorage.setItem('stdp.effects', 'off')")
    await page.goto('/')
    const intro = page.getByTestId('intro')
    await expect(intro).toBeVisible()
    await expect(intro.getByRole('button')).toHaveCount(0)
    // the full form and the tagline belong to the home page, not to the animation
    await expect(intro).not.toContainText(/Talent|Professional/)
    await page.keyboard.press('Escape')
    await intro.click()
    await page.waitForTimeout(1500)
    await expect(intro).toBeVisible()
    await expect(intro).toHaveCount(0, { timeout: 10_000 })
    // The page's own logo takes over from the one that travelled to it.
    await expect(page.locator('[data-home-logo] img')).toBeVisible()
    await page.reload()
    await expect(intro).toBeVisible()
  })

  test('there is no opening animation when reduced motion is asked for', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByTestId('intro')).toHaveCount(0)
  })

  test('a link to a section opens straight on it', async ({ page }) => {
    await page.goto('/#vision')
    await expect(page.getByRole('heading', { name: 'Our Vision' })).toBeVisible()
    await expect(page.getByTestId('intro')).toHaveCount(0)
  })

  test('on a laptop the sections come one at a time and the logo moves to the header', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'phones have their own layout')
    await page.goto('/#top')
    await page.getByRole('button', { name: 'Next: About Us' }).click()
    await expect(page.getByRole('heading', { name: 'About Us' })).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toBeHidden()
    await expect(page.locator('header [data-logo="full"]')).toBeVisible()
    await page.keyboard.press('End')
    await expect(page.getByRole('heading', { name: 'Contact Us' })).toBeVisible()
    await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Privacy policy' })).toBeVisible()
    await page.getByRole('link', { name: 'START home' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('[data-home-logo] img')).toBeVisible()
  })

  test('on a phone the text appears as far as the visitor has scrolled, and goes again on the way back', async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'laptops have their own layout')
    await page.goto('/#top')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const shownWords = () =>
      page
        .locator('#about .story-w')
        .evaluateAll(
          (all) =>
            all.filter((e) => Number(e.getAttribute('style')?.match(/opacity: ([\d.]+)/)?.[1] ?? 0) > 0.95)
              .length,
        )
    const total = await page.locator('#about .story-w').count()
    // scroll a little at a time until the first words of About Us arrive: only some of them, not the whole section
    await expect(async () => {
      await page.mouse.wheel(0, 120)
      await page.waitForTimeout(250)
      expect(await shownWords()).toBeGreaterThan(0)
    }).toPass({ timeout: 15_000, intervals: [50] })
    expect(await shownWords()).toBeLessThan(total)
    await expect(page.locator('header [data-logo="full"]')).toBeVisible()
    // in the long message the words that are arriving must be on screen, not already scrolled away above it
    const message = page.locator('blockquote .story-w')
    const lines = await message.count()
    const arrived = () =>
      message.evaluateAll(
        (all) =>
          all.filter((e) => Number(e.getAttribute('style')?.match(/opacity: ([\d.]+)/)?.[1] ?? 0) > 0.95)
            .length,
      )
    await expect(async () => {
      await page.mouse.wheel(0, 150)
      await page.waitForTimeout(200)
      expect(await arrived()).toBeGreaterThan(10)
    }).toPass({ timeout: 40_000, intervals: [50] })
    expect(await arrived()).toBeLessThan(lines)
    await expect(message.nth((await arrived()) - 1)).toBeInViewport()
    await page.mouse.wheel(0, 30_000)
    await expect(page.getByRole('heading', { name: 'Contact Us' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Privacy policy' })).toBeVisible()
    await page.mouse.wheel(0, -60_000)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('[data-home-logo] img')).toBeVisible()
    await expect.poll(shownWords).toBe(0)
  })

  test('the main address opens the home page with its sections; the buttons lead to sign-in and sign-up', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Global Professional Excellence')
    await page.getByRole('main').getByRole('link', { name: 'Sign in' }).first().click()
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
    await page.goto('/')
    await page.getByRole('main').getByRole('link', { name: 'Create an account' }).first().click()
    await expect(page).toHaveURL(/\/register$/)
  })
})

test.describe('authentication pages', () => {
  test('sign-in validates input client-side', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(page.getByText('Enter your e-mail address')).toBeVisible()
    await expect(page.getByText('Enter your password')).toBeVisible()
  })

  test('registration enforces the password policy', async ({ page }) => {
    await page.goto('/register')
    await page.getByLabel('Full name').fill('Synthetic Person')
    await page.getByLabel('E-mail address').fill('synthetic@stdp.test')
    await page.getByLabel('Password', { exact: true }).fill('weakpass')
    await page.getByLabel('Confirm password').fill('different')
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByText(/at least 10 characters/i).first()).toBeVisible()
    await expect(page.getByText('Passwords do not match')).toBeVisible()
  })

  test('the step 1 guide never covers the sign-in form or its links', async ({ page }) => {
    await page.goto('/login')
    const guide = page.getByRole('region', { name: 'App guide' })
    await expect(guide).toBeVisible()
    await expect(guide).toHaveCSS('position', 'static')
  })

  test('navigation between auth pages', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('link', { name: 'Create an account' }).click()
    await expect(page).toHaveURL(/\/register$/)
    await page.getByRole('link', { name: 'Sign in' }).click()
    await page.getByRole('link', { name: 'Forgot password?' }).click()
    await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible()
  })

  test('no secret key material is shipped to the browser', async ({ page }) => {
    const scripts: string[] = []
    page.on('response', async (r) => {
      if (r.url().endsWith('.js')) scripts.push(await r.text())
    })
    await page.goto('/login')
    await page.waitForLoadState('networkidle')
    const bundle = scripts.join('\n')
    // Report booleans only, so a failure never prints the bundle.
    expect(/sb_secret_[A-Za-z0-9_-]{10,}/.test(bundle), 'secret API key in bundle').toBe(false)
    expect(/eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/.test(bundle), 'JWT-shaped key in bundle').toBe(false)
    expect(bundle.includes('postgresql://'), 'database URL in bundle').toBe(false)
  })
})
