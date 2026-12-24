import type { AdOption, AdProgress, AdQuestion, AdSection } from './types'

/** Every question in reading order, with its section. */
export function flattenQuestions(sections: AdSection[]): Array<{ section: AdSection; question: AdQuestion }> {
  return [...sections]
    .sort((a, b) => a.position - b.position)
    .flatMap((section) =>
      [...section.questions]
        .sort((a, b) => a.position - b.position)
        .map((question) => ({ section, question })),
    )
}

export function isAnswered(q: AdQuestion): boolean {
  return q.answer?.status === 'answered' && q.answer.option_ids.length > 0
}

/** Where to resume: the first question not yet answered, or the first question when all are answered. */
export function firstUnansweredIndex(sections: AdSection[]): number {
  const flat = flattenQuestions(sections)
  const i = flat.findIndex((x) => !isAnswered(x.question))
  return i === -1 ? 0 : i
}

/**
 * The selection after the person taps an option. Single-choice replaces; multiple-choice toggles; an exclusive
 * answer such as "None" clears every other choice, and choosing anything else clears the exclusive one.
 */
export function toggleSelection(question: AdQuestion, current: string[], optionId: string): string[] {
  const option = question.options.find((o) => o.id === optionId)
  if (!option) return current
  if (question.selection === 'single') return current.includes(optionId) ? [] : [optionId]
  if (current.includes(optionId)) return current.filter((id) => id !== optionId)
  if (option.is_exclusive) return [optionId]
  const keep = current.filter((id) => !question.options.find((o) => o.id === id)?.is_exclusive)
  return [...keep, optionId]
}

export function selectedOther(question: AdQuestion, selected: string[]): AdOption | undefined {
  return question.options.find((o) => o.is_other && selected.includes(o.id))
}

export function percentLabel(p: Pick<AdProgress, 'percent'> | null | undefined): string {
  return `${Math.round(p?.percent ?? 0)}%`
}

export const SECTION_STATUS_LABEL = {
  not_started: 'Not started',
  in_progress: 'In progress',
  complete: 'Complete',
} as const
