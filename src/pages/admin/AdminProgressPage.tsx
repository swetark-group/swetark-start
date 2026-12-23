import { FeesNotPaidBadge } from '@/features/commercial/FeesNotPaidBadge'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/common/States'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAccess } from '@/features/access/AccessProvider'
import { toUserMessage } from '@/lib/utils'
import { ProgressPolicyPanel } from '@/features/progress/ProgressPolicyPanel'
import { describeEstimate, estimateFinish } from '@/features/progress/finish-estimate'
import { listAssessments, listCourses, listProgrammes } from '@/services/learning'
import { listPeopleNames } from '@/services/learning-people'
import {
  addMilestone,
  listMilestones,
  programmeProgress,
  programmeProgressHistory,
  recordMilestone,
  removeMilestone,
  type MilestoneKind,
} from '@/services/progress'

export function AdminProgressPage() {
  const { can } = useAccess()
  const manage = can('learning.manage')
  const qc = useQueryClient()
  const [prog, setProg] = useState('')
  const [form, setForm] = useState({ title: '', kind: 'manual' as MilestoneKind, target: '', sequence: '1' })
  const [pick, setPick] = useState<Record<string, string>>({})
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const milestones = useQuery({
    queryKey: ['progress', 'milestones', prog],
    queryFn: () => listMilestones(prog),
    enabled: !!prog,
  })
  const cohort = useQuery({
    queryKey: ['progress', 'cohort', prog],
    queryFn: () => programmeProgress(prog),
    enabled: !!prog,
  })
  const history = useQuery({
    queryKey: ['progress', 'history', prog],
    queryFn: () => programmeProgressHistory(prog),
    enabled: !!prog,
  })
  const courses = useQuery({
    queryKey: ['learning', 'courses', prog],
    queryFn: () => listCourses(prog),
    enabled: !!prog,
  })
  const assessments = useQuery({
    queryKey: ['assessment', 'list'],
    queryFn: listAssessments,
    enabled: !!prog,
  })
  const names = useQuery({
    queryKey: ['progress', 'people', cohort.data?.length ?? 0],
    queryFn: () => listPeopleNames((cohort.data ?? []).map((c) => c.participant_id)),
    enabled: !!cohort.data?.length,
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ['progress'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const manual = (milestones.data ?? []).filter((m) => m.kind === 'manual')

  const add = useMutation({
    mutationFn: () =>
      addMilestone({
        programme_id: prog,
        title: form.title,
        kind: form.kind,
        course_id: form.kind === 'course' ? form.target : undefined,
        assessment_id: form.kind === 'assessment' ? form.target : undefined,
        sequence: Number(form.sequence) || 1,
      }),
    onSuccess: () => {
      setForm({ ...form, title: '', target: '', sequence: String((Number(form.sequence) || 1) + 1) })
      void refresh()
    },
    onError: fail,
  })

  return (
    <>
      <PageHeader
        title="Progress and milestones"
        description="Counts of what is recorded: courses completed, assessments passed and milestones reached. Course and assessment milestones are derived automatically. Proposed design PD-10."
      />
      <div className="mb-4 max-w-sm">
        <FormField label="Programme">
          <NativeSelect value={prog} onChange={(e) => setProg(e.target.value)}>
            <option value="">Choose…</option>
            {(programmes.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </NativeSelect>
        </FormField>
      </div>
      {!prog ? (
        <EmptyState
          title="Choose a programme"
          description="Its milestones and cohort progress appear here."
        />
      ) : (
        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Milestones</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm">
              {(milestones.data ?? []).map((m) => (
                <div key={m.id} className="flex items-center justify-between">
                  <span>
                    {m.sequence}. {m.title} <span className="text-muted-foreground">({m.kind})</span>
                  </span>
                  {manage && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => removeMilestone(m.id).then(refresh, fail)}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              ))}
              {manage && (
                <form
                  className="grid gap-2 sm:grid-cols-4"
                  onSubmit={(e) => {
                    e.preventDefault()
                    add.mutate()
                  }}
                >
                  <FormField label="Title">
                    <Input
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      required
                    />
                  </FormField>
                  <FormField label="Kind">
                    <NativeSelect
                      value={form.kind}
                      onChange={(e) =>
                        setForm({ ...form, kind: e.target.value as MilestoneKind, target: '' })
                      }
                    >
                      <option value="manual">Manual</option>
                      <option value="course">Course reached</option>
                      <option value="assessment">Assessment passed</option>
                    </NativeSelect>
                  </FormField>
                  <FormField
                    label={
                      form.kind === 'manual'
                        ? 'Linked item'
                        : form.kind === 'course'
                          ? 'Course'
                          : 'Assessment'
                    }
                  >
                    <NativeSelect
                      value={form.target}
                      onChange={(e) => setForm({ ...form, target: e.target.value })}
                      disabled={form.kind === 'manual'}
                      required={form.kind !== 'manual'}
                    >
                      <option value="">{form.kind === 'manual' ? 'Not applicable' : 'Choose…'}</option>
                      {form.kind === 'course' &&
                        (courses.data ?? []).map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title}
                          </option>
                        ))}
                      {form.kind === 'assessment' &&
                        (assessments.data ?? [])
                          .filter((a) => a.programme_id === prog)
                          .map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.title}
                            </option>
                          ))}
                    </NativeSelect>
                  </FormField>
                  <FormField label="Order">
                    <Input
                      type="number"
                      min={1}
                      value={form.sequence}
                      onChange={(e) => setForm({ ...form, sequence: e.target.value })}
                    />
                  </FormField>
                  <Button type="submit" className="sm:col-span-4" disabled={add.isPending}>
                    Add milestone
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              {(cohort.data ?? []).length === 0 ? (
                <EmptyState
                  title="No active participants"
                  description="Participants with an active enrolment you may see appear here."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Participant</TableHead>
                      <TableHead>Courses</TableHead>
                      <TableHead>Assessments</TableHead>
                      <TableHead>Milestones</TableHead>
                      <TableHead>Progress</TableHead>
                      <TableHead>Estimated finish</TableHead>
                      <TableHead>Record milestone</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(cohort.data ?? []).map((c) => (
                      <TableRow key={c.enrolment_id}>
                        <TableCell>
                          {names.data?.get(c.participant_id) ?? 'Participant'}{' '}
                          <FeesNotPaidBadge userId={c.participant_id} className="ml-1" />
                        </TableCell>
                        <TableCell>
                          {c.courses_done}/{c.courses_total}
                        </TableCell>
                        <TableCell>
                          {c.assessments_passed}/{c.assessments_total}
                        </TableCell>
                        <TableCell>
                          {c.milestones_reached}/{c.milestones_total}
                        </TableCell>
                        <TableCell>{c.percent}%</TableCell>
                        <TableCell className="max-w-64 text-xs text-muted-foreground">
                          {describeEstimate(
                            estimateFinish(
                              (history.data ?? [])
                                .filter((h) => h.participant_id === c.participant_id)
                                .map((h) => ({ takenOn: h.taken_on, percent: h.percent })),
                            ),
                          )}
                        </TableCell>
                        <TableCell>
                          {manual.length > 0 && (
                            <div className="flex gap-2">
                              <NativeSelect
                                aria-label="Manual milestone"
                                value={pick[c.enrolment_id] ?? ''}
                                onChange={(e) => setPick({ ...pick, [c.enrolment_id]: e.target.value })}
                              >
                                <option value="">Choose…</option>
                                {manual.map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.title}
                                  </option>
                                ))}
                              </NativeSelect>
                              <Button
                                size="sm"
                                disabled={!pick[c.enrolment_id]}
                                onClick={() =>
                                  recordMilestone(pick[c.enrolment_id]!, c.enrolment_id, '').then(() => {
                                    toast.success('Milestone recorded')
                                    void refresh()
                                  }, fail)
                                }
                              >
                                Record
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
          <ProgressPolicyPanel programmeId={prog} />
        </div>
      )}
    </>
  )
}
