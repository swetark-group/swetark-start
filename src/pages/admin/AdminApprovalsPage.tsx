import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { useAccess } from '@/features/access/AccessProvider'
import { canInOrganisation } from '@/features/access/access-utils'
import { formatDateTime, toUserMessage } from '@/lib/utils'
import { listMembers, listRoles, lookupPeople } from '@/services/admin'
import {
  cancelApproval,
  decideApproval,
  listApprovals,
  requestRoleAssignment,
  type ApprovalRow,
} from '@/services/workflows'
import { ReasonDialog } from './ReasonDialog'

const VARIANT = { pending: 'info', approved: 'success', rejected: 'destructive', cancelled: 'muted' } as const

function payloadOf(row: ApprovalRow) {
  const p = (row.payload ?? {}) as { membership_id?: string; role_id?: string }
  return { membershipId: p.membership_id ?? '', roleId: p.role_id ?? '' }
}

export function AdminApprovalsPage() {
  const { context, activeMembership } = useAccess()
  const qc = useQueryClient()
  const [requesting, setRequesting] = useState(false)
  const [deciding, setDeciding] = useState<{ row: ApprovalRow; approve: boolean } | null>(null)
  const isApprover = !!context?.platform_permissions.includes('admin.privileged_roles.assign')
  const orgId = activeMembership!.organisation.id
  const canRequest = canInOrganisation(context, 'admin.roles.assign', orgId)

  const roles = useQuery({ queryKey: ['admin', 'roles'], queryFn: listRoles })
  const members = useQuery({ queryKey: ['admin', 'members', orgId], queryFn: () => listMembers(orgId) })
  const approvals = useQuery({ queryKey: ['admin', 'approvals'], queryFn: listApprovals })
  const people = useQuery({
    queryKey: ['admin', 'approval-people', approvals.data?.map((a) => a.requested_by).join(',')],
    queryFn: () => lookupPeople([...new Set((approvals.data ?? []).map((a) => a.requested_by))]),
    enabled: !!approvals.data,
  })

  const roleName = useMemo(() => new Map((roles.data ?? []).map((r) => [r.id, r.name])), [roles.data])
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'approvals'] })
  const cancel = useMutation({
    mutationFn: cancelApproval,
    onSuccess: () => {
      toast.success('Request cancelled')
      void refresh()
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })

  return (
    <>
      <PageHeader
        title="Role approvals"
        description="Privileged organisation roles are granted only after a platform administrator approves a justified request. Nobody can approve a request they raised, or a role for themselves."
        actions={
          canRequest && (
            <Button onClick={() => setRequesting(true)}>
              <Plus aria-hidden /> Request a role
            </Button>
          )
        }
      />
      {approvals.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : approvals.isError ? (
        <ErrorState error={approvals.error} onRetry={() => approvals.refetch()} />
      ) : approvals.data.length === 0 ? (
        <EmptyState title="No approval requests" />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Role</TableHead>
                  <TableHead>Requested by</TableHead>
                  <TableHead>Justification</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {approvals.data.map((a) => {
                  const { roleId } = payloadOf(a)
                  return (
                    <TableRow key={a.id}>
                      <TableCell>{roleName.get(roleId) ?? 'Role'}</TableCell>
                      <TableCell>
                        {people.data?.get(a.requested_by)?.full_name ?? '…'}
                        <span className="block text-xs text-muted-foreground">
                          {formatDateTime(a.created_at)}
                        </span>
                      </TableCell>
                      <TableCell className="max-w-xs whitespace-normal">
                        {a.justification}
                        {a.decision_reason && (
                          <span className="block text-xs text-muted-foreground">
                            Decision: {a.decision_reason}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={VARIANT[a.status]}>{a.status}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {a.status === 'pending' && (
                          <div className="flex justify-end gap-2">
                            {isApprover && a.requested_by !== context?.profile?.id && (
                              <>
                                <Button size="sm" onClick={() => setDeciding({ row: a, approve: true })}>
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setDeciding({ row: a, approve: false })}
                                >
                                  Reject
                                </Button>
                              </>
                            )}
                            {a.requested_by === context?.profile?.id && (
                              <Button size="sm" variant="outline" onClick={() => cancel.mutate(a.id)}>
                                Cancel
                              </Button>
                            )}
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {requesting && (
        <RequestDialog
          members={(members.data ?? []).filter(
            (m) => m.status === 'active' && m.user_id !== context?.profile?.id,
          )}
          roles={(roles.data ?? []).filter((r) => r.scope === 'organisation' && r.is_privileged)}
          onClose={() => {
            setRequesting(false)
            void refresh()
          }}
        />
      )}
      {deciding && (
        <ReasonDialog
          open
          onOpenChange={(o) => !o && setDeciding(null)}
          title={deciding.approve ? 'Approve request' : 'Reject request'}
          description={
            deciding.approve
              ? 'The role is granted immediately and the decision is recorded in the audit trail.'
              : 'The request is closed and nothing is granted.'
          }
          confirmLabel={deciding.approve ? 'Approve' : 'Reject'}
          destructive={!deciding.approve}
          onConfirm={async (reason) => {
            await decideApproval(deciding.row.id, deciding.approve, reason)
            toast.success(deciding.approve ? 'Request approved' : 'Request rejected')
            await qc.invalidateQueries({ queryKey: ['admin'] })
          }}
        />
      )}
    </>
  )
}

function RequestDialog({
  members,
  roles,
  onClose,
}: {
  members: { id: string; profile: { full_name: string; email: string | null } | null }[]
  roles: { id: string; name: string }[]
  onClose: () => void
}) {
  const [membershipId, setMembershipId] = useState(members[0]?.id ?? '')
  const [roleId, setRoleId] = useState(roles[0]?.id ?? '')
  const [justification, setJustification] = useState('')
  const mutation = useMutation({
    mutationFn: () => requestRoleAssignment(membershipId, roleId, justification.trim()),
    onSuccess: () => {
      toast.success('Request sent for approval')
      onClose()
    },
  })
  const valid = membershipId !== '' && roleId !== '' && justification.trim().length >= 10

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request a privileged role</DialogTitle>
          <DialogDescription>A platform administrator will review the request.</DialogDescription>
        </DialogHeader>
        <FormField label="Person">
          <NativeSelect value={membershipId} onChange={(e) => setMembershipId(e.target.value)}>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.profile?.full_name} ({m.profile?.email})
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField label="Role">
          <NativeSelect value={roleId} onChange={(e) => setRoleId(e.target.value)}>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField label="Justification" description="At least 10 characters.">
          <Textarea
            value={justification}
            maxLength={1000}
            onChange={(e) => setJustification(e.target.value)}
          />
        </FormField>
        {mutation.isError && (
          <Alert variant="destructive">
            <AlertDescription>{toUserMessage(mutation.error)}</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!valid || mutation.isPending} onClick={() => mutation.mutate()}>
            {mutation.isPending && <Loader2 className="animate-spin" aria-hidden />} Send request
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
