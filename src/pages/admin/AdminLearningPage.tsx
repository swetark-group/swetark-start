import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { DeleteProgrammeDialog } from './DeleteProgrammeDialog'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAccess } from '@/features/access/AccessProvider'
import { SKILL_LEVELS } from '@/features/competency/levels'
import { toUserMessage } from '@/lib/utils'
import {
  addCourse,
  addProgrammeSkill,
  createProgramme,
  deleteProgramme,
  listCourses,
  listProgrammeSkills,
  listProgrammes,
  removeCourse,
  removeProgrammeSkill,
  updateProgramme,
} from '@/services/learning'
import { countBankQuestions, createChapter, listChapters, retireChapter } from '@/services/exam'
import { listApprovedRecords } from '@/services/passport'

export function AdminLearningPage() {
  const qc = useQueryClient()
  const { can } = useAccess()
  const canChapters = can('assessment.manage')
  const [chapterTitle, setChapterTitle] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [form, setForm] = useState({ code: '', name: '', description: '', capacity: '' })
  const [course, setCourse] = useState({ title: '', sequence: '1', hours: '', practical: false })
  const [skill, setSkill] = useState({ id: '', level: '3' })

  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const skills = useQuery({ queryKey: ['approved', 'skill'], queryFn: () => listApprovedRecords('skill') })
  const courses = useQuery({
    queryKey: ['learning', 'courses', selected],
    queryFn: () => listCourses(selected!),
    enabled: !!selected,
  })
  const outcomes = useQuery({
    queryKey: ['learning', 'skills', selected],
    queryFn: () => listProgrammeSkills(selected!),
    enabled: !!selected,
  })
  const chapters = useQuery({ queryKey: ['exam', 'chapters'], queryFn: listChapters })
  const bankCounts = useQuery({ queryKey: ['exam', 'bank-counts'], queryFn: countBankQuestions })
  const myChapters = (chapters.data ?? []).filter((c) => c.programme_id === selected)
  const skillName = new Map((skills.data ?? []).map((s) => [s.id, s.name]))
  const refresh = () => qc.invalidateQueries({ queryKey: ['learning'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const current = programmes.data?.find((p) => p.id === selected)

  const create = useMutation({
    mutationFn: () =>
      createProgramme({
        code: form.code,
        name: form.name,
        description: form.description,
        capacity: form.capacity ? Number(form.capacity) : undefined,
      }),
    onSuccess: () => {
      toast.success('Programme created as draft')
      setForm({ code: '', name: '', description: '', capacity: '' })
      void refresh()
    },
    onError: fail,
  })
  const setStatus = useMutation({
    mutationFn: (s: 'draft' | 'published' | 'retired') => updateProgramme(selected!, { status: s }),
    onSuccess: () => void refresh(),
    onError: fail,
  })
  const addC = useMutation({
    mutationFn: () =>
      addCourse(selected!, {
        title: course.title,
        sequence: Number(course.sequence) || 1,
        hours: course.hours ? Number(course.hours) : undefined,
        is_practical: course.practical,
      }),
    onSuccess: () => {
      setCourse({
        title: '',
        sequence: String((Number(course.sequence) || 1) + 1),
        hours: '',
        practical: false,
      })
      void refresh()
    },
    onError: fail,
  })
  const addChapter = useMutation({
    mutationFn: () => createChapter(selected!, chapterTitle),
    onSuccess: () => {
      toast.success('Chapter added')
      setChapterTitle('')
      void qc.invalidateQueries({ queryKey: ['exam'] })
    },
    onError: fail,
  })
  const addS = useMutation({
    mutationFn: () => addProgrammeSkill(selected!, skill.id, Number(skill.level)),
    onSuccess: () => {
      setSkill({ id: '', level: '3' })
      void refresh()
    },
    onError: fail,
  })

  return (
    <>
      <PageHeader
        title="Programmes"
        description="The programme catalogue: courses and the skills each programme develops. Only published programmes are visible to participants. Proposed design PD-05."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>New programme</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="grid gap-3"
              onSubmit={(e) => {
                e.preventDefault()
                create.mutate()
              }}
            >
              <FormField label="Code (capitals, e.g. DATA-ANALYTICS)">
                <Input
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  required
                />
              </FormField>
              <FormField label="Name">
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </FormField>
              <FormField label="Description">
                <Input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </FormField>
              <FormField label="Seats (optional)">
                <Input
                  type="number"
                  min={1}
                  value={form.capacity}
                  onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                />
              </FormField>
              <Button type="submit" disabled={create.isPending}>
                Create programme
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-0">
            {programmes.isError ? (
              <ErrorState error={programmes.error} onRetry={() => programmes.refetch()} />
            ) : programmes.isPending ? (
              <Skeleton className="h-32" />
            ) : programmes.data.length === 0 ? (
              <EmptyState title="No programmes yet" description="Create the first programme." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Programme</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {programmes.data.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>
                        {p.name} <span className="text-muted-foreground">({p.code})</span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{p.status}</Badge>
                      </TableCell>
                      <TableCell>
                        <Button size="sm" variant="outline" onClick={() => setSelected(p.id)}>
                          Open
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {current && (
        <div className="mt-6 grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>
                {current.name} — {current.status}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => setStatus.mutate('published')}
                disabled={current.status === 'published'}
              >
                Publish
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setStatus.mutate('draft')}
                disabled={current.status === 'draft'}
              >
                Back to draft
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setStatus.mutate('retired')}
                disabled={current.status === 'retired'}
              >
                Retire
              </Button>
              {can('platform.administer') && (
                <Button size="sm" variant="destructive" onClick={() => setDeleting(true)}>
                  Delete course
                </Button>
              )}
              {deleting && (
                <DeleteProgrammeDialog
                  open
                  onOpenChange={setDeleting}
                  programmeId={current.id}
                  code={current.code}
                  name={current.name}
                  onConfirm={async () => {
                    await deleteProgramme(current.id)
                    toast.success('Course deleted')
                    setSelected(null)
                    await refresh()
                  }}
                />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Chapters and modules</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              <p className="text-sm text-muted-foreground">
                Chapters belong to this programme. Each chapter has its own question bank, used for the
                chapter mock tests and for the final exam. To create a whole course in one go, or to upload
                PDFs and edit questions, use the{' '}
                <Link className="underline" to="/admin/course-builder">
                  Course builder
                </Link>
                .
              </p>
              {myChapters.length === 0 && (
                <p className="text-sm text-muted-foreground">No chapters in this programme yet.</p>
              )}
              {myChapters.map((c) => (
                <div key={c.id} className="flex items-center justify-between text-sm">
                  <span>
                    {c.sequence}. {c.title} · {bankCounts.data?.get(c.id) ?? 0} questions
                  </span>
                  {canChapters && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Remove the chapter "${c.title}"? Its questions stay on record but are no longer used.`,
                          )
                        )
                          retireChapter(c.id).then(
                            () => void qc.invalidateQueries({ queryKey: ['exam'] }),
                            fail,
                          )
                      }}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              ))}
              {canChapters ? (
                <form
                  className="flex flex-wrap items-end gap-2"
                  onSubmit={(e) => {
                    e.preventDefault()
                    addChapter.mutate()
                  }}
                >
                  <FormField label="Chapter or module name">
                    <Input value={chapterTitle} onChange={(e) => setChapterTitle(e.target.value)} required />
                  </FormField>
                  <Button type="submit" disabled={addChapter.isPending}>
                    Add chapter
                  </Button>
                </form>
              ) : (
                <p className="text-sm text-muted-foreground">
                  You need the permission to manage assessments to add chapters.
                </p>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Courses</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                {(courses.data ?? []).map((c) => (
                  <div key={c.id} className="flex items-center justify-between text-sm">
                    <span>
                      {c.sequence}. {c.title}
                      {c.hours ? ` · ${c.hours} h` : ''}
                      {c.is_practical ? ' · practical' : ''}
                    </span>
                    <Button size="sm" variant="ghost" onClick={() => removeCourse(c.id).then(refresh, fail)}>
                      Remove
                    </Button>
                  </div>
                ))}
                <form
                  className="grid gap-2 sm:grid-cols-2"
                  onSubmit={(e) => {
                    e.preventDefault()
                    addC.mutate()
                  }}
                >
                  <FormField label="Course title">
                    <Input
                      value={course.title}
                      onChange={(e) => setCourse({ ...course, title: e.target.value })}
                      required
                    />
                  </FormField>
                  <FormField label="Order">
                    <Input
                      type="number"
                      min={1}
                      value={course.sequence}
                      onChange={(e) => setCourse({ ...course, sequence: e.target.value })}
                    />
                  </FormField>
                  <FormField label="Hours">
                    <Input
                      type="number"
                      min={1}
                      step="0.5"
                      value={course.hours}
                      onChange={(e) => setCourse({ ...course, hours: e.target.value })}
                    />
                  </FormField>
                  <label className="flex items-center gap-2 self-end pb-2 text-sm">
                    <input
                      type="checkbox"
                      checked={course.practical}
                      onChange={(e) => setCourse({ ...course, practical: e.target.checked })}
                    />
                    Practical
                  </label>
                  <Button type="submit" className="sm:col-span-2" disabled={addC.isPending}>
                    Add course
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Skills developed</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                {(outcomes.data ?? []).map((o) => (
                  <div key={o.id} className="flex items-center justify-between text-sm">
                    <span>
                      {skillName.get(o.skill_id) ?? 'Skill'} · up to level {o.level}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => removeProgrammeSkill(o.id).then(refresh, fail)}
                    >
                      Remove
                    </Button>
                  </div>
                ))}
                <form
                  className="grid gap-2 sm:grid-cols-2"
                  onSubmit={(e) => {
                    e.preventDefault()
                    addS.mutate()
                  }}
                >
                  <FormField label="Skill (approved only)">
                    <NativeSelect
                      value={skill.id}
                      onChange={(e) => setSkill({ ...skill, id: e.target.value })}
                      required
                    >
                      <option value="">Choose…</option>
                      {(skills.data ?? []).map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </FormField>
                  <FormField label="Level reached">
                    <NativeSelect
                      value={skill.level}
                      onChange={(e) => setSkill({ ...skill, level: e.target.value })}
                    >
                      {SKILL_LEVELS.map((l) => (
                        <option key={l.value} value={l.value}>
                          {l.label}
                        </option>
                      ))}
                    </NativeSelect>
                  </FormField>
                  <Button type="submit" className="sm:col-span-2" disabled={addS.isPending}>
                    Add skill outcome
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </>
  )
}
