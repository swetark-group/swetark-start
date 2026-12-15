import { CSV_TEMPLATE, parseCsv, toQuestions } from '@/features/exam/csv'

export function parseQuestionText(text: string) {
  return text.trim() ? toQuestions(parseCsv(text)) : null
}

export function downloadCsvTemplate() {
  const url = URL.createObjectURL(new Blob([CSV_TEMPLATE], { type: 'text/csv' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'stdp-mcq-template.csv'
  a.click()
  URL.revokeObjectURL(url)
}

/**
 * A course "without chapters" keeps its one PDF and its MCQs in a single hidden chapter that carries the course's name.
 * No separate setting exists: a course with exactly one chapter named like the course is shown without chapters.
 */
export function isWholeCourse(courseName: string, chapters: { title: string }[]): boolean {
  return (
    chapters.length === 1 &&
    (chapters[0]?.title ?? '').trim().toLowerCase() === courseName.trim().toLowerCase()
  )
}
