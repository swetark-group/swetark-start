import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { shufflePaper } from '@/features/exam/shuffle'
import { CheckCircle2, Clock, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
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
import { ChapterBreakdown } from '@/features/exam/ChapterBreakdown'
import { QuestionPalette } from '@/features/exam/QuestionPalette'
import { useReviewMarks } from '@/features/exam/review-marks'
import { Skeleton } from '@/components/ui/skeleton'
import { cn, toUserMessage } from '@/lib/utils'
import {
  getAssessmentInfo,
  getAttempt,
  getExamPaper,
  getMyAnswers,
  getResult,
  getReview,
  saveAnswer,
  submitExam,
  type ExamPaper,
} from '@/services/exam'

export function ExamTakePage() {
  const { attemptId = '' } = useParams()
  const attempt = useQuery({ queryKey: ['exam', 'attempt', attemptId], queryFn: () => getAttempt(attemptId) })

  if (attempt.isError) return <ErrorState error={attempt.error} onRetry={() => attempt.refetch()} />
  if (attempt.isPending) return <Skeleton className="h-64" />
  if (!attempt.data) return <ErrorState error={new Error('Exam attempt not found')} />
  if (attempt.data.status === 'submitted')
    return <ExamResult attemptId={attemptId} assessmentId={attempt.data.assessment_id} />
  if (attempt.data.status === 'voided')
    return <ErrorState error={new Error('This attempt was voided by an assessor.')} />
  return (
    <ExamLoader
      attemptId={attemptId}
      assessmentId={attempt.data.assessment_id}
      expiresAt={attempt.data.expires_at}
    />
  )
}

function ExamLoader(p: { attemptId: string; assessmentId: string; expiresAt: string | null }) {
  const paper = useQuery({
    queryKey: ['exam', 'paper', p.attemptId],
    queryFn: () => getExamPaper(p.attemptId, p.assessmentId),
    staleTime: Infinity,
  })
  const answers = useQuery({
    queryKey: ['exam', 'answers', p.attemptId],
    queryFn: () => getMyAnswers(p.attemptId),
    staleTime: Infinity,
  })
  if (paper.isError) return <ErrorState error={paper.error} onRetry={() => paper.refetch()} />
  if (answers.isError) return <ErrorState error={answers.error} onRetry={() => answers.refetch()} />
  if (paper.isPending || answers.isPending) return <Skeleton className="h-64" />
  return <ExamRunner {...p} paper={paper.data} initial={answers.data} />
}

function fmt(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = s % 60
  return `${h > 0 ? `${h}:` : ''}${String(m).padStart(h > 0 ? 2 : 1, '0')}:${String(ss).padStart(2, '0')}`
}

function ExamRunner({
  attemptId,
  expiresAt,
  paper: rawPaper,
  initial,
}: {
  attemptId: string
  assessmentId: string
  expiresAt: string | null
  paper: ExamPaper
  initial: Map<string, string>
}) {
  const qc = useQueryClient()
  const paper = useMemo(
    () => ({ ...rawPaper, questions: shufflePaper(rawPaper.questions, attemptId) }),
    [rawPaper, attemptId],
  )
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<Map<string, string>>(initial)
  const [unsaved, setUnsaved] = useState<Set<string>>(new Set())
  const [confirm, setConfirm] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const autoSubmitted = useRef(false)
  const { marks: reviewMarks, toggle: toggleReview } = useReviewMarks(attemptId)
  const total = paper.questions.length
  const q = paper.questions[index]
  const deadline = expiresAt ? new Date(expiresAt).getTime() : null
  const remaining = deadline === null ? null : deadline - now
  const answered = paper.questions.filter((x) => answers.has(x.id)).length

  const finish = () => {
    void qc.invalidateQueries({ queryKey: ['exam'] })
  }
  const submit = useMutation({
    mutationFn: () => submitExam(attemptId),
    onSuccess: finish,
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const save = useMutation({
    mutationFn: (v: { question: string; option: string }) => saveAnswer(attemptId, v.question, v.option),
    onSuccess: (a, v) => {
      setUnsaved((s) => {
        const n = new Set(s)
        n.delete(v.question)
        return n
      })
      if (a.status !== 'in_progress') {
        toast.info('Time is up — your saved answers were submitted.')
        finish()
      }
    },
    onError: (e, v) => {
      setUnsaved((s) => new Set(s).add(v.question))
      toast.error(`Answer not saved: ${toUserMessage(e)}`)
    },
  })

  useEffect(() => {
    if (deadline === null) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [deadline])

  useEffect(() => {
    if (remaining !== null && remaining <= 0 && !autoSubmitted.current) {
      autoSubmitted.current = true
      submit.mutate()
    }
  }, [remaining, submit])

  if (!q) return <ErrorState error={new Error('This exam has no questions.')} />
  const low = remaining !== null && remaining < 5 * 60 * 1000

  return (
    <>
      <PageHeader
        title={paper.assessment?.title ?? 'Exam'}
        description={`Question ${index + 1} of ${total} · ${answered} answered · open book`}
        actions={
          remaining !== null ? (
            <div
              role="timer"
              aria-label="Time remaining"
              className={cn(
                'flex items-center gap-2 rounded-md border px-3 py-1.5 font-mono text-lg tabular-nums',
                low && 'border-destructive text-destructive',
              )}
            >
              <Clock className="size-4" aria-hidden />
              {fmt(remaining)}
            </div>
          ) : undefined
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_16rem]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-normal leading-relaxed whitespace-pre-wrap">
              <span className="mr-2 font-semibold">{index + 1}.</span>
              {q.prompt}
              <span className="ml-2 text-xs text-muted-foreground">
                [{q.marks} {q.marks === 1 ? 'mark' : 'marks'}]
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <fieldset className="grid gap-2">
              <legend className="sr-only">Choose one answer</legend>
              {q.options.map((o, k) => {
                const checked = answers.get(q.id) === o.id
                return (
                  <label
                    key={o.id}
                    className={cn(
                      'flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm transition-colors focus-within:ring-2 focus-within:ring-ring hover:bg-muted/50',
                      checked && 'border-primary bg-primary/5',
                    )}
                  >
                    <input
                      type="radio"
                      name={`q-${q.id}`}
                      className="mt-0.5 size-4 accent-primary"
                      checked={checked}
                      onChange={() => {
                        setAnswers((m) => new Map(m).set(q.id, o.id))
                        setUnsaved((s) => new Set(s).add(q.id))
                        save.mutate({ question: q.id, option: o.id })
                      }}
                    />
                    <span>
                      <span className="mr-2 font-medium">{String.fromCharCode(65 + k)}.</span>
                      {o.option_text}
                    </span>
                  </label>
                )
              })}
            </fieldset>
            {unsaved.has(q.id) && (
              <p className="mt-2 text-xs text-warning-foreground" role="status">
                Saving…
              </p>
            )}
            <div className="mt-4">
              <Button
                type="button"
                variant={reviewMarks.has(q.id) ? 'default' : 'outline'}
                size="sm"
                aria-pressed={reviewMarks.has(q.id)}
                onClick={() => toggleReview(q.id)}
              >
                {reviewMarks.has(q.id) ? 'Marked for review (click to clear)' : 'Mark for review'}
              </Button>
            </div>
            <div className="mt-6 flex items-center justify-between">
              <Button variant="outline" disabled={index === 0} onClick={() => setIndex(index - 1)}>
                Previous
              </Button>
              {index < total - 1 ? (
                <Button onClick={() => setIndex(index + 1)}>Next</Button>
              ) : (
                <Button onClick={() => setConfirm(true)}>Review and submit</Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-sm">Questions</CardTitle>
          </CardHeader>
          <CardContent>
            <QuestionPalette
              count={total}
              current={index}
              markOf={(i) => {
                const id = paper.questions[i]?.id ?? ''
                return reviewMarks.has(id) ? 'review' : answers.has(id) ? 'answered' : 'none'
              }}
              onSelect={setIndex}
            />
            <Button className="mt-4 w-full" variant="secondary" onClick={() => setConfirm(true)}>
              Submit exam
            </Button>
          </CardContent>
        </Card>
      </div>

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit your exam?</DialogTitle>
            <DialogDescription>
              {answered === total
                ? `You have answered all ${total} questions.`
                : `You have answered ${answered} of ${total} questions; ${total - answered} will score zero.`}{' '}
              You cannot change your answers after submitting.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(false)}>
              Keep working
            </Button>
            <Button
              disabled={submit.isPending || save.isPending}
              onClick={() => {
                setConfirm(false)
                submit.mutate()
              }}
            >
              Submit now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function ExamResult({ attemptId, assessmentId }: { attemptId: string; assessmentId: string }) {
  const attempt = useQuery({ queryKey: ['exam', 'attempt', attemptId], queryFn: () => getAttempt(attemptId) })
  const info = useQuery({
    queryKey: ['exam', 'info', assessmentId],
    queryFn: () => getAssessmentInfo(assessmentId),
  })
  const resultId = attempt.data?.result_id
  const result = useQuery({
    queryKey: ['exam', 'result', resultId],
    queryFn: () => getResult(resultId!),
    enabled: !!resultId,
  })
  const review = useQuery({ queryKey: ['exam', 'review', attemptId], queryFn: () => getReview(attemptId) })

  if (review.isError) return <ErrorState error={review.error} onRetry={() => review.refetch()} />
  if (review.isPending || attempt.isPending || info.isPending) return <Skeleton className="h-64" />
  const a = attempt.data
  const raw = a?.raw_score ?? 0
  const tot = a?.total_marks ?? 0
  const pct = tot > 0 ? Math.round((raw / tot) * 100) : 0
  const passed = result.data?.outcome === 'pass'

  const questions = new Map<string, typeof review.data>()
  for (const r of review.data) questions.set(r.question_id, [...(questions.get(r.question_id) ?? []), r])

  return (
    <>
      <PageHeader
        title={`${info.data?.title ?? 'Exam'} — result`}
        description="Your exam was submitted and scored automatically."
      />
      <Card className="mb-6">
        <CardContent className="grid gap-4 p-6 sm:grid-cols-3">
          <div>
            <p className="text-sm text-muted-foreground">Marks</p>
            <p className="text-3xl font-semibold" data-testid="exam-marks">
              {raw} <span className="text-lg font-normal text-muted-foreground">of {tot}</span>
            </p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Percentage</p>
            <p className="text-3xl font-semibold">{pct}%</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Outcome</p>
            <p className="mt-1">
              {result.data ? (
                <Badge variant={passed ? 'success' : 'destructive'} className="px-3 py-1 text-base">
                  {passed ? 'Passed' : 'Not passed'}
                </Badge>
              ) : (
                <Skeleton className="h-7 w-24" />
              )}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Recorded score {result.data?.score ?? '…'} of {info.data?.max_score}; pass mark{' '}
              {info.data?.pass_mark}
            </p>
            {passed && (
              <p className="mt-1 text-xs">
                Passing the final exam issues your certificate automatically.{' '}
                <Link className="underline" to="/participant/certification">
                  Open Certification
                </Link>
              </p>
            )}
          </div>
        </CardContent>
      </Card>
      <ChapterBreakdown attemptId={attemptId} />

      <h2 className="mb-3 text-lg font-semibold">Review</h2>
      <div className="grid gap-4">
        {[...questions.values()].map((opts) => {
          const first = opts[0]
          if (!first) return null
          const chosen = opts.find((o) => o.chosen)
          const right = chosen?.is_correct ?? false
          return (
            <Card key={first.question_id}>
              <CardHeader>
                <CardTitle className="flex items-start gap-2 text-base font-normal whitespace-pre-wrap">
                  {right ? (
                    <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-label="Correct" />
                  ) : (
                    <XCircle
                      className="mt-0.5 size-5 shrink-0 text-destructive"
                      aria-label={chosen ? 'Incorrect' : 'Not answered'}
                    />
                  )}
                  <span>
                    <span className="mr-1 font-semibold">{first.question_sequence}.</span>
                    {first.prompt}
                    <span className="ml-2 text-xs text-muted-foreground">
                      [{right ? first.marks : 0} / {first.marks}]
                    </span>
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-1.5 text-sm">
                {opts.map((o) => (
                  <div
                    key={o.option_id}
                    className={cn(
                      'rounded-md border px-3 py-2',
                      o.is_correct && 'border-success/50 bg-success/10',
                      o.chosen && !o.is_correct && 'border-destructive/50 bg-destructive/10',
                    )}
                  >
                    <span className="mr-2 font-medium">{String.fromCharCode(64 + o.option_sequence)}.</span>
                    {o.option_text}
                    {o.chosen && <span className="ml-2 text-xs font-medium">(your answer)</span>}
                    {o.is_correct && <span className="ml-2 text-xs font-medium text-success">(correct)</span>}
                  </div>
                ))}
                {!chosen && (
                  <p className="text-xs text-muted-foreground">You did not answer this question.</p>
                )}
                {first.explanation && <p className="mt-1 text-muted-foreground">{first.explanation}</p>}
              </CardContent>
            </Card>
          )
        })}
      </div>
      <div className="mt-6">
        <Button asChild variant="outline">
          <Link to="/participant/exams">Back to my exams</Link>
        </Button>
      </div>
    </>
  )
}
