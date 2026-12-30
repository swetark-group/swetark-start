import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { LEVEL_LABEL, parseCsv, toQuestions, type QuestionLevel } from '@/features/exam/csv'
import { QuestionsCsv } from '@/features/course-builder/QuestionsCsv'
import { toUserMessage } from '@/lib/utils'
import {
  countBankQuestions,
  createChapter,
  getBankKey,
  bankLevelCounts,
  importChapterQuestions,
  listChapters,
  retireBankQuestion,
  retireChapter,
  setExamAttemptRules,
  setFinalExamSettings,
} from '@/services/exam'

type P = { id: string; name: string }
type A = {
  id: string
  title: string
  programme_id: string
  draw_count: number | null
  pass_mark: number
  duration_minutes: number | null
  max_attempts: number
  attempt_gap_days: number
}

/** Chapter question banks and drawn final exams (proposed design PD-08.4). */
export function ChapterBank({
  programmes,
  assessments,
  canManage,
  programmeId,
}: {
  programmes: P[]
  assessments: A[]
  canManage: boolean
  /** Set when shown inside one programme: the programme is then not asked for. */
  programmeId?: string
}) {
  const qc = useQueryClient()
  const [programme, setProgramme] = useState(programmeId ?? '')
  const [title, setTitle] = useState('')
  const [chapter, setChapter] = useState('')
  const [text, setText] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [fin, setFin] = useState<{ n: string; mins: string; pass: string } | null>(null)
  const [rules, setRules] = useState<{ max: string; gap: string } | null>(null)
  const chapters = useQuery({ queryKey: ['exam', 'chapters'], queryFn: listChapters })
  const counts = useQuery({ queryKey: ['exam', 'bank-counts'], queryFn: countBankQuestions })
  const key = useQuery({
    queryKey: ['exam', 'bank-key', chapter],
    queryFn: () => getBankKey(chapter),
    enabled: showKey && !!chapter && canManage,
  })
  const mine = (chapters.data ?? []).filter((c) => c.programme_id === programme)
  const totalInBank = mine.reduce((s, c) => s + (counts.data?.get(c.id) ?? 0), 0)
  const parsed = text.trim() ? toQuestions(parseCsv(text)) : null
  const levels = useQuery({
    queryKey: ['exam', 'bank-levels', programme],
    queryFn: () => bankLevelCounts(programme),
    enabled: !!programme && canManage,
  })
  const levelTotal = { basic: 0, intermediate: 0, hard: 0 }
  for (const r of levels.data ?? [])
    if (r.level in levelTotal) levelTotal[r.level as keyof typeof levelTotal] += r.n
  const refresh = () => qc.invalidateQueries({ queryKey: ['exam'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))

  const add = useMutation({
    mutationFn: () => createChapter(programme, title),
    onSuccess: () => {
      setTitle('')
      void refresh()
    },
    onError: fail,
  })
  const doImport = useMutation({
    mutationFn: () => importChapterQuestions(chapter, parsed!.questions),
    onSuccess: (r) => {
      toast.success(
        `${r.added} added${r.updated ? `, ${r.updated} already there (level updated)` : ''}${r.skipped ? `, ${r.skipped} already there (unchanged)` : ''}`,
      )
      setText('')
      void refresh()
    },
    onError: fail,
  })
  const saveFinal = useMutation({
    mutationFn: (v: { n: number; mins: number | null; pass: number }) =>
      setFinalExamSettings({
        programmeId: programme,
        drawCount: v.n,
        durationMinutes: v.mins,
        passPercent: v.pass,
      }),
    onSuccess: () => {
      toast.success('Final exam settings saved')
      setFin(null)
      void qc.invalidateQueries({ queryKey: ['assessment'] })
      void qc.invalidateQueries({ queryKey: ['learning'] })
    },
    onError: fail,
  })
  const saveRules = useMutation({
    mutationFn: (v: { max: number; gap: number }) =>
      setExamAttemptRules({ programmeId: programme, maxAttempts: v.max, gapDays: v.gap }),
    onSuccess: () => {
      toast.success('Attempt rules saved')
      setRules(null)
      void qc.invalidateQueries({ queryKey: ['assessment'] })
      void qc.invalidateQueries({ queryKey: ['exam'] })
    },
    onError: fail,
  })
  const finalExam = assessments.find((a) => a.programme_id === programme && a.draw_count !== null)

  const grouped = new Map<string, NonNullable<typeof key.data>>()
  for (const r of key.data ?? []) grouped.set(r.question_id, [...(grouped.get(r.question_id) ?? []), r])

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>Chapter question banks and drawn final exams</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <p className="text-sm text-muted-foreground">
          Upload questions chapter by chapter; uploads are added to the chapter (a question that is already
          there is skipped). A final exam with a draw size takes that many random questions from all chapters
          of its programme, spread evenly, so every participant gets a different paper. The number of attempts
          and the gap between them are set below (3 attempts, 2 days apart unless changed). Exams are open
          book. Upload Excel (.xlsx), CSV, Word or PDF; every question has a level (Basic, Intermediate or
          Hard).
        </p>
        {!programmeId && (
          <FormField label="Programme">
            <NativeSelect
              value={programme}
              onChange={(e) => {
                setProgramme(e.target.value)
                setChapter('')
                setShowKey(false)
              }}
            >
              <option value="">Choose…</option>
              {programmes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </NativeSelect>
          </FormField>
        )}
        {programme && (
          <>
            <p className="text-sm">
              {mine.length} chapter{mine.length === 1 ? '' : 's'}, <strong>{totalInBank}</strong> questions in
              the bank.
            </p>
            {canManage && levels.data && totalInBank > 0 && (
              <p className="text-sm text-muted-foreground">
                Basic <strong>{levelTotal.basic}</strong> · Intermediate{' '}
                <strong>{levelTotal.intermediate}</strong> · Hard <strong>{levelTotal.hard}</strong>. Mock
                tests can use {levelTotal.basic + levelTotal.intermediate} (chapter mocks: Basic and
                Intermediate only). The final exam uses only Hard (60%) and Intermediate (40%), never Basic;
                if one of the two runs short the other fills the gap.
              </p>
            )}
            {canManage &&
              levels.data &&
              finalExam?.draw_count != null &&
              levelTotal.hard + levelTotal.intermediate < finalExam.draw_count && (
                <p className="text-sm font-medium text-destructive" role="alert">
                  The final exam needs {finalExam.draw_count} questions but the bank has only{' '}
                  {levelTotal.hard + levelTotal.intermediate} Hard and Intermediate ones. Students cannot
                  start the final exam until more Hard or Intermediate questions are added (or the exam size
                  is lowered). Basic questions are never used in the final exam.
                </p>
              )}
            {canManage && (
              <form
                className="flex items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  add.mutate()
                }}
              >
                <FormField label="New chapter name">
                  <Input value={title} onChange={(e) => setTitle(e.target.value)} />
                </FormField>
                <Button type="submit" disabled={!title.trim() || add.isPending}>
                  Add chapter
                </Button>
              </form>
            )}
            <FormField label="Chapter">
              <NativeSelect
                value={chapter}
                onChange={(e) => {
                  setChapter(e.target.value)
                  setShowKey(false)
                }}
              >
                <option value="">Choose…</option>
                {mine.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({counts.data?.get(c.id) ?? 0} questions)
                  </option>
                ))}
              </NativeSelect>
            </FormField>
          </>
        )}
        {canManage && chapter && (
          <>
            <QuestionsCsv text={text} onText={setText} />
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={!parsed || parsed.errors.length > 0 || doImport.isPending}
                onClick={() => doImport.mutate()}
              >
                Add questions to chapter
              </Button>
              <Button variant="outline" onClick={() => setShowKey((v) => !v)}>
                {showKey ? 'Hide' : 'Show'} questions and answer key
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  if (window.confirm('Retire this chapter? Its questions stop being drawn.')) {
                    retireChapter(chapter).then(() => {
                      setChapter('')
                      void refresh()
                    }, fail)
                  }
                }}
              >
                Retire chapter
              </Button>
            </div>
            {showKey && (
              <ol className="grid gap-3 text-sm">
                {[...grouped.values()].map((rows) => {
                  const first = rows[0]!
                  return (
                    <li key={first.question_id}>
                      <span className="mr-1 font-semibold">{first.question_sequence}.</span>
                      <span className="mr-2 rounded border px-1.5 py-0.5 text-xs font-medium">
                        {LEVEL_LABEL[first.level as QuestionLevel] ?? first.level}
                      </span>
                      {first.prompt}
                      <ul className="ml-5 list-disc">
                        {rows.map((o) => (
                          <li
                            key={o.option_sequence}
                            className={o.is_correct ? 'font-medium text-green-700' : ''}
                          >
                            {o.option_text}
                          </li>
                        ))}
                      </ul>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => retireBankQuestion(first.question_id).then(refresh, fail)}
                      >
                        Retire question
                      </Button>
                    </li>
                  )
                })}
              </ol>
            )}
          </>
        )}
        {canManage && programme && (
          <div className="grid gap-3 border-t pt-4">
            <h3 className="text-sm font-medium">Final exam (created automatically)</h3>
            {!finalExam ? (
              <p className="text-sm text-muted-foreground">
                The final exam appears by itself as soon as you upload the first questions to a chapter of
                this programme.
              </p>
            ) : (
              <>
                <p className="text-sm">
                  {finalExam.title}: {finalExam.draw_count} random questions per attempt, pass mark{' '}
                  {finalExam.pass_mark}%,{' '}
                  {finalExam.duration_minutes ? `${finalExam.duration_minutes} minutes` : 'no time limit'}.{' '}
                  {totalInBank >= (finalExam.draw_count ?? 0) ? (
                    <span className="text-green-700">
                      The bank is large enough, so participants can take it.
                    </span>
                  ) : (
                    <span className="text-destructive">
                      Participants cannot see it yet: the bank has {totalInBank} of the {finalExam.draw_count}{' '}
                      questions needed.
                    </span>
                  )}
                </p>
                <div className="flex flex-wrap items-end gap-3">
                  <FormField label="Questions per exam">
                    <Input
                      className="w-28"
                      type="number"
                      min={1}
                      max={500}
                      value={fin?.n ?? String(finalExam.draw_count ?? 100)}
                      onChange={(e) =>
                        setFin({
                          n: e.target.value,
                          mins: fin?.mins ?? String(finalExam.duration_minutes ?? ''),
                          pass: fin?.pass ?? String(finalExam.pass_mark),
                        })
                      }
                    />
                  </FormField>
                  <FormField label="Time limit (minutes, empty = none)">
                    <Input
                      className="w-28"
                      type="number"
                      min={1}
                      max={600}
                      value={fin?.mins ?? String(finalExam.duration_minutes ?? '')}
                      onChange={(e) =>
                        setFin({
                          n: fin?.n ?? String(finalExam.draw_count ?? 100),
                          mins: e.target.value,
                          pass: fin?.pass ?? String(finalExam.pass_mark),
                        })
                      }
                    />
                  </FormField>
                  <FormField label="Pass mark (%)">
                    <Input
                      className="w-28"
                      type="number"
                      min={0}
                      max={100}
                      value={fin?.pass ?? String(finalExam.pass_mark)}
                      onChange={(e) =>
                        setFin({
                          n: fin?.n ?? String(finalExam.draw_count ?? 100),
                          mins: fin?.mins ?? String(finalExam.duration_minutes ?? ''),
                          pass: e.target.value,
                        })
                      }
                    />
                  </FormField>
                  <Button
                    disabled={!fin || saveFinal.isPending}
                    onClick={() =>
                      fin &&
                      saveFinal.mutate({
                        n: Number(fin.n),
                        mins: fin.mins === '' ? null : Number(fin.mins),
                        pass: Number(fin.pass),
                      })
                    }
                  >
                    Save
                  </Button>
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  <FormField label="Attempts allowed per person">
                    <Input
                      className="w-28"
                      type="number"
                      min={1}
                      max={20}
                      value={rules?.max ?? String(finalExam.max_attempts)}
                      onChange={(e) =>
                        setRules({
                          max: e.target.value,
                          gap: rules?.gap ?? String(finalExam.attempt_gap_days),
                        })
                      }
                    />
                  </FormField>
                  <FormField label="Days between attempts">
                    <Input
                      className="w-28"
                      type="number"
                      min={0}
                      max={365}
                      value={rules?.gap ?? String(finalExam.attempt_gap_days)}
                      onChange={(e) =>
                        setRules({
                          max: rules?.max ?? String(finalExam.max_attempts),
                          gap: e.target.value,
                        })
                      }
                    />
                  </FormField>
                  <Button
                    disabled={!rules || saveRules.isPending}
                    onClick={() =>
                      rules && saveRules.mutate({ max: Number(rules.max), gap: Number(rules.gap) })
                    }
                  >
                    Save attempt rules
                  </Button>
                </div>
              </>
            )}
            <p className="text-xs text-muted-foreground">
              A repeat attempt gets a new paper: questions the participant has already seen are left out as
              far as the bank allows, and the order is reshuffled.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
