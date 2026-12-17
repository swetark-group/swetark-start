import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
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
import { courseLink } from '@/features/learning/course-filter'
import { OwnFeesNotice } from '@/features/commercial/OwnFeesNotice'
import { myActivityStreak } from '@/services/exam'
import { ScheduleCards } from '@/features/learning/ScheduleCards'
import { myProgress } from '@/services/progress'
import {
  listCourseProgress,
  listCourses,
  listEnrolments,
  listProgrammes,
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
  const streak = useQuery({ queryKey: ['mock', 'streak'], queryFn: myActivityStreak })
  const mineProgress = useQuery({ queryKey: ['progress', 'mine'], queryFn: myProgress })
  const refresh = () => qc.invalidateQueries({ queryKey: ['learning'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const withdraw = useMutation({
    mutationFn: withdrawEnrolment,
    onSuccess: () => void refresh(),
    onError: fail,
  })

  const mine = (enrolments.data ?? []).filter(
    (e) => e.status === 'requested' || e.status === 'active' || e.status === 'completed',
  )
  const name = (id: string) => programmes.data?.find((p) => p.id === id)?.name ?? 'Programme'

  return (
    <>
      <PageHeader
        title="My learning"
        description="The courses you are enrolled in, with your progress, mock tests, final exam and certificate. To find and enrol in more courses, open Courses. Proposed design PD-05."
      />
      <OwnFeesNotice />
      {streak.data && streak.data.active_days > 0 && (
        <Card className="mb-4">
          <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-1 py-4 text-sm" role="status">
            <span>
              <strong className="text-lg">{streak.data.current_streak}</strong> day
              {streak.data.current_streak === 1 ? '' : 's'} in a row
            </span>
            <span className="text-muted-foreground">
              Longest {streak.data.longest_streak} · {streak.data.active_days} days with a mock test or exam
              submitted (UTC days). Proposed design PD-10.5.
            </span>
          </CardContent>
        </Card>
      )}
      {programmes.isError ? (
        <ErrorState error={programmes.error} onRetry={() => programmes.refetch()} />
      ) : programmes.isPending ? (
        <Skeleton className="h-32" />
      ) : (
        <div className="grid gap-6">
          {mine.length === 0 ? (
            <EmptyState
              title="You are not enrolled in any course yet"
              description="Open Courses to see every course and request enrolment."
              action={
                <Button asChild>
                  <Link to="/participant/courses">Browse courses</Link>
                </Button>
              }
            />
          ) : (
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
                    <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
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
                      {e.status !== 'completed' && (
                        <Button size="sm" variant="outline" onClick={() => withdraw.mutate(e.id)}>
                          Withdraw
                        </Button>
                      )}
                      {e.status === 'requested' && (
                        <span className="block basis-full text-xs text-muted-foreground">
                          Waiting for your administrator to approve this enrolment.
                        </span>
                      )}
                      {e.status !== 'requested' && (
                        <span className="flex basis-full flex-wrap gap-3 text-xs">
                          <Link
                            className="underline"
                            to={courseLink('/participant/study-material', e.programme_id)}
                          >
                            Study material
                          </Link>
                          <Link
                            className="underline"
                            to={courseLink('/participant/mock-tests', e.programme_id)}
                          >
                            Mock tests
                          </Link>
                          <Link className="underline" to={courseLink('/participant/exams', e.programme_id)}>
                            Final exam
                          </Link>
                          <Link
                            className="underline"
                            to={courseLink('/participant/certification', e.programme_id)}
                          >
                            Certificate
                          </Link>
                        </span>
                      )}
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          )}
          {user ? <MyNominations userId={user.id} /> : null}
          <MyProgressHistory />
          <ScheduleCards
            courses={(courses.data ?? []).filter((c) => mine.some((e) => e.programme_id === c.programme_id))}
          />
        </div>
      )}
    </>
  )
}
