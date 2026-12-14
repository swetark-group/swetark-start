import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { toUserMessage } from '@/lib/utils'
import { listFaculty } from '@/services/faculty'
import { listCourses, listProgrammes } from '@/services/learning'
import { hasStarted } from '@/features/learning/schedule-utils'
import { listPeopleNames } from '@/services/learning-people'
import {
  addPathwayStep,
  cancelSession,
  listBookings,
  markAttendance,
  sendSessionReminders,
  createPathway,
  createSession,
  listPathways,
  listPathwaySteps,
  listSessions,
  MODE_LABEL,
  removePathwayStep,
  setPathwayStatus,
  type SessionMode,
} from '@/services/schedule'

export function AdminSchedulePage() {
  const qc = useQueryClient()
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const courses = useQuery({
    queryKey: ['learning', 'all-courses', (programmes.data ?? []).length],
    queryFn: async () => (await Promise.all((programmes.data ?? []).map((p) => listCourses(p.id)))).flat(),
    enabled: !!programmes.data?.length,
  })
  const sessions = useQuery({ queryKey: ['schedule', 'sessions'], queryFn: listSessions })
  const faculty = useQuery({ queryKey: ['faculty', 'list'], queryFn: listFaculty })
  const activeFaculty = (faculty.data ?? []).filter((f) => f.status === 'active')
  const names = useQuery({
    queryKey: ['schedule', 'names', activeFaculty.length],
    queryFn: () => listPeopleNames(activeFaculty.map((f) => f.user_id)),
    enabled: activeFaculty.length > 0,
  })
  const bookings = useQuery({ queryKey: ['schedule', 'bookings'], queryFn: listBookings })
  const bookedNames = useQuery({
    queryKey: ['schedule', 'booked-names', (bookings.data ?? []).length],
    queryFn: () => listPeopleNames((bookings.data ?? []).map((b) => b.participant_id)),
    enabled: (bookings.data ?? []).length > 0,
  })
  const pathways = useQuery({ queryKey: ['schedule', 'pathways'], queryFn: listPathways })
  const steps = useQuery({ queryKey: ['schedule', 'steps'], queryFn: listPathwaySteps })
  const refresh = () => qc.invalidateQueries({ queryKey: ['schedule'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const mark = useMutation({
    mutationFn: (v: { id: string; present: boolean }) => markAttendance(v.id, v.present),
    onSuccess: () => void refresh(),
    onError: fail,
  })
  const cTitle = new Map((courses.data ?? []).map((c) => [c.id, c.title]))
  const pName = new Map((programmes.data ?? []).map((p) => [p.id, p.name]))
  const who = (id: string | null) => (id ? (names.data?.get(id) ?? 'Faculty') : '—')

  const [s, setS] = useState({
    course_id: '',
    starts_at: '',
    ends_at: '',
    mode: 'online' as SessionMode,
    location: '',
    facilitator_id: '',
    capacity: '',
  })
  const [cancelId, setCancelId] = useState<string | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [pw, setPw] = useState({ code: '', name: '', description: '' })
  const [step, setStep] = useState({ pathway: '', programme: '', sequence: '' })

  const addSession = useMutation({
    mutationFn: () => createSession({ ...s, capacity: s.capacity ? Number(s.capacity) : undefined }),
    onSuccess: () => {
      toast.success('Session scheduled')
      setS({ ...s, starts_at: '', ends_at: '', location: '' })
      void refresh()
    },
    onError: fail,
  })
  const cancel = useMutation({
    mutationFn: () => cancelSession(cancelId!, cancelReason),
    onSuccess: () => {
      setCancelId(null)
      setCancelReason('')
      void refresh()
    },
    onError: fail,
  })
  const addPathway = useMutation({
    mutationFn: () => createPathway(pw),
    onSuccess: () => {
      toast.success('Pathway created as a draft')
      setPw({ code: '', name: '', description: '' })
      void refresh()
    },
    onError: fail,
  })
  const addStep = useMutation({
    mutationFn: () => addPathwayStep(step.pathway, step.programme, Number(step.sequence)),
    onSuccess: () => {
      setStep({ ...step, programme: '', sequence: '' })
      void refresh()
    },
    onError: fail,
  })
  const removeStep = useMutation({
    mutationFn: removePathwayStep,
    onSuccess: () => void refresh(),
    onError: fail,
  })
  const setStatus = useMutation({
    mutationFn: (v: { id: string; status: 'draft' | 'published' | 'retired' }) =>
      setPathwayStatus(v.id, v.status),
    onSuccess: () => void refresh(),
    onError: fail,
  })

  if (sessions.isError) return <ErrorState error={sessions.error} onRetry={() => sessions.refetch()} />
  return (
    <>
      <PageHeader
        title="Schedule and pathways"
        description="Dated course sessions and ordered learning pathways. Proposed designs PD-05.2 and PD-05.3."
      />
      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Schedule a session</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="grid gap-3 sm:grid-cols-3"
              onSubmit={(e) => {
                e.preventDefault()
                addSession.mutate()
              }}
            >
              <FormField label="Course">
                <NativeSelect
                  value={s.course_id}
                  onChange={(e) => setS({ ...s, course_id: e.target.value })}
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
              <FormField label="Starts">
                <Input
                  type="datetime-local"
                  value={s.starts_at}
                  onChange={(e) => setS({ ...s, starts_at: e.target.value })}
                  required
                />
              </FormField>
              <FormField label="Ends">
                <Input
                  type="datetime-local"
                  value={s.ends_at}
                  onChange={(e) => setS({ ...s, ends_at: e.target.value })}
                  required
                />
              </FormField>
              <FormField label="Mode">
                <NativeSelect
                  value={s.mode}
                  onChange={(e) => setS({ ...s, mode: e.target.value as SessionMode })}
                >
                  {Object.entries(MODE_LABEL).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
              <FormField label="Location or link">
                <Input value={s.location} onChange={(e) => setS({ ...s, location: e.target.value })} />
              </FormField>
              <FormField label="Facilitator (active faculty)">
                <NativeSelect
                  value={s.facilitator_id}
                  onChange={(e) => setS({ ...s, facilitator_id: e.target.value })}
                >
                  <option value="">None yet</option>
                  {activeFaculty.map((f) => (
                    <option key={f.user_id} value={f.user_id}>
                      {who(f.user_id)}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
              <FormField label="Seats (optional)">
                <Input
                  type="number"
                  min={1}
                  value={s.capacity}
                  onChange={(e) => setS({ ...s, capacity: e.target.value })}
                />
              </FormField>
              <Button type="submit" className="sm:col-span-3" disabled={addSession.isPending}>
                Schedule session
              </Button>
            </form>
          </CardContent>
        </Card>

        {(sessions.data ?? []).length > 0 && (
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Course</TableHead>
                    <TableHead>When</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead>Facilitator</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(sessions.data ?? []).map((x) => (
                    <TableRow key={x.id}>
                      <TableCell>{cTitle.get(x.course_id) ?? 'Course'}</TableCell>
                      <TableCell>
                        {new Date(x.starts_at).toLocaleString()} – {new Date(x.ends_at).toLocaleTimeString()}
                      </TableCell>
                      <TableCell>
                        {MODE_LABEL[x.mode]}
                        {x.location ? ` · ${x.location}` : ''}
                      </TableCell>
                      <TableCell>{who(x.facilitator_id)}</TableCell>
                      <TableCell>
                        <Badge variant={x.status === 'scheduled' ? 'success' : 'muted'}>{x.status}</Badge>
                      </TableCell>
                      <TableCell>
                        {x.status === 'scheduled' &&
                          (cancelId === x.id ? (
                            <form
                              className="flex gap-2"
                              onSubmit={(e) => {
                                e.preventDefault()
                                cancel.mutate()
                              }}
                            >
                              <Input
                                aria-label="Reason for cancelling"
                                placeholder="Reason (5+ characters)"
                                value={cancelReason}
                                onChange={(e) => setCancelReason(e.target.value)}
                                required
                                minLength={5}
                              />
                              <Button type="submit" size="sm">
                                Confirm
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setCancelId(null)}
                              >
                                Back
                              </Button>
                            </form>
                          ) : (
                            <span className="flex gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  sendSessionReminders(x.id).then(
                                    (n) =>
                                      toast.success(
                                        `Reminder sent to ${n} booked participant${n === 1 ? '' : 's'}`,
                                      ),
                                    fail,
                                  )
                                }
                              >
                                Send reminders
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => setCancelId(x.id)}>
                                Cancel session
                              </Button>
                            </span>
                          ))}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {(bookings.data ?? []).some((b) => b.status === 'booked') && (
          <Card>
            <CardHeader>
              <CardTitle>Bookings and attendance</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm">
              {(bookings.data ?? [])
                .filter((b) => b.status === 'booked')
                .map((b) => {
                  const sess = (sessions.data ?? []).find((x) => x.id === b.session_id)
                  const started = sess ? hasStarted(sess.starts_at) : false
                  return (
                    <div key={b.id} className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        {bookedNames.data?.get(b.participant_id) ?? 'Participant'} ·{' '}
                        {sess ? (cTitle.get(sess.course_id) ?? 'Course') : 'Session'}
                        {sess ? ` · ${new Date(sess.starts_at).toLocaleString()}` : ''}
                        {b.attendance ? ` · ${b.attendance}` : ''}
                      </span>
                      {started && (
                        <span className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => mark.mutate({ id: b.id, present: true })}
                          >
                            Present
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => mark.mutate({ id: b.id, present: false })}
                          >
                            Absent
                          </Button>
                        </span>
                      )}
                    </div>
                  )
                })}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Learning pathways</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <p className="text-sm text-muted-foreground">
              A pathway is an ordered list of programmes. It guides learners and does not block enrolment.
            </p>
            <form
              className="grid gap-3 sm:grid-cols-4"
              onSubmit={(e) => {
                e.preventDefault()
                addPathway.mutate()
              }}
            >
              <FormField label="Code (e.g. PATH-FIN)">
                <Input value={pw.code} onChange={(e) => setPw({ ...pw, code: e.target.value })} required />
              </FormField>
              <FormField label="Name">
                <Input value={pw.name} onChange={(e) => setPw({ ...pw, name: e.target.value })} required />
              </FormField>
              <FormField label="Description">
                <Input
                  value={pw.description}
                  onChange={(e) => setPw({ ...pw, description: e.target.value })}
                />
              </FormField>
              <Button type="submit" className="self-end" disabled={addPathway.isPending}>
                Create pathway
              </Button>
            </form>
            {(pathways.data ?? []).map((p) => (
              <div key={p.id} className="rounded-md border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">
                    {p.code} · {p.name}{' '}
                    <Badge variant={p.status === 'published' ? 'success' : 'muted'}>{p.status}</Badge>
                  </p>
                  <div className="flex gap-2">
                    {p.status !== 'published' && (
                      <Button size="sm" onClick={() => setStatus.mutate({ id: p.id, status: 'published' })}>
                        Publish
                      </Button>
                    )}
                    {p.status === 'published' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setStatus.mutate({ id: p.id, status: 'retired' })}
                      >
                        Retire
                      </Button>
                    )}
                  </div>
                </div>
                <ol className="mt-2 grid gap-1 text-sm">
                  {(steps.data ?? [])
                    .filter((t) => t.pathway_id === p.id)
                    .map((t) => (
                      <li key={t.id} className="flex items-center justify-between">
                        <span>
                          {t.sequence}. {pName.get(t.programme_id) ?? 'Programme'}
                        </span>
                        <Button size="sm" variant="outline" onClick={() => removeStep.mutate(t.id)}>
                          Remove
                        </Button>
                      </li>
                    ))}
                </ol>
              </div>
            ))}
            {(pathways.data ?? []).length > 0 && (
              <form
                className="grid gap-3 sm:grid-cols-4"
                onSubmit={(e) => {
                  e.preventDefault()
                  addStep.mutate()
                }}
              >
                <FormField label="Pathway">
                  <NativeSelect
                    value={step.pathway}
                    onChange={(e) => setStep({ ...step, pathway: e.target.value })}
                    required
                  >
                    <option value="">Choose…</option>
                    {(pathways.data ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
                <FormField label="Programme">
                  <NativeSelect
                    value={step.programme}
                    onChange={(e) => setStep({ ...step, programme: e.target.value })}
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
                <FormField label="Step number">
                  <Input
                    type="number"
                    min={1}
                    value={step.sequence}
                    onChange={(e) => setStep({ ...step, sequence: e.target.value })}
                    required
                  />
                </FormField>
                <Button type="submit" className="self-end" disabled={addStep.isPending}>
                  Add step
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}
