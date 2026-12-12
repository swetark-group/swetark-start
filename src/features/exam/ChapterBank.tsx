import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { parseCsv, toQuestions } from '@/features/exam/csv'
import { toUserMessage } from '@/lib/utils'
import {
  countBankQuestions,
  createChapter,
  getBankKey,
  importChapterQuestions,
  listChapters,
  retireBankQuestion,
  retireChapter,
  setDrawCount,
} from '@/services/exam'

type P = { id: string; name: string }
type A = { id: string; title: string; programme_id: string; draw_count: number | null }

/** Chapter question banks and drawn final exams (proposed design PD-08.4). */
export function ChapterBank({
  programmes,
  assessments,
  canManage,
}: {
  programmes: P[]
  assessments: A[]
  canManage: boolean
}) {
  const qc = useQueryClient()
  const [programme, setProgramme] = useState('')
  const [title, setTitle] = useState('')
  const [chapter, setChapter] = useState('')
  const [text, setText] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [draw, setDraw] = useState<Record<string, string>>({})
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
      toast.success(`${r.added} added${r.skipped ? `, ${r.skipped} already in the chapter (skipped)` : ''}`)
      setText('')
      void refresh()
    },
    onError: fail,
  })
  const saveDraw = useMutation({
    mutationFn: (v: { id: string; n: number | null }) => setDrawCount(v.id, v.n),
    onSuccess: () => {
      toast.success('Saved')
      void qc.invalidateQueries({ queryKey: ['assessment'] })
    },
    onError: fail,
  })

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
          of its programme, spread evenly, so every participant gets a different paper. Attempts are unlimited
          until passed and the best score counts. Exams are open book. Use the same CSV format as above.
        </p>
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
        {programme && (
          <>
            <p className="text-sm">
              {mine.length} chapter{mine.length === 1 ? '' : 's'}, <strong>{totalInBank}</strong> questions in
              the bank.
            </p>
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
            <FormField label="CSV file">
              <input
                type="file"
                accept=".csv,text/csv,text/plain"
                className="text-sm"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void f.text().then(setText)
                }}
              />
            </FormField>
            <FormField label="…or paste CSV text">
              <Textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} />
            </FormField>
            {parsed && parsed.errors.length > 0 && (
              <Alert variant="destructive">
                <AlertDescription>
                  <ul className="list-disc pl-5">
                    {parsed.errors.slice(0, 12).map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            )}
            {parsed && parsed.errors.length === 0 && (
              <p className="text-sm">
                Ready to add <strong>{parsed.questions.length}</strong> questions to this chapter.
              </p>
            )}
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
          <div className="grid gap-2 border-t pt-4">
            <h3 className="text-sm font-medium">Draw size for this programme's exams</h3>
            {assessments
              .filter((a) => a.programme_id === programme)
              .map((a) => (
                <div key={a.id} className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="min-w-48">{a.title}</span>
                  <Input
                    aria-label={`Draw size for ${a.title}`}
                    className="w-24"
                    type="number"
                    min={1}
                    max={500}
                    placeholder="fixed"
                    value={draw[a.id] ?? (a.draw_count ? String(a.draw_count) : '')}
                    onChange={(e) => setDraw({ ...draw, [a.id]: e.target.value })}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      saveDraw.mutate({ id: a.id, n: (draw[a.id] ?? '') === '' ? null : Number(draw[a.id]) })
                    }
                  >
                    Save
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    {a.draw_count ? `Drawn: ${a.draw_count} questions each` : 'Fixed paper'}
                  </span>
                </div>
              ))}
            <p className="text-xs text-muted-foreground">
              Leave empty for a fixed paper. A draw size needs at least that many questions across the
              chapters.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
