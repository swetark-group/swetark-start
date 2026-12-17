import { act, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ExamInstructionsPage } from './ExamInstructionsPage'

vi.mock('@/features/exam/instructions-config', () => ({ examReadSeconds: () => 300 }))
vi.mock('@/services/exam', () => ({
  startExam: vi.fn(),
  myExams: vi.fn().mockResolvedValue([
    {
      assessment_id: 'a1',
      title: 'GC - Final Exam',
      programme_name: 'GC',
      question_count: 100,
      duration_minutes: 100,
      attempt_id: null,
      attempt_status: null,
    },
    {
      assessment_id: 'a2',
      title: 'Untimed exam',
      programme_name: 'GC',
      question_count: 20,
      duration_minutes: null,
      attempt_id: null,
      attempt_status: null,
    },
  ]),
}))

function show(id: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[`/participant/exams/${id}/instructions`]}>
        <Routes>
          <Route path="/participant/exams/:assessmentId/instructions" element={<ExamInstructionsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('ExamInstructionsPage', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows the instructions, and keeps Start exam disabled until five minutes have passed', async () => {
    show('a1')
    expect(await screen.findByText(/100 questions/)).toBeTruthy()
    expect(screen.getByText(/100 minutes/)).toBeTruthy()
    expect(screen.getByText(/top right corner/)).toBeTruthy()
    expect(screen.getByText(/marked the question for review without answering it/)).toBeTruthy()
    const start = screen.getByRole('button', { name: 'Start exam' }) as HTMLButtonElement
    expect(start.disabled).toBe(true)
    expect(screen.getByRole('status').textContent).toContain('5:00')

    await act(async () => {
      vi.advanceTimersByTime(299_000)
    })
    expect((screen.getByRole('button', { name: 'Start exam' }) as HTMLButtonElement).disabled).toBe(true)

    await act(async () => {
      vi.advanceTimersByTime(2_000)
    })
    expect((screen.getByRole('button', { name: 'Start exam' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('does not restart the wait when the page is opened again', async () => {
    window.localStorage.setItem('stdp-exam-read-a1', String(Date.now() - 301_000))
    show('a1')
    await screen.findByText(/100 questions/)
    expect((screen.getByRole('button', { name: 'Start exam' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('says there is no time limit and omits the timer instruction when the exam is untimed', async () => {
    show('a2')
    expect(await screen.findByText(/no time limit/)).toBeTruthy()
    expect(screen.queryByText(/top right corner/)).toBeNull()
  })
})
