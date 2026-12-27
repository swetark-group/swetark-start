import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useNavigate } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { journeySteps, type JourneyFacts } from '@/features/student-home/journey'
import { placeCard } from './place-card'
import { staffSteps, studentSteps } from './guide-steps'
import { LiveGuide } from './LiveGuide'
import { TourProvider, useTour } from './TourProvider'
import { VisitorGuide } from './VisitorGuide'

const auth = vi.hoisted(() => ({ user: { id: 'u1', user_metadata: {} as Record<string, unknown> } }))
const updateUser = vi.hoisted(() => vi.fn().mockResolvedValue({ error: null }))
const facts = vi.hoisted(() => ({ value: {} as JourneyFacts }))
vi.mock('@/features/auth/AuthProvider', () => ({ useAuth: () => auth }))
vi.mock('@/lib/supabase', () => ({ supabase: { auth: { updateUser } } }))
vi.mock('@/features/access/AccessProvider', () => ({
  useAccess: () => ({
    context: { profile: { id: 'u1' } },
    activeMembership: null,
    activeWorkspace: { key: 'participant', nav: [] },
    can: () => true,
  }),
}))
vi.mock('@/features/student-home/useJourney', async () => {
  const { journeySteps: steps } = await import('@/features/student-home/journey')
  return { useJourney: () => ({ steps: steps(facts.value), loading: false }) }
})

const nothingYet: JourneyFacts = {
  profileMissing: 3,
  questions: { answered: 0, total: 36 },
  passportItems: 0,
  coursesJoined: 0,
  coursesWaiting: 0,
}

const onMenu = vi.fn()
function App() {
  const navigate = useNavigate()
  const { start } = useTour()
  return (
    <>
      <main>
        <button onClick={() => void navigate('/account/profile')}>Go to profile</button>
        <button onClick={start}>Take the tour</button>
      </main>
      <LiveGuide onMenu={onMenu} />
    </>
  )
}
const tree = () => (
  <MemoryRouter initialEntries={['/participant']}>
    <TourProvider>
      <App />
    </TourProvider>
  </MemoryRouter>
)
const guide = () => screen.queryByRole('region', { name: 'App guide' })

