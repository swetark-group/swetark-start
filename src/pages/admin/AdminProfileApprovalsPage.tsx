import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDateTime, toUserMessage } from '@/lib/utils'
import { listProfileApprovals, reviewProfile, type ApprovalStatus } from '@/services/profile-approval'
import { ReasonDialog } from './ReasonDialog'

const VARIANT = { pending: 'info', approved: 'success', rejected: 'destructive' } as const
const FILTERS: { value: ApprovalStatus | null; label: string }[] = [
  { value: 'pending', label: 'Waiting' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'approved', label: 'Approved' },
]

/** Approve or reject a person's profile. Until approved, a person can see all courses but cannot enrol (proposed design PD-13.9). */
export function AdminProfileApprovalsPage() {
  const qc = useQueryClient()
  const [filter, setFilter] = useState<ApprovalStatus>('pending')
  const [rejecting, setRejecting] = useState<string | null>(null)
  const list = useQuery({
    queryKey: ['profile-approvals', filter],
    queryFn: () => listProfileApprovals(filter),
  })
  const decide = useMutation({
    mutationFn: ({ id, approve, note }: { id: string; approve: boolean; note: string }) =>
      reviewProfile(id, approve, note),
    onSuccess: () => {
      toast.success('Decision saved')
      void qc.invalidateQueries({ queryKey: ['profile-approvals'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  return (
    <>
      <PageHeader
        title="Profile approvals"
        description="New people can see every course but cannot enrol until you approve their profile. Check the name and e-mail, then approve or reject. Approving a student request approves the profile too."
      />
      <div className="mb-4 flex gap-2" role="group" aria-label="Show">
        {FILTERS.map((f) => (
          <Button
            key={f.label}
            size="sm"
            variant={filter === f.value ? 'default' : 'outline'}
            aria-pressed={filter === f.value}
            onClick={() => setFilter(f.value!)}
          >
            {f.label}
          </Button>
        ))}
      </div>
      {list.isPending && <Skeleton className="h-32 w-full" />}
      {list.isError && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {list.data && list.data.length === 0 && <EmptyState title="Nobody here" />}
      {list.data && list.data.length > 0 && (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Person</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.map((r) => (
                  <TableRow key={r.user_id}>
                    <TableCell>
                      {r.full_name}
                      <span className="block text-xs text-muted-foreground">
                        {r.email} · {r.stdp_id}
                      </span>
                    </TableCell>
                    <TableCell>{formatDateTime(r.joined_at)}</TableCell>
                    <TableCell>
                      <Badge variant={VARIANT[r.approval_status as ApprovalStatus]}>
                        {r.approval_status}
                      </Badge>
                      {r.approval_note && (
                        <span className="block text-xs text-muted-foreground">{r.approval_note}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {r.approval_status !== 'approved' && (
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            disabled={decide.isPending}
                            onClick={() => decide.mutate({ id: r.user_id, approve: true, note: '' })}
                          >
                            Approve
                          </Button>
                          {r.approval_status === 'pending' && (
                            <Button size="sm" variant="outline" onClick={() => setRejecting(r.user_id)}>
                              Reject
                            </Button>
                          )}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
      {rejecting && (
        <ReasonDialog
          open
          onOpenChange={(o) => !o && setRejecting(null)}
          title="Reject this profile"
          description="Say why, so the person knows what to fix. They can see the reason."
          confirmLabel="Reject"
          destructive
          onConfirm={(reason) => decide.mutateAsync({ id: rejecting, approve: false, note: reason })}
        />
      )}
    </>
  )
}
