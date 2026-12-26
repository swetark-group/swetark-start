import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { makeContext, multiRoleMembership, orgAdminMembership, participantMembership } from '@/test/fixtures'
import type { AccessContext } from '@/types/access'
import { routes } from './router'

// ---------------------------------------------------------------------------
// Mock Supabase client (no network). Query builders resolve to empty results.
// ---------------------------------------------------------------------------
const mock = vi.hoisted(() => {
  const state: { session: unknown; access: unknown; developer: unknown } = {
    session: null,
    access: null,
    developer: false,
  }
  const builder = (): unknown => {
    const result = { data: [], error: null, count: 0 }
    const b: unknown = new Proxy(() => {}, {
      get(_t, prop) {
        if (prop === 'then')
          return (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) =>
            Promise.resolve(result).then(res, rej)
        return () => b
      },
    })
    return b
  }
  const client = {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: state.session } })),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: () => {} } } })),
      signInWithPassword: vi.fn(async (_args: unknown) => ({ data: {}, error: null })),
      signInWithOAuth: vi.fn(async (_args: unknown) => ({ data: {}, error: null })),
      signUp: vi.fn(async (_args: unknown) => ({ data: { session: null, user: null }, error: null })),
      signOut: vi.fn(async () => ({ error: null })),
    },
    rpc: vi.fn(async (name: string) => ({
      data:
        name === 'am_i_developer'
          ? state.developer
          : name === 'developer_system_status'
            ? {
                people: 7,
                active_people: 7,
                organisations: 2,
                programmes_published: 1,
                programmes_other: 0,
                enrolments_active: 1,
                certificates_issued: 0,
                audit_events: 3,
                student_downloads: 0,
                jobs: [],
                migrations: {},
              }
            : state.access,
      error: null,
    })),
    from: vi.fn(() => builder()),
  }
  return { state, client }
})

vi.mock('@/lib/supabase', () => ({
  supabase: mock.client,
  requireSupabase: () => mock.client,
  appUrl: (p: string) => `http://localhost:5173${p}`,
}))

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  )
  return router
}

function signIn(access: AccessContext) {
  // These pages are tested for someone who has already seen the first-time tour.
  mock.state.session = {
    access_token: 'synthetic',
    user: { id: access.profile!.id, user_metadata: { tour_seen: true } },
  }
  mock.state.access = access
}

beforeEach(() => {
  mock.state.session = null
  mock.state.access = null
  mock.state.developer = false
  vi.clearAllMocks()
})

