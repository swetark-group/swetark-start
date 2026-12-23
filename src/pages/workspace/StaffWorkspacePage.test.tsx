import { render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { participantMembership } from '@/test/fixtures'
import { StaffWorkspacePage } from './StaffWorkspacePage'

vi.mock('@/features/access/AccessProvider', () => ({
  useAccess: () => ({
    activeMembership: {
      ...participantMembership,
      membership_id: 'm-staff',
      permissions: ['verification.workspace.access', 'passport.read'],
    },
  }),
}))
vi.mock('@/features/workspaces/stats', () => ({
  WORKSPACE_STATS: {
    verification: [
      {
        key: 'a',
        label: 'Documents waiting',
        hint: 'Submitted or under review',
        to: '/passport-review',
        count: async () => 7,
      },
      {
        key: 'b',
        label: 'Documents rejected',
        hint: 'Checked and not accepted',
        count: async () => {
          throw new Error('denied')
        },
      },
    ],
  },
}))

function show() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <StaffWorkspacePage workspace="verification" />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('StaffWorkspacePage', () => {
  it('shows counted figures, says when one cannot be counted, and lists only permitted tools', async () => {
    show()
    expect(await screen.findByText('7')).toBeInTheDocument()
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not be counted')
    const tools = screen.getByText('Your tools').nextElementSibling as HTMLElement
    expect(within(tools).getByRole('link', { name: /Passport review/ })).toHaveAttribute(
      'href',
      '/passport-review',
    )
    expect(within(tools).queryByRole('link', { name: /Dashboard/ })).toBeNull()
  })
})
