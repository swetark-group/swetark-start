import { describe, expect, it } from 'vitest'
import { WORKSPACES } from './workspaces'

describe('participant menu (Project Authority, 26 Dec 2026)', () => {
  const nav = WORKSPACES.find((w) => w.key === 'participant')!.nav
  const labels = nav.map((n) => n.label)

  it('has no separate profile, documents, mock test or learning plan entries', () => {
    for (const gone of ['My profile', 'My documents', 'Mock tests', 'Learning plan'])
      expect(labels).not.toContain(gone)
    expect(labels).toContain('My passport')
  })

  it('opens My exams on mock tests and keeps it current on the final exam', () => {
    const exams = nav.find((n) => n.label === 'My exams')
    expect(exams?.to).toBe('/participant/mock-tests')
    expect(exams?.also).toEqual(['/participant/exams'])
  })
})
