import { useQuery } from '@tanstack/react-query'
import { listAssessments, listMyAssessmentResults } from '@/services/learning'
import type { Result } from './ResultTiles'

/** The signed-in person's current results, with the programme each belongs to. */
export function useMyResults(userId: string | undefined) {
  const results = useQuery({
    queryKey: ['assessment', 'results', 'mine', userId],
    queryFn: () => listMyAssessmentResults(userId!),
    enabled: !!userId,
  })
  const assessments = useQuery({ queryKey: ['assessment', 'list'], queryFn: listAssessments })
  const byId = new Map((assessments.data ?? []).map((a) => [a.id, a]))
  const list: (Result & { programmeId: string | undefined })[] = (results.data ?? [])
    .filter((r) => r.is_current !== false)
    .map((r) => {
      const a = byId.get(r.assessment_id)
      return {
        id: r.id,
        title: a?.title ?? 'Assessment',
        score: Number(r.score),
        maxScore: a ? Number(a.max_score) : null,
        passMark: a ? Number(a.pass_mark) : null,
        outcome: r.outcome,
        programmeId: a?.programme_id,
      }
    })
  return { list, isPending: results.isPending || assessments.isPending }
}
