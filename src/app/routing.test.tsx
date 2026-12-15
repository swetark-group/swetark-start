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
  const state: { session: unknown; access: unknown } = { session: null, access: null }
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
    rpc: vi.fn(async () => ({ data: state.access, error: null })),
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
  mock.state.session = { access_token: 'synthetic', user: { id: access.profile!.id } }
  mock.state.access = access
}

beforeEach(() => {
  mock.state.session = null
  mock.state.access = null
  vi.clearAllMocks()
})

describe('route protection', () => {
  it.each(['/admin', '/participant/documents', '/audit', '/account/profile', '/app', '/'])(
    'redirects unauthenticated visitors from %s to sign-in',
    async (path) => {
      const router = renderAt(path)
      expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
      expect(router.state.location.pathname).toBe('/login')
    },
  )

  it('shows a not-found page for unknown routes', async () => {
    renderAt('/no-such-page')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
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
    renderAt('/workspace/faculty')
    expect(await screen.findByRole('heading', { name: 'Faculty workspace' })).toBeInTheDocument()
    expect(screen.getByText(/functionality not yet implemented/i)).toBeInTheDocument()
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

  it('student sign-up asks for the institution and sends it as metadata, never a role', async () => {
    renderAt('/register/student')
    const user = userEvent.setup()
    expect(await screen.findByRole('heading', { name: 'Student sign up' })).toBeInTheDocument()
    await user.type(await screen.findByLabelText('School, college or university'), 'Test College')
    await user.type(screen.getByLabelText('Full name'), 'Synthetic Student')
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
    expect(args.options.data).toEqual({ full_name: 'Synthetic Student', student_institution: 'Test College' })
  })

  it('student sign-up needs the institution', async () => {
    renderAt('/register/student')
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Full name'), 'Synthetic Student')
    await user.type(screen.getByLabelText('E-mail address'), 'student2@stdp.test')
    await user.type(screen.getByLabelText('Password'), 'Valid-Passw0rd')
    await user.type(screen.getByLabelText('Confirm password'), 'Valid-Passw0rd')
    await user.click(screen.getByRole('checkbox'))
    const calls = mock.client.auth.signUp.mock.calls.length
    await act(async () => {
      await user.click(screen.getByRole('button', { name: 'Create account' }))
    })
    expect(await screen.findByText(/Enter the name of your school/)).toBeInTheDocument()
    expect(mock.client.auth.signUp.mock.calls.length).toBe(calls)
  })
})
