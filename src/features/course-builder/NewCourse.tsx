import { useState } from 'react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { choicePercent, feeProblem, useFeeOrganisation, useFeeTaxRates } from '@/features/course-builder/fee'
import { FeeFields } from '@/features/course-builder/FeeFields'
import { QuestionsCsv } from '@/features/course-builder/QuestionsCsv'
import { parseQuestionText } from '@/features/course-builder/question-text'
import { toUserMessage } from '@/lib/utils'
import { feeTotalPaise, formatRupees } from '@/upi-payment/money'
import { setFee } from '@/services/commercial'
import {
  checkMaterialFile,
  createChapter,
  importChapterQuestions,
  setFinalExamSettings,
  uploadChapterMaterial,
} from '@/services/exam'
import { addCourse, createProgramme, updateProgramme } from '@/services/learning'

type Row = { title: string; file: File | null; csv: string }
const blank = (): Row => ({ title: '', file: null, csv: '' })

/** Create a programme (course) with all its chapters, chapter PDFs and MCQs in one window (proposed design PD-08.5). */
export function NewCourse({ onCreated }: { onCreated: (programmeId: string) => void }) {
  const [form, setForm] = useState({
    code: '',
    name: '',
    description: '',
    hours: '',
    publish: true,
    freeForStudents: false,
    freeForPartners: false,
    fee: '',
    taxChoice: '',
  })
  const feeOrg = useFeeOrganisation()
  const { rates } = useFeeTaxRates(feeOrg)
  const feePercent = choicePercent(form.taxChoice, rates)
  const [feeSaved, setFeeSaved] = useState(false)
  const [hasChapters, setHasChapters] = useState(true)
  const [count, setCount] = useState('1')
  const [rows, setRows] = useState<Row[]>([blank()])
  const [exam, setExam] = useState({ draw: '100', mins: '', pass: '50' })
  const [log, setLog] = useState<{ text: string; ok: boolean }[]>([])
  const [busy, setBusy] = useState(false)
  const [createdId, setCreatedId] = useState<string | null>(null)

  const resize = (value: string) => {
    setCount(value)
    const n = Math.min(60, Math.max(1, Math.floor(Number(value)) || 1))
    setRows((prev) =>
      n >= prev.length ? [...prev, ...Array.from({ length: n - prev.length }, blank)] : prev.slice(0, n),
    )
  }
  const setRow = (i: number, patch: Partial<Row>) =>
    setRows((prev) => prev.map((r, k) => (k === i ? { ...r, ...patch } : r)))

  // Without chapters the course keeps one PDF and one set of MCQs, stored under a single chapter named like the course.
  const used: Row[] = hasChapters ? rows : [{ ...(rows[0] ?? blank()), title: form.name.trim() }]
  const problems = (): string[] => {
    const out: string[] = []
    if (!form.code.trim()) out.push('Enter a programme code.')
    if (!form.name.trim()) out.push('Enter the course name.')
    const fp = feeOrg ? feeProblem(form.fee, feePercent) : null
    if (fp) out.push(fp)
    const titles = used.map((r) => r.title.trim().toLowerCase())
    used.forEach((r, i) => {
      const who = hasChapters ? `Chapter ${i + 1}` : 'The course'
      if (hasChapters) {
        if (!r.title.trim()) out.push(`${who} needs a name.`)
        else if (titles.indexOf(r.title.trim().toLowerCase()) !== i)
          out.push(`${who} repeats a chapter name.`)
      }
      if (r.file) {
        const m = checkMaterialFile(r.file)
        if (m) out.push(`${who}: ${m}`)
      }
      const parsed = parseQuestionText(r.csv)
      if (parsed && parsed.errors.length > 0) out.push(`${who}: fix the MCQ file first.`)
    })
    if (
      exam.draw &&
      (!Number.isInteger(Number(exam.draw)) || Number(exam.draw) < 1 || Number(exam.draw) > 500)
    )
      out.push('Final exam questions must be a whole number from 1 to 500.')
    return out
  }
  const issues = problems()

  const save = async () => {
    setBusy(true)
    setLog([])
    const say = (text: string, ok = true) => setLog((l) => [...l, { text, ok }])
    let programmeId: string | null = createdId
    try {
      if (!programmeId) {
        programmeId = await createProgramme({
          code: form.code,
          name: form.name,
          description: form.description,
          freeForStudents: form.freeForStudents,
          freeForPartners: form.freeForPartners,
        })
        setCreatedId(programmeId)
        say('Programme created')
        await addCourse(programmeId, {
          title: form.name.trim(),
          sequence: 1,
          hours: form.hours ? Number(form.hours) : undefined,
          is_practical: false,
        })
        say('Course added')
      }
      if (feeOrg && form.fee.trim() !== '' && !feeSaved) {
        await setFee({
          org: feeOrg,
          programme: programmeId,
          currency: 'INR',
          amount: Number(form.fee),
          taxRateId: form.taxChoice || null,
        })
        setFeeSaved(true)
        const total = feeTotalPaise(form.fee, feePercent) ?? 0
        say(total === 0 ? 'Fee saved: free' : `Fee saved: total ${formatRupees(total)} (also the UPI price)`)
      }
      for (const [i, r] of used.entries()) {
        const label = hasChapters ? `Chapter ${i + 1} (${r.title.trim()})` : 'Course study material'
        const chapterId = await createChapter(programmeId, r.title.trim())
        say(`${label}: ${hasChapters ? 'created' : 'set up'}`)
        if (r.file) {
          const { coverSaved } = await uploadChapterMaterial(programmeId, chapterId, r.file, {
            cover: !hasChapters,
          })
          say(`${label}: PDF uploaded`)
          // The screen moves to the new course when saved, so a missing cover is also shown as a notice.
          if (!hasChapters && !coverSaved)
            toast.warning('The book is saved, but no cover could be made from page 1')
          if (!hasChapters)
            say(
              coverSaved
                ? 'Cover taken from page 1 of the book'
                : 'The cover could not be made from page 1; students see the course name without a picture',
              coverSaved,
            )
        }
        const parsed = parseQuestionText(r.csv)
        if (parsed && parsed.questions.length > 0) {
          const res = await importChapterQuestions(chapterId, parsed.questions)
          say(`${label}: ${res.added} questions added`)
        }
      }
      if (exam.draw) {
        await setFinalExamSettings({
          programmeId,
          drawCount: Number(exam.draw),
          durationMinutes: exam.mins ? Number(exam.mins) : null,
          passPercent: Number(exam.pass) || 50,
        })
        say('Final exam set up')
      }
      if (form.publish) {
        await updateProgramme(programmeId, { status: 'published' })
        say('Published: participants can enrol')
      }
      toast.success('Course saved')
      onCreated(programmeId)
    } catch (e) {
      say(toUserMessage(e), false)
      toast.error(toUserMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>1. Course details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <FormField label="Programme code" description="Any code you like, up to 30 characters, e.g. GPFP">
            <Input
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              maxLength={30}
            />
          </FormField>
          <FormField label="Course name">
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </FormField>
          <FormField label="Description (optional)" className="sm:col-span-2">
            <Textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </FormField>
          <FormField label="Course hours (optional)">
            <Input
              type="number"
              min={1}
              step="0.5"
              value={form.hours}
              onChange={(e) => setForm({ ...form, hours: e.target.value })}
            />
          </FormField>
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input
              type="checkbox"
              checked={form.publish}
              onChange={(e) => setForm({ ...form, publish: e.target.checked })}
            />
            Publish when saved (participants can enrol)
          </label>
          {feeOrg && (
            <div className="grid gap-1.5 sm:col-span-2">
              <FeeFields
                fee={form.fee}
                onFee={(v) => setForm({ ...form, fee: v })}
                taxChoice={form.taxChoice}
                onTaxChoice={(v) => setForm({ ...form, taxChoice: v })}
                rates={rates}
                percent={feePercent}
                error={feeProblem(form.fee, feePercent) ?? undefined}
              />
              <p className="text-xs text-muted-foreground">
                The fee without tax, the tax and the total are the same as Finance → Fees and tax, and the
                total is what a student pays by UPI. Enter 0 for a free course, or leave blank to set it
                later.
              </p>
            </div>
          )}
          <label className="flex items-start gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              className="mt-1"
              checked={form.freeForStudents}
              onChange={(e) => setForm({ ...form, freeForStudents: e.target.checked })}
            />
            <span>
              Free for students. Approved students pay nothing (a zero-amount invoice is drafted); everyone
              else pays the fee above (also under Finance → Fees and tax).
            </span>
          </label>
          <label className="flex items-start gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              className="mt-1"
              checked={form.freeForPartners}
              onChange={(e) => setForm({ ...form, freeForPartners: e.target.checked })}
            />
            <span>
              Free for students who come through any partner university. Students who joined with a partner
              code and were approved by an administrator pay nothing, whichever partner they come through (a
              zero-amount invoice is drafted).
            </span>
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2. Study material and MCQs</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <fieldset className="grid gap-2 text-sm">
            <legend className="font-medium">Does this course have chapters?</legend>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="has-chapters"
                checked={hasChapters}
                onChange={() => setHasChapters(true)}
              />
              Yes, it has chapters (a PDF, MCQs and mock tests chapter-wise)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="has-chapters"
                checked={!hasChapters}
                onChange={() => setHasChapters(false)}
              />
              No chapters: one book, one set of MCQs and one mock test for the whole syllabus
            </label>
          </fieldset>
          {hasChapters && (
            <FormField label="How many chapters?" className="max-w-40">
              <Input type="number" min={1} max={60} value={count} onChange={(e) => resize(e.target.value)} />
            </FormField>
          )}
          {(hasChapters ? rows : rows.slice(0, 1)).map((r, i) => (
            <fieldset key={i} className="grid gap-3 rounded-md border p-4">
              <legend className="px-1 text-sm font-semibold">
                {hasChapters ? `Chapter ${i + 1}` : 'Whole course'}
              </legend>
              {hasChapters && (
                <FormField label="Chapter name">
                  <Input value={r.title} onChange={(e) => setRow(i, { title: e.target.value })} />
                </FormField>
              )}
              <FormField
                label={hasChapters ? 'Study material (PDF, up to 50 MB)' : 'The book (PDF, up to 50 MB)'}
                description={
                  hasChapters ? undefined : 'Page 1 of the book is shown to students as its cover.'
                }
              >
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  className="text-sm"
                  onChange={(e) => setRow(i, { file: e.target.files?.[0] ?? null })}
                />
              </FormField>
              <QuestionsCsv text={r.csv} onText={(t) => setRow(i, { csv: t })} />
            </fieldset>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>3. Final exam (optional)</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <FormField
            label="Questions per exam"
            description="100 questions at 1 mark each = 100 marks, pass mark 50. Drawn at random, different for each person. Clear it for no final exam."
          >
            <Input
              type="number"
              min={1}
              max={500}
              value={exam.draw}
              onChange={(e) => setExam({ ...exam, draw: e.target.value })}
            />
          </FormField>
          <FormField label="Minutes (blank = no limit)">
            <Input
              type="number"
              min={1}
              max={600}
              value={exam.mins}
              onChange={(e) => setExam({ ...exam, mins: e.target.value })}
            />
          </FormField>
          <FormField label="Pass mark (%)">
            <Input
              type="number"
              min={0}
              max={100}
              value={exam.pass}
              onChange={(e) => setExam({ ...exam, pass: e.target.value })}
            />
          </FormField>
        </CardContent>
      </Card>

      {issues.length > 0 && (
        <ul className="list-disc pl-5 text-sm text-muted-foreground">
          {issues.slice(0, 6).map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {!createdId && (
          <Button disabled={busy || issues.length > 0} onClick={() => void save()}>
            {busy ? 'Saving…' : 'Save course'}
          </Button>
        )}
        {createdId && !busy && (
          <>
            <p className="text-sm text-muted-foreground">
              The programme exists. If a step failed, open it to finish or fix that step.
            </p>
            <Button variant="outline" onClick={() => onCreated(createdId)}>
              Open this course
            </Button>
          </>
        )}
      </div>
      {log.length > 0 && (
        <ul className="grid gap-1 text-sm" aria-live="polite">
          {log.map((l, i) => (
            <li key={i} className={l.ok ? '' : 'text-destructive'}>
              {l.ok ? '✓' : '✗'} {l.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
