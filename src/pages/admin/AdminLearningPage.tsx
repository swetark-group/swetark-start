import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAccess } from '@/features/access/AccessProvider'
import { AdminsTab } from '@/features/programmes/AdminsTab'
import { AssessmentTab } from '@/features/programmes/AssessmentTab'
import { ContentTab } from '@/features/programmes/ContentTab'
import { ParticipantsTab } from '@/features/programmes/ParticipantsTab'
import { cn, toUserMessage } from '@/lib/utils'
import { createProgramme, listProgrammes, type Programme } from '@/services/learning'

/**
 * Programmes, and everything about one programme in one place: its set-up, its participants and their progress, its
 * exam and its administrators (Project Authority, 26 Dec 2026).
 */
export function AdminLearningPage() {
  const qc = useQueryClient()
  const { can } = useAccess()
  const [params, setParams] = useSearchParams()
  const [form, setForm] = useState({ code: '', name: '', description: '', capacity: '' })
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const refresh = () => qc.invalidateQueries({ queryKey: ['learning'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const current = programmes.data?.find((p) => p.id === params.get('open'))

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
  if (current)
    return (
      <ProgrammeView
        programme={current}
        tab={params.get('tab')}
        onDeleted={() => setParams({})}
        key={current.id}
      />
    )

  const canCreate = can('learning.manage')
  return (
    <>
      <PageHeader
        title="Programmes"
        description="Open a programme to see its participants and their progress, its exam and its set-up. Only published programmes are visible to participants."
      />
      <div className={cn('grid gap-6', canCreate && 'lg:grid-cols-2')}>
        {canCreate && (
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
                <FormField label="Code (up to 30 characters)">
                  <Input
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    maxLength={30}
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
        )}

        <Card>
          <CardContent className="p-0">
            {programmes.isError ? (
              <ErrorState error={programmes.error} onRetry={() => programmes.refetch()} />
            ) : programmes.isPending ? (
              <Skeleton className="h-32" />
            ) : programmes.data.length === 0 ? (
              <EmptyState title="No programmes yet" description="Programmes appear here once created." />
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
                        <Button size="sm" variant="outline" asChild>
                          <Link to={`?open=${p.id}`} aria-label={`Open ${p.name}`}>
                            Open
                          </Link>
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
    </>
  )
}

function ProgrammeView({
  programme,
  tab,
  onDeleted,
}: {
  programme: Programme
  tab: string | null
  onDeleted: () => void
}) {
  const { can } = useAccess()
  const tabs = [
    {
      key: 'participants',
      label: 'Participants and progress',
      show: can('learning.enrolments.manage') || can('assessment.record'),
    },
    { key: 'assessment', label: 'Assessment', show: can('assessment.record') || can('assessment.manage') },
    { key: 'setup', label: 'Chapters and set-up', show: can('learning.manage') },
    { key: 'admins', label: 'Assign admin', show: can('programme.assign') },
  ].filter((t) => t.show)
  const active = tabs.find((t) => t.key === tab) ?? tabs[0]

  return (
    <>
      <PageHeader
        title={programme.name}
        description={`${programme.code} · ${programme.status}`}
        actions={
          <Button variant="outline" asChild>
            <Link to="/admin/programmes">
              <ArrowLeft aria-hidden /> All programmes
            </Link>
          </Button>
        }
      />
      <nav aria-label="Programme sections" className="mb-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Button key={t.key} size="sm" variant={t === active ? 'default' : 'outline'} asChild>
            <Link
              to={`/admin/programmes?open=${programme.id}&tab=${t.key}`}
              aria-current={t === active ? 'page' : undefined}
              replace
            >
              {t.label}
            </Link>
          </Button>
        ))}
      </nav>
      {active?.key === 'participants' && <ParticipantsTab programmeId={programme.id} />}
      {active?.key === 'assessment' && <AssessmentTab programmeId={programme.id} />}
      {active?.key === 'setup' && <ContentTab programme={programme} onDeleted={onDeleted} />}
      {active?.key === 'admins' && <AdminsTab programmeId={programme.id} />}
    </>
  )
}
