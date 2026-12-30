import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import {
  choicePercent,
  feeProblem,
  initialTaxChoice,
  useFeeOrganisation,
  useFeeTaxRates,
} from '@/features/course-builder/fee'
import { FeeFields } from '@/features/course-builder/FeeFields'
import { QuestionsCsv } from '@/features/course-builder/QuestionsCsv'
import { isWholeCourse, parseQuestionText } from '@/features/course-builder/question-text'
import { toUserMessage } from '@/lib/utils'
import {
  checkMaterialFile,
  countBankQuestions,
  createChapter,
  finalExamFor,
  getBankKey,
  importChapterQuestions,
  listChapters,
  materialUrl,
  renameChapter,
  replaceBankQuestion,
  retireBankQuestion,
  retireChapter,
  setFinalExamSettings,
  uploadChapterMaterial,
} from '@/services/exam'
import { listFees, setFee } from '@/services/commercial'
import { listProgrammes, updateProgramme } from '@/services/learning'

type Chapter = Awaited<ReturnType<typeof listChapters>>[number]
type KeyRow = Awaited<ReturnType<typeof getBankKey>>[number]

const fail = (e: unknown) => toast.error(toUserMessage(e))
const sizeText = (b: number | null) => (b ? `${(b / 1024 / 1024).toFixed(1)} MB` : '')

/** Edit anything in an existing course: details, chapters, PDFs, questions and the final exam. */
export function EditCourse({ programmeId }: { programmeId: string }) {
  const qc = useQueryClient()
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['exam'] })
    void qc.invalidateQueries({ queryKey: ['learning'] })
  }
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const chapters = useQuery({ queryKey: ['exam', 'chapters'], queryFn: listChapters })
  const counts = useQuery({ queryKey: ['exam', 'bank-counts'], queryFn: countBankQuestions })
  const programme = programmes.data?.find((p) => p.id === programmeId)
  const mine = (chapters.data ?? []).filter((c) => c.programme_id === programmeId)
  if (!programme) return <p className="text-sm text-muted-foreground">Loading…</p>
  const whole = isWholeCourse(programme.name, mine)

  return (
    <div className="grid gap-6">
      <Details
        key={programme.id}
        programme={programme}
        wholeChapterId={whole ? (mine[0]?.id ?? null) : null}
        onSaved={refresh}
      />
      <Card>
        <CardHeader>
          <CardTitle>{whole ? 'Study material and MCQs' : 'Chapters, study material and MCQs'}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          {mine.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Nothing added yet. Add chapters below, or add one PDF and one set of MCQs for the whole course.
            </p>
          )}
          {mine.map((c) => (
            <ChapterCard
              key={c.id}
              chapter={c}
              whole={whole}
              count={counts.data?.get(c.id) ?? 0}
              onChanged={refresh}
            />
          ))}
          {mine.length === 0 && (
            <AddChapter programmeId={programmeId} courseName={programme.name} whole onAdded={refresh} />
          )}
          {whole && (
            <p className="text-sm text-muted-foreground">
              This course has no chapters. To split it into chapters, add one below; the material above then
              becomes chapter 1.
            </p>
          )}
          <AddChapter programmeId={programmeId} onAdded={refresh} />
        </CardContent>
      </Card>
      <FinalExam key={programmeId} programmeId={programmeId} />
    </div>
  )
}

