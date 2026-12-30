import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Award, BookOpen, ClipboardList, GraduationCap, PenLine } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { Tile, TileGrid } from '@/components/common/Tile'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { toUserMessage } from '@/lib/utils'
import { MyProgressHistory } from '@/features/progress/MyProgressHistory'
import { MyNominations } from '@/features/partner/MyNominations'
import { useAuth } from '@/features/auth/AuthProvider'
import { courseLink } from '@/features/learning/course-filter'
import { OwnFeesNotice } from '@/features/commercial/OwnFeesNotice'
import { myActivityStreak } from '@/services/exam'
import { ScheduleCards } from '@/features/learning/ScheduleCards'
import { myProgress, myStudyProgress } from '@/services/progress'
import {
  listCourseProgress,
  listCourses,
  listMyEnrolments,
  listProgrammes,
  withdrawEnrolment,
} from '@/services/learning'

const LINKS = [
  { path: '/participant/study-material', label: 'Study material', icon: BookOpen },
  { path: '/participant/mock-tests', label: 'Mock tests', icon: ClipboardList },
  { path: '/participant/exams', label: 'Final exam', icon: PenLine },
  { path: '/participant/certification', label: 'Certificate', icon: Award },
] as const

export function LearningPage() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const enrolments = useQuery({
    queryKey: ['learning', 'enrolments', 'mine', user?.id],
    queryFn: () => listMyEnrolments(user!.id),
    enabled: !!user,
  })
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
  const study = useQuery({ queryKey: ['learning', 'study-progress', 'mine'], queryFn: myStudyProgress })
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
            <section aria-labelledby="my-enrolments">
              <h2 id="my-enrolments" className="mb-3 text-base font-semibold">
                My enrolments
              </h2>
              <TileGrid>
                {mine.map((e) => {
                  const done = (progress.data ?? []).filter(
                    (p) => p.enrolment_id === e.id && p.status === 'completed',
                  ).length
                  const pr =
                    e.status === 'active'
                      ? mineProgress.data?.find((x) => x.enrolment_id === e.id)
                      : undefined
                  const read = study.data?.find((x) => x.enrolment_id === e.id)
                  const code = programmes.data?.find((p) => p.id === e.programme_id)?.code
                  return (
                    <Tile
                      key={e.id}
                      seed={e.programme_id}
                      icon={GraduationCap}
                      label={code}
                      badge={
                        <Badge variant="outline" className="bg-white/90 text-foreground">
                          {e.status}
                        </Badge>
                      }
                      title={name(e.programme_id)}
                      footer={
                        e.status !== 'completed' ? (
                          <Button size="sm" variant="outline" onClick={() => withdraw.mutate(e.id)}>
                            Withdraw
                          </Button>
                        ) : undefined
                      }
                    >
                      {e.status === 'active' &&
                        (pr ? (
                          <>
                            <div
                              role="progressbar"
                              aria-label="Progress"
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-valuenow={pr.percent}
                              className="h-2 overflow-hidden rounded-full bg-muted"
                            >
                              <div
                                className="h-full rounded-full bg-primary"
                                style={{ width: `${pr.percent}%` }}
                              />
                            </div>
                            <p className="text-xs">
                              <strong className="text-foreground">{pr.percent}%</strong> ·{' '}
                              {read && read.chapters_total > 0
                                ? read.chapters_total === 1
                                  ? `Study material ${read.chapters_opened ? 'opened' : 'not opened yet'}`
                                  : `${read.chapters_opened} of ${read.chapters_total} chapters opened`
                                : `${pr.courses_done}/${pr.courses_total} courses`}{' '}
                              · {pr.assessments_passed}/{pr.assessments_total} assessments ·{' '}
                              {pr.milestones_reached}/{pr.milestones_total} milestones
                            </p>
                          </>
                        ) : (
                          <p className="text-xs">
                            {done} course{done === 1 ? '' : 's'} completed
                          </p>
                        ))}
                      {e.status === 'requested' && <p className="text-xs">Waiting to start.</p>}
                      {e.status !== 'requested' && (
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          {LINKS.map(({ path, label, icon: Icon }) => (
                            <Link
                              key={path}
                              to={courseLink(path, e.programme_id)}
                              className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-ring/40 hover:bg-muted/50"
                            >
                              <Icon className="size-4 shrink-0 text-primary" aria-hidden />
                              {label}
                            </Link>
                          ))}
                        </div>
                      )}
                    </Tile>
                  )
                })}
              </TileGrid>
            </section>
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
