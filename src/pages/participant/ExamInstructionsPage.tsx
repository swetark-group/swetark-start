import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Navigate, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatRemaining } from '@/features/exam/format-time'
import { examReadSeconds } from '@/features/exam/instructions-config'
import { clearReadingStart, useReadingCountdown } from '@/features/exam/use-reading-countdown'
import { toUserMessage } from '@/lib/utils'
import { myExams, startExam } from '@/services/exam'

const SWATCH = 'mt-0.5 inline-block size-3.5 shrink-0 rounded-sm border'

/**
 * Shown when a student chooses Begin exam. The exam itself, and its clock, only start when the student presses
 * Start exam, which works once the reading time has passed (proposed design PD-08.8).
 */
export function ExamInstructionsPage() {
  const { assessmentId = '' } = useParams()
  const nav = useNavigate()
  const qc = useQueryClient()
  const exams = useQuery({ queryKey: ['exam', 'mine'], queryFn: myExams })
  const readKey = `stdp-exam-read-${assessmentId}`
  const left = useReadingCountdown(readKey, examReadSeconds())
  const start = useMutation({
    mutationFn: () => startExam(assessmentId),
    onSuccess: (attempt) => {
      clearReadingStart(readKey)
      void qc.invalidateQueries({ queryKey: ['exam'] })
      void nav(`/participant/exams/${attempt.id}`, { replace: true })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })

  if (exams.isError) return <ErrorState error={exams.error} onRetry={() => exams.refetch()} />
  if (exams.isPending) return <Skeleton className="h-64" />
  const exam = exams.data.find((x) => x.assessment_id === assessmentId)
  if (!exam) return <ErrorState error={new Error('This exam is not available to you.')} />
  if (exam.attempt_status === 'in_progress' && exam.attempt_id) {
    return <Navigate to={`/participant/exams/${exam.attempt_id}`} replace />
  }
  const ready = left === 0

  return (
    <>
      <PageHeader title="Instructions" description={`${exam.title} · ${exam.programme_name}`} />
      <Card className="max-w-3xl">
        <CardContent className="grid gap-6 py-6">
          <p className="text-sm text-muted-foreground">
            Please read these instructions carefully before you begin.
          </p>
          <ol className="grid list-decimal gap-4 pl-5 text-sm leading-relaxed">
            <li>
              This test consists of <strong>{exam.question_count} questions</strong>.
            </li>
            <li>
              {exam.duration_minutes ? (
                <>
                  You will be allotted <strong>{exam.duration_minutes} minutes</strong>. The clock starts when
                  you press Start exam, cannot be paused, and your saved answers are submitted automatically
                  when it reaches zero.
                </>
              ) : (
                <>There is no time limit for this test.</>
              )}
            </li>
            <li>
              The question numbers on the right of the screen change colour as you go:
              <ul className="mt-2 grid gap-2">
                <li className="flex items-start gap-2">
                  <span className={`${SWATCH} border-green-700 bg-green-600`} aria-hidden />
                  <span>
                    <strong>Green</strong>: you have answered the question.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className={`${SWATCH} border-blue-700 bg-blue-600`} aria-hidden />
                  <span>
                    <strong>Blue</strong>: you have marked the question for review.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className={`${SWATCH} border-red-700 bg-red-600`} aria-hidden />
                  <span>
                    <strong>Red</strong>: you have marked the question for review without answering it.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className={`${SWATCH} bg-background`} aria-hidden />
                  <span>
                    <strong>No change</strong>: a question you have not answered stays the same colour it had
                    before you visited it.
                  </span>
                </li>
              </ul>
            </li>
            {exam.duration_minutes ? (
              <li>
                The timer is visible in the <strong>top right corner</strong> of the screen throughout the
                test.
              </li>
            ) : null}
          </ol>

          <div className="grid gap-2 border-t pt-4">
            <p role="status" className="text-sm text-muted-foreground">
              {ready
                ? 'You can now start the exam.'
                : `You can start the exam in ${formatRemaining(left)}. Your exam clock has not started.`}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button disabled={!ready || start.isPending} onClick={() => start.mutate()}>
                Start exam
              </Button>
              <Button variant="outline" onClick={() => void nav('/participant/exams')}>
                Back to my exams
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  )
}
