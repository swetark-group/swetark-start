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
import { toUserMessage } from '@/lib/utils'
import {
  TIER_LABEL,
  allocateFaculty,
  decideFaculty,
  endAllocation,
  listAllocations,
  listFaculty,
  listPartnerships,
  setFacultyPartnership,
} from '@/services/faculty'
import { FacultyLevels } from '@/features/faculty/FacultyLevels'
import { listCourses, listProgrammes } from '@/services/learning'
import { listPeopleNames } from '@/services/learning-people'

export function AdminFacultyPage() {
  const qc = useQueryClient()
  const [reason, setReason] = useState<Record<string, string>>({})
  const [alloc, setAlloc] = useState({ course: '', faculty: '', role: 'lead' as 'lead' | 'support' })
  const faculty = useQuery({ queryKey: ['faculty', 'all'], queryFn: listFaculty })
  const allocations = useQuery({ queryKey: ['faculty', 'allocations'], queryFn: listAllocations })
  const partnerships = useQuery({ queryKey: ['partnerships'], queryFn: listPartnerships })
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const courses = useQuery({
    queryKey: ['learning', 'all-courses', (programmes.data ?? []).length],
    queryFn: async () => (await Promise.all((programmes.data ?? []).map((p) => listCourses(p.id)))).flat(),
    enabled: !!programmes.data?.length,
  })
  const names = useQuery({
    queryKey: ['faculty', 'people', (faculty.data ?? []).length],
    queryFn: () => listPeopleNames((faculty.data ?? []).map((f) => f.user_id)),
    enabled: !!faculty.data?.length,
  })
  const who = (id: string) => names.data?.get(id) ?? 'Person'
  const refresh = () => qc.invalidateQueries({ queryKey: ['faculty'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const active = (faculty.data ?? []).filter((f) => f.status === 'active')

  const decide = useMutation({
    mutationFn: (v: { id: string; action: 'approve' | 'reject' | 'suspend' | 'reactivate' }) =>
      decideFaculty(v.id, v.action, reason[v.id] ?? ''),
    onSuccess: () => void refresh(),
    onError: fail,
  })
  const allocate = useMutation({
    mutationFn: () => allocateFaculty(alloc.course, alloc.faculty, alloc.role),
    onSuccess: () => {
      toast.success('Faculty allocated')
      void refresh()
    },
    onError: fail,
  })

  return (
    <>
      <PageHeader
        title="Faculty"
        description="Decide faculty applications, allocate active faculty to courses and mark visiting faculty. You cannot decide your own application. Proposed design PD-06."
      />
      {faculty.isError ? (
        <ErrorState error={faculty.error} onRetry={() => faculty.refetch()} />
      ) : faculty.isPending ? (
        <Skeleton className="h-32" />
      ) : faculty.data.length === 0 ? (
        <EmptyState title="No faculty yet" description="Applications appear here." />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Person</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Visiting from</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {faculty.data.map((f) => (
                  <TableRow key={f.user_id}>
                    <TableCell>
                      {who(f.user_id)}
                      <div className="text-xs text-muted-foreground">{f.headline}</div>
                    </TableCell>
                    <TableCell>{TIER_LABEL[f.tier]}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{f.status}</Badge>
                    </TableCell>
                    <TableCell>
                      {f.status === 'active' ? (
                        <NativeSelect
                          aria-label={`Partnership for ${who(f.user_id)}`}
                          value={f.partnership_id ?? ''}
                          onChange={(e) =>
                            setFacultyPartnership(f.user_id, e.target.value || null).then(refresh, fail)
                          }
                        >
                          <option value="">None</option>
                          {(partnerships.data ?? [])
                            .filter((p) => p.status === 'active')
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.partnership_type} partnership
                              </option>
                            ))}
                        </NativeSelect>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        {f.status !== 'withdrawn' && f.status !== 'rejected' && (
                          <Input
                            aria-label={`Reason for ${who(f.user_id)}`}
                            className="w-40"
                            placeholder="Reason"
                            value={reason[f.user_id] ?? ''}
                            onChange={(e) => setReason({ ...reason, [f.user_id]: e.target.value })}
                          />
                        )}
                        {f.status === 'applied' && (
                          <>
                            <Button
                              size="sm"
                              onClick={() => decide.mutate({ id: f.user_id, action: 'approve' })}
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => decide.mutate({ id: f.user_id, action: 'reject' })}
                            >
                              Reject
                            </Button>
                          </>
                        )}
                        {f.status === 'active' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => decide.mutate({ id: f.user_id, action: 'suspend' })}
                          >
                            Suspend
                          </Button>
                        )}
                        {f.status === 'suspended' && (
                          <Button
                            size="sm"
                            onClick={() => decide.mutate({ id: f.user_id, action: 'reactivate' })}
                          >
                            Reactivate
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <FacultyLevels faculty={faculty.data ?? []} who={who} />

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Course allocations</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          {(allocations.data ?? []).map((a) => (
            <div key={a.id} className="flex items-center justify-between text-sm">
              <span>
                {who(a.faculty_id)} → {courses.data?.find((c) => c.id === a.course_id)?.title ?? 'Course'} (
                {a.role})
              </span>
              <Button size="sm" variant="ghost" onClick={() => endAllocation(a.id).then(refresh, fail)}>
                End
              </Button>
            </div>
          ))}
          <form
            className="grid gap-2 sm:grid-cols-4"
            onSubmit={(e) => {
              e.preventDefault()
              allocate.mutate()
            }}
          >
            <FormField label="Course">
              <NativeSelect
                value={alloc.course}
                onChange={(e) => setAlloc({ ...alloc, course: e.target.value })}
                required
              >
                <option value="">Choose…</option>
                {(courses.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Active faculty">
              <NativeSelect
                value={alloc.faculty}
                onChange={(e) => setAlloc({ ...alloc, faculty: e.target.value })}
                required
              >
                <option value="">Choose…</option>
                {active.map((f) => (
                  <option key={f.user_id} value={f.user_id}>
                    {who(f.user_id)}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Role">
              <NativeSelect
                value={alloc.role}
                onChange={(e) => setAlloc({ ...alloc, role: e.target.value as 'lead' | 'support' })}
              >
                <option value="lead">Lead</option>
                <option value="support">Support</option>
              </NativeSelect>
            </FormField>
            <Button type="submit" className="self-end" disabled={allocate.isPending}>
              Allocate
            </Button>
          </form>
        </CardContent>
      </Card>
    </>
  )
}
