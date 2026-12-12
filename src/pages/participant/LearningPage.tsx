import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { toUserMessage } from '@/lib/utils'
import { MyProgressHistory } from '@/features/progress/MyProgressHistory'
import { MyNominations } from '@/features/partner/MyNominations'
import { useAuth } from '@/features/auth/AuthProvider'
import { ScheduleCards } from '@/features/learning/ScheduleCards'
import { myProgress } from '@/services/progress'
import {
  listCourseProgress,
  listCourses,
  listEnrolments,
  listProgrammes,
  requestEnrolment,
  withdrawEnrolment,
} from '@/services/learning'

export function LearningPage() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const enrolments = useQuery({ queryKey: ['learning', 'enrolments'], queryFn: listEnrolments })
  const activeIds = (enrolments.data ?? []).filter((e) => e.status === 'active').map((e) => e.id)
  const progress = useQuery({
    queryKey: ['learning', 'progress', activeIds.join(',')],
    queryFn: () => listCourseProgress(activeIds),
    enabled: activeIds.length > 0,
  })
  const courses = useQuery({
    queryKey: ['learning', 'all-courses', (programmes.data ?? []).length],
    queryFn: async () => (await Promise.all((programmes.data ?? []).map((p) => listCourses(p.id)))).flat(),
    enabled: !!programmes.data?.length,
  })
  const mineProgress = useQuery({ queryKey: ['progress', 'mine'], queryFn: myProgress })
  const refresh = () => qc.invalidateQueries({ queryKey: ['learning'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const enrol = useMutation({
    mutationFn: requestEnrolment,
    onSuccess: () => {
      toast.success('Enrolment requested — your administrator will decide')
      void refresh()
    },
    onError: fail,
  })
  const withdraw = useMutation({
    mutationFn: withdrawEnrolment,
    onSuccess: () => void refresh(),
    onError: fail,
  })

  const mine = (enrolments.data ?? []).filter((e) => e.status === 'requested' || e.status === 'active')
  const name = (id: string) => programmes.data?.find((p) => p.id === id)?.name ?? 'Programme'

  return (
    <>
      <PageHeader
        title="My learning"
        description="Browse published programmes and request enrolment. Progress is recorded by your learning administrator. Proposed design PD-05."
      />
      {programmes.isError ? (
        <ErrorState error={programmes.error} onRetry={() => programmes.refetch()} />
      ) : programmes.isPending ? (
        <Skeleton className="h-32" />
      ) : (
        <div className="grid gap-6">
          {mine.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>My enrolments</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                {mine.map((e) => {
                  const done = (progress.data ?? []).filter(
                    (p) => p.enrolment_id === e.id && p.status === 'completed',
                  ).length
                  return (
                    <div key={e.id} className="flex items-center justify-between gap-2 text-sm">
                      <span>
                        {name(e.programme_id)} <Badge variant="outline">{e.status}</Badge>
                        {e.status === 'active' &&
                          (() => {
                            const pr = mineProgress.data?.find((x) => x.enrolment_id === e.id)
                            return pr
                              ? ` · ${pr.courses_done}/${pr.courses_total} courses · ${pr.assessments_passed}/${pr.assessments_total} assessments · ${pr.milestones_reached}/${pr.milestones_total} milestones (${pr.percent}%)`
                              : ` · ${done} course${done === 1 ? '' : 's'} completed`
                          })()}
                      </span>
                      <Button size="sm" variant="outline" onClick={() => withdraw.mutate(e.id)}>
                        Withdraw
                      </Button>
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          )}
          {user ? <MyNominations userId={user.id} /> : null}
          <MyProgressHistory />
          <ScheduleCards courses={courses.data ?? []} />
          {programmes.data.filter((p) => p.status === 'published').length === 0 ? (
            <EmptyState title="No programmes are open" description="Published programmes appear here." />
          ) : (
            programmes.data
              .filter((p) => p.status === 'published')
              .map((p) => {
                const taken = mine.some((e) => e.programme_id === p.id)
                return (
                  <Card key={p.id}>
                    <CardHeader>
                      <CardTitle>{p.name}</CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-2 text-sm">
                      {p.description && <p>{p.description}</p>}
                      <ul className="list-disc pl-5">
                        {(courses.data ?? [])
                          .filter((c) => c.programme_id === p.id)
                          .map((c) => (
                            <li key={c.id}>
                              {c.title}
                              {c.hours ? ` · ${c.hours} h` : ''}
                            </li>
                          ))}
                      </ul>
                      <div>
                        <Button
                          size="sm"
                          disabled={taken || enrol.isPending}
                          onClick={() => enrol.mutate(p.id)}
                        >
                          {taken ? 'Already requested' : 'Request enrolment'}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )
              })
          )}
        </div>
      )}
    </>
  )
}
