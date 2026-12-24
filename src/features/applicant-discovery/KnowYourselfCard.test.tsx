import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { KnowYourselfCard } from './KnowYourselfCard'
import { REMINDER_COMPLETE, REMINDER_INCOMPLETE } from './text'

let allowed = true
let progress: Record<string, unknown> = {
  published: true,
  answered: 0,
  total: 36,
  remaining: 36,
  percent: 0,
  sections: [],
}
vi.mock('@/features/access/AccessProvider', () => ({
  useAccess: () => ({ can: (code: string) => allowed && code === 'applicant_profile.self' }),
}))
vi.mock('@/services/applicant-discovery', () => ({ getMyProgress: vi.fn(async () => progress) }))

function show() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <KnowYourselfCard />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('KnowYourselfCard', () => {
  it('invites a new applicant to start, with the reminder and a progress bar at 0%', async () => {
    allowed = true
    progress = { published: true, answered: 0, total: 36, remaining: 36, percent: 0, sections: [] }
    show()
    expect(await screen.findByText('Know Yourself')).toBeInTheDocument()
    expect(screen.getByText(REMINDER_INCOMPLETE)).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0')
    expect(screen.getByRole('link', { name: /Start My Profile/ })).toHaveAttribute(
      'href',
      '/participant/know-yourself',
    )
  })

  it('shows the percentage and a Continue button while the profile is incomplete', async () => {
    allowed = true
    progress = { published: true, answered: 9, total: 36, remaining: 27, percent: 25, sections: [] }
    show()
    expect(await screen.findByText('25%')).toBeInTheDocument()
    expect(screen.getByText('9 of 36 questions answered')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Continue My Profile/ })).toBeInTheDocument()
    expect(screen.getByText(REMINDER_INCOMPLETE)).toBeInTheDocument()
  })

  it('replaces the reminder with encouragement at 100%', async () => {
    allowed = true
    progress = { published: true, answered: 36, total: 36, remaining: 0, percent: 100, sections: [] }
    show()
    expect(await screen.findByText(REMINDER_COMPLETE)).toBeInTheDocument()
    expect(screen.queryByText(REMINDER_INCOMPLETE)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Review my profile/ })).toBeInTheDocument()
  })

  it('is not shown to someone without the right', () => {
    allowed = false
    show()
    expect(screen.queryByText('Know Yourself')).not.toBeInTheDocument()
  })
})
