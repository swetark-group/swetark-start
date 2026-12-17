import { act, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ExamInstructionsPage } from './ExamInstructionsPage'

vi.mock('@/features/exam/instructions-config', () => ({ examReadSeconds: () => 300 }))
const limitsMock = vi.hoisted(() => vi.fn())
vi.mock('@/services/exam', () => ({
  startExam: vi.fn(),
  myExamLimits: limitsMock,
  myExams: vi.fn().mockResolvedValue([
    {
      assessment_id: 'a1',
      title: 'GC - Final Exam',
      programme_name: 'GC',
      question_count: 100,
      max_score: 100,
      pass_mark: 50,
      is_drawn: true,
      duration_minutes: 100,
      attempt_id: null,
      attempt_status: null,
    },
    {
      assessment_id: 'a2',
      title: 'Untimed exam',
      programme_name: 'GC',
      question_count: 20,
      max_score: 20,
      pass_mark: 10,
      is_drawn: false,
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
    limitsMock.mockResolvedValue([
      {
        assessment_id: 'a1',
        max_attempts: 3,
        attempts_used: 1,
        attempts_left: 2,
        gap_days: 2,
        next_attempt_at: '2020-01-01T00:00:00Z',
      },
    ])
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
    // The reading time is over, but the student must also confirm they have read the instructions.
    expect((screen.getByRole('button', { name: 'Start exam' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByLabelText(/I have read and understood/))
    expect((screen.getByRole('button', { name: 'Start exam' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('lists the extra instructions, including no negative marking', async () => {
    show('a1')
    await screen.findByText(/100 questions/)
    expect(screen.getByText(/open book/)).toBeTruthy()
    expect(screen.getByText(/no negative marking/)).toBeTruthy()
    expect(screen.getByText(/each question carries 1 mark/)).toBeTruthy()
    expect(screen.getByText(/50 out of 100/)).toBeTruthy()
    expect(screen.getByText(/certificate is issued automatically/)).toBeTruthy()
    expect(screen.getByText(/different set of\s+questions/)).toBeTruthy()
    expect(screen.getByText(/does not stop the clock/)).toBeTruthy()
    expect(screen.getByText(/one tab only/)).toBeTruthy()
    const attempts = screen.getByText(/can take the final exam at most/)
    expect(attempts.textContent).toContain('A student can take the final exam at most 3 times.')
    expect(attempts.textContent).toContain(
      'At least 2 days must pass between attempts, counted from when the previous attempt was submitted.',
    )
    expect(attempts.textContent).toContain('attempt 2 of 3')
    expect(screen.getByText(/10, 5 and 1 minutes/)).toBeTruthy()
  })

  it('does not restart the wait when the page is opened again', async () => {
    window.localStorage.setItem('stdp-exam-read-a1', String(Date.now() - 301_000))
    show('a1')
    await screen.findByText(/100 questions/)
    fireEvent.click(screen.getByLabelText(/I have read and understood/))
    expect((screen.getByRole('button', { name: 'Start exam' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('says there is no time limit and omits the timer instruction when the exam is untimed', async () => {
    show('a2')
    expect(await screen.findByText(/no time limit/)).toBeTruthy()
    expect(screen.queryByText(/top right corner/)).toBeNull()
    expect(screen.queryByText(/does not stop the clock/)).toBeNull()
    expect(screen.queryByText(/different set of/)).toBeNull()
  })

  it('does not let the person start when all attempts are used', async () => {
    limitsMock.mockResolvedValue([
      {
        assessment_id: 'a1',
        max_attempts: 3,
        attempts_used: 3,
        attempts_left: 0,
        gap_days: 2,
        next_attempt_at: '2020-01-01T00:00:00Z',
      },
    ])
    window.localStorage.setItem('stdp-exam-read-a1', String(Date.now() - 301_000))
    show('a1')
    expect(await screen.findByText(/used all 3 attempts/)).toBeTruthy()
    fireEvent.click(screen.getByLabelText(/I have read and understood/))
    expect((screen.getByRole('button', { name: 'Start exam' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('does not let the person start before the gap has passed', async () => {
    limitsMock.mockResolvedValue([
      {
        assessment_id: 'a1',
        max_attempts: 3,
        attempts_used: 1,
        attempts_left: 2,
        gap_days: 2,
        next_attempt_at: '2999-01-01T00:00:00Z',
      },
    ])
    window.localStorage.setItem('stdp-exam-read-a1', String(Date.now() - 301_000))
    show('a1')
    expect(await screen.findByText(/Your next attempt opens on/)).toBeTruthy()
    fireEvent.click(screen.getByLabelText(/I have read and understood/))
    expect((screen.getByRole('button', { name: 'Start exam' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
