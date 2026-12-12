import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { toUserMessage } from '@/lib/utils'
import { decideEmployerVerification, employerInbox } from '@/services/passport'

export function EmployerVerificationsPage() {
  const qc = useQueryClient()
  const [notes, setNotes] = useState<Record<string, string>>({})
  const inbox = useQuery({ queryKey: ['passport', 'employer-inbox'], queryFn: employerInbox })
  const decide = useMutation({
    mutationFn: (v: { id: string; confirm: boolean }) =>
      decideEmployerVerification(v.id, v.confirm, (notes[v.id] ?? '').trim() || null),
    onSuccess: () => {
      toast.success('Decision recorded')
      void qc.invalidateQueries({ queryKey: ['passport'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  if (inbox.isError) return <ErrorState error={inbox.error} onRetry={() => inbox.refetch()} />
  return (
    <>
      <PageHeader
        title="Confirm employment claims"
        description="People who named your organisation asked you to confirm one entry from their passport. You see only that entry. Confirm what you can vouch for, or dispute it with a reason. Proposed design PD-03.8."
      />
      {inbox.isPending ? (
        <Skeleton className="h-32" />
      ) : inbox.data.length === 0 ? (
        <EmptyState
          title="Nothing to confirm"
          description="Requests addressed to your organisation appear here."
        />
      ) : (
        <div className="grid gap-4">
          {inbox.data.map((r) => (
            <Card key={r.request_id}>
              <CardContent className="grid gap-2 p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">
                    {r.person_name} — {r.title}
                  </p>
                  <Badge
                    variant={
                      r.status === 'requested'
                        ? 'warning'
                        : r.status === 'confirmed'
                          ? 'success'
                          : 'destructive'
                    }
                  >
                    {r.status === 'requested'
                      ? 'Waiting'
                      : r.status === 'confirmed'
                        ? 'Confirmed'
                        : 'Disputed'}
                  </Badge>
                </div>
                <p className="text-muted-foreground">
                  {r.kind}
                  {r.issuer_name ? ` · ${r.issuer_name}` : ''}
                  {r.start_date ? ` · from ${r.start_date}` : ''}
                  {r.end_date ? ` to ${r.end_date}` : ''} · for {r.employer_name}
                </p>
                {r.status === 'requested' ? (
                  <>
                    <Textarea
                      rows={2}
                      aria-label={`Note for ${r.person_name} (required to dispute)`}
                      placeholder="Note (required if you dispute)"
                      value={notes[r.request_id] ?? ''}
                      onChange={(e) => setNotes({ ...notes, [r.request_id]: e.target.value })}
                    />
                    <div className="flex gap-2">
                      <Button
                        disabled={decide.isPending}
                        onClick={() => decide.mutate({ id: r.request_id, confirm: true })}
                      >
                        Confirm
                      </Button>
                      <Button
                        variant="outline"
                        disabled={decide.isPending}
                        onClick={() => decide.mutate({ id: r.request_id, confirm: false })}
                      >
                        Dispute
                      </Button>
                    </div>
                  </>
                ) : (
                  r.decision_note && <p className="text-muted-foreground">Note: {r.decision_note}</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  )
}
