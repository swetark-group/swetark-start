import { useState } from 'react'
import { Download } from 'lucide-react'
import { FormField } from '@/components/common/FormField'
import { TEXT_TEMPLATE } from '@/features/exam/free-text'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import {
  EXCEL_TEMPLATE_URL,
  QUESTION_FILE_ACCEPT,
  readQuestionsFile,
} from '@/features/course-builder/read-questions-file'
import {
  downloadCsvTemplate,
  downloadTextTemplate,
  parseQuestionText,
} from '@/features/course-builder/question-text'

/** " (3 Basic, 5 Intermediate, 2 Hard)" for the questions that carry a level; empty when none do. */
function levelSummary(questions: { level?: 'basic' | 'intermediate' | 'hard' }[]): string {
  const n = { basic: 0, intermediate: 0, hard: 0 }
  for (const q of questions) n[q.level ?? 'intermediate']++
  return ` (${n.basic} Basic, ${n.intermediate} Intermediate, ${n.hard} Hard)`
}

/**
 * Questions for one chapter: upload a CSV, Excel, Word, text or PDF file, or paste CSV text.
 * Whatever is uploaded is turned into the same editable text, with a live check, before anything is saved.
 */
export function QuestionsCsv({
  text,
  onText,
  label = 'MCQ file (CSV, Excel, Word, PDF or text)',
}: {
  text: string
  onText: (t: string) => void
  label?: string
}) {
  const parsed = parseQuestionText(text)
  const [busy, setBusy] = useState(false)
  const [notes, setNotes] = useState<string[]>([])
  const [failure, setFailure] = useState('')

  async function load(file: File) {
    setBusy(true)
    setFailure('')
    setNotes([])
    try {
      const r = await readQuestionsFile(file)
      setNotes(r.notes)
      onText(r.text)
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'That file could not be read.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-end gap-3">
        <FormField label={label}>
          <input
            type="file"
            accept={QUESTION_FILE_ACCEPT}
            className="text-sm"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void load(f)
              e.target.value = ''
            }}
          />
        </FormField>
        <Button type="button" variant="outline" size="sm" asChild>
          <a href={EXCEL_TEMPLATE_URL} download="stdp-mcq-template.xlsx">
            <Download className="size-4" aria-hidden /> Excel template (.xlsx)
          </a>
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={downloadCsvTemplate}>
          <Download className="size-4" aria-hidden /> CSV template
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={downloadTextTemplate}>
          <Download className="size-4" aria-hidden /> Word / PDF template
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Excel (.xlsx) and CSV use the template columns, including <strong>level</strong>: Basic, Intermediate
        or Hard. Chapter mock tests use only Basic and Intermediate questions, the full mock also takes 10%
        Hard; the final exam uses only Hard (60%) and Intermediate (40%). A question with no level counts as
        Intermediate. Word (.docx), text-based PDF and .txt use numbered questions, options A–D and an
        "Answer: B" line. Scanned PDFs cannot be read.
      </p>
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer font-medium text-foreground">
          How a Word or PDF question file must look
        </summary>
        <pre className="mt-2 overflow-x-auto rounded-md border bg-muted/40 p-3 whitespace-pre-wrap">
          {TEXT_TEMPLATE}
        </pre>
        <ul className="mt-2 list-disc pl-5">
          <li>Number each question (1. or Q1. or 1)), then give the options A., B., C., D. in order.</li>
          <li>Put the correct option on its own line: Answer: B. "Explanation:" is optional.</li>
          <li>Or leave out the Answer lines and add an "Answer key" list at the end (1-B, 2-A, …).</li>
          <li>
            Download the template, fill it in a text editor or Word, save as .docx or Save as PDF, and upload
            it. The app reads the text of the file; a scanned photo of a paper cannot be read.
          </li>
        </ul>
      </details>
      {busy && (
        <p className="text-sm" role="status">
          Reading the file…
        </p>
      )}
      {failure && (
        <Alert variant="destructive">
          <AlertDescription>{failure}</AlertDescription>
        </Alert>
      )}
      {notes.length > 0 && (
        <ul className="list-disc pl-5 text-sm" role="status">
          {notes.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
      <FormField label="…or paste / edit the questions here (CSV text)">
        <Textarea rows={3} value={text} onChange={(e) => onText(e.target.value)} />
      </FormField>
      {parsed && parsed.errors.length > 0 && (
        <Alert variant="destructive">
          <AlertDescription>
            <ul className="list-disc pl-5">
              {parsed.errors.slice(0, 8).map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
      {parsed && parsed.errors.length === 0 && (
        <div className="grid gap-1 text-sm">
          <p>
            Ready: <strong>{parsed.questions.length}</strong> questions
            {levelSummary(parsed.questions)}.
          </p>
          {parsed.warnings.map((m) => (
            <p key={m} className="text-muted-foreground">
              {m}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}
