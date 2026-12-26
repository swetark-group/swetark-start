import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StartCertificates } from './StartCertificates'

const listMyCertificates = vi.hoisted(() => vi.fn())
vi.mock('@/services/learning', () => ({
  listMyCertificates,
  listProgrammes: vi.fn().mockResolvedValue([{ id: 'p1', name: 'Sample Course' }]),
}))

const certificate = (over: object) => ({
  id: 'c1',
  programme_id: 'p1',
  certificate_number: 'CERT-1',
  status: 'issued',
  issued_at: '2026-12-01T10:00:00Z',
  valid_until: null,
  ...over,
})
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <StartCertificates userId="u1" />
      </MemoryRouter>
    </QueryClientProvider>,
  )

describe('START certificates in the passport', () => {
  beforeEach(() => listMyCertificates.mockReset())

  it('lists the person’s own certificates with a link to each, and leaves out revoked ones', async () => {
    listMyCertificates.mockResolvedValue([
      certificate({}),
      certificate({ id: 'c2', certificate_number: 'CERT-2', status: 'revoked' }),
    ])
    show()
    expect(await screen.findByRole('heading', { name: 'Sample Course' })).toBeTruthy()
    expect(screen.getByRole('link', { name: /View \/ download/ })).toHaveAttribute(
      'href',
      '/participant/certification/c1',
    )
    expect(screen.queryByText(/CERT-2/)).toBeNull()
    expect(listMyCertificates).toHaveBeenCalledWith('u1')
  })

  it('marks an expired certificate', async () => {
    listMyCertificates.mockResolvedValue([certificate({ valid_until: '2020-01-01' })])
    show()
    expect(await screen.findByText('Expired')).toBeTruthy()
  })

  it('says how to earn one when there are none', async () => {
    listMyCertificates.mockResolvedValue([])
    show()
    expect(await screen.findByText(/None yet/)).toBeTruthy()
  })
})
