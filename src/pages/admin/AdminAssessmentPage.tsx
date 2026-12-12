import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAccess } from '@/features/access/AccessProvider'
import { ExamAttempts } from '@/features/exam/ExamAttempts'
import { ChapterBank } from '@/features/exam/ChapterBank'
import { QuestionBank } from '@/features/exam/QuestionBank'
import { toUserMessage } from '@/lib/utils'
import {
  createAssessment,
  listAssessmentResults,
  listAssessments,
  listEnrolments,
  listProgrammes,
  recordAssessmentResult,
  setAssessmentStatus,
} from '@/services/learning'
import { listPeopleNames } from '@/services/learning-people'

export function AdminAssessmentPage() {
  const { can } = useAccess()
  const manage = can('assessment.manage')
  const qc = useQueryClient()
  const [form, setForm] = useState({
    programme_id: '',
    title: '',
    max_score: '100',
    pass_mark: '50',
    duration: '',
  })
  const [rec, setRec] = useState({ assessment: '', enrolment: '', score: '', notes: '' })
  const assessments = useQuery({ queryKey: ['assessment', 'list'], queryFn: listAssessments })
  const results = useQuery({ queryKey: ['assessment', 'results'], queryFn: listAssessmentResults })
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const enrolments = useQuery({ queryKey: ['learning', 'enrolments'], queryFn: listEnrolments })
  const names = useQuery({
    queryKey: ['assessment', 'people', (enrolments.data ?? []).length],
    queryFn: () => listPeopleNames((enrolments.data ?? []).map((e) => e.participant_id)),
    enabled: !!enrolments.data?.length,
  })
  const who = (id: string) => names.data?.get(id) ?? 'Participant'
  const pName = new Map((programmes.data ?? []).map((p) => [p.id, p.name]))
  const aTitle = new Map((assessments.data ?? []).map((a) => [a.id, a.title]))
  const chosen = assessments.data?.find((a) => a.id === rec.assessment)
  const eligible = (enrolments.data ?? []).filter(
    (e) => e.status === 'active' && e.programme_id === chosen?.programme_id,
  )
  const refresh = () => qc.invalidateQueries({ queryKey: ['assessment'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))

  const create = useMutation({
    mutationFn: () =>
      createAssessment({
        programme_id: form.programme_id,
        title: form.title,
        max_score: Number(form.max_score),
        pass_mark: Number(form.pass_mark),
        duration_minutes: form.duration ? Number(form.duration) : null,
      }),
    onSuccess: () => {
      toast.success('Assessment created as draft')
      void refresh()
    },
    onError: fail,
  })
  const record = useMutation({
    mutationFn: () => recordAssessmentResult(rec.assessment, rec.enrolment, Number(rec.score), rec.notes),
    onSuccess: () => {
      toast.success('Result recorded')
      setRec({ ...rec, score: '', notes: '' })
      void refresh()
    },
    onError: fail,
  })

  return (
    <>
      <PageHeader
        title="Assessments"
        description="Define assessments for a programme and record results. A re-recorded result supersedes the earlier one, which is kept. You cannot record your own result. Proposed design PD-08."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        {manage && (
          <Card>
            <CardHeader>
              <CardTitle>New assessment</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                className="grid gap-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  create.mutate()
                }}
              >
                <FormField label="Programme">
                  <NativeSelect
                    value={form.programme_id}
                    onChange={(e) => setForm({ ...form, programme_id: e.target.value })}
                    required
                  >
                    <option value="">Choose…</option>
                    {(programmes.data ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
                <FormField label="Title">
                  <Input
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    required
                  />
                </FormField>
                <div className="grid grid-cols-2 gap-3">
                  <FormField label="Maximum score">
                    <Input
                      type="number"
                      min={1}
                      value={form.max_score}
                      onChange={(e) => setForm({ ...form, max_score: e.target.value })}
                    />
                  </FormField>
                  <FormField label="Pass mark">
                    <Input
                      type="number"
                      min={0}
                      value={form.pass_mark}
                      onChange={(e) => setForm({ ...form, pass_mark: e.target.value })}
                    />
                  </FormField>
                </div>
                <FormField label="Time limit in minutes (leave empty for no limit)">
                  <Input
                    type="number"
                    min={1}
                    max={600}
                    value={form.duration}
                    onChange={(e) => setForm({ ...form, duration: e.target.value })}
                  />
                </FormField>
                <Button type="submit" disabled={create.isPending}>
                  Create assessment
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
        <Card>
          <CardContent className="p-0">
            {assessments.isError ? (
              <ErrorState error={assessments.error} onRetry={() => assessments.refetch()} />
            ) : assessments.isPending ? (
              <Skeleton className="h-32" />
            ) : assessments.data.length === 0 ? (
              <EmptyState title="No assessments" description="Create the first assessment." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Assessment</TableHead>
                    <TableHead>Pass mark</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {assessments.data.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell>
                        {a.title}
                        <div className="text-xs text-muted-foreground">{pName.get(a.programme_id)}</div>
                      </TableCell>
                      <TableCell>
                        {a.pass_mark}/{a.max_score}
                        {a.duration_minutes ? ` · ${a.duration_minutes} min` : ''}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{a.status}</Badge>
                      </TableCell>
                      <TableCell>
                        {manage && a.status !== 'published' && (
                          <Button
                            size="sm"
                            onClick={() => setAssessmentStatus(a.id, 'published').then(refresh, fail)}
                          >
                            Publish
                          </Button>
                        )}
                        {manage && a.status === 'published' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setAssessmentStatus(a.id, 'retired').then(refresh, fail)}
                          >
                            Retire
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <QuestionBank assessments={assessments.data ?? []} canManage={manage} />

      <ChapterBank
        programmes={programmes.data ?? []}
        assessments={assessments.data ?? []}
        canManage={manage}
      />

      <ExamAttempts titles={aTitle} who={who} canVoid={can('assessment.record')} />

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Record a result</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-3 sm:grid-cols-4"
            onSubmit={(e) => {
              e.preventDefault()
              record.mutate()
            }}
          >
            <FormField label="Published assessment">
              <NativeSelect
                value={rec.assessment}
                onChange={(e) => setRec({ ...rec, assessment: e.target.value, enrolment: '' })}
                required
              >
                <option value="">Choose…</option>
                {(assessments.data ?? [])
                  .filter((a) => a.status === 'published')
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title}
                    </option>
                  ))}
              </NativeSelect>
            </FormField>
            <FormField label="Participant (active enrolment)">
              <NativeSelect
                value={rec.enrolment}
                onChange={(e) => setRec({ ...rec, enrolment: e.target.value })}
                required
              >
                <option value="">Choose…</option>
                {eligible.map((e) => (
                  <option key={e.id} value={e.id}>
                    {who(e.participant_id)}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label={`Score${chosen ? ` (max ${chosen.max_score})` : ''}`}>
              <Input
                type="number"
                min={0}
                step="0.5"
                value={rec.score}
                onChange={(e) => setRec({ ...rec, score: e.target.value })}
                required
              />
            </FormField>
            <FormField label="Notes">
              <Input value={rec.notes} onChange={(e) => setRec({ ...rec, notes: e.target.value })} />
            </FormField>
            <Button type="submit" className="sm:col-span-4" disabled={record.isPending}>
              Record result
            </Button>
          </form>
        </CardContent>
      </Card>

      {(results.data ?? []).length > 0 && (
        <Card className="mt-6">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Participant</TableHead>
                  <TableHead>Assessment</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Outcome</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(results.data ?? []).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{who(r.participant_id)}</TableCell>
                    <TableCell>{aTitle.get(r.assessment_id)}</TableCell>
                    <TableCell>{r.score}</TableCell>
                    <TableCell>
                      <Badge variant={r.outcome === 'pass' ? 'success' : 'muted'}>{r.outcome}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </>
  )
}
