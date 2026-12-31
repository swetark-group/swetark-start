import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { CertificationPage } from './CertificationPage'

const certs = vi.hoisted(() => vi.fn())
vi.mock('@/services/learning', () => ({
  listMyCertificates: certs,
  listProgrammes: vi.fn().mockResolvedValue([
    { id: 'p1', name: 'Passed course' },
    { id: 'p2', name: 'Not passed course' },
  ]),
}))
vi.mock('@/services/certificate-designs', async (load) => ({
  ...(await load<typeof import('@/services/certificate-designs')>()),
  designForProgramme: vi.fn().mockResolvedValue({
    image_path: 'builtin/x.webp',
    image_width: 1414,
    image_height: 1000,
    layout: {
      name: { x: 50, y: 50, size: 3 },
      course: { x: 50, y: 60, size: 2 },
      date: { x: 30, y: 80, size: 1 },
      number: { x: 30, y: 86, size: 0.8 },
    },
  }),
  designImageUrl: vi.fn().mockResolvedValue('/x.webp'),
}))
vi.mock('@/services/profile', () => ({ getMyProfileName: vi.fn().mockResolvedValue('Test Student') }))
vi.mock('@/features/auth/AuthProvider', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }))
vi.mock('@/features/certification/useMyResults', () => ({
  useMyResults: () => ({ isPending: false, list: [] }),
}))

function show() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <CertificationPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('CertificationPage', () => {
  it('shows each earned certificate as a picture under its course name, and nothing for other courses', async () => {
    certs.mockResolvedValue([
      {
        id: 'c1',
        programme_id: 'p1',
        certificate_number: 'START-TEST-1',
        verify_code: 'abc',
        issued_at: '2026-12-20T00:00:00Z',
        valid_until: null,
        status: 'issued',
      },
    ])
    show()
    expect(await screen.findByRole('heading', { name: 'Passed course' })).toBeInTheDocument()
    expect(await screen.findByRole('region', { name: 'Certificate START-TEST-1' })).toHaveTextContent(
      'Test Student',
    )
    expect(screen.getByRole('link', { name: 'Open certificate: Passed course' })).toHaveAttribute(
      'href',
      '/participant/certification/c1',
    )
    expect(screen.queryByText('Not passed course')).toBeNull()
    // The number is on the certificate itself, not repeated in the band above it.
    expect(screen.getAllByText(/START-TEST-1/)).toHaveLength(1)
  })
})
