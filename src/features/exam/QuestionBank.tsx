import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { toUserMessage } from '@/lib/utils'
import { CSV_TEMPLATE, parseCsv, toQuestions } from '@/features/exam/csv'
import { countQuestions, getAnswerKey, importExamQuestions } from '@/services/exam'

type A = { id: string; title: string }

export function QuestionBank({ assessments, canManage }: { assessments: A[]; canManage: boolean }) {
  const qc = useQueryClient()
  const [assessment, setAssessment] = useState('')
  const [text, setText] = useState('')
  const [showKey, setShowKey] = useState(false)
  const counts = useQuery({ queryKey: ['exam', 'counts'], queryFn: countQuestions })
  const key = useQuery({
    queryKey: ['exam', 'key', assessment],
    queryFn: () => getAnswerKey(assessment),
    enabled: showKey && !!assessment && canManage,
  })
  const parsed = text.trim() ? toQuestions(parseCsv(text)) : null
  const existing = counts.data?.get(assessment) ?? 0

  const doImport = useMutation({
    mutationFn: () => importExamQuestions(assessment, parsed!.questions),
    onSuccess: (n) => {
      toast.success(`${n} questions imported`)
      setText('')
      void qc.invalidateQueries({ queryKey: ['exam'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })

  const download = () => {
    const url = URL.createObjectURL(new Blob([CSV_TEMPLATE], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'stdp-exam-template.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const grouped = new Map<string, NonNullable<typeof key.data>>()
  for (const r of key.data ?? []) grouped.set(r.question_id, [...(grouped.get(r.question_id) ?? []), r])

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>Exam questions (multiple choice)</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <p className="text-sm text-muted-foreground">
          Upload a CSV with the columns{' '}
          <code>question, option_1 … option_6, correct, marks, explanation</code>. <code>correct</code> is the
          option number (or letter) and <code>marks</code> defaults to 1. Excel users: Save As → CSV.
          Questions cannot be replaced once anyone has started the exam. The answer key is never sent to
          participants before they submit.
        </p>
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <FormField label="Assessment">
            <NativeSelect
              value={assessment}
              onChange={(e) => {
                setAssessment(e.target.value)
                setShowKey(false)
              }}
            >
              <option value="">Choose…</option>
              {assessments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title} ({counts.data?.get(a.id) ?? 0} questions)
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <div className="flex items-end">
            <Button type="button" variant="outline" onClick={download}>
              <Download className="size-4" aria-hidden /> CSV template
            </Button>
          </div>
        </div>
        {canManage && assessment && (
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
                  <p className="font-medium">Fix these before importing:</p>
                  <ul className="list-disc pl-5">
                    {parsed.errors.slice(0, 12).map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                  {parsed.errors.length > 12 && <p>…and {parsed.errors.length - 12} more.</p>}
                </AlertDescription>
              </Alert>
            )}
            {parsed && parsed.errors.length === 0 && (
              <p className="text-sm">
                Ready: <strong>{parsed.questions.length}</strong> questions,{' '}
                <strong>{parsed.questions.reduce((s, q) => s + q.marks, 0)}</strong> marks in total.
                {existing > 0 && ' This replaces the existing questions.'}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={!parsed || parsed.errors.length > 0 || doImport.isPending}
                onClick={() => doImport.mutate()}
              >
                Import questions
              </Button>
              {existing > 0 && (
                <Button variant="outline" onClick={() => setShowKey((v) => !v)}>
                  {showKey ? 'Hide' : 'Show'} questions and answer key
                </Button>
              )}
            </div>
            {showKey && (
              <ol className="grid gap-3 text-sm">
                {[...grouped.values()].map((opts) => {
                  const first = opts[0]
                  if (!first) return null
                  return (
                    <li key={first.question_id} className="rounded-md border p-3">
                      <p className="font-medium">
                        {first.question_sequence}. {first.prompt}{' '}
                        <Badge variant="muted">{first.marks} marks</Badge>
                      </p>
                      <ul className="mt-1">
                        {opts.map((o) => (
                          <li
                            key={o.option_sequence}
                            className={o.is_correct ? 'font-medium text-success' : ''}
                          >
                            {String.fromCharCode(64 + o.option_sequence)}. {o.option_text}
                            {o.is_correct ? ' ✓' : ''}
                          </li>
                        ))}
                      </ul>
                    </li>
                  )
                })}
              </ol>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
