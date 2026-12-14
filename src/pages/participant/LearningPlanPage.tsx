import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { toUserMessage } from '@/lib/utils'
import { getGaps, listFrameworks } from '@/services/competency'
import {
  completeRemedialPlan,
  listChapters,
  listRemedialPlans,
  myWeakChapters,
  startMockTest,
} from '@/services/exam'
import { getSuggestions } from '@/services/learning'

const GAP_LABEL: Record<string, string> = {
  missing: 'Not yet in your passport',
  below: 'Below the required level',
  met_self_declared: 'Self-declared only',
  met_verified: 'Met and verified',
}

/** Learning plan (proposed design PD-11.1): weak chapters from your own answers, and the programmes that close your skill gaps. */
export function LearningPlanPage() {
  const nav = useNavigate()
  const [framework, setFramework] = useState('')
  const qc = useQueryClient()
  const plans = useQuery({ queryKey: ['exam', 'remedial'], queryFn: listRemedialPlans })
  const chapters = useQuery({ queryKey: ['exam', 'chapters'], queryFn: listChapters })
  const chTitle = new Map((chapters.data ?? []).map((c) => [c.id, c.title]))
  const openPlans = (plans.data ?? []).filter((p) => p.status === 'assigned')
  const weak = useQuery({ queryKey: ['exam', 'weak'], queryFn: myWeakChapters })
  const frameworks = useQuery({ queryKey: ['competency', 'frameworks'], queryFn: listFrameworks })
  const active = (frameworks.data ?? []).filter((f) => f.status === 'active')
  const fw = framework || active[0]?.id || ''
  const gaps = useQuery({ queryKey: ['competency', 'gaps', fw], queryFn: () => getGaps(fw), enabled: !!fw })
  const suggestions = useQuery({
    queryKey: ['learning', 'suggestions', fw],
    queryFn: () => getSuggestions(fw),
    enabled: !!fw,
  })
  const practise = useMutation({
    mutationFn: (ids: string[]) => startMockTest(ids, 20),
    onSuccess: (id) => void nav(`/participant/mock-tests/${id}`),
    onError: (e) => toast.error(toUserMessage(e)),
  })

  const weakList = (weak.data ?? []).filter((c) => c.is_weak)
  const byProgramme = new Map<string, { name: string; ids: string[]; titles: string[] }>()
  for (const c of weakList) {
    const g = byProgramme.get(c.programme_id) ?? { name: c.programme_name, ids: [], titles: [] }
    g.ids.push(c.chapter_id)
    g.titles.push(c.chapter_title)
    byProgramme.set(c.programme_id, g)
  }

  return (
    <>
      <PageHeader
        title="My learning plan"
        description="What to work on next, from your own exam and mock-test answers and from the skills your role needs. Proposed design PD-11.1."
      />
      <div className="grid gap-6">
        {openPlans.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Practice assigned to you</CardTitle>
              <CardDescription>Set by your trainer. Mark it done when you have practised it.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm">
              {openPlans.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                  <span>
                    {chTitle.get(p.chapter_id) ?? 'Chapter'}
                    {p.due_on ? ` · due ${p.due_on}` : ''}
                    {p.note ? ` · ${p.note}` : ''}
                  </span>
                  <Button
                    size="sm"
                    onClick={() =>
                      completeRemedialPlan(p.id).then(
                        () => qc.invalidateQueries({ queryKey: ['exam', 'remedial'] }),
                        (e: unknown) => toast.error(toUserMessage(e)),
                      )
                    }
                  >
                    Mark done
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
        <Card>
          <CardHeader>
            <CardTitle>Chapters to revise</CardTitle>
            <CardDescription>
              Chapters where, over at least 5 questions, you answered under 60% correctly.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            {weak.isError ? (
              <ErrorState error={weak.error} onRetry={() => weak.refetch()} />
            ) : weak.isPending ? (
              <Skeleton className="h-20" />
            ) : (weak.data ?? []).length === 0 ? (
              <EmptyState
                title="Nothing yet"
                description="Take an exam or a mock test and your weaker chapters appear here."
              />
            ) : (
              <>
                {(weak.data ?? []).map((c) => (
                  <div
                    key={c.chapter_id}
                    className="flex flex-wrap items-center justify-between gap-2 border-b pb-2"
                  >
                    <span>
                      {c.chapter_title} <span className="text-muted-foreground">· {c.programme_name}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      {c.correct} of {c.answered} ({c.percent}%)
                      <Badge variant={c.is_weak ? 'destructive' : 'success'}>
                        {c.is_weak ? 'Revise' : 'Good'}
                      </Badge>
                    </span>
                  </div>
                ))}
                {[...byProgramme.entries()].map(([id, g]) => (
                  <div key={id}>
                    <Button disabled={practise.isPending} onClick={() => practise.mutate(g.ids)}>
                      Practise {g.titles.join(', ')} (20 questions)
                    </Button>
                  </div>
                ))}
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Skill gaps and programmes that close them</CardTitle>
            <CardDescription>
              From the competency framework you choose, compared with your passport.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            {active.length === 0 ? (
              <p className="text-muted-foreground">No active competency framework yet.</p>
            ) : (
              <>
                <NativeSelect
                  aria-label="Competency framework"
                  value={fw}
                  onChange={(e) => setFramework(e.target.value)}
                >
                  {active.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </NativeSelect>
                {(gaps.data ?? []).map((g) => (
                  <div
                    key={g.requirement_id}
                    className="flex flex-wrap items-center justify-between gap-2 border-b pb-2"
                  >
                    <span>
                      {g.skill_name}{' '}
                      <span className="text-muted-foreground">(needs level {g.required_level})</span>
                    </span>
                    <Badge
                      variant={
                        g.gap_status === 'met_verified'
                          ? 'success'
                          : g.gap_status === 'met_self_declared'
                            ? 'warning'
                            : 'destructive'
                      }
                    >
                      {GAP_LABEL[g.gap_status] ?? g.gap_status}
                    </Badge>
                  </div>
                ))}
                <h3 className="mt-2 font-medium">Programmes that develop your missing skills</h3>
                {(suggestions.data ?? []).length === 0 ? (
                  <p className="text-muted-foreground">No published programme covers your current gaps.</p>
                ) : (
                  (suggestions.data ?? []).map((s) => (
                    <div
                      key={s.programme_id}
                      className="flex items-center justify-between gap-2 border-b pb-2"
                    >
                      <span>{s.programme_name}</span>
                      <span className="text-muted-foreground">covers {s.skills_covered} gap skill(s)</span>
                    </div>
                  ))
                )}
                <Button variant="outline" className="w-fit" onClick={() => void nav('/participant/learning')}>
                  Go to programmes
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}
