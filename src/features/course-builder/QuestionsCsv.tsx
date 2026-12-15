import { Download } from 'lucide-react'
import { FormField } from '@/components/common/FormField'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { downloadCsvTemplate, parseQuestionText } from '@/features/course-builder/question-text'

/** Questions for one chapter: upload a CSV file or paste CSV text, with a live check. */
export function QuestionsCsv({
  text,
  onText,
  label = 'MCQ file (CSV)',
}: {
  text: string
  onText: (t: string) => void
  label?: string
}) {
  const parsed = parseQuestionText(text)
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-end gap-3">
        <FormField label={label}>
          <input
            type="file"
            accept=".csv,text/csv,text/plain"
            className="text-sm"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void f.text().then(onText)
            }}
          />
        </FormField>
        <Button type="button" variant="outline" size="sm" onClick={downloadCsvTemplate}>
          <Download className="size-4" aria-hidden /> CSV template
        </Button>
      </div>
      <FormField label="…or paste CSV text">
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
