import { describe, expect, it } from 'vitest'

/**
 * An administrator can read everyone's records, so a student page that asks for "all I may read" shows other people's
 * records as the administrator's own (one course appeared once for every student). Student pages ask for their own.
 */
const EVERYONES = [
  'listEnrolments',
  'listCertificates',
  'listAssessmentResults',
  'listInvoices',
  'listQuotations',
  'listApplications',
  'listInterviews',
]
/** It shows one certificate and already checks that it belongs to the person. */
const CHECKS_OWNER = ['./CertificatePage.tsx']

const pages = import.meta.glob(
  ['./*.tsx', '../../features/student-home/*.ts', '../../features/matching/*.tsx', '!**/*.test.*'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>

describe('student pages', () => {
  it('ask only for the signed-in person’s own records', () => {
    expect(Object.keys(pages).length).toBeGreaterThan(15)
    const wrong = Object.entries(pages)
      .filter(([file]) => !CHECKS_OWNER.includes(file))
      .flatMap(([file, code]) =>
        EVERYONES.filter((name) => new RegExp(`\\b${name}\\b`).test(code)).map((name) => `${file}: ${name}`),
      )
    expect(wrong).toEqual([])
  })
})
