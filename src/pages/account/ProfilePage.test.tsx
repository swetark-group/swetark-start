import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { ProfilePage } from './ProfilePage'

let allowed: string[] = []
vi.mock('@/features/access/AccessProvider', () => ({
  useAccess: () => ({
    can: (p: string) => allowed.includes(p),
    context: {
      profile: {
        id: 'u1',
        full_name: 'Test Learner',
        phone: '+91 90000 00000',
        email: 'learner@example.test',
        stdp_id: 'STDP-000001',
        account_status: 'active',
        created_at: '2026-12-01T10:00:00Z',
      },
      memberships: [
        {
          membership_id: 'm1',
          organisation: { name: 'Swetark Talent Development' },
          roles: [{ code: 'participant', name: 'Participant' }],
        },
      ],
    },
  }),
}))
vi.mock('@/features/auth/AuthProvider', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }))
vi.mock('@/services/profile', () => ({
  getMyProfileDetails: vi.fn(async () => ({
    full_name: 'Test Learner',
    phone: '+91 90000 00000',
    email: 'learner@example.test',
    country_code: 'IN',
    city: 'Pune',
    avatar_path: null,
  })),
  profilePhotoUrl: vi.fn(async () => null),
  completeMyProfile: vi.fn(),
  uploadProfilePhoto: vi.fn(),
  PHOTO_MAX_BYTES: 2 * 1024 * 1024,
  PHOTO_TYPES: ['image/jpeg', 'image/png', 'image/webp'],
}))

function show() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('ProfilePage', () => {
  it('shows the person, their details and always-available sections', () => {
    allowed = []
    show()
    expect(screen.getByRole('heading', { name: 'Test Learner' })).toBeInTheDocument()
    expect(screen.getByText('STDP-000001')).toBeInTheDocument()
    expect(screen.getByText('TL')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Security/ })).toHaveAttribute('href', '/account/security')
    expect(screen.getByRole('link', { name: /Notifications/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /My Skill Passport/ })).toBeNull()
  })
  it('adds the passport and documents tiles when the person may use them', () => {
    allowed = ['passport.self.manage', 'documents.self.manage']
    show()
    expect(screen.getByRole('link', { name: /My Skill Passport/ })).toHaveAttribute(
      'href',
      '/participant/passport',
    )
    expect(screen.getByRole('link', { name: /My documents/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Student status/ })).toBeNull()
  })
})

describe('ProfilePage details form', () => {
  it('asks for the mandatory details and shows the saved ones', async () => {
    allowed = []
    show()
    expect(await screen.findByLabelText('Choose your photo')).toBeInTheDocument()
    expect(await screen.findByDisplayValue('Pune')).toBeInTheDocument()
    expect(screen.getByLabelText('Mobile number')).toHaveValue('+91 90000 00000')
    expect(screen.getByLabelText('Country')).toHaveValue('IN')
    expect(screen.getByLabelText('E-mail')).toBeDisabled()
    expect(screen.queryByText('Education (optional)')).toBeNull()
  })
})
