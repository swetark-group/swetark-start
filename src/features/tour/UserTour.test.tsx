import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TourProvider, useTour } from './TourProvider'
import { tourSteps } from './steps'
import { UserTour } from './UserTour'

const auth = vi.hoisted(() => ({ user: { id: 'u1', user_metadata: {} as Record<string, unknown> } }))
const updateUser = vi.hoisted(() => vi.fn().mockResolvedValue({ error: null }))
vi.mock('@/features/auth/AuthProvider', () => ({ useAuth: () => auth }))
vi.mock('@/lib/supabase', () => ({ supabase: { auth: { updateUser } } }))
vi.mock('@/features/access/AccessProvider', () => ({
  useAccess: () => ({
    context: { memberships: [] },
    activeMembership: null,
    activeWorkspace: { key: 'participant', label: 'Participant', nav: [] },
    can: () => true,
  }),
}))

function Replay() {
  return <button onClick={useTour().start}>Take the tour</button>
}
const show = () =>
  render(
    <TourProvider>
      <UserTour />
      <Replay />
    </TourProvider>,
  )

describe('first-time tour', () => {
  beforeEach(() => {
    window.localStorage.clear()
    auth.user = { id: 'u1', user_metadata: {} }
    updateUser.mockClear()
  })

  it('opens for a new account, goes step by step, and is remembered once finished', () => {
    show()
    expect(screen.getByRole('dialog', { name: 'Welcome to SWETARK START' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('dialog', { name: 'Finding your way' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    for (let i = 0; i < 20 && screen.queryByRole('button', { name: 'Next' }); i++) {
      fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    }
    fireEvent.click(screen.getByRole('button', { name: 'Start using' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(updateUser).toHaveBeenCalledWith({ data: { tour_seen: true } })
  })

  it('can be skipped, stays closed, and can be opened again from the menu', () => {
    const first = show()
    fireEvent.click(screen.getByRole('button', { name: 'Skip tour' }))
    first.unmount()
    show()
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Take the tour' }))
    expect(screen.getByRole('dialog', { name: 'Welcome to SWETARK START' })).toBeTruthy()
  })

  it('does not open for an account that has already seen it', () => {
    auth.user = { id: 'u2', user_metadata: { tour_seen: true } }
    show()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('shows staff their own workspace and no student steps', () => {
    const keys = tourSteps({
      can: () => true,
      workspace: { key: 'admin', label: 'Administration', menu: ['Programmes', 'Enrolments'] },
      severalWorkspaces: true,
    }).map((s) => s.key)
    expect(keys).toEqual(['welcome', 'around', 'workspace', 'switch', 'done'])
  })

  it('leaves out what a student cannot use', () => {
    const keys = tourSteps({
      can: (p) => p !== 'applicant_profile.self',
      workspace: { key: 'participant', label: 'Participant', menu: [] },
      severalWorkspaces: false,
    }).map((s) => s.key)
    expect(keys).not.toContain('discover')
    expect(keys).toContain('exams')
  })
})
