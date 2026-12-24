import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { AdminSystemPage } from './AdminSystemPage'

let failed = 0
vi.mock('@/services/jobs', () => ({
  JOB_LABEL: { progress_snapshots: 'Daily progress snapshots' },
  listBackgroundJobs: vi.fn(async () => [
    {
      job_key: 'progress_snapshots',
      enabled: true,
      last_run_at: '2026-12-23T20:30:00Z',
      last_status: 'ok',
      last_message: 'Saved 4 progress snapshots.',
    },
    {
      job_key: 'scheduled_exports',
      enabled: false,
      last_run_at: null,
      last_status: null,
      last_message: null,
    },
  ]),
}))
vi.mock('@/services/email', () => ({
  emailQueueSummary: vi.fn(async () => [
    { status: 'failed', total: failed },
    { status: 'sent', total: 5 },
  ]),
}))

function show() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <AdminSystemPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('AdminSystemPage', () => {
  it('says nothing needs attention when jobs ran well and no e-mail failed', async () => {
    failed = 0
    show()
    expect(await screen.findByText('Nothing needs attention')).toBeInTheDocument()
    expect(screen.getByText('Saved 4 progress snapshots.')).toBeInTheDocument()
    expect(screen.getByText('Never')).toBeInTheDocument()
  })

  it('lists failed e-mails under needs attention', async () => {
    failed = 2
    show()
    expect(await screen.findByText('Needs attention')).toBeInTheDocument()
    expect(screen.getByText('2 e-mail(s) failed to send.')).toBeInTheDocument()
  })
})
