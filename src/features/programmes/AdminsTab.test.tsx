import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminsTab } from './AdminsTab'

const svc = vi.hoisted(() => ({
  programmeAdminOverview: vi.fn(),
  assignProgramme: vi.fn(),
  endProgrammeAssignment: vi.fn(),
}))
vi.mock('@/services/programme-assignments', () => svc)

const person = (user_id: string, full_name: string, programme_id: string | null) => ({
  user_id,
  stdp_id: `STDP-${user_id}`,
  full_name,
  assignment_id: programme_id ? `a-${user_id}` : null,
  programme_id,
  programme_name: programme_id,
  source: 'assigned',
  assigned_at: '2026-12-24T10:00:00Z',
})

describe('AdminsTab', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    svc.assignProgramme.mockResolvedValue(undefined)
    svc.endProgrammeAssignment.mockResolvedValue(undefined)
  })

  it('lists who manages this programme, offers only the others, and assigns and ends', async () => {
    svc.programmeAdminOverview.mockResolvedValue([
      person('u1', 'Assigned Person', 'p1'),
      person('u2', 'Other Person', 'p2'),
      person('u3', 'Free Person', null),
    ])
    const user = userEvent.setup()
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AdminsTab programmeId="p1" />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Assigned Person')).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /Assigned Person/ })).not.toBeInTheDocument()
    expect(screen.getByRole('option', { name: /Other Person/ })).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Administrator to assign'), 'u3')
    await user.click(screen.getByRole('button', { name: 'Assign' }))
    expect(svc.assignProgramme).toHaveBeenCalledWith('u3', 'p1')
    await user.click(screen.getByRole('button', { name: 'End access for Assigned Person' }))
    expect(svc.endProgrammeAssignment.mock.calls[0]![0]).toBe('a-u1')
  })
})
