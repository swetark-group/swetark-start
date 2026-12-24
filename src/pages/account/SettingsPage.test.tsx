import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { SettingsPage } from './SettingsPage'

const setCopy = vi.fn(async (_v: boolean) => undefined)
const signOutOthers = vi.fn(async () => undefined)
let missing: string[] = []
vi.mock('@/features/access/AccessProvider', () => ({
  useAccess: () => ({
    context: {
      profile: { full_name: 'Test Learner', email: 'learner@example.test', stdp_id: 'STDP-000001' },
    },
    activeMembership: { roles: [{ code: 'participant', name: 'Participant' }] },
  }),
}))
vi.mock('@/features/auth/AuthProvider', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }))
vi.mock('@/services/email', () => ({
  getMyEmailCopy: vi.fn(async () => true),
  setMyEmailCopy: (v: boolean) => setCopy(v),
}))
vi.mock('@/services/mfa', () => ({ listTotpFactors: vi.fn(async () => []) }))
vi.mock('@/services/profile', () => ({ myProfileMissing: vi.fn(async () => missing) }))
vi.mock('@/services/session', () => ({ signOutOtherDevices: () => signOutOthers() }))

function show() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('SettingsPage', () => {
  it('shows who is signed in and links to profile, notices and security', async () => {
    missing = []
    show()
    expect(await screen.findByText('Test Learner')).toBeInTheDocument()
    expect(screen.getByText('learner@example.test')).toBeInTheDocument()
    expect(await screen.findByText('Your profile is complete.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Edit my profile' })).toHaveAttribute('href', '/account/profile')
    expect(screen.getByRole('link', { name: 'Two-step verification' })).toHaveAttribute(
      'href',
      '/account/security',
    )
  })

  it('says when the profile is not complete', async () => {
    missing = ['country']
    show()
    expect(await screen.findByText('Your profile is not complete yet.')).toBeInTheDocument()
  })

  it('switches the e-mail copy and signs out other devices', async () => {
    missing = []
    show()
    const box = await screen.findByLabelText('E-mail me a copy of my notifications')
    await waitFor(() => expect(box).toBeEnabled())
    fireEvent.click(box)
    await waitFor(() => expect(setCopy).toHaveBeenCalledWith(false))
    fireEvent.click(screen.getByRole('button', { name: 'Sign out of my other devices' }))
    await waitFor(() => expect(signOutOthers).toHaveBeenCalled())
  })
})
