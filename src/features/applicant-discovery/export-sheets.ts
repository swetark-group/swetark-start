import type { SheetColumn, SheetSpec } from '@/features/student-data/sheets'
import type { ProfileExport } from '@/services/applicant-profiles'

const col = (key: string, header: string, width = 16): SheetColumn => ({ key, header, width })

/** Two tabs: one row per applicant with a column per question, and one row per chosen answer. */
export function buildProfileSheets(data: ProfileExport): SheetSpec[] {
  const fixed: SheetColumn[] = [
    col('start_id', 'START ID', 14),
    col('full_name', 'Full name', 26),
    col('organisation', 'Organisation', 26),
    col('questionnaire_version', 'Questionnaire version', 14),
    col('completion_percent', 'Completion %', 12),
    col('answered', 'Answered', 10),
    col('total_questions', 'Questions', 10),
    col('first_response', 'First response', 14),
    col('last_modified', 'Last updated', 14),
  ]
  const questionColumns = data.questions.map((q) => col(q.code, `${q.code} ${q.prompt}`, 30))
  const profiles: SheetSpec = {
    name: 'Profiles',
    file: 'profiles',
    columns: [...fixed, ...questionColumns],
    rows: data.applicants.map((a) => {
      const answers = (a.answers ?? {}) as Record<string, string>
      const row: Record<string, string | number | null> = {}
      for (const c of fixed) row[c.key] = (a[c.key] as string | number | null) ?? null
      for (const q of data.questions) row[q.code] = answers[q.code] ?? null
      return row
    }),
  }
  const answers: SheetSpec = {
    name: 'Answers',
    file: 'answers',
    columns: [
      col('start_id', 'START ID', 14),
      col('section', 'Section', 10),
      col('question', 'Question', 12),
      col('option', 'Answer code', 14),
      col('answer', 'Answer', 36),
      col('other_text', 'Own description', 30),
    ],
    rows: data.answers,
  }
  return [profiles, answers]
}
