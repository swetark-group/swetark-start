import { describe, expect, it } from 'vitest'
import { sheetRows } from '@/features/student-data/sheets'
import { buildProfileSheets } from './export-sheets'

describe('buildProfileSheets', () => {
  const sheets = buildProfileSheets({
    questions: [
      { code: 'AD01.01', prompt: 'Educational status', section: 'Who Are You?' },
      { code: 'AD01.02', prompt: 'Background', section: 'Who Are You?' },
    ],
    applicants: [
      {
        start_id: 'STDP-00000001',
        full_name: 'Asha Synthetic',
        organisation: 'Org',
        questionnaire_version: 'AD36-V1',
        completion_percent: 50,
        answered: 1,
        total_questions: 2,
        first_response: '2027-01-02',
        last_modified: '2027-01-03',
        answers: { 'AD01.01': 'Graduate' },
      },
    ],
    answers: [
      {
        start_id: 'STDP-00000001',
        section: 'AD01',
        question: 'AD01.01',
        option: 'AD01.01.02',
        answer: 'Graduate',
        other_text: null,
      },
    ],
  })
  it('makes a Profiles tab with a column per question and an Answers tab', () => {
    expect(sheets.map((s) => s.name)).toEqual(['Profiles', 'Answers'])
    const rows = sheetRows(sheets[0]!)
    expect(rows[0]!.slice(-2)).toEqual(['AD01.01 Educational status', 'AD01.02 Background'])
    expect(rows[1]!.slice(-2)).toEqual(['Graduate', null])
    expect(rows[1]![0]).toBe('STDP-00000001')
  })
  it('lists each chosen answer on its own row', () => {
    const rows = sheetRows(sheets[1]!)
    expect(rows).toHaveLength(2)
    expect(rows[1]).toEqual(['STDP-00000001', 'AD01', 'AD01.01', 'AD01.01.02', 'Graduate', null])
  })
})
