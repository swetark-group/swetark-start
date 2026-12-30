import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { MockTestsPage } from './MockTestsPage'

const full = vi.hoisted(() => vi.fn().mockResolvedValue('m1'))
const chapterWise = vi.hoisted(() => vi.fn().mockResolvedValue('m2'))
const row = vi.hoisted(
  () => (programme: string, name: string, id: string, title: string, whole: boolean) => ({
    programme_id: programme,
    programme_name: name,
    chapter_id: id,
    chapter_title: title,
    question_count: 80,
    full_count: 100,
    whole_course: whole,
  }),
)
vi.mock('@/services/exam', () => ({
  mockChapters: vi
    .fn()
    .mockResolvedValue([
      row('p1', 'Chaptered', 'c1', 'First chapter', false),
      row('p1', 'Chaptered', 'c2', 'Second chapter', false),
      row('p2', 'One Book', 'c3', 'One Book', true),
    ]),
  myMockTests: vi.fn().mockResolvedValue([]),
  startFullMockTest: full,
  startMockTest: chapterWise,
  startMockTestFromMistakes: vi.fn(),
  setMockTestTimer: vi.fn(),
}))
vi.mock('@/features/exam/AssignedPractice', () => ({ AssignedPractice: () => null }))
vi.mock('@/features/exam/ExamSections', () => ({ ExamSections: () => null }))

function show() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <MockTestsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('MockTestsPage full mock', () => {
  it('offers chapters and a full mock for a course with chapters, only the whole syllabus without', async () => {
    show()
    expect(await screen.findByRole('checkbox', { name: /Full mock test: all chapters/ })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /First chapter/ })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /Mock test: whole syllabus/ })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: /^One Book/ })).toBeNull()
    // PA-30-07: the mix of question levels is never shown to participants.
    expect(document.body).not.toHaveTextContent(/Basic|Intermediate|Hard|\d+%/)
  })
  it('starts a full mock with the chosen number of questions', async () => {
    show()
    fireEvent.click(await screen.findByRole('checkbox', { name: /Mock test: whole syllabus/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Start mock test' }))
    await waitFor(() => expect(full).toHaveBeenCalledWith('p2', 100))
    expect(chapterWise).not.toHaveBeenCalled()
  })
  it('ticking a chapter clears the full mock', async () => {
    show()
    const all = await screen.findByRole('checkbox', { name: /Full mock test: all chapters/ })
    fireEvent.click(all)
    expect(all).toBeChecked()
    fireEvent.click(screen.getByRole('checkbox', { name: /First chapter/ }))
    expect(all).not.toBeChecked()
  })
})
