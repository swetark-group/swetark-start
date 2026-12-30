import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { EditCourse } from './EditCourse'

const create = vi.hoisted(() => vi.fn().mockResolvedValue('c1'))
const upload = vi.hoisted(() => vi.fn().mockResolvedValue({ coverSaved: true }))
vi.mock('@/services/exam', () => ({
  listChapters: vi.fn().mockResolvedValue([]),
  countBankQuestions: vi.fn().mockResolvedValue(new Map()),
  finalExamFor: vi.fn().mockResolvedValue(null),
  checkMaterialFile: () => null,
  createChapter: create,
  uploadChapterMaterial: upload,
}))
vi.mock('@/services/learning', () => ({
  listProgrammes: vi
    .fn()
    .mockResolvedValue([{ id: 'p1', code: 'BK', name: 'Book Course', status: 'published' }]),
  updateProgramme: vi.fn(),
}))
vi.mock('@/services/commercial', () => ({ listFees: vi.fn().mockResolvedValue([]), setFee: vi.fn() }))
vi.mock('@/features/course-builder/fee', () => ({
  choicePercent: () => 0,
  feeProblem: () => null,
  initialTaxChoice: () => '',
  useFeeOrganisation: () => null,
  useFeeTaxRates: () => ({ rates: [] }),
}))

describe('EditCourse, a course with nothing added yet', () => {
  it('saves one book for the whole course once a PDF is chosen', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <EditCourse programmeId="p1" />
      </QueryClientProvider>,
    )
    const form = await screen.findByRole('group', { name: /whole course/ })
    const save = within(form).getByRole('button', { name: 'Save book and MCQs' })
    expect(save).toBeDisabled()
    const book = new File(['%PDF'], 'book.pdf', { type: 'application/pdf' })
    fireEvent.change(within(form).getByLabelText(/The book/), { target: { files: [book] } })
    expect(save).toBeEnabled()
    fireEvent.click(save)
    await waitFor(() => expect(upload).toHaveBeenCalledWith('p1', 'c1', book, { cover: true }))
    expect(create).toHaveBeenCalledWith('p1', 'Book Course')
  })
})
