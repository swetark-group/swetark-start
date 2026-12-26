import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { useAccess } from '@/features/access/AccessProvider'
import { toUserMessage } from '@/lib/utils'
import { listMembers } from '@/services/commercial'
import { assignRemedialPlan, listChapters, listRemedialPlans, withdrawRemedialPlan } from '@/services/exam'
import { listPeopleNames } from '@/services/learning-people'

/** A trainer or enrolment manager assigns a chapter to practise (proposed design PD-11.2). No AI, no scoring. */
export function RemedialPlansPage() {
  const qc = useQueryClient()
  const { context } = useAccess()
  const orgs = (context?.memberships ?? [])
    .filter((m) => m.permissions.includes('learning.enrolments.manage'))
    .map((m) => ({ id: m.organisation.id, name: m.organisation.name }))
  const [f, setF] = useState({ org: '', participant: '', chapter: '', note: '', due: '' })
  const orgId = f.org || orgs[0]?.id || ''
  const plans = useQuery({ queryKey: ['exam', 'remedial'], queryFn: listRemedialPlans })
  const chapters = useQuery({ queryKey: ['exam', 'chapters'], queryFn: listChapters })
  const members = useQuery({
    queryKey: ['commercial', 'members', orgId],
    queryFn: () => listMembers(orgId),
    enabled: !!orgId,
  })
  const ids = [
    ...(plans.data ?? []).map((p) => p.participant_id),
    ...(members.data ?? []).map((m) => m.user_id),
  ]
  const names = useQuery({
    queryKey: ['exam', 'remedial-names', ids.join(',')],
    queryFn: () => listPeopleNames(ids),
    enabled: ids.length > 0,
  })
  const who = (id: string) => names.data?.get(id) ?? 'Participant'
  const chTitle = new Map((chapters.data ?? []).map((c) => [c.id, c.title]))
  const refresh = () => qc.invalidateQueries({ queryKey: ['exam', 'remedial'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  if (plans.isError) return <ErrorState error={plans.error} onRetry={() => plans.refetch()} />
  return (
    <>
      <PageHeader
        title="Remedial plans"
        description="Assign a participant a chapter to practise, with a note and an optional due date. They see it under My exams, Mock tests, and mark it done. Proposed design PD-11.2."
      />
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Assign practice</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-3 sm:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault()
              assignRemedialPlan({
                org: orgId,
                participant: f.participant,
                chapter: f.chapter,
                note: f.note || null,
                dueOn: f.due || null,
              }).then(() => {
                toast.success('Practice assigned')
                setF({ ...f, note: '', due: '' })
                void refresh()
              }, fail)
            }}
          >
            {orgs.length > 1 && (
              <FormField label="Organisation">
                <NativeSelect
                  value={orgId}
                  onChange={(e) => setF({ ...f, org: e.target.value, participant: '' })}
                >
                  {orgs.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
            )}
            <FormField label="Participant">
              <NativeSelect
                value={f.participant}
                onChange={(e) => setF({ ...f, participant: e.target.value })}
                required
              >
                <option value="">Choose…</option>
                {(members.data ?? []).map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {who(m.user_id)}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Chapter">
              <NativeSelect
                value={f.chapter}
                onChange={(e) => setF({ ...f, chapter: e.target.value })}
                required
              >
                <option value="">Choose…</option>
                {(chapters.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Note (optional)">
              <Input maxLength={1000} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
            </FormField>
            <FormField label="Due date (optional)">
              <Input type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} />
            </FormField>
            <div className="flex items-end">
              <Button type="submit">Assign</Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="grid gap-2 p-4 text-sm">
          {(plans.data ?? []).length === 0 && <p className="text-muted-foreground">No plans assigned yet.</p>}
          {(plans.data ?? []).map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-2 border-b pb-2">
              <span>
                {who(p.participant_id)} · {chTitle.get(p.chapter_id) ?? 'Chapter'}
                {p.due_on ? ` · due ${p.due_on}` : ''}
              </span>
              <Badge variant="outline">{p.status}</Badge>
              {p.status === 'assigned' && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => withdrawRemedialPlan(p.id).then(refresh, fail)}
                >
                  Withdraw
                </Button>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </>
  )
}
