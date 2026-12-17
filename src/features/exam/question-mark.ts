import type { QuestionMark } from './QuestionPalette'

/**
 * How a question number is shown in the question list.
 * Marked for review and answered = blue; marked for review but not answered = red; answered = green.
 */
export function questionMark(answered: boolean, marked: boolean): QuestionMark {
  if (marked) return answered ? 'review' : 'review_unanswered'
  return answered ? 'answered' : 'none'
}
