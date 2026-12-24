import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Check, SkipForward } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { ProfileProgressBar } from '@/features/applicant-discovery/ProfileProgressBar'
import {
  SECTION_STATUS_LABEL,
  firstUnansweredIndex,
  flattenQuestions,
  isAnswered,
  percentLabel,
  selectedOther,
  toggleSelection,
} from '@/features/applicant-discovery/logic'
import {
  INTRODUCTION,
  MODULE_NAME,
  MODULE_SUBTITLE,
  PROGRAMME_TAGLINE,
  REMINDER_COMPLETE,
  REMINDER_INCOMPLETE,
} from '@/features/applicant-discovery/text'
import type { AdProgress, AdQuestion, MyQuestionnaire } from '@/features/applicant-discovery/types'
import { formatDateTime, toUserMessage } from '@/lib/utils'
import { clearAnswer, getMyQuestionnaire, saveAnswer, skipQuestion } from '@/services/applicant-discovery'

const KEY = ['know-yourself', 'questionnaire']

function withAnswer(
  data: MyQuestionnaire,
  questionId: string,
  answer: AdQuestion['answer'],
  progress: AdProgress,
): MyQuestionnaire {
  if (!data.version) return data
  return {
    ...data,
    progress,
    version: {
      ...data.version,
      sections: data.version.sections.map((s) => ({
        ...s,
        questions: s.questions.map((q) => (q.id === questionId ? { ...q, answer } : q)),
      })),
    },
  }
}

/**
 * Know Yourself (START.AD): eight short sections of tap-to-answer questions. It is never compulsory, every tap is
 * saved at once, and the person can skip, leave and come back to carry on where they stopped.
 */
