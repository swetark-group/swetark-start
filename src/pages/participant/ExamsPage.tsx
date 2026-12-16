import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { CourseFilterNote } from '@/features/learning/CourseFilterNote'
import { useCourseFilter } from '@/features/learning/course-filter'
import { listProgrammes } from '@/services/learning'
import { Clock, FileQuestion } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { toUserMessage } from '@/lib/utils'
import { myExams, startExam, type MyExam } from '@/services/exam'

export function ExamsPage() {
  const nav = useNavigate()
  const qc = useQueryClient()
  const [confirm, setConfirm] = useState<MyExam | null>(null)
  const course = useCourseFilter()
  const exams = useQuery({ queryKey: ['exam', 'mine'], queryFn: myExams })
  const programmes = useQuery({
    queryKey: ['learning', 'programmes'],
    queryFn: listProgrammes,
    enabled: !!course,
  })
  const courseName = programmes.data?.find((p) => p.id === course)?.name
  const shown = (exams.data ?? []).filter((x) => !course || !courseName || x.programme_name === courseName)
  const start = useMutation({
    mutationFn: (id: string) => startExam(id),
    onSuccess: (attempt) => {
      setConfirm(null)
      void qc.invalidateQueries({ queryKey: ['exam'] })
      void nav(`/participant/exams/${attempt.id}`)
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })

  if (exams.isError) return <ErrorState error={exams.error} onRetry={() => exams.refetch()} />
  return (
    <>
      <PageHeader
        title="My exams"
        description="Online multiple-choice exams for programmes you are enrolled in (open book). The final exam is built for you from the question bank, and a new attempt gives a new set of questions. Your answers are saved as you go and the result is calculated automatically when you submit. Proposed designs PD-08.2 and PD-08.4."
      />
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
          {shown.map((x) => (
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
                    Each attempt draws a different set of questions from the question bank. Open book. No
                    limit on attempts until you pass; your best score counts. Attempts so far: {x.attempts}.
                  </p>
                )}
                <div>
                  {!x.attempt_id && <Button onClick={() => setConfirm(x)}>Start exam</Button>}
                  {x.is_drawn && x.attempt_status === 'submitted' && x.best_outcome !== 'pass' && (
                    <Button className="mr-2" onClick={() => setConfirm(x)}>
                      Start a new attempt
                    </Button>
                  )}
                  {x.attempt_status === 'in_progress' && (
                    <Button onClick={() => void nav(`/participant/exams/${x.attempt_id}`)}>
                      Resume exam
                    </Button>
                  )}
                  {x.attempt_status === 'submitted' && (
                    <Button variant="outline" onClick={() => void nav(`/participant/exams/${x.attempt_id}`)}>
                      View {x.is_drawn ? 'last result' : 'result'} and review
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Start “{confirm?.title}”?</DialogTitle>
            <DialogDescription>
              {confirm?.is_drawn
                ? 'This is an open-book exam with questions drawn at random for you. You can try again if you do not pass.'
                : 'You have one attempt.'}{' '}
              {confirm?.duration_minutes
                ? `The ${confirm.duration_minutes}-minute timer starts now and cannot be paused; when it ends your saved answers are submitted automatically.`
                : 'There is no time limit.'}{' '}
              You can move between questions and change answers until you submit.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>
              Not yet
            </Button>
            <Button
              disabled={start.isPending}
              onClick={() => confirm && start.mutate(confirm.assessment_id!)}
            >
              Begin exam
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
