import { Fragment, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAccess } from '@/features/access/AccessProvider'
import { FeesNotPaidBadge } from '@/features/commercial/FeesNotPaidBadge'
import { toUserMessage } from '@/lib/utils'
import { draftInvoiceForEnrolment } from '@/services/commercial'
import { listCourseProgress, listCourses, listEnrolments, recordCourseProgress } from '@/services/learning'
import { listPeopleNames } from '@/services/learning-people'
import { programmeStudyProgress } from '@/services/progress'

/**
 * Who is enrolled and how far each person has got. Progress moves by itself as study material is opened and the final
 * exam is passed; a programme with no chapter PDF still has its course progress recorded here by hand.
 */
export function ParticipantsTab({ programmeId }: { programmeId: string }) {
  const qc = useQueryClient()
  const { can } = useAccess()
  const [open, setOpen] = useState<string | null>(null)
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const enrolments = useQuery({
    queryKey: ['learning', 'enrolments', programmeId],
    queryFn: () => listEnrolments(programmeId),
  })
  const ids = (enrolments.data ?? []).map((e) => e.participant_id)
  const names = useQuery({
    queryKey: ['learning', 'people', programmeId, ids.length],
    queryFn: () => listPeopleNames(ids),
    enabled: ids.length > 0,
  })
  const study = useQuery({
    queryKey: ['learning', 'study-progress', 'programme', programmeId],
    queryFn: () => programmeStudyProgress(programmeId),
  })
  const byEnrolment = new Map((study.data ?? []).map((s) => [s.enrolment_id, s]))
  const courses = useQuery({
    queryKey: ['learning', 'courses', programmeId],
    queryFn: () => listCourses(programmeId),
    enabled: !!open,
  })
  const progress = useQuery({
    queryKey: ['learning', 'progress', open],
    queryFn: () => listCourseProgress([open!]),
    enabled: !!open,
  })
  const record = useMutation({
    mutationFn: (v: { course: string; status: 'not_started' | 'in_progress' | 'completed' }) =>
      recordCourseProgress(open!, v.course, v.status),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['learning'] }),
    onError: fail,
  })

  if (enrolments.isError)
    return <ErrorState error={enrolments.error} onRetry={() => void enrolments.refetch()} />
  if (enrolments.isPending) return <Skeleton className="h-32" />
  if (enrolments.data.length === 0)
    return <EmptyState title="No one is enrolled yet" description="People appear here when they enrol." />

  return (
    <Card>
      <CardContent className="p-0">
        {study.isError && <ErrorState error={study.error} onRetry={() => void study.refetch()} />}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Participant</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Progress</TableHead>
              <TableHead>Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {enrolments.data.map((e) => {
              const who = names.data?.get(e.participant_id) ?? 'Participant'
              const s = byEnrolment.get(e.id)
              const byHand = e.status === 'active' && s?.chapters_total === 0
              return (
                <Fragment key={e.id}>
                  <TableRow>
                    <TableCell>
                      {who} <FeesNotPaidBadge userId={e.participant_id} className="ml-1" />
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{e.status}</Badge>
                    </TableCell>
                    <TableCell>
                      {s ? (
                        <span className="grid min-w-36 gap-1">
                          <span className="flex items-center gap-2">
                            <progress
                              className="h-2 w-24 accent-primary"
                              max={100}
                              value={Number(s.percent)}
                              aria-label={`Progress of ${who}`}
                            />
                            <strong>{Math.round(Number(s.percent))}%</strong>
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {s.passed
                              ? 'Passed'
                              : s.chapters_total > 0
                                ? s.chapters_total === 1
                                  ? `Study material ${s.chapters_opened ? 'opened' : 'not opened yet'}`
                                  : `${s.chapters_opened} of ${s.chapters_total} chapters opened`
                                : 'No chapter PDF yet'}
                          </span>
                        </span>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="flex flex-wrap gap-2">
                        {byHand && can('learning.enrolments.manage') && (
                          <Button
                            size="sm"
                            variant="outline"
                            aria-expanded={open === e.id}
                            onClick={() => setOpen(open === e.id ? null : e.id)}
                          >
                            Course progress
                          </Button>
                        )}
                        {e.status === 'active' && can('commercial.manage') && (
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
                    </TableCell>
                  </TableRow>
                  {open === e.id && (
                    <TableRow>
                      <TableCell colSpan={4}>
                        <div className="grid max-w-xl gap-2">
                          {(courses.data ?? []).length === 0 && (
                            <p className="text-sm text-muted-foreground">
                              This programme has no courses yet.
                            </p>
                          )}
                          {(courses.data ?? []).map((c) => (
                            <div key={c.id} className="flex items-center justify-between gap-2 text-sm">
                              <span>
                                {c.sequence}. {c.title}
                              </span>
                              <NativeSelect
                                aria-label={`Progress for ${c.title}`}
                                className="w-40"
                                value={
                                  progress.data?.find((x) => x.course_id === c.id)?.status ?? 'not_started'
                                }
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
                              </NativeSelect>
                            </div>
                          ))}
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              )
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
