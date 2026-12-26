import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { CourseFilterNote } from '@/features/learning/CourseFilterNote'
import { useCourseFilter } from '@/features/learning/course-filter'
import { listProgrammes } from '@/services/learning'
import { Clock, FileQuestion } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ExamSections } from '@/features/exam/ExamSections'
import { attemptState, formatOpensAt } from '@/features/exam/attempt-limits'
import { myExamLimits, myExams, type MyExam } from '@/services/exam'

export function ExamsPage() {
  const nav = useNavigate()
  const course = useCourseFilter()
  const exams = useQuery({ queryKey: ['exam', 'mine'], queryFn: myExams })
  const limits = useQuery({ queryKey: ['exam', 'limits'], queryFn: myExamLimits })
  const programmes = useQuery({
    queryKey: ['learning', 'programmes'],
    queryFn: listProgrammes,
    enabled: !!course,
  })
  const courseName = programmes.data?.find((p) => p.id === course)?.name
  const shown = (exams.data ?? []).filter((x) => !course || !courseName || x.programme_name === courseName)
  const begin = (x: MyExam) => void nav(`/participant/exams/${x.assessment_id}/instructions`)

  if (exams.isError) return <ErrorState error={exams.error} onRetry={() => exams.refetch()} />
  return (
    <>
      <PageHeader
        title="My exams"
        description="Online multiple-choice exams for programmes you are enrolled in (open book). The final exam is built for you from the question bank, and a new attempt gives a new set of questions. Your answers are saved as you go and the result is calculated automatically when you submit. Proposed designs PD-08.2 and PD-08.4."
      />
      <ExamSections />
      {course && courseName && <CourseFilterNote name={courseName} path="/participant/exams" />}
      {exams.isPending ? (
        <Skeleton className="h-32" />
      ) : shown.length === 0 ? (
        <EmptyState
          icon={<FileQuestion className="size-6" aria-hidden />}
          title="No exams available"
          description="Exams appear here once you have an approved enrolment in a programme with a published exam."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {shown.map((x) => {
            const lim = limits.data?.find((l) => l.assessment_id === x.assessment_id)
            const state = lim ? attemptState(lim) : 'open'
            const passed = x.best_outcome === 'pass'
            return (
              <Card key={x.assessment_id}>
                <CardHeader>
                  <CardTitle className="flex items-start justify-between gap-2">
                    <span>{x.title}</span>
                    {x.attempt_status === 'submitted' && (
                      <Badge
                        variant={
                          (x.is_drawn ? x.best_outcome : x.outcome) === 'pass' ? 'success' : 'destructive'
                        }
                      >
                        {(x.is_drawn ? x.best_outcome : x.outcome) === 'pass' ? 'Passed' : 'Not passed'}
                      </Badge>
                    )}
                    {x.attempt_status === 'in_progress' && <Badge variant="warning">In progress</Badge>}
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3 text-sm">
                  {x.is_drawn && x.best_outcome === 'pass' && (
                    <p role="status">
                      You passed. Your certificate was issued automatically — open{' '}
                      <Link className="underline" to="/participant/certification">
                        Certification
                      </Link>{' '}
                      to view and print it.
                    </p>
                  )}
                  <p className="text-muted-foreground">{x.programme_name}</p>
                  <ul className="grid gap-1">
                    <li>
                      {x.question_count} questions · {x.total_marks} marks
                    </li>
                    <li className="flex items-center gap-1">
                      <Clock className="size-3.5" aria-hidden />
                      {x.duration_minutes ? `${x.duration_minutes} minutes` : 'No time limit'}
                    </li>
                    <li>
                      Pass mark {x.pass_mark} of {x.max_score}
                    </li>
                  </ul>
                  {x.attempt_status === 'submitted' && x.score !== null && (
                    <p className="font-medium">
                      {x.is_drawn ? 'Last attempt' : 'Your score'}: {x.score} of {x.max_score}
                      {x.is_drawn && x.best_score !== null && ` · Best: ${x.best_score}`}
                    </p>
                  )}
                  {x.is_drawn && (
                    <p className="text-xs text-muted-foreground">
                      Each attempt draws a different set of questions from the question bank. Open book.{' '}
                      {lim
                        ? `You can take this exam up to ${lim.max_attempts} times, with at least ${lim.gap_days} days between attempts. Attempts used: ${lim.attempts_used} of ${lim.max_attempts}.`
                        : `Attempts so far: ${x.attempts}.`}
                    </p>
                  )}
                  {x.is_drawn &&
                    lim &&
                    !passed &&
                    x.attempt_status === 'submitted' &&
                    state === 'used_up' && (
                      <p role="status" className="text-sm font-medium">
                        You have used all {lim.max_attempts} attempts for this exam.
                      </p>
                    )}
                  {x.is_drawn &&
                    lim &&
                    !passed &&
                    x.attempt_status === 'submitted' &&
                    state === 'waiting' &&
                    lim.next_attempt_at && (
                      <p role="status" className="text-sm font-medium">
                        Your next attempt opens on {formatOpensAt(lim.next_attempt_at)}.
                      </p>
                    )}
                  <div>
                    {!x.attempt_id && <Button onClick={() => begin(x)}>Begin exam</Button>}
                    {x.is_drawn && x.attempt_status === 'submitted' && !passed && state === 'open' && (
                      <Button className="mr-2" onClick={() => begin(x)}>
                        Begin a new attempt
                      </Button>
                    )}
                    {x.attempt_status === 'in_progress' && (
                      <Button onClick={() => void nav(`/participant/exams/${x.attempt_id}`)}>
                        Resume exam
                      </Button>
                    )}
                    {x.attempt_status === 'submitted' && (
                      <Button
                        variant="outline"
                        onClick={() => void nav(`/participant/exams/${x.attempt_id}`)}
                      >
                        View {x.is_drawn ? 'last result' : 'result'} and review
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </>
  )
}