function Details({
  programme,
  wholeChapterId,
  onSaved,
}: {
  programme: NonNullable<Awaited<ReturnType<typeof listProgrammes>>[number]>
  wholeChapterId: string | null
  onSaved: () => void
}) {
  const [f, setF] = useState({
    code: programme.code,
    name: programme.name,
    description: programme.description ?? '',
    status: programme.status,
    free: programme.free_for_students,
    freePartners: programme.free_for_partners,
  })
  const qc = useQueryClient()
  const feeOrg = useFeeOrganisation()
  const fees = useQuery({ queryKey: ['commercial', 'fees'], queryFn: listFees, enabled: feeOrg !== null })
  const { rates } = useFeeTaxRates(feeOrg)
  const currentRow = fees.data?.find((x) => x.programme_id === programme.id && x.currency === 'INR')
  const currentFee = currentRow?.amount
  // undefined until the person types or chooses; then what they typed or chose. Shows the saved fee and tax until then.
  const [feeText, setFeeText] = useState<string | undefined>(undefined)
  const [taxText, setTaxText] = useState<string | undefined>(undefined)
  const feeShown = feeText ?? (currentFee === undefined ? '' : String(currentFee))
  const savedChoice = initialTaxChoice(
    currentRow && { tax_rate_id: currentRow.tax_rate_id, tax_percent: Number(currentRow.tax_percent) },
    rates,
  )
  const taxShown = taxText ?? savedChoice
  const feePercent = choicePercent(taxShown, rates)
  const feeIssue = feeOrg ? feeProblem(feeShown, feePercent) : null
  const feeChanged =
    feeShown.trim() !== '' && (Number(feeShown) !== Number(currentFee ?? NaN) || taxShown !== savedChoice)
  const save = useMutation({
    mutationFn: async () => {
      await updateProgramme(programme.id, {
        ...(f.code.trim() !== programme.code ? { code: f.code.trim() } : {}),
        name: f.name.trim(),
        description: f.description.trim() || null,
        status: f.status as 'draft' | 'published' | 'retired',
        free_for_students: f.free,
        free_for_partners: f.freePartners,
      })
      // A course without chapters keeps its material under a chapter named like the course: keep them in step.
      if (wholeChapterId && f.name.trim() !== programme.name)
        await renameChapter(wholeChapterId, f.name.trim())
      // The total (fee plus tax) is also the UPI price: one set of numbers in both places.
      if (feeOrg && feeChanged)
        await setFee({
          org: feeOrg,
          programme: programme.id,
          currency: 'INR',
          amount: Number(feeShown),
          taxRateId: taxShown || null,
        })
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['commercial'] })
      void qc.invalidateQueries({ queryKey: ['upi-trial'] })
      setFeeText(undefined)
      setTaxText(undefined)
      toast.success('Course details saved')
      onSaved()
    },
    onError: fail,
  })
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {programme.code} <Badge variant="outline">{programme.status}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2">
        <FormField label="Programme code">
          <Input value={f.code} maxLength={30} onChange={(e) => setF({ ...f, code: e.target.value })} />
        </FormField>
        <FormField label="Course name">
          <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </FormField>
        <FormField label="Status">
          <NativeSelect
            value={f.status}
            onChange={(e) => setF({ ...f, status: e.target.value as typeof f.status })}
          >
            <option value="draft">Draft (hidden)</option>
            <option value="published">Published</option>
            <option value="retired">Retired</option>
          </NativeSelect>
        </FormField>
        <FormField label="Description" className="sm:col-span-2">
          <Textarea
            rows={2}
            value={f.description}
            onChange={(e) => setF({ ...f, description: e.target.value })}
          />
        </FormField>
        {feeOrg && (
          <div className="grid gap-1.5 sm:col-span-2">
            <FeeFields
              fee={feeShown}
              onFee={setFeeText}
              taxChoice={taxShown}
              onTaxChoice={setTaxText}
              rates={rates}
              percent={feePercent}
              error={feeIssue ?? undefined}
            />
            <p className="text-xs text-muted-foreground">
              Same as Finance → Fees and tax. The total is what a student pays by UPI. Enter 0 for free.
            </p>
          </div>
        )}
        <label className="flex items-start gap-2 text-sm sm:col-span-2">
          <input
            type="checkbox"
            className="mt-1"
            checked={f.free}
            onChange={(e) => setF({ ...f, free: e.target.checked })}
          />
          <span>
            Free for students. Approved students pay nothing (a zero-amount invoice is drafted); everyone else
            pays the fee. Applies to enrolments made from now on.
          </span>
        </label>
        <label className="flex items-start gap-2 text-sm sm:col-span-2">
          <input
            type="checkbox"
            className="mt-1"
            checked={f.freePartners}
            onChange={(e) => setF({ ...f, freePartners: e.target.checked })}
          />
          <span>
            Free for students who come through any partner university. Approved partner students pay nothing,
            whichever partner they come through; everyone else pays the fee. Applies to enrolments made from
            now on.
          </span>
        </label>
        <div className="sm:col-span-2">
          <Button
            disabled={save.isPending || !f.name.trim() || feeIssue !== null}
            onClick={() => save.mutate()}
          >
            Save details
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function AddChapter({
  programmeId,
  courseName,
  whole = false,
  onAdded,
}: {
  programmeId: string
  courseName?: string
  whole?: boolean
  onAdded: () => void
}) {
  const [title, setTitle] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [csv, setCsv] = useState('')
  const [key, setKey] = useState(0)
  const parsed = parseQuestionText(csv)
  const fileProblem = file ? checkMaterialFile(file) : null
  const add = useMutation({
    mutationFn: async () => {
      const id = await createChapter(programmeId, whole ? (courseName ?? '').trim() : title.trim())
      const done: string[] = ['chapter created']
      try {
        if (file) {
          const { coverSaved } = await uploadChapterMaterial(programmeId, id, file, { cover: whole })
          done.push('PDF uploaded')
          if (whole) done.push(coverSaved ? 'cover taken from page 1' : 'no cover could be made from page 1')
        }
        if (parsed && parsed.questions.length > 0) {
          const r = await importChapterQuestions(id, parsed.questions)
          done.push(`${r.added} questions added`)
        }
      } catch (e) {
        onAdded()
        throw new Error(`Chapter was created, but: ${toUserMessage(e)}. Fix it in the chapter below.`)
      }
      return done
    },
    onSuccess: (done) => {
      toast.success(done.join(', '))
      setTitle('')
      setFile(null)
      setCsv('')
      setKey((k) => k + 1)
      onAdded()
    },
    onError: fail,
  })
  return (
    <fieldset className="grid gap-3 rounded-md border border-dashed p-4" key={key}>
      <legend className="px-1 text-sm font-semibold">
        {whole ? 'Add study material and MCQs for the whole course (no chapters)' : 'Add a chapter'}
      </legend>
      {!whole && (
        <FormField label="Chapter name">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} />
        </FormField>
      )}
      <FormField
        label={whole ? 'The book (PDF, up to 50 MB)' : 'Study material (PDF)'}
        error={fileProblem ?? undefined}
      >
        <input
          type="file"
          accept="application/pdf,.pdf"
          className="text-sm"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </FormField>
      <QuestionsCsv text={csv} onText={setCsv} />
      <div>
        {/* The whole-course form has no name box (the course name is used): it needs a book or questions. */}
        <Button
          disabled={
            add.isPending ||
            (whole ? !file && !parsed : !title.trim()) ||
            !!fileProblem ||
            (!!parsed && parsed.errors.length > 0)
          }
          onClick={() => add.mutate()}
        >
          {whole ? 'Save book and MCQs' : 'Add chapter'}
        </Button>
      </div>
    </fieldset>
  )
}

