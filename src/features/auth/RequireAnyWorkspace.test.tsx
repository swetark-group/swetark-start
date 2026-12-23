import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { makeContext, participantMembership } from '@/test/fixtures'
import { getWorkspace } from '@/features/access/workspaces'
import type { AccessMembership } from '@/types/access'
import { RequireAnyWorkspace } from './guards'

const learningAdmin: AccessMembership = {
  ...participantMembership,
  membership_id: 'm-learn',
  permissions: ['learning.workspace.access', 'learning.manage'],
}
const select = vi.fn()
let state: { active: AccessMembership | null; ws: string | null; members: AccessMembership[] }
vi.mock('@/features/access/AccessProvider', () => ({
  useAccess: () => ({
    context: makeContext(state.members),
    activeMembership: state.active,
    activeWorkspace: state.ws ? getWorkspace(state.ws) : null,
    select,
  }),
}))

function show() {
  render(
    <MemoryRouter initialEntries={['/admin/programmes']}>
      <Routes>
        <Route element={<RequireAnyWorkspace workspaces={['admin', 'learning']} />}>
          <Route path="/admin/programmes" element={<p>Programmes page</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('RequireAnyWorkspace', () => {
  it('opens the page from the learning workspace', () => {
    state = { active: learningAdmin, ws: 'learning', members: [learningAdmin] }
    show()
    expect(screen.getByText('Programmes page')).toBeInTheDocument()
  })
  it('switches to a permitted workspace when the active one is not in the list', () => {
    select.mockClear()
    state = { active: learningAdmin, ws: 'participant', members: [learningAdmin] }
    show()
    expect(screen.queryByText('Programmes page')).toBeNull()
    expect(select).toHaveBeenCalledWith('m-learn', 'learning')
  })
  it('refuses a person with none of the workspaces', () => {
    state = { active: participantMembership, ws: 'participant', members: [participantMembership] }
    show()
    expect(screen.queryByText('Programmes page')).toBeNull()
    expect(screen.getByText(/do not include a workspace/i)).toBeInTheDocument()
  })
})