export function KnowYourselfPage() {
  const qc = useQueryClient()
  const [index, setIndex] = useState<number | null>(null)
  const [pending, setPending] = useState<Record<string, string[]>>({})
  const [otherDraft, setOtherDraft] = useState<Record<string, string>>({})
  const query = useQuery({ queryKey: KEY, queryFn: getMyQuestionnaire })

  const finish = (qid: string, answer: AdQuestion['answer'], progress: AdProgress) => {
    qc.setQueryData<MyQuestionnaire>(KEY, (d) => (d ? withAnswer(d, qid, answer, progress) : d))
    void qc.invalidateQueries({ queryKey: ['know-yourself', 'progress'] })
  }
  const save = useMutation({
    mutationFn: (v: { q: AdQuestion; ids: string[]; other: string | null }) =>
      v.ids.length === 0 ? clearAnswer(v.q.id) : saveAnswer(v.q.id, v.ids, v.other),
    onSuccess: (progress, v) => {
      const answer: AdQuestion['answer'] =
        v.ids.length === 0
          ? {
              status: 'cleared',
              option_ids: [],
              other_text: null,
              last_modified_at: new Date().toISOString(),
            }
          : {
              status: 'answered',
              option_ids: v.ids,
              other_text: v.other,
              last_modified_at: new Date().toISOString(),
            }
      finish(v.q.id, answer, progress)
      setPending((p) => Object.fromEntries(Object.entries(p).filter(([k]) => k !== v.q.id)))
    },
    onError: (e, v) => {
      setPending((p) => Object.fromEntries(Object.entries(p).filter(([k]) => k !== v.q.id)))
      toast.error(toUserMessage(e))
    },
  })
  const skip = useMutation({
    mutationFn: (q: AdQuestion) => skipQuestion(q.id),
    onSuccess: (progress, q) => {
      finish(
        q.id,
        q.answer?.status === 'answered'
          ? q.answer
          : {
              status: 'skipped',
              option_ids: [],
              other_text: null,
              last_modified_at: new Date().toISOString(),
            },
        progress,
      )
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })

  if (query.isPending) return <Skeleton className="h-64 w-full" />
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />
  const data = query.data
  if (!data.published || !data.version || !data.progress) {
    return (
      <>
        <PageHeader title={MODULE_NAME} description={MODULE_SUBTITLE} />
        <p className="text-sm text-muted-foreground">
          The questionnaire is not available yet. Please come back soon.
        </p>
      </>
    )
  }
  const version = data.version
  const progress = data.progress
  const flat = flattenQuestions(version.sections)
  const complete = progress.percent >= 100

  const selectedFor = (q: AdQuestion) => pending[q.id] ?? q.answer?.option_ids ?? []
  const otherFor = (q: AdQuestion) => otherDraft[q.id] ?? q.answer?.other_text ?? ''
  const choose = (q: AdQuestion, optionId: string) => {
    const next = toggleSelection(q, selectedFor(q), optionId)
    setPending((p) => ({ ...p, [q.id]: next }))
    const other = selectedOther(q, next) ? otherFor(q).trim() || null : null
    save.mutate({ q, ids: next, other })
  }
  const saveOther = (q: AdQuestion) => {
    const ids = selectedFor(q)
    if (!selectedOther(q, ids)) return
    const text = otherFor(q).trim() || null
    if (text === (q.answer?.other_text ?? null)) return
    save.mutate({ q, ids, other: text })
  }
  const open = (i: number) => setIndex(Math.max(0, Math.min(flat.length - 1, i)))
  const exit = () => {
    setIndex(null)
    toast.success('Your answers are saved. You can carry on any time.')
  }

  if (index !== null && flat[index]) {
    const { section, question: q } = flat[index]
    const selected = selectedFor(q)
    const other = selectedOther(q, selected)
    const name = `q-${q.id}`
    return (
      <>
        <PageHeader
          title={MODULE_NAME}
          description={`${section.title} · question ${index + 1} of ${flat.length}`}
        />
        <Card>
          <CardHeader>
            <p className="text-xs text-muted-foreground" aria-live="polite">
              Profile completion {percentLabel(progress)}
            </p>
            <ProfileProgressBar percent={progress.percent} label="Know Yourself profile completion" />
            <CardTitle className="pt-2 text-lg">{q.prompt}</CardTitle>
            <p className="text-sm text-muted-foreground">
              {q.selection === 'single' ? 'Choose one answer.' : 'Choose all that apply.'}
            </p>
          </CardHeader>
          <CardContent className="grid gap-4">
            <fieldset className="grid gap-2" aria-label={q.prompt}>
              {q.options.map((o) => {
                const checked = selected.includes(o.id)
                return (
                  <label
                    key={o.id}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm has-[:checked]:border-primary has-[:checked]:bg-secondary has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50"
                  >
                    <input
                      type={q.selection === 'single' ? 'radio' : 'checkbox'}
                      name={name}
                      className="size-4 accent-[var(--color-primary)]"
                      checked={checked}
                      onChange={() => choose(q, o.id)}
                      onClick={() => {
                        // a selected radio cannot be un-chosen by the browser; allow tapping it again to clear
                        if (q.selection === 'single' && checked) choose(q, o.id)
                      }}
                    />
                    <span>{o.label}</span>
                  </label>
                )
              })}
            </fieldset>
            {other && (
              <div className="grid gap-1">
                <label htmlFor={`other-${q.id}`} className="text-sm font-medium">
                  Tell us more (optional)
                </label>
                <Input
                  id={`other-${q.id}`}
                  maxLength={200}
                  value={otherFor(q)}
                  onChange={(e) => setOtherDraft((d) => ({ ...d, [q.id]: e.target.value }))}
                  onBlur={() => saveOther(q)}
                  placeholder="A few words"
                />
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                disabled={index === 0}
                onClick={() => {
                  saveOther(q)
                  open(index - 1)
                }}
              >
                <ArrowLeft aria-hidden /> Previous
              </Button>
              <Button
                variant="outline"
                disabled={index >= flat.length - 1}
                onClick={() => {
                  saveOther(q)
                  open(index + 1)
                }}
              >
                Next <ArrowRight aria-hidden />
              </Button>
              <Button
                variant="ghost"
                disabled={skip.isPending}
                onClick={() => {
                  if (!isAnswered(q)) skip.mutate(q)
                  // on the last question there is nothing further to open, so skipping returns to the module page
                  if (index >= flat.length - 1) exit()
                  else open(index + 1)
                }}
              >
                <SkipForward aria-hidden /> Skip
              </Button>
              <Button
                className="ml-auto"
                onClick={() => {
                  saveOther(q)
                  exit()
                }}
              >
                <Check aria-hidden /> Save and Exit
              </Button>
            </div>
            {q.answer?.last_modified_at && isAnswered(q) && (
              <p className="text-xs text-muted-foreground">
                Last changed {formatDateTime(q.answer.last_modified_at)}
              </p>
            )}
          </CardContent>
        </Card>
      </>
    )
  }

  return (
    <>
      <PageHeader title={MODULE_NAME} description={`${MODULE_SUBTITLE}. ${PROGRAMME_TAGLINE}`} />
      <Card className="mb-6">
        <CardContent className="grid gap-3 pt-6 text-sm">
          {INTRODUCTION.map((p, i) => (
            <p key={i} className={i === INTRODUCTION.length - 1 ? 'font-medium' : undefined}>
              {p}
            </p>
          ))}
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Your profile</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm text-muted-foreground">Profile completion</span>
            <strong className="text-2xl tabular-nums">{percentLabel(progress)}</strong>
          </div>
          <ProfileProgressBar percent={progress.percent} label="Know Yourself profile completion" />
          <p className="text-sm text-muted-foreground">
            {progress.answered} answered · {progress.remaining} remaining · {progress.total} questions in all
            {progress.last_modified_at ? ` · last updated ${formatDateTime(progress.last_modified_at)}` : ''}
          </p>
          <p className="text-sm">{complete ? REMINDER_COMPLETE : REMINDER_INCOMPLETE}</p>
          <div>
            <Button onClick={() => open(firstUnansweredIndex(version.sections))}>
              {complete
                ? 'Review my profile'
                : progress.answered > 0
                  ? 'Continue My Profile'
                  : 'Start My Profile'}{' '}
              <ArrowRight aria-hidden />
            </Button>
          </div>
        </CardContent>
      </Card>

      <h2 className="mb-3 text-base font-semibold">Sections</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {version.sections.map((s) => {
          const sp = progress.sections.find((x) => x.code === s.code)
          const firstOfSection = flat.findIndex((x) => x.section.id === s.id && !isAnswered(x.question))
          const start = firstOfSection === -1 ? flat.findIndex((x) => x.section.id === s.id) : firstOfSection
          return (
            <li key={s.id}>
              <Card>
                <CardContent className="flex items-center justify-between gap-3 pt-6">
                  <div>
                    <p className="font-medium">{s.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {sp?.answered ?? 0} of {sp?.total ?? s.questions.length} answered
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={sp?.status === 'complete' ? 'success' : 'muted'}>
                      {SECTION_STATUS_LABEL[sp?.status ?? 'not_started']}
                    </Badge>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => open(start)}
                      aria-label={`Open ${s.title}`}
                    >
                      Open
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </li>
          )
        })}
      </ul>
      <p className="mt-6 text-xs text-muted-foreground">
        Everything you share here is your own description of yourself. It is not an examination and nothing
        else in START waits for it.
      </p>
    </>
  )
}
