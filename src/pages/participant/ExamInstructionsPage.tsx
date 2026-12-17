import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Navigate, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { attemptState, formatOpensAt } from '@/features/exam/attempt-limits'
import { formatRemaining } from '@/features/exam/format-time'
import { examReadSeconds } from '@/features/exam/instructions-config'
import { clearReadingStart, useReadingCountdown } from '@/features/exam/use-reading-countdown'
import { toUserMessage } from '@/lib/utils'
import { myExamLimits, myExams, startExam } from '@/services/exam'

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
  const limits = useQuery({ queryKey: ['exam', 'limits'], queryFn: myExamLimits })
  const readKey = `stdp-exam-read-${assessmentId}`
  const left = useReadingCountdown(readKey, examReadSeconds())
  const [understood, setUnderstood] = useState(false)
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
  if (exams.isPending || limits.isPending) return <Skeleton className="h-64" />
  const exam = exams.data.find((x) => x.assessment_id === assessmentId)
  if (!exam) return <ErrorState error={new Error('This exam is not available to you.')} />
  if (exam.attempt_status === 'in_progress' && exam.attempt_id) {
    return <Navigate to={`/participant/exams/${exam.attempt_id}`} replace />
  }
  const lim = limits.data?.find((l) => l.assessment_id === assessmentId)
  const state = lim ? attemptState(lim) : 'open'
  const blockedMessage =
    lim && state === 'used_up'
      ? `You have used all ${lim.max_attempts} attempts for this exam.`
      : lim && state === 'waiting' && lim.next_attempt_at
        ? `Your next attempt opens on ${formatOpensAt(lim.next_attempt_at)}.`
        : null
  const ready = left === 0
  const eachMark = exam.question_count > 0 ? exam.max_score / exam.question_count : 0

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
                test. You will get a warning when 10, 5 and 1 minutes are left.
              </li>
            ) : null}
            <li>
              This exam is <strong>open book</strong>: you may refer to your course material.
            </li>
            <li>
              Choose <strong>one answer</strong> for each question. Each answer is saved as soon as you choose
              it, and you can change it at any time before you submit. If you see an &ldquo;Answer not
              saved&rdquo; message, choose the answer again.
            </li>
            <li>
              Use <strong>Previous</strong> and <strong>Next</strong>, or click any question number in the
              list, to move between questions. When you have finished, use Review and submit.
            </li>
            <li>
              The test is out of <strong>{exam.max_score} marks</strong>
              {Number.isInteger(eachMark) && eachMark > 0
                ? `, and each question carries ${eachMark} ${eachMark === 1 ? 'mark' : 'marks'}`
                : ''}
              . There is <strong>no negative marking</strong>: a wrong answer or an unanswered question scores
              zero, and marks are never taken away.
            </li>
            <li>
              The pass mark is{' '}
              <strong>
                {exam.pass_mark} out of {exam.max_score}
              </strong>
              . If you pass the final exam, your certificate is issued automatically.
            </li>
            {exam.is_drawn ? (
              <li>
                {lim ? (
                  <>
                    You can take this exam up to <strong>{lim.max_attempts} times</strong>, with at least{' '}
                    <strong>{lim.gap_days} days</strong> between attempts. This is attempt{' '}
                    <strong>
                      {Math.min(lim.attempts_used + 1, lim.max_attempts)} of {lim.max_attempts}
                    </strong>
                    . If you do not pass, you can begin a new attempt once the gap has passed. Each attempt
                    gives you a different set of questions, and your best score counts.
                  </>
                ) : (
                  <>
                    If you do not pass, you can begin a new attempt. Each attempt gives you a different set of
                    questions, and your best score counts.
                  </>
                )}
              </li>
            ) : null}
            <li>
              {exam.duration_minutes ? (
                <>
                  <strong>Do not close or refresh the page during the test.</strong> Closing it, refreshing it
                  or losing your connection does not stop the clock. If this happens, return to My exams and
                  press Resume exam: your saved answers will still be there.
                </>
              ) : (
                <>
                  <strong>Do not close or refresh the page during the test.</strong> If this happens, return
                  to My exams and press Resume exam: your saved answers will still be there.
                </>
              )}
            </li>
            <li>
              Use a stable internet connection, and keep the exam open in <strong>one tab only</strong>.
            </li>
          </ol>

          <div className="grid gap-3 border-t pt-4">
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={understood}
                onChange={(e) => setUnderstood(e.target.checked)}
              />
              I have read and understood these instructions.
            </label>
            {blockedMessage && (
              <p role="alert" className="text-sm font-medium">
                {blockedMessage}
              </p>
            )}
            <p role="status" className="text-sm text-muted-foreground">
              {!ready
                ? `You can start the exam in ${formatRemaining(left)}. Your exam clock has not started.`
                : understood
                  ? 'You can now start the exam.'
                  : 'Tick the box above to confirm you have read the instructions, then press Start exam.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={!ready || !understood || !!blockedMessage || start.isPending}
                onClick={() => start.mutate()}
              >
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
