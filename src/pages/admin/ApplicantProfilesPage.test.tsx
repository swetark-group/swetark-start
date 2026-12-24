import { fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { ApplicantProfilesPage } from './ApplicantProfilesPage'

const exportProfiles = vi.fn()
vi.mock('@/features/access/AccessProvider', () => ({
  useAccess: () => ({
    context: { memberships: [] },
    can: (code: string) => code === 'applicant_profile.export' || code === 'applicant_profile.read',
  }),
}))
vi.mock('@/features/access/access-utils', () => ({ canInOrganisation: () => true }))
vi.mock('@/services/admin', () => ({
  listOrganisations: vi.fn(async () => [{ id: 'o1', name: 'Org One', org_code: 'ORG1' }]),
}))
vi.mock('@/services/applicant-profiles', () => ({
  PAGE_SIZE: 25,
  getOverview: vi.fn(async () => ({
    published: true,
    applicants: 12,
    started: 7,
    completed: 2,
    average_percent: 41.5,
    sections: [],
  })),
  listVersions: vi.fn(async () => [{ id: 'v1', status: 'published', code: 'AD36-V1' }]),
  getVersion: vi.fn(async () => ({ id: 'v1', code: 'AD36-V1', name: 'First', sections: [] })),
  listApplicants: vi.fn(async () => [
    {
      user_id: 'u1',
      stdp_id: 'STDP-00000001',
      full_name: 'Asha Synthetic',
      organisation_name: 'Org One',
      percent: 50,
      answered_count: 18,
      total_questions: 36,
      first_response_at: null,
      last_modified_at: null,
      total_count: 1,
    },
  ]),
  getDistribution: vi.fn(async () => []),
  getApplicantDetail: vi.fn(),
  getSimilar: vi.fn(),
  exportProfiles: (...a: unknown[]) => exportProfiles(...a),
}))

function show() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <ApplicantProfilesPage />
    </QueryClientProvider>,
  )
}

describe('ApplicantProfilesPage', () => {
  it('shows the overview counts and lists applicants with their completion', async () => {
    show()
    expect(await screen.findByText('Asha Synthetic')).toBeInTheDocument()
    expect(await screen.findByText('12')).toBeInTheDocument()
    expect(screen.getByText('41.5%')).toBeInTheDocument()
    expect(screen.getByText('50% (18/36)')).toBeInTheDocument()
  })

  it('offers the download only to people who may export, and says it is recorded', async () => {
    show()
    expect(await screen.findByRole('button', { name: 'Download Excel' })).toBeInTheDocument()
    expect(screen.getByText(/Every download is recorded/)).toBeInTheDocument()
  })

  it('lets an administrator open an applicant', async () => {
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'View Asha Synthetic' }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })
})
