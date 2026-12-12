import { useCallback, useState } from 'react'

/** Questions the participant has marked for review. Kept in this browser only (a personal aid, not part of the exam record). */
export function useReviewMarks(key: string) {
  const storageKey = `stdp-review-${key}`
  const [marks, setMarks] = useState<Set<string>>(() => {
    try {
      const raw = window.localStorage.getItem(storageKey)
      return new Set(raw ? (JSON.parse(raw) as string[]) : [])
    } catch {
      return new Set()
    }
  })
  const toggle = useCallback(
    (questionId: string) => {
      setMarks((prev) => {
        const next = new Set(prev)
        if (next.has(questionId)) next.delete(questionId)
        else next.add(questionId)
        try {
          window.localStorage.setItem(storageKey, JSON.stringify([...next]))
        } catch {
          /* storage unavailable: marks last for this visit only */
        }
        return next
      })
    },
    [storageKey],
  )
  return { marks, toggle }
}
