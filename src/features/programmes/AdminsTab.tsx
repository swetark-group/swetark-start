import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateTime, toUserMessage } from '@/lib/utils'
import {
  assignProgramme,
  endProgrammeAssignment,
  programmeAdminOverview,
} from '@/services/programme-assignments'

/**
 * Who may manage this programme (PD-01.13, proposed). Only the Super Administrator sees this. A Programme Administrator
 * can act only on programmes assigned here, or ones they created.
 */
export function AdminsTab({ programmeId }: { programmeId: string }) {
  const qc = useQueryClient()
  const overview = useQuery({ queryKey: ['programme-assignments'], queryFn: programmeAdminOverview })
  const [choice, setChoice] = useState('')
  const done = (message: string) => () => {
    void qc.invalidateQueries({ queryKey: ['programme-assignments'] })
    toast.success(message)
  }
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const assign = useMutation({
    mutationFn: (user: string) => assignProgramme(user, programmeId),
    onSuccess: () => {
      setChoice('')
      done('Administrator assigned')()
    },
    onError: fail,
  })
  const end = useMutation({
    mutationFn: endProgrammeAssignment,
    onSuccess: done('Access ended'),
    onError: fail,
  })

  if (overview.isError) return <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />
  if (overview.isPending) return <Skeleton className="h-32" />

  const here = overview.data.filter((r) => r.assignment_id && r.programme_id === programmeId)
  const taken = new Set(here.map((r) => r.user_id))
  const others = [...new Map(overview.data.map((r) => [r.user_id, r])).values()].filter(
    (r) => !taken.has(r.user_id),
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Programme administrators</CardTitle>
        <CardDescription>
          Assign any time. Only people who already hold the Programme Administrator role can be chosen (give
          the role in People &amp; roles).
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {here.length === 0 ? (
          <p className="text-sm text-muted-foreground">No one is assigned to this programme yet.</p>
        ) : (
          <ul className="divide-y rounded-md border">
            {here.map((r) => (
              <li
                key={r.assignment_id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
              >
                <span>
                  {r.full_name} <span className="text-xs text-muted-foreground">{r.stdp_id}</span>{' '}
                  {r.source === 'created' && <Badge variant="outline">Created it</Badge>}
                  <span className="ml-2 text-xs text-muted-foreground">
                    since {formatDateTime(r.assigned_at)}
                  </span>
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={end.isPending}
                  onClick={() => end.mutate(r.assignment_id!)}
                  aria-label={`End access for ${r.full_name}`}
                >
                  End access
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex max-w-xl flex-wrap items-end gap-2">
          <FormField label="Administrator to assign">
            <NativeSelect value={choice} onChange={(e) => setChoice(e.target.value)}>
              <option value="">Choose a person…</option>
              {others.map((r) => (
                <option key={r.user_id} value={r.user_id}>
                  {r.full_name} ({r.stdp_id})
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <Button disabled={!choice || assign.isPending} onClick={() => assign.mutate(choice)}>
            Assign
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
