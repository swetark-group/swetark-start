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
import { useAccess } from '@/features/access/AccessProvider'
import { formatDateTime, toUserMessage } from '@/lib/utils'
import { lookupPeople } from '@/services/admin'
import { idCardUrl, listStudentRequests, reviewStudentRequest } from '@/services/students'
import { ReasonDialog } from './ReasonDialog'

const VARIANT = { pending: 'info', approved: 'success', rejected: 'destructive' } as const

/** Approve or reject student requests. Approval grants the Student role (proposed design PD-13.8). */
export function AdminStudentRequestsPage() {
  const { context } = useAccess()
  const qc = useQueryClient()
  const [deciding, setDeciding] = useState<{ id: string; approve: boolean } | null>(null)
  const list = useQuery({ queryKey: ['student-requests', 'all'], queryFn: listStudentRequests })
  const people = useQuery({
    queryKey: ['student-requests', 'people', list.data?.map((r) => r.user_id).join(',')],
    queryFn: () => lookupPeople([...new Set((list.data ?? []).map((r) => r.user_id))]),
    enabled: !!list.data && list.data.length > 0,
  })
  const decide = useMutation({
    mutationFn: ({ id, approve, note }: { id: string; approve: boolean; note: string }) =>
      reviewStudentRequest(id, approve, note),
    onSuccess: () => {
      toast.success('Decision saved')
      setDeciding(null)
      void qc.invalidateQueries({ queryKey: ['student-requests'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  return (
    <>
      <PageHeader
        title="Student requests"
        description="People who say they are students, with the institution, course and a photo of their ID card. Open the ID card, check it, then approve or reject. Approved students get courses marked free for students at no charge."
      />
      {list.isPending && <Skeleton className="h-32 w-full" />}
      {list.isError && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {list.data && list.data.length === 0 && <EmptyState title="No student requests" />}
      {list.data && list.data.length > 0 && (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Person</TableHead>
                  <TableHead>Institution and details</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      {people.data?.get(r.user_id)?.full_name ?? '…'}
                      <span className="block text-xs text-muted-foreground">
                        {formatDateTime(r.created_at)}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-xs whitespace-normal">
                      {r.institution}
                      {r.course && <span className="block text-xs text-muted-foreground">{r.course}</span>}
                      {r.id_card_path && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="mt-1"
                          onClick={() =>
                            idCardUrl(r.id_card_path!).then(
                              (u) => window.open(u, '_blank', 'noopener'),
                              (e) => toast.error(toUserMessage(e)),
                            )
                          }
                        >
                          View ID card
                        </Button>
                      )}
                      {r.id_card_removed_at && (
                        <span className="block text-xs text-muted-foreground">
                          ID card photo removed on {formatDateTime(r.id_card_removed_at)}
                        </span>
                      )}
                      {r.decision_note && (
                        <span className="block text-xs text-muted-foreground">
                          Decision: {r.decision_note}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={VARIANT[r.status as keyof typeof VARIANT]}>{r.status}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {r.status === 'pending' && r.user_id !== context?.profile?.id && (
                        <div className="flex justify-end gap-2">
                          <Button size="sm" onClick={() => setDeciding({ id: r.id, approve: true })}>
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setDeciding({ id: r.id, approve: false })}
                          >
                            Reject
                          </Button>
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
      {deciding && (
        <ReasonDialog
          open
          onOpenChange={(o) => !o && setDeciding(null)}
          title={deciding.approve ? 'Approve as student' : 'Reject the request'}
          description={
            deciding.approve
              ? 'They get the Student role. Courses marked free for students will be free for them.'
              : 'Say why, so the person knows what to fix.'
          }
          confirmLabel={deciding.approve ? 'Approve' : 'Reject'}
          destructive={!deciding.approve}
          onConfirm={(reason) =>
            decide.mutateAsync({ id: deciding.id, approve: deciding.approve, note: reason })
          }
        />
      )}
    </>
  )
}