describe('route protection', () => {
  it.each(['/admin', '/participant/documents', '/audit', '/account/profile', '/app'])(
    'redirects unauthenticated visitors from %s to sign-in',
    async (path) => {
      const router = renderAt(path)
      expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
      expect(router.state.location.pathname).toBe('/login')
    },
  )

  it('plays the opening animation for a signed-in person, once per page load, then opens their workspace', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
    signIn(makeContext([participantMembership]))
    const router = renderAt('/')
    expect(await screen.findByRole('region', { name: 'START introduction' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
    await waitFor(() => expect(router.state.location.pathname).not.toBe('/'), { timeout: 10_000 })
    expect(screen.queryByRole('region', { name: 'START introduction' })).not.toBeInTheDocument()
    await act(() => router.navigate('/'))
    expect(screen.queryByRole('region', { name: 'START introduction' })).not.toBeInTheDocument()
    vi.unstubAllGlobals()
  }, 15_000)

  it('opens the home page at the main address, with its sections and the sign-in and sign-up buttons', async () => {
    const router = renderAt('/')
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /From Potential to Global Professional Excellence/,
      }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
    for (const name of ['About Us', 'Our Vision', 'Message from the CEO', 'Contact Us'])
      expect(screen.getByRole('heading', { name })).toBeInTheDocument()
    for (const link of screen.getAllByRole('link', { name: /^Sign in$/ }))
      expect(link).toHaveAttribute('href', '/login')
    for (const link of screen.getAllByRole('link', { name: /^Create an account$/ }))
      expect(link).toHaveAttribute('href', '/register')
    expect(screen.getAllByRole('link', { name: 'Privacy policy' })[0]).toHaveAttribute('href', '/privacy')
    for (const [name, url] of [
      ['LinkedIn', 'https://www.linkedin.com/company/swetark-consultancy-services'],
      ['Instagram', 'https://www.instagram.com/swetark_group'],
      ['YouTube', 'https://www.youtube.com/@teamswetark'],
    ] as const) {
      const links = screen.getAllByRole('link', { name: new RegExp(`Swetark on ${name}`) })
      for (const link of links) {
        expect(link).toHaveAttribute('href', url)
        expect(link).toHaveAttribute('target', '_blank')
        expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'))
      }
    }
    for (const link of screen.getAllByRole('link', { name: 'info@swetark.com' }))
      expect(link).toHaveAttribute('href', 'mailto:info@swetark.com')
  })

  it('shows a not-found page for unknown routes', async () => {
    renderAt('/no-such-page')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})

describe('hidden developer panel', () => {
  it('looks like an unknown address to a visitor who is not signed in', async () => {
    const router = renderAt('/developer')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/developer')
  })

  it('looks like an unknown address to an administrator who is not on the developer list', async () => {
    signIn(makeContext([orgAdminMembership]))
    renderAt('/developer')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })

  it('opens for the account on the developer list', async () => {
    signIn(makeContext([participantMembership]))
    mock.state.developer = true
    renderAt('/developer')
    expect(await screen.findByRole('heading', { name: 'Developer' })).toBeInTheDocument()
    expect(await screen.findByText('Audit events')).toBeInTheDocument()
  })

  it('is not offered in any workspace menu', async () => {
    const { WORKSPACES } = await import('@/features/access/workspaces')
    const links = WORKSPACES.flatMap((w) => w.nav.map((n) => n.to))
    expect(links.some((to) => to.includes('developer'))).toBe(false)
  })
})

describe('role-based access', () => {
  it('sends a participant from /app to the participant dashboard', async () => {
    signIn(makeContext([participantMembership]))
    const router = renderAt('/app')
    expect(await screen.findByRole('heading', { name: /Welcome, Synthetic/ })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/participant')
  })

  it('denies a participant the administration workspace', async () => {
    signIn(makeContext([participantMembership]))
    renderAt('/admin')
    expect(await screen.findByRole('heading', { name: 'Access not permitted' })).toBeInTheDocument()
  })

  it('denies a participant the audit trail', async () => {
    signIn(makeContext([participantMembership]))
    renderAt('/audit')
    expect(await screen.findByRole('heading', { name: 'Access not permitted' })).toBeInTheDocument()
  })

  it('opens the administration dashboard for an organisation administrator', async () => {
    signIn(makeContext([orgAdminMembership]))
    const router = renderAt('/app')
    expect(await screen.findByRole('heading', { name: 'Administration dashboard' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin')
  })

  it('lets one identity open both of its workspaces (participant + faculty)', async () => {
    signIn(makeContext([multiRoleMembership]))
    const router = renderAt('/workspace/faculty')
    expect(await screen.findByRole('heading', { name: 'Faculty', level: 1 })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/faculty')
    expect(screen.getByText('Your tools')).toBeInTheDocument()
  })

  it('blocks a suspended account entirely', async () => {
    const ctx = makeContext([], { account_active: false })
    ctx.profile!.account_status = 'suspended'
    signIn(ctx)
    renderAt('/participant')
    expect(await screen.findByRole('heading', { name: 'Account suspended' })).toBeInTheDocument()
  })

  it('redirects a signed-in person away from the sign-in page', async () => {
    signIn(makeContext([participantMembership]))
    const router = renderAt('/login')
    await waitFor(() => expect(router.state.location.pathname).toBe('/participant'))
  })
})

describe('authentication forms', () => {
  it('validates the sign-in form before contacting the server', async () => {
    renderAt('/login')
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Enter your e-mail address')).toBeInTheDocument()
    expect(mock.client.auth.signInWithPassword).not.toHaveBeenCalled()
  })

  it('offers Google sign-in and sign-up, returning to the app afterwards', async () => {
    renderAt('/login')
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in with Google' }))
    await waitFor(() => expect(mock.client.auth.signInWithOAuth).toHaveBeenCalledTimes(1))
    expect(mock.client.auth.signInWithOAuth).toHaveBeenLastCalledWith({
      provider: 'google',
      options: { redirectTo: 'http://localhost:5173/app' },
    })
    expect(await screen.findByRole('link', { name: 'Create an account' })).toBeInTheDocument()
  })

  it('shows a Google sign-up button on the registration page', async () => {
    renderAt('/register')
    expect(await screen.findByRole('button', { name: 'Sign up with Google' })).toBeInTheDocument()
  })

  it('registers with a display name only — never a role', async () => {
    const router = renderAt('/register')
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Full name'), 'Synthetic Registrant')
    await user.type(screen.getByLabelText('E-mail address'), 'registrant@stdp.test')
    await user.type(screen.getByLabelText('Password'), 'Valid-Passw0rd')
    await user.type(screen.getByLabelText('Confirm password'), 'Valid-Passw0rd')
    await user.click(screen.getByRole('checkbox'))
    await act(async () => {
      await user.click(screen.getByRole('button', { name: 'Create account' }))
    })
    await waitFor(() => expect(mock.client.auth.signUp).toHaveBeenCalledTimes(1))
    const args = mock.client.auth.signUp.mock.calls[0]![0] as {
      options: { data: Record<string, unknown>; emailRedirectTo: string }
    }
    expect(args.options.data).toEqual({ full_name: 'Synthetic Registrant' })
    expect(args.options.emailRedirectTo).toBe('http://localhost:5173/login?verified=1')
    await waitFor(() => expect(router.state.location.pathname).toBe('/verify-email'))
  })

  it('student sign-up creates an ordinary account (no role, no institution in the sign-up)', async () => {
    renderAt('/register/student')
    const user = userEvent.setup()
    expect(await screen.findByRole('heading', { name: 'Student sign up' })).toBeInTheDocument()
    await user.type(await screen.findByLabelText('Full name'), 'Synthetic Student')
    await user.type(screen.getByLabelText('E-mail address'), 'student@stdp.test')
    await user.type(screen.getByLabelText('Password'), 'Valid-Passw0rd')
    await user.type(screen.getByLabelText('Confirm password'), 'Valid-Passw0rd')
    await user.click(screen.getByRole('checkbox'))
    await act(async () => {
      await user.click(screen.getByRole('button', { name: 'Create account' }))
    })
    await waitFor(() => expect(mock.client.auth.signUp).toHaveBeenCalled())
    const args = mock.client.auth.signUp.mock.calls.at(-1)![0] as {
      options: { data: Record<string, unknown> }
    }
    expect(args.options.data).toEqual({ full_name: 'Synthetic Student' })
  })
})
