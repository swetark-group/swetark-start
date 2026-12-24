import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ProgrammeAssignmentsPage } from './ProgrammeAssignmentsPage'

const svc = vi.hoisted(() => ({
  programmeAdminOverview: vi.fn(),
  listAllProgrammes: vi.fn(),
  assignProgramme: vi.fn(),
  endProgrammeAssignment: vi.fn(),
}))
vi.mock('@/services/programme-assignments', () => svc)

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <ProgrammeAssignmentsPage />
    </QueryClientProvider>,
  )
}

describe('ProgrammeAssignmentsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    svc.listAllProgrammes.mockResolvedValue([
      { id: 'p1', code: 'A', name: 'Programme A', status: 'published' },
      { id: 'p2', code: 'B', name: 'Programme B', status: 'published' },
    ])
    svc.assignProgramme.mockResolvedValue(undefined)
    svc.endProgrammeAssignment.mockResolvedValue(undefined)
  })

  it('explains when nobody holds the role yet', async () => {
    svc.programmeAdminOverview.mockResolvedValue([])
    renderPage()
    expect(await screen.findByText('No Programme Administrators yet')).toBeInTheDocument()
  })

  it('lists assignments, offers only programmes not yet assigned, and assigns and ends', async () => {
    svc.programmeAdminOverview.mockResolvedValue([
      {
        user_id: 'u1',
        stdp_id: 'STDP-1',
        full_name: 'Test Person',
        assignment_id: 'a1',
        programme_id: 'p1',
        programme_name: 'Programme A',
        source: 'assigned',
        assigned_at: '2026-12-24T10:00:00Z',
      },
    ])
    const user = userEvent.setup()
    renderPage()
    expect(await screen.findByText('Test Person')).toBeInTheDocument()
    expect(screen.getByText('Programme A', { selector: 'li span' })).toBeInTheDocument()
    const select = screen.getByLabelText('Programme to assign to Test Person')
    expect(await screen.findByRole('option', { name: 'Programme B' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Programme A' })).not.toBeInTheDocument()
    await user.selectOptions(select, 'p2')
    await user.click(screen.getByRole('button', { name: 'Assign' }))
    expect(svc.assignProgramme).toHaveBeenCalledWith('u1', 'p2')
    await user.click(screen.getByRole('button', { name: /End access to Programme A/ }))
    expect(svc.endProgrammeAssignment).toHaveBeenCalledWith('a1')
  })
})