function ChapterCard({
  chapter,
  whole = false,
  count,
  onChanged,
}: {
  chapter: Chapter
  whole?: boolean
  count: number
  onChanged: () => void
}) {
  const [title, setTitle] = useState(chapter.title)
  const [csv, setCsv] = useState('')
  const [showQs, setShowQs] = useState(false)
  const [pdf, setPdf] = useState<File | null>(null)
  const parsed = parseQuestionText(csv)
  const pdfProblem = pdf ? checkMaterialFile(pdf) : null
  const rename = useMutation({
    mutationFn: () => renameChapter(chapter.id, title),
    onSuccess: () => {
      toast.success('Chapter renamed')
      onChanged()
    },
    onError: fail,
  })
  const coverPath = chapter.material_cover_path
  const cover = useQuery({
    queryKey: ['exam', 'cover', coverPath],
    queryFn: () => materialUrl(coverPath!),
    enabled: whole && !!coverPath,
  })
  const upload = useMutation({
    mutationFn: () => uploadChapterMaterial(chapter.programme_id, chapter.id, pdf!, { cover: whole }),
    onSuccess: ({ coverSaved }) => {
      if (whole && !coverSaved) toast.warning('The book is saved, but no cover could be made from page 1')
      else toast.success(whole ? 'Book and cover saved' : 'Study material saved')
      setPdf(null)
      onChanged()
    },
    onError: fail,
  })
  const add = useMutation({
    mutationFn: () => importChapterQuestions(chapter.id, parsed!.questions),
    onSuccess: (r) => {
      toast.success(
        `${r.added} added${r.updated ? `, ${r.updated} already there (level updated)` : ''}${r.skipped ? `, ${r.skipped} already there (unchanged)` : ''}`,
      )
      setCsv('')
      onChanged()
    },
    onError: fail,
  })
  return (
    <section className="grid gap-3 rounded-md border p-4" aria-label={`Chapter ${chapter.title}`}>
      {!whole && (
        <div className="flex flex-wrap items-end gap-2">
          <FormField label={`Chapter ${chapter.sequence}`} className="min-w-60 flex-1">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </FormField>
          <Button
            variant="outline"
            disabled={rename.isPending || !title.trim() || title.trim() === chapter.title}
            onClick={() => rename.mutate()}
          >
            Rename
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              if (
                window.confirm(
                  `Remove the chapter "${chapter.title}"? Its questions stay on record but are no longer used.`,
                )
              )
                retireChapter(chapter.id).then(onChanged, fail)
            }}
          >
            Remove
          </Button>
        </div>
      )}

      <div className="grid gap-2 text-sm">
        <p>
          <strong>Study material:</strong>{' '}
          {chapter.material_path ? (
            <>
              {chapter.material_name} ({sizeText(chapter.material_size)}){' '}
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  materialUrl(chapter.material_path!).then((u) => window.open(u, '_blank', 'noopener'), fail)
                }
              >
                Open
              </Button>
            </>
          ) : (
            <span className="text-muted-foreground">none uploaded yet</span>
          )}
        </p>
        {whole && chapter.material_path && (
          <div>
            {cover.data ? (
              <img src={cover.data} alt="Cover shown to students" className="max-h-48 rounded-md border" />
            ) : (
              !coverPath && (
                <p className="text-muted-foreground">No cover yet: upload the book again to make one.</p>
              )
            )}
          </div>
        )}
        <div className="flex flex-wrap items-end gap-2">
          <FormField
            label={chapter.material_path ? 'Replace the PDF' : 'Upload the PDF'}
            error={pdfProblem ?? undefined}
          >
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="text-sm"
              onChange={(e) => setPdf(e.target.files?.[0] ?? null)}
            />
          </FormField>
          <Button disabled={!pdf || !!pdfProblem || upload.isPending} onClick={() => upload.mutate()}>
            {chapter.material_path ? 'Replace' : 'Upload'}
          </Button>
        </div>
      </div>

      <div className="grid gap-2">
        <p className="text-sm">
          <strong>MCQs:</strong> {count} {whole ? 'in this course' : 'in this chapter'}{' '}
          <Button size="sm" variant="outline" onClick={() => setShowQs((v) => !v)}>
            {showQs ? 'Hide' : 'View and edit'}
          </Button>
        </p>
        {showQs && <QuestionList chapterId={chapter.id} onChanged={onChanged} />}
        <QuestionsCsv text={csv} onText={setCsv} label="Add more MCQs (CSV)" />
        <div>
          <Button
            disabled={!parsed || parsed.errors.length > 0 || add.isPending}
            onClick={() => add.mutate()}
          >
            Add these questions
          </Button>
        </div>
      </div>
    </section>
  )
}

