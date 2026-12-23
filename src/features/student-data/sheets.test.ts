import { describe, expect, it } from 'vitest'
import { toCsv } from '@/lib/csv'
import { buildSheets, exportFileName, sheetRows, STUDENT_COLUMNS } from './sheets'

const empty = { students: [], enrolments: [], results: [], certificates: [] }

describe('student data sheets', () => {
  it('has four sheets in a fixed order', () => {
    expect(buildSheets(empty).map((s) => s.name)).toEqual([
      'Students',
      'Enrolments',
      'Exam results',
      'Certificates',
    ])
  })

  it('writes headings first, then each row in the fixed column order, filling gaps with empty cells', () => {
    const sheet = buildSheets({
      ...empty,
      students: [{ full_name: 'Test Person', start_id: 'STDP-1', unknown_field: 'ignored' }],
    })[0]!
    const rows = sheetRows(sheet)
    expect(rows[0]).toEqual(STUDENT_COLUMNS.map((c) => c.header))
    expect(rows).toHaveLength(2)
    expect(rows[1]![0]).toBe('STDP-1')
    expect(rows[1]![1]).toBe('Test Person')
    expect(rows[1]!.slice(2).every((v) => v === null)).toBe(true)
    expect(rows[1]).toHaveLength(STUDENT_COLUMNS.length)
  })

  it('never lets a CSV cell run as a formula', () => {
    const sheet = buildSheets({ ...empty, students: [{ full_name: '=HYPERLINK("x")' }] })[0]!
    expect(toCsv(sheetRows(sheet))).toContain("'=HYPERLINK")
  })

  it('does not include payment columns', () => {
    const all = buildSheets(empty).flatMap((s) => s.columns.map((c) => c.key))
    expect(all.some((k) => /pay|amount|fee|upi|invoice|card/i.test(k))).toBe(false)
  })

  it('names files with the date', () => {
    expect(exportFileName('start-students-all', new Date('2026-12-23T10:00:00Z'))).toBe(
      'start-students-all-2026-12-23',
    )
  })
})
