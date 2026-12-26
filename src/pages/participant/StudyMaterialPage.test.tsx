import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { StudyMaterialPage } from './StudyMaterialPage'

const opened = vi.hoisted(() => vi.fn().mockResolvedValue(undefined))
vi.mock('@/services/exam', () => ({
  materialUrl: vi.fn().mockResolvedValue('https://example.test/a.pdf'),
  recordChapterOpened: opened,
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
  it('shows a tile for each course first, not the chapters', async () => {
    show('/participant/study-material')
    expect(await screen.findByRole('link', { name: /GIFT CITY/ })).toHaveAttribute(
      'href',
      '/participant/study-material?course=p2',
    )
    expect(screen.getByRole('link', { name: /GC/ })).toBeInTheDocument()
    expect(screen.queryByText('GIFT chapter')).toBeNull()
  })
  it('shows the chapters of the chosen course and counts an opened PDF', async () => {
    const tab = vi.spyOn(window, 'open').mockReturnValue(null)
    show('/participant/study-material?course=p2')
    expect(await screen.findByText('GIFT chapter')).toBeInTheDocument()
    expect(screen.queryByText('GC chapter')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Open PDF' }))
    await waitFor(() => expect(opened).toHaveBeenCalledWith('c2'))
    expect(tab).toHaveBeenCalled()
    expect(screen.getByRole('link', { name: /All courses/ })).toBeInTheDocument()
  })
})