function QuestionList({ chapterId, onChanged }: { chapterId: string; onChanged: () => void }) {
  const key = useQuery({ queryKey: ['exam', 'bank-key', chapterId], queryFn: () => getBankKey(chapterId) })
  const [editing, setEditing] = useState<string | null>(null)
  const qc = useQueryClient()
  const grouped = new Map<string, KeyRow[]>()
  for (const r of key.data ?? []) grouped.set(r.question_id, [...(grouped.get(r.question_id) ?? []), r])
  const done = () => {
    setEditing(null)
    void qc.invalidateQueries({ queryKey: ['exam'] })
    onChanged()
  }
  if (key.isLoading) return <p className="text-sm text-muted-foreground">Loading questions…</p>
  if (grouped.size === 0) return <p className="text-sm text-muted-foreground">No questions yet.</p>
  return (
    <ol className="grid gap-3 text-sm">
      {[...grouped.values()].map((rows, n) => {
        const first = rows[0]!
        return (
          <li key={first.question_id} className="rounded border p-3">
            {editing === first.question_id ? (
              <QuestionEditor rows={rows} onCancel={() => setEditing(null)} onSaved={done} />
            ) : (
              <>
                <p>
                  <span className="mr-1 font-semibold">{n + 1}.</span>
                  {first.prompt}{' '}
                  <span className="text-muted-foreground">
                    ({first.marks} mark{first.marks === 1 ? '' : 's'})
                  </span>
                </p>
                <ul className="ml-5 list-disc">
                  {rows.map((o) => (
                    <li
                      key={o.option_sequence}
                      className={o.is_correct ? 'font-semibold text-emerald-700' : ''}
                    >
                      {o.option_text}
                      {o.is_correct ? ' ✓' : ''}
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditing(first.question_id)}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      if (window.confirm('Remove this question? It stops being drawn; past exams keep it.'))
                        retireBankQuestion(first.question_id).then(done, fail)
                    }}
                  >
                    Remove
                  </Button>
                </div>
              </>
            )}
          </li>
        )
      })}
    </ol>
  )
}

