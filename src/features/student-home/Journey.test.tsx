import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { Journey } from './Journey'
import { journeySteps, nextStep } from './journey'

const steps = journeySteps({
  profileMissing: 0,
  questions: { answered: 0, total: 36 },
  passportItems: 0,
  coursesJoined: 0,
  coursesWaiting: 0,
  mockTestsDone: 0,
  certificates: 0,
})

describe('Journey', () => {
  it('opens on the next step and shows another one when it is chosen', () => {
    render(
      <MemoryRouter>
        <Journey steps={steps} next={nextStep(steps)} />
      </MemoryRouter>,
    )
    expect(screen.getByRole('link', { name: 'Open my passport' })).toHaveAttribute(
      'href',
      '/participant/passport',
    )
    fireEvent.click(screen.getByRole('button', { name: /Join a course/ }))
    expect(screen.getByRole('button', { name: /Join a course/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('link', { name: 'Browse courses' })).toHaveAttribute(
      'href',
      '/participant/courses',
    )
  })
})
