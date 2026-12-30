import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { CourseFilterNote } from '@/features/learning/CourseFilterNote'
import { useCourseFilter } from '@/features/learning/course-filter'
import { AssignedPractice } from '@/features/exam/AssignedPractice'
import { ExamSections } from '@/features/exam/ExamSections'
import { ExamTimer } from '@/features/exam/ExamTimer'
import { questionMark } from '@/features/exam/question-mark'
import { QuestionPalette } from '@/features/exam/QuestionPalette'
import { useReviewMarks } from '@/features/exam/review-marks'
import { shuffled } from '@/features/exam/shuffle'
import { cn, toUserMessage } from '@/lib/utils'
import {
  mockChapters,
  mockPaper,
  mockReview,
  myMockTests,
  saveMockAnswer,
  setMockTestTimer,
  startFullMockTest,
  startMockTest,
  startMockTestFromMistakes,
  submitMockTest,
} from '@/services/exam'

/**
 * Mock tests: practice papers from chosen chapters, or a full mock of the whole course. A course without chapters
 * has only the full one. Never recorded as an assessment result (proposed design PD-08.4, PD-08.10).
 */
export function MockTestsPage() {
  const nav = useNavigate()
  const course = useCourseFilter()
  const qc = useQueryClient()
  const [picked, setPicked] = useState<Set<string>>(new Set())
  /** The course chosen for a full mock; chapter ticks and a full mock exclude each other. */
  const [full, setFull] = useState<string | null>(null)
  const [count, setCount] = useState('100')
  const [mistakesOnly, setMistakesOnly] = useState(false)
  const [timed, setTimed] = useState(false)
  const [minutes, setMinutes] = useState('')
  const chapters = useQuery({ queryKey: ['mock', 'chapters'], queryFn: mockChapters })
  const tests = useQuery({ queryKey: ['mock', 'list'], queryFn: myMockTests })
  const start = useMutation({
    mutationFn: async () => {
      const ids = full ? selected.map((c) => c.chapter_id) : [...picked]
      const id = await (mistakesOnly
        ? startMockTestFromMistakes(ids, Number(count))
        : full
          ? startFullMockTest(full, Number(count))
          : startMockTest(ids, Number(count)))
      if (timed) {
        try {
          await setMockTestTimer(id, Number(minutes || count))
        } catch (e) {
          toast.error(`The test started without a timer: ${toUserMessage(e)}`)
        }
      }
      return id
    },
    onSuccess: (id) => {
      void qc.invalidateQueries({ queryKey: ['mock'] })
      void nav(`/participant/mock-tests/${id}`)
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const shown = (chapters.data ?? []).filter((c) => !course || c.programme_id === course)
  const shownTests = (tests.data ?? []).filter((t) => !course || t.programme_id === course)
  const programmeOfPicked = (chapters.data ?? []).find((c) => picked.has(c.chapter_id))?.programme_id
  const selected = (chapters.data ?? []).filter((c) =>
    full ? c.programme_id === full : picked.has(c.chapter_id),
  )
  // A full mock draws on every level; chapter mocks and the mistakes list leave Hard questions out.
  const available = selected.reduce(
    (s, c) => s + (full && !mistakesOnly ? c.full_count : c.question_count),
    0,
  )

  if (chapters.isError) return <ErrorState error={chapters.error} onRetry={() => chapters.refetch()} />
  const byProgramme = new Map<string, NonNullable<typeof chapters.data>>()
  for (const c of shown) byProgramme.set(c.programme_name, [...(byProgramme.get(c.programme_name) ?? []), c])

  return (
    <>
      <PageHeader
        title="My exams"
        description="Practise chapter by chapter (Basic and Intermediate questions) or take a full mock of the whole course (30% Basic, 60% Intermediate, 10% Hard). Mock tests are open book, unlimited, and never count towards your results. Proposed design PD-08.4."
      />
      <ExamSections />
      <AssignedPractice />
      {course && shown[0] && (
        <CourseFilterNote name={shown[0].programme_name} path="/participant/mock-tests" />
      )}
      {chapters.isPending ? (
        <Skeleton className="h-32" />
      ) : shown.length === 0 ? (
        <EmptyState
          title="No chapters available yet"
          description="Chapters appear here when you are enrolled in a programme whose questions have been uploaded."
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Create a mock test</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            {[...byProgramme.entries()].map(([name, list]) => {
              const programme = list[0]!.programme_id
              const whole = list[0]!.whole_course
              const total = list.reduce((n, c) => n + c.full_count, 0)
              return (
                <fieldset key={programme} className="grid gap-1 text-sm">
                  <legend className="mb-1 font-medium">{name}</legend>
                  <label className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={full === programme}
                      disabled={total === 0}
                      onChange={(e) => {
                        setFull(e.target.checked ? programme : null)
                        setPicked(new Set())
                      }}
                    />
                    <span>
                      {whole ? 'Mock test: whole syllabus' : 'Full mock test: all chapters'}{' '}
                      <span className="text-muted-foreground">({total} questions)</span>
                      <span className="block text-xs text-muted-foreground">
                        30% Basic, 60% Intermediate, 10% Hard
                      </span>
                    </span>
                  </label>
                  {!whole &&
                    list.map((c) => (
                      <label key={c.chapter_id} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={picked.has(c.chapter_id)}
                          disabled={
                            c.question_count === 0 ||
                            (programmeOfPicked !== undefined && programmeOfPicked !== c.programme_id)
                          }
                          onChange={(e) => {
                            const next = new Set(picked)
                            if (e.target.checked) next.add(c.chapter_id)
                            else next.delete(c.chapter_id)
                            setPicked(next)
                            setFull(null)
                          }}
                        />
                        {c.chapter_title}{' '}
                        <span className="text-muted-foreground">({c.question_count} questions)</span>
                      </label>
                    ))}
                </fieldset>
              )
            })}
            <div className="max-w-xs">
              <FormField
                label="Number of questions"
                description={
                  selected.length
                    ? `${available} available in what you chose`
                    : 'Choose a full mock or at least one chapter'
                }
              >
                <Input
                  type="number"
                  min={1}
                  max={200}
                  value={count}
                  onChange={(e) => setCount(e.target.value)}
                />
              </FormField>
            </div>
            <div className="grid gap-2">
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={timed}
                  onChange={(e) => setTimed(e.target.checked)}
                />
                <span>
                  Timed
                  <span className="block text-xs text-muted-foreground">
                    A countdown runs from the moment you start; your saved answers are submitted automatically
                    at zero. Proposed design PD-08.6.
                  </span>
                </span>
              </label>
              {timed && (
                <div className="max-w-xs">
                  <FormField label="Minutes allowed" description="Leave blank for one minute per question">
                    <Input
                      type="number"
                      min={1}
                      max={600}
                      value={minutes}
                      placeholder={count}
                      onChange={(e) => setMinutes(e.target.value)}
                    />
                  </FormField>
                </div>
              )}
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1"
                checked={mistakesOnly}
                onChange={(e) => setMistakesOnly(e.target.checked)}
              />
              <span>
                Only questions I got wrong before
                <span className="block text-xs text-muted-foreground">
                  Uses your own submitted mock tests and exams. A question leaves this list once your latest
                  answer to it is right. Proposed design PD-11.3.
                </span>
              </span>
            </label>
            <div>
              <Button disabled={selected.length === 0 || start.isPending} onClick={() => start.mutate()}>
                Start mock test
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
      {shownTests.length > 0 && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Your mock tests</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            {shownTests.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                <span>
                  {new Date(t.started_at).toLocaleDateString()} ·{' '}
                  {t.is_full ? `Full mock: ${t.programme_name}` : (t.chapter_titles ?? []).join(', ')} ·{' '}
                  {t.question_count} questions
                </span>
                <span className="flex items-center gap-2">
                  {t.status === 'submitted' ? (
                    <Badge variant="outline">
                      {t.raw_score} / {t.total_marks}
                    </Badge>
                  ) : (
                    <Badge variant="warning">In progress</Badge>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void nav(`/participant/mock-tests/${t.id}`)}
                  >
                    {t.status === 'submitted' ? 'Review' : 'Resume'}
                  </Button>
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </>
  )
}

export function MockTestRunPage() {
  const { mockId = '' } = useParams()
  const tests = useQuery({ queryKey: ['mock', 'list'], queryFn: myMockTests })
  const t = tests.data?.find((x) => x.id === mockId)
  if (tests.isError) return <ErrorState error={tests.error} onRetry={() => tests.refetch()} />
  if (tests.isPending) return <Skeleton className="h-64" />
  if (!t) return <ErrorState error={new Error('Mock test not found')} />
  return t.status === 'submitted' ? <MockResult mockId={mockId} /> : <MockRunner mockId={mockId} />
}

function MockRunner({ mockId }: { mockId: string }) {
  const qc = useQueryClient()
  const tests = useQuery({ queryKey: ['mock', 'list'], queryFn: myMockTests })
  const paper = useQuery({
    queryKey: ['mock', 'paper', mockId],
    queryFn: () => mockPaper(mockId),
    staleTime: Infinity,
  })
  if (paper.isError) return <ErrorState error={paper.error} onRetry={() => paper.refetch()} />
  if (paper.isPending) return <Skeleton className="h-64" />
  return (
    <MockQuestions
      mockId={mockId}
      paper={paper.data}
      expiresAt={tests.data?.find((t) => t.id === mockId)?.expires_at ?? null}
      onDone={() => void qc.invalidateQueries({ queryKey: ['mock'] })}
    />
  )
}

function MockQuestions({
  mockId,
  paper,
  expiresAt,
  onDone,
}: {
  mockId: string
  paper: Awaited<ReturnType<typeof mockPaper>>
  expiresAt: string | null
  onDone: () => void
}) {
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<Map<string, string>>(
    new Map(paper.flatMap((q) => (q.chosen ? [[q.id, q.chosen] as [string, string]] : []))),
  )
  const { marks, toggle } = useReviewMarks(`mock-${mockId}`)
  const q = paper[index]
  const save = useMutation({
    mutationFn: (v: { question: string; option: string }) => saveMockAnswer(mockId, v.question, v.option),
    onError: (e) => toast.error(`Answer not saved: ${toUserMessage(e)}`),
  })
  const submit = useMutation({
    mutationFn: () => submitMockTest(mockId),
    onSuccess: onDone,
    onError: (e) => toast.error(toUserMessage(e)),
  })
  if (!q) return <ErrorState error={new Error('This mock test has no questions.')} />
  const options = shuffled(q.options, `${mockId}:${q.id}`)
  return (
    <>
      <ExamTimer expiresAt={expiresAt} onExpire={() => submit.mutate()} />
      <PageHeader
        title="Mock test"
        description={`Question ${index + 1} of ${paper.length} · ${answers.size} answered · open book, not recorded`}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_16rem]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-normal leading-relaxed whitespace-pre-wrap">
              <span className="mr-2 font-semibold">{index + 1}.</span>
              {q.prompt}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <fieldset className="grid gap-2">
              <legend className="sr-only">Choose one answer</legend>
              {options.map((o, k) => {
                const checked = answers.get(q.id) === o.id
                return (
                  <label
                    key={o.id}
                    className={cn(
                      'flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm hover:bg-muted/50 focus-within:ring-2 focus-within:ring-ring',
                      checked && 'border-primary bg-primary/5',
                    )}
                  >
                    <input
                      type="radio"
                      name={`m-${q.id}`}
                      className="mt-0.5 size-4 accent-primary"
                      checked={checked}
                      onChange={() => {
                        setAnswers((m) => new Map(m).set(q.id, o.id))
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
            <div className="mt-4">
              <Button
                type="button"
                size="sm"
                variant={marks.has(q.id) ? 'default' : 'outline'}
                aria-pressed={marks.has(q.id)}
                onClick={() => toggle(q.id)}
              >
                {marks.has(q.id)
                  ? 'Marked for review (click to clear)'
                  : answers.has(q.id)
                    ? 'Mark for review'
                    : 'Mark for review without answering'}
              </Button>
              {!answers.has(q.id) && (
                <span className="ml-3 text-xs text-muted-foreground">
                  You can mark a question for review without answering it; its number turns red.
                </span>
              )}
            </div>
            <div className="mt-6 flex items-center justify-between">
              <Button variant="outline" disabled={index === 0} onClick={() => setIndex(index - 1)}>
                Previous
              </Button>
              {index < paper.length - 1 ? (
                <Button onClick={() => setIndex(index + 1)}>Next</Button>
              ) : (
                <Button disabled={submit.isPending || save.isPending} onClick={() => submit.mutate()}>
                  Submit mock test
                </Button>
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
              count={paper.length}
              current={index}
              markOf={(i) => {
                const id = paper[i]?.id ?? ''
                return questionMark(answers.has(id), marks.has(id))
              }}
              onSelect={setIndex}
            />
            <Button
              className="mt-4 w-full"
              variant="secondary"
              disabled={submit.isPending || save.isPending}
              onClick={() => submit.mutate()}
            >
              Submit mock test
            </Button>
          </CardContent>
        </Card>
      </div>
    </>
  )
}

function MockResult({ mockId }: { mockId: string }) {
  const review = useQuery({ queryKey: ['mock', 'review', mockId], queryFn: () => mockReview(mockId) })
  const tests = useQuery({ queryKey: ['mock', 'list'], queryFn: myMockTests })
  const nav = useNavigate()
  if (review.isError) return <ErrorState error={review.error} onRetry={() => review.refetch()} />
  if (review.isPending) return <Skeleton className="h-64" />
  const t = tests.data?.find((x) => x.id === mockId)
  const questions = new Map<string, typeof review.data>()
  for (const r of review.data) questions.set(r.question_id, [...(questions.get(r.question_id) ?? []), r])
  return (
    <>
      <PageHeader
        title="Mock test result"
        description="Practice only: this is not recorded as an assessment result."
        actions={
          <Button variant="outline" onClick={() => void nav('/participant/mock-tests')}>
            Back to mock tests
          </Button>
        }
      />
      <Card className="mb-6">
        <CardContent className="p-6">
          <p className="text-3xl font-semibold">
            {t?.raw_score ?? 0}{' '}
            <span className="text-lg font-normal text-muted-foreground">of {t?.total_marks ?? 0}</span>
          </p>
        </CardContent>
      </Card>
      <div className="grid gap-4">
        {[...questions.values()].map((opts) => {
          const first = opts[0]!
          const chosen = opts.find((o) => o.chosen)
          return (
            <Card key={first.question_id}>
              <CardContent className="grid gap-2 p-4 text-sm">
                <p>
                  <span className="mr-1 font-semibold">{first.question_position}.</span>
                  {first.prompt}
                </p>
                {opts.map((o, k) => (
                  <p
                    key={o.option_id}
                    className={cn(
                      'rounded-md border px-3 py-1.5',
                      o.is_correct && 'border-green-600 bg-green-50',
                      o.chosen && !o.is_correct && 'border-destructive bg-destructive/5',
                    )}
                  >
                    <span className="mr-2 font-medium">{String.fromCharCode(65 + k)}.</span>
                    {o.option_text}
                    {o.is_correct && ' ✓'}
                    {o.chosen && !o.is_correct && ' (your answer)'}
                  </p>
                ))}
                {!chosen && <p className="text-xs text-muted-foreground">Not answered.</p>}
                {first.explanation && <p className="text-xs text-muted-foreground">{first.explanation}</p>}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </>
  )
}
