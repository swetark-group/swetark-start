import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { INTRODUCTION } from '@/features/applicant-discovery/text'
import type { MyQuestionnaire } from '@/features/applicant-discovery/types'
import { KnowYourselfPage } from './KnowYourselfPage'

const save = vi.fn(async (_q: string, _ids: string[], _other: string | null) => progress(1))
const skip = vi.fn(async (_q: string) => progress(0))
const clear = vi.fn(async (_q: string) => progress(0))
const progress = (answered: number) => ({
  answered,
  total: 2,
  remaining: 2 - answered,
  percent: (answered / 2) * 100,
  sections: [{ code: 'AD01', title: 'Who Are You?', total: 2, answered, status: 'in_progress' as const }],
  first_response_at: null,
  last_modified_at: null,
})
const opt = (id: string, label: string, extra = {}) => ({
  id,
  code: id,
  label,
  position: 1,
  is_other: false,
  is_exclusive: false,
  ...extra,
})
const data: MyQuestionnaire = {
  published: true,
  progress: progress(0),
  version: {
    id: 'v1',
    code: 'AD36-V1',
    name: 'First',
    sections: [
      {
        id: 's1',
        code: 'AD01',
        title: 'Who Are You?',
        position: 1,
        questions: [
          {
            id: 'q1',
            code: 'AD01.01',
            prompt: 'What is your educational status?',
            selection: 'single',
            position: 1,
            options: [opt('o1', 'Undergraduate'), opt('o2', 'Other', { is_other: true })],
            answer: null,
          },
          {
            id: 'q2',
            code: 'AD01.02',
            prompt: 'Which subjects do you understand?',
            selection: 'multiple',
            position: 2,
            options: [
              opt('o3', 'Accounting'),
              opt('o4', 'Finance'),
              opt('o5', 'None', { is_exclusive: true }),
            ],
            answer: null,
          },
        ],
      },
    ],
  },
}
vi.mock('@/services/applicant-discovery', () => ({
  getMyQuestionnaire: vi.fn(async () => data),
  saveAnswer: (q: string, ids: string[], other: string | null) => save(q, ids, other),
  skipQuestion: (q: string) => skip(q),
  clearAnswer: (q: string) => clear(q),
}))

function show() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <KnowYourselfPage />
    </QueryClientProvider>,
  )
}

describe('KnowYourselfPage', () => {
  it('shows the four introduction paragraphs, the progress and every section whenever it opens', async () => {
    show()
    for (const p of INTRODUCTION) expect(await screen.findByText(p)).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0')
    expect(screen.getByText('Who Are You?')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Start My Profile/ })).toBeInTheDocument()
  })

  it('opens the first unanswered question and saves a choice at once', async () => {
    save.mockClear()
    show()
    fireEvent.click(await screen.findByRole('button', { name: /Start My Profile/ }))
    expect(await screen.findByText('What is your educational status?')).toBeInTheDocument()
    fireEvent.click(screen.getByLabelText('Undergraduate'))
    await waitFor(() => expect(save).toHaveBeenCalledWith('q1', ['o1'], null))
  })

  it('asks for a short description only when Other is chosen', async () => {
    show()
    fireEvent.click(await screen.findByRole('button', { name: /Start My Profile/ }))
    expect(screen.queryByLabelText(/Tell us more/)).not.toBeInTheDocument()
    fireEvent.click(await screen.findByLabelText('Other'))
    expect(await screen.findByLabelText(/Tell us more/)).toBeInTheDocument()
  })

  it('moves on with Skip, goes back with Previous, and leaves with Save and Exit', async () => {
    skip.mockClear()
    show()
    fireEvent.click(await screen.findByRole('button', { name: /Start My Profile/ }))
    fireEvent.click(await screen.findByRole('button', { name: /Skip/ }))
    await waitFor(() => expect(skip).toHaveBeenCalledWith('q1'))
    expect(await screen.findByText('Which subjects do you understand?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Previous/ }))
    expect(await screen.findByText('What is your educational status?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Save and Exit/ }))
    expect(await screen.findByText('Sections')).toBeInTheDocument()
  })

  it('opens any section directly', async () => {
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Open Who Are You?' }))
    expect(await screen.findByText('What is your educational status?')).toBeInTheDocument()
  })

  it('lets the applicant skip the very last question and returns to the module page', async () => {
    skip.mockClear()
    show()
    fireEvent.click(await screen.findByRole('button', { name: /Start My Profile/ }))
    fireEvent.click(await screen.findByRole('button', { name: /Next/ }))
    expect(await screen.findByText('Which subjects do you understand?')).toBeInTheDocument()
    const last = screen.getByRole('button', { name: /Skip/ })
    expect(last).toBeEnabled()
    fireEvent.click(last)
    await waitFor(() => expect(skip).toHaveBeenCalledWith('q2'))
    expect(await screen.findByText('Sections')).toBeInTheDocument()
  })
})
