import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { toUserMessage } from '@/lib/utils'
import { listProgrammes } from '@/services/learning'
import { listPeopleNames } from '@/services/learning-people'
import { decideNomination, listNominations } from '@/services/partner'

/** Learning administrators accept or decline partner nominations (proposed design PD-07.3). Accepting does not enrol anyone. */
export function NominationsReview() {
  const qc = useQueryClient()
  const [reason, setReason] = useState<Record<string, string>>({})
  const noms = useQuery({ queryKey: ['partner', 'nominations'], queryFn: listNominations })
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const names = useQuery({
    queryKey: ['partner', 'names', (noms.data ?? []).length],
    queryFn: () => listPeopleNames((noms.data ?? []).map((n) => n.participant_id)),
    enabled: !!noms.data?.length,
  })
  const progName = new Map((programmes.data ?? []).map((p) => [p.id, p.name]))
  const decide = useMutation({
    mutationFn: (v: { id: string; accept: boolean }) => decideNomination(v.id, v.accept, reason[v.id] ?? ''),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['partner'] }),
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const open = (noms.data ?? []).filter((n) => n.status === 'nominated')
  if (!noms.data || noms.data.length === 0) return null
  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>Partner nominations</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2 text-sm">
        <p className="text-muted-foreground">
          Accepting tells the person they were nominated; they still request enrolment in the normal way.
        </p>
        {noms.data.map((n) => (
          <div key={n.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
            <span>
              {names.data?.get(n.participant_id) ?? 'Participant'} → {progName.get(n.programme_id)}
            </span>
            {n.status === 'nominated' && open.includes(n) ? (
              <span className="flex items-center gap-2">
                <Input
                  aria-label="Reason (needed to decline)"
                  className="w-44"
                  placeholder="Reason to decline"
                  value={reason[n.id] ?? ''}
                  onChange={(e) => setReason({ ...reason, [n.id]: e.target.value })}
                />
                <Button size="sm" onClick={() => decide.mutate({ id: n.id, accept: true })}>
                  Accept
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => decide.mutate({ id: n.id, accept: false })}
                >
                  Decline
                </Button>
              </span>
            ) : (
              <Badge variant="outline">{n.status}</Badge>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
