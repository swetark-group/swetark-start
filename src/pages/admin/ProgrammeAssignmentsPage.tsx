import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateTime, toUserMessage } from '@/lib/utils'
import {
  assignProgramme,
  endProgrammeAssignment,
  listAllProgrammes,
  programmeAdminOverview,
} from '@/services/programme-assignments'

/**
 * Which programmes each Programme Administrator may manage (PD-01.13, proposed). Only the Super Administrator opens this page.
 * A Programme Administrator sees every programme in lists but can act only on the ones assigned here, or created by them.
 */
export function ProgrammeAssignmentsPage() {
  const qc = useQueryClient()
  const overview = useQuery({ queryKey: ['programme-assignments'], queryFn: programmeAdminOverview })
  const programmes = useQuery({
    queryKey: ['programme-assignments', 'programmes'],
    queryFn: listAllProgrammes,
  })
  const [choice, setChoice] = useState<Record<string, string>>({})
  const refresh = () => void qc.invalidateQueries({ queryKey: ['programme-assignments'] })

  const assign = useMutation({
    mutationFn: ({ user, programme }: { user: string; programme: string }) =>
      assignProgramme(user, programme),
    onSuccess: () => {
      refresh()
      toast.success('Programme assigned')
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const end = useMutation({
    mutationFn: (id: string) => endProgrammeAssignment(id),
    onSuccess: () => {
      refresh()
      toast.success('Assignment ended')
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })

  const people = useMemo(() => {
    const map = new Map<string, { name: string; stdp: string; rows: NonNullable<typeof overview.data> }>()
    for (const r of overview.data ?? []) {
      const entry = map.get(r.user_id) ?? { name: r.full_name, stdp: r.stdp_id, rows: [] }
      if (r.assignment_id) entry.rows.push(r)
      map.set(r.user_id, entry)
    }
    return [...map.entries()]
  }, [overview.data])

  if (overview.isError) return <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />

  return (
    <div>
      <PageHeader
        title="Programme assignments"
        description="A Programme Administrator can open and change only the programmes assigned here, or ones they created themselves. Every other role is unaffected."
      />
      {overview.isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : people.length === 0 ? (
        <EmptyState
          title="No Programme Administrators yet"
          description="When someone is given the Programme Administrator role they appear here, and you can assign their programmes."
        />
      ) : (
        <div className="space-y-4">
          {people.map(([userId, p]) => {
            const taken = new Set(p.rows.map((r) => r.programme_id))
            const options = (programmes.data ?? []).filter((x) => !taken.has(x.id))
            const selected = choice[userId] ?? ''
            return (
              <Card key={userId}>
                <CardHeader>
                  <CardTitle className="text-base">
                    {p.name} <span className="text-sm font-normal text-muted-foreground">{p.stdp}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {p.rows.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No programme assigned yet. They can see lists but change nothing.
                    </p>
                  ) : (
                    <ul className="divide-y rounded-md border">
                      {p.rows.map((r) => (
                        <li
                          key={r.assignment_id!}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
                        >
                          <span>
                            {r.programme_name}{' '}
                            {r.source === 'created' && <Badge variant="outline">Created by them</Badge>}
                            <span className="ml-2 text-xs text-muted-foreground">
                              since {formatDateTime(r.assigned_at)}
                            </span>
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={end.isPending}
                            onClick={() => end.mutate(r.assignment_id!)}
                            aria-label={`End access to ${r.programme_name} for ${p.name}`}
                          >
                            End access
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="sr-only" htmlFor={`pick-${userId}`}>
                      Programme to assign to {p.name}
                    </label>
                    <select
                      id={`pick-${userId}`}
                      className="h-9 min-w-56 rounded-md border bg-background px-2 text-sm"
                      value={selected}
                      onChange={(e) => setChoice((c) => ({ ...c, [userId]: e.target.value }))}
                    >
                      <option value="">Choose a programme…</option>
                      {options.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name}
                        </option>
                      ))}
                    </select>
                    <Button
                      size="sm"
                      disabled={!selected || assign.isPending}
                      onClick={() => {
                        assign.mutate({ user: userId, programme: selected })
                        setChoice((c) => ({ ...c, [userId]: '' }))
                      }}
                    >
                      Assign
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
