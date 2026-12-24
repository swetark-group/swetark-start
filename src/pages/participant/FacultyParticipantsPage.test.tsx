import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { FacultyParticipantsPage } from './FacultyParticipantsPage'

let courses: Array<Record<string, unknown>> = []
const listParticipants = vi.fn(async (_id: string) => [
  {
    enrolment_id: 'e1',
    participant_name: 'Asha Synthetic',
    stdp_id: 'STDP-00000001',
    enrolment_status: 'active',
    course_status: 'in_progress',
    last_recorded: null,
  },
])
vi.mock('@/services/faculty', () => ({
  listMyTeachingCourses: vi.fn(async () => courses),
  listCourseParticipants: (id: string) => listParticipants(id),
}))

function show() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <FacultyParticipantsPage />
    </QueryClientProvider>,
  )
}

describe('FacultyParticipantsPage', () => {
  it('asks the administrator to allocate a course when there is none', async () => {
    courses = []
    show()
    expect(await screen.findByText('No courses allocated yet')).toBeInTheDocument()
  })

  it('lists the participants of the first allocated course without contact details', async () => {
    courses = [
      {
        course_id: 'c1',
        course_title: 'Data basics',
        programme_name: 'Analytics',
        allocation_role: 'lead',
        enrolled_count: 1,
      },
    ]
    show()
    expect(await screen.findByText('Asha Synthetic')).toBeInTheDocument()
    expect(screen.getByText('STDP-00000001')).toBeInTheDocument()
    expect(screen.getByText('In progress')).toBeInTheDocument()
    await waitFor(() => expect(listParticipants).toHaveBeenCalledWith('c1'))
    expect(screen.queryByText(/@/)).not.toBeInTheDocument()
  })
})
