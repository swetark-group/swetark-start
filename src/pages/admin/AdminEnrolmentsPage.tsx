import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { FeesNotPaidBadge } from '@/features/commercial/FeesNotPaidBadge'
import { useAccess } from '@/features/access/AccessProvider'
import { toUserMessage } from '@/lib/utils'
import { draftInvoiceForEnrolment } from '@/services/commercial'
import {
  decideEnrolment,
  listCourseProgress,
  listCourses,
  listEnrolments,
  listProgrammes,
  recordCourseProgress,
} from '@/services/learning'
import { listPeopleNames } from '@/services/learning-people'

export function AdminEnrolmentsPage() {
  const qc = useQueryClient()
  const { can } = useAccess()
  const canInvoice = can('commercial.manage')
  const [reason, setReason] = useState<Record<string, string>>({})
  const [open, setOpen] = useState<string | null>(null)
  const enrolments = useQuery({ queryKey: ['learning', 'enrolments'], queryFn: listEnrolments })
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const names = useQuery({
    queryKey: ['learning', 'people', (enrolments.data ?? []).length],
    queryFn: () => listPeopleNames((enrolments.data ?? []).map((e) => e.participant_id)),
    enabled: !!enrolments.data?.length,
  })
  const openEnrolment = enrolments.data?.find((e) => e.id === open)
  const courses = useQuery({
    queryKey: ['learning', 'courses', openEnrolment?.programme_id],
    queryFn: () => listCourses(openEnrolment!.programme_id),
    enabled: !!openEnrolment,
  })
  const progress = useQuery({
    queryKey: ['learning', 'progress', open],
    queryFn: () => listCourseProgress([open!]),
    enabled: !!open,
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ['learning'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const pName = new Map((programmes.data ?? []).map((p) => [p.id, p.name]))
  const who = (id: string) => names.data?.get(id) ?? 'Participant'

  const decide = useMutation({
    mutationFn: (v: { id: string; approve: boolean }) => decideEnrolment(v.id, v.approve, reason[v.id] ?? ''),
    onSuccess: () => void refresh(),
    onError: fail,
  })
  const record = useMutation({
    mutationFn: (v: { course: string; status: 'not_started' | 'in_progress' | 'completed' }) =>
      recordCourseProgress(open!, v.course, v.status),
    onSuccess: () => void refresh(),
    onError: fail,
  })

  return (
    <>
      <PageHeader
        title="Enrolments"
        description="Decide enrolment requests for your organisation and record course progress. You cannot decide your own enrolment. Proposed design PD-05."
      />
      {enrolments.isError ? (
        <ErrorState error={enrolments.error} onRetry={() => enrolments.refetch()} />
      ) : enrolments.isPending ? (
        <Skeleton className="h-32" />
      ) : enrolments.data.length === 0 ? (
        <EmptyState title="No enrolments" description="Requests appear here when participants enrol." />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Participant</TableHead>
                  <TableHead>Programme</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {enrolments.data.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>
                      {who(e.participant_id)} <FeesNotPaidBadge userId={e.participant_id} className="ml-1" />
                    </TableCell>
                    <TableCell>{pName.get(e.programme_id) ?? 'Programme'}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{e.status}</Badge>
                    </TableCell>
                    <TableCell>
                      {e.status === 'requested' ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <Input
                            aria-label={`Reason for ${who(e.participant_id)}`}
                            className="w-44"
                            placeholder="Reason (needed to decline)"
                            value={reason[e.id] ?? ''}
                            onChange={(ev) => setReason({ ...reason, [e.id]: ev.target.value })}
                          />
                          <Button size="sm" onClick={() => decide.mutate({ id: e.id, approve: true })}>
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => decide.mutate({ id: e.id, approve: false })}
                          >
                            Decline
                          </Button>
                        </div>
                      ) : e.status === 'active' ? (
                        <span className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setOpen(open === e.id ? null : e.id)}
                          >
                            Course progress
                          </Button>
                          {canInvoice && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                draftInvoiceForEnrolment(e.id).then(
                                  () =>
                                    toast.success(
                                      'Draft invoice created. Open Finance → Invoices to review and issue it.',
                                    ),
                                  fail,
                                )
                              }
                            >
                              Draft invoice
                            </Button>
                          )}
                        </span>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
      {openEnrolment && (
        <Card className="mt-6">
          <CardContent className="grid gap-2 pt-6">
            {(courses.data ?? []).map((c) => {
              const p = progress.data?.find((x) => x.course_id === c.id)
              return (
                <div key={c.id} className="flex items-center justify-between gap-2 text-sm">
                  <span>
                    {c.sequence}. {c.title}
                  </span>
                  <select
                    aria-label={`Progress for ${c.title}`}
                    className="rounded-md border bg-background px-2 py-1"
                    value={p?.status ?? 'not_started'}
                    onChange={(ev) =>
                      record.mutate({
                        course: c.id,
                        status: ev.target.value as 'not_started' | 'in_progress' | 'completed',
                      })
                    }
                  >
                    <option value="not_started">Not started</option>
                    <option value="in_progress">In progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}
    </>
  )
}
