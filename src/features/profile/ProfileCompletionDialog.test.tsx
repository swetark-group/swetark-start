import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ProfileCompletionDialog } from './ProfileCompletionDialog'

const state = vi.hoisted(() => ({
  roles: ['participant'] as string[],
  missing: ['photo', 'city'] as string[],
}))

vi.mock('@/features/access/AccessProvider', () => ({
  useAccess: () => ({
    context: {
      profile: { id: 'u1' },
      memberships: [{ membership_id: 'm1', roles: state.roles.map((code) => ({ code, name: code })) }],
    },
  }),
}))
vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ user: { id: 'u1' }, signOut: vi.fn() }),
}))
vi.mock('@/services/profile', () => ({
  myProfileMissing: vi.fn(async () => state.missing),
  getMyProfileDetails: vi.fn(async () => ({
    full_name: 'Test Learner',
    phone: null,
    email: 'learner@example.test',
    country_code: null,
    city: null,
    avatar_path: null,
  })),
  profilePhotoUrl: vi.fn(async () => null),
  completeMyProfile: vi.fn(),
  uploadProfilePhoto: vi.fn(),
  PHOTO_MAX_BYTES: 2 * 1024 * 1024,
  PHOTO_TYPES: ['image/jpeg', 'image/png', 'image/webp'],
}))
vi.mock('@/services/passport', () => ({ listMyEntries: vi.fn(async () => []), addEntry: vi.fn() }))

function show() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <ProfileCompletionDialog />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  state.roles = ['participant']
  state.missing = ['photo', 'city']
})

describe('ProfileCompletionDialog', () => {
  it('opens first for a learner with an incomplete profile', async () => {
    show()
    expect(await screen.findByRole('dialog', { name: 'Complete your profile' })).toBeInTheDocument()
    expect(screen.getByText('Education (optional)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add an institute' })).toBeInTheDocument()
  })

  it.each(['Close', 'Do it later'])('can be closed with %s', async (name) => {
    show()
    await screen.findByRole('dialog')
    fireEvent.click(screen.getByRole('button', { name }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('also opens for a student', async () => {
    state.roles = ['student']
    show()
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })

  it('does not open once the profile is complete', async () => {
    state.missing = []
    show()
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('does not open for staff who are not learners', async () => {
    state.roles = ['organisation_admin']
    show()
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
