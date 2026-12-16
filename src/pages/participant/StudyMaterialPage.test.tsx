import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { StudyMaterialPage } from './StudyMaterialPage'

vi.mock('@/services/exam', () => ({
  materialUrl: vi.fn(),
  myStudyMaterial: vi.fn().mockResolvedValue([
    {
      programme_id: 'p1',
      programme_name: 'GC',
      chapter_id: 'c1',
      chapter_sequence: 1,
      chapter_title: 'GC chapter',
      material_path: 'a.pdf',
    },
    {
      programme_id: 'p2',
      programme_name: 'GIFT CITY',
      chapter_id: 'c2',
      chapter_sequence: 1,
      chapter_title: 'GIFT chapter',
      material_path: 'b.pdf',
    },
  ]),
}))

function show(url: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[url]}>
        <StudyMaterialPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('StudyMaterialPage', () => {
  it('shows only the chosen course when opened from one course', async () => {
    show('/participant/study-material?course=p2')
    expect(await screen.findByText('1. GIFT chapter')).toBeInTheDocument()
    expect(screen.queryByText('1. GC chapter')).toBeNull()
    expect(screen.getByText(/Show all my courses/)).toBeInTheDocument()
  })
  it('shows every enrolled course when opened from the menu', async () => {
    show('/participant/study-material')
    expect(await screen.findByText('1. GIFT chapter')).toBeInTheDocument()
    expect(screen.getByText('1. GC chapter')).toBeInTheDocument()
  })
})
