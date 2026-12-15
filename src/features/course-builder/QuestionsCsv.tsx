import { useState } from 'react'
import { Download } from 'lucide-react'
import { FormField } from '@/components/common/FormField'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { QUESTION_FILE_ACCEPT, readQuestionsFile } from '@/features/course-builder/read-questions-file'
import { downloadCsvTemplate, parseQuestionText } from '@/features/course-builder/question-text'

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
        <Button type="button" variant="outline" size="sm" onClick={downloadCsvTemplate}>
          <Download className="size-4" aria-hidden /> CSV template
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Excel (.xlsx) and CSV use the template columns. Word (.docx), text-based PDF and .txt use numbered
        questions, options A–D and an "Answer: B" line. Scanned PDFs cannot be read.
      </p>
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
        <p className="text-sm">
          Ready: <strong>{parsed.questions.length}</strong> questions.
        </p>
      )}
    </div>
  )
}