describe('live guide', () => {
  beforeEach(() => {
    window.localStorage.clear()
    auth.user = { id: 'u1', user_metadata: {} }
    facts.value = { ...nothingYet }
    updateUser.mockClear()
    onMenu.mockClear()
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })
  const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
  const phone = () => vi.stubGlobal('matchMedia', () => ({ matches: true }))

  it('says what to press, then what to do there, and moves on by itself once it is done', async () => {
    const view = render(tree())
    expect(guide()?.textContent).toContain('Step 1 of 6')
    expect(guide()?.textContent).toContain('to open My profile')
    fireEvent.click(screen.getByRole('button', { name: 'Go to profile' }))
    expect(guide()?.textContent).toContain('Fill in your details and press Save')
    facts.value = { ...nothingYet, profileMissing: 0 }
    await act(async () => view.rerender(tree()))
    expect(guide()?.textContent).toContain('Step 2 of 6')
    expect(guide()?.textContent).toContain('Press Know Yourself in the menu')
  })

  it('moves on with Next, remembers the place, and stays closed once ended with the cross', () => {
    const first = render(tree())
    press('Next')
    expect(guide()?.textContent).toContain('Know yourself')
    first.unmount()
    render(tree())
    expect(guide()?.textContent).toContain('Know yourself')
    fireEvent.click(screen.getByRole('button', { name: 'End guide' }))
    expect(guide()).toBeNull()
    expect(updateUser).toHaveBeenCalledWith({ data: { tour_seen: true } })
  })

  it('goes back with Previous, which the first step does not offer', () => {
    render(tree())
    expect(screen.queryByRole('button', { name: 'Previous' })).toBeNull()
    press('Next')
    press('Previous')
    expect(guide()?.textContent).toContain('Step 1 of 6')
  })

  it('does not count the closing card as a step', () => {
    render(tree())
    for (let i = 0; i < 6; i++) press('Next')
    expect(guide()?.textContent).toContain('All done')
    press('Finish')
    expect(guide()).toBeNull()
  })

  it('opens the menu by itself on a phone when a step points into it, and closes it otherwise', () => {
    phone()
    render(tree())
    expect(onMenu).toHaveBeenLastCalledWith(false) // the profile step is at the top right, not in the menu
    press('Next')
    expect(onMenu).toHaveBeenLastCalledWith(true)
    press('Previous')
    expect(onMenu).toHaveBeenLastCalledWith(false)
    press('Next')
    press('End guide')
    expect(onMenu).toHaveBeenLastCalledWith(false)
  })

  it('never opens the menu on a wide screen', () => {
    render(tree())
    press('Next')
    press('Next')
    expect(onMenu).not.toHaveBeenCalledWith(true)
  })

  it('shrinks out of the way while a form is being filled in', () => {
    render(tree())
    fireEvent.click(screen.getByRole('button', { name: 'Go to profile' }))
    const field = document.createElement('input')
    document.querySelector('main')!.appendChild(field)
    fireEvent.focusIn(field)
    expect(guide()).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Show guide' }))
    expect(guide()).not.toBeNull()
  })

  it('starts again from the beginning when asked for, showing what is already done', () => {
    auth.user = { id: 'u1', user_metadata: { tour_seen: true } }
    facts.value = { ...nothingYet, profileMissing: 0 }
    render(tree())
    expect(guide()).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Take the tour' }))
    expect(guide()?.textContent).toContain('Complete your profile')
    expect(guide()?.textContent).toContain('Already done')
    expect(screen.getByRole('button', { name: 'Next' })).toBeTruthy()
  })

  it('leaves out what a student cannot use, and walks staff through their own menu', () => {
    const journey = journeySteps(nothingYet).filter((s) => s.key !== 'discover')
    expect(studentSteps(journey, false).map((s) => s.key)).toEqual([
      'profile',
      'passport',
      'course',
      'finish',
    ])
    const Icon = (() => null) as never
    const menu = [
      { label: 'Dashboard', to: '/admin', icon: Icon },
      { label: 'Course builder', to: '/admin/course-builder', icon: Icon },
    ]
    expect(staffSteps(menu).map((s) => s.title)).toEqual(['Course builder', 'You are ready'])
  })
})

describe('new visitor', () => {
  beforeEach(() => window.localStorage.clear())

  it('is part of the sign-in page itself, so it covers nothing and stays while the form is filled in', () => {
    const view = render(
      <main>
        <VisitorGuide page="login" />
        <input aria-label="E-mail address" />
      </main>,
    )
    fireEvent.focusIn(screen.getByLabelText('E-mail address'))
    expect(view.container.contains(guide())).toBe(true)
    expect(guide()?.className).not.toContain('fixed')
  })

  it('is pointed to sign in until the guide is closed', () => {
    const first = render(<VisitorGuide page="login" />)
    expect(guide()?.textContent).toContain('Step 1')
    fireEvent.click(screen.getByRole('button', { name: 'Close guide' }))
    first.unmount()
    render(<VisitorGuide page="home" />)
    expect(guide()).toBeNull()
  })
})

describe('where the card goes', () => {
  const card = { width: 320, height: 160 }
  it('sits beside a menu item, under a top button, and in the corner when there is nothing to point at', () => {
    expect(placeCard(null, card, 1280, 800)).toEqual({ left: 948, top: 628 })
    const menu = placeCard({ top: 200, left: 10, width: 260, height: 40 }, card, 1280, 800)
    expect(menu.left).toBe(282)
    const top = placeCard({ top: 10, left: 1200, width: 40, height: 40 }, card, 1280, 800)
    expect(top).toEqual({ left: 948, top: 62 })
    expect(placeCard(null, card, 390, 760)).toEqual({ left: 35, top: 588 })
  })
})