function QuestionEditor({
  rows,
  onCancel,
  onSaved,
}: {
  rows: KeyRow[]
  onCancel: () => void
  onSaved: () => void
}) {
  const first = rows[0]!
  const [prompt, setPrompt] = useState(first.prompt)
  const [explanation, setExplanation] = useState(first.explanation ?? '')
  const [marks, setMarks] = useState(String(first.marks))
  const [opts, setOpts] = useState(rows.map((r) => ({ text: r.option_text, correct: r.is_correct })))
  const valid =
    prompt.trim() !== '' &&
    opts.length >= 2 &&
    opts.every((o) => o.text.trim() !== '') &&
    opts.filter((o) => o.correct).length === 1 &&
    Number(marks) > 0 &&
    Number(marks) <= 100
  const save = useMutation({
    mutationFn: () =>
      replaceBankQuestion(first.question_id, {
        prompt,
        explanation,
        marks: Number(marks),
        options: opts.map((o) => ({ text: o.text.trim(), correct: o.correct })),
      }),
    onSuccess: () => {
      toast.success('Question saved')
      onSaved()
    },
    onError: fail,
  })
  return (
    <div className="grid gap-2">
      <FormField label="Question">
        <Textarea rows={2} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
      </FormField>
      {opts.map((o, i) => (
        <div key={i} className="flex items-center gap-2">
          <input
            type="radio"
            name={`correct-${first.question_id}`}
            aria-label={`Option ${i + 1} is correct`}
            checked={o.correct}
            onChange={() => setOpts(opts.map((x, k) => ({ ...x, correct: k === i })))}
          />
          <Input
            aria-label={`Option ${i + 1}`}
            value={o.text}
            onChange={(e) => setOpts(opts.map((x, k) => (k === i ? { ...x, text: e.target.value } : x)))}
          />
          {opts.length > 2 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setOpts(opts.filter((_, k) => k !== i))}
            >
              Remove
            </Button>
          )}
        </div>
      ))}
      {opts.length < 6 && (
        <div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setOpts([...opts, { text: '', correct: false }])}
          >
            Add option
          </Button>
        </div>
      )}
      <div className="grid gap-2 sm:grid-cols-[8rem_1fr]">
        <FormField label="Marks">
          <Input
            type="number"
            min={0.5}
            max={100}
            step="0.5"
            value={marks}
            onChange={(e) => setMarks(e.target.value)}
          />
        </FormField>
        <FormField label="Explanation (optional)">
          <Input value={explanation} onChange={(e) => setExplanation(e.target.value)} />
        </FormField>
      </div>
      <div className="flex gap-2">
        <Button disabled={!valid || save.isPending} onClick={() => save.mutate()}>
          Save question
        </Button>
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

function FinalExam({ programmeId }: { programmeId: string }) {
  const qc = useQueryClient()
  const current = useQuery({
    queryKey: ['exam', 'final', programmeId],
    queryFn: () => finalExamFor(programmeId),
  })
  if (current.isLoading) return null
  return (
    <FinalExamForm
      key={current.data?.id ?? 'none'}
      programmeId={programmeId}
      current={current.data ?? null}
      onSaved={() => void qc.invalidateQueries({ queryKey: ['exam'] })}
    />
  )
}

function FinalExamForm({
  programmeId,
  current,
  onSaved,
}: {
  programmeId: string
  current: Awaited<ReturnType<typeof finalExamFor>>
  onSaved: () => void
}) {
  const [draw, setDraw] = useState(current?.draw_count ? String(current.draw_count) : '100')
  const [mins, setMins] = useState(current?.duration_minutes ? String(current.duration_minutes) : '')
  const [pass, setPass] = useState(current ? String(current.pass_mark) : '50')
  const save = useMutation({
    mutationFn: () =>
      setFinalExamSettings({
        programmeId,
        drawCount: Number(draw),
        durationMinutes: mins ? Number(mins) : null,
        passPercent: Number(pass),
      }),
    onSuccess: () => {
      toast.success('Final exam saved')
      onSaved()
    },
    onError: fail,
  })
  const ok =
    Number.isInteger(Number(draw)) &&
    Number(draw) >= 1 &&
    Number(draw) <= 500 &&
    Number(pass) >= 0 &&
    Number(pass) <= 100
  return (
    <Card>
      <CardHeader>
        <CardTitle>Final exam</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-3">
        <FormField
          label="Questions per exam"
          description="100 questions at 1 mark each = 100 marks, pass mark 50. Drawn at random; each attempt differs"
        >
          <Input type="number" min={1} max={500} value={draw} onChange={(e) => setDraw(e.target.value)} />
        </FormField>
        <FormField label="Minutes (blank = no limit)">
          <Input type="number" min={1} max={600} value={mins} onChange={(e) => setMins(e.target.value)} />
        </FormField>
        <FormField label="Pass mark (%)">
          <Input type="number" min={0} max={100} value={pass} onChange={(e) => setPass(e.target.value)} />
        </FormField>
        <div className="sm:col-span-3">
          <Button disabled={!ok || save.isPending} onClick={() => save.mutate()}>
            Save final exam
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
