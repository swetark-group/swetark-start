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
