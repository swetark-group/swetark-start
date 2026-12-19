import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, MailPlus } from 'lucide-react'
import { toast } from 'sonner'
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
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { FormField } from '@/components/common/FormField'
import { useAccess } from '@/features/access/AccessProvider'
import { canInOrganisation } from '@/features/access/access-utils'
import { formatDateTime, toUserMessage } from '@/lib/utils'
import { listOrganisations, listRoles } from '@/services/admin'
import { invitePerson, listInvitations, revokeInvitation, type InvitationRow } from '@/services/workflows'
import { ReasonDialog } from './ReasonDialog'

const VARIANT = {
  pending: 'info',
  accepted: 'success',
  revoked: 'muted',
  expired: 'warning',
} as const

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export function AdminInvitationsPage() {
  const { context, activeMembership } = useAccess()
  const qc = useQueryClient()
  const [orgId, setOrgId] = useState(activeMembership!.organisation.id)
  const [inviting, setInviting] = useState(false)
  const [revoking, setRevoking] = useState<InvitationRow | null>(null)

  const orgs = useQuery({ queryKey: ['admin', 'organisations'], queryFn: listOrganisations })
  const roles = useQuery({ queryKey: ['admin', 'roles'], queryFn: listRoles })
  const list = useQuery({ queryKey: ['admin', 'invitations', orgId], queryFn: () => listInvitations(orgId) })

  const orgOptions = (context?.memberships ?? []).filter((m) =>
    m.permissions.includes('admin.memberships.manage'),
  )
  const invitable = (roles.data ?? []).filter(
    (r) =>
      r.scope === 'organisation' &&
      (r.is_privileged
        ? !!context?.platform_permissions.includes('admin.privileged_roles.assign')
        : canInOrganisation(context, 'admin.roles.assign', orgId)),
  )

  return (
    <>
      <PageHeader
        title="Invitations"
        description="Add people to an organisation by e-mail. Someone who already has an account is added straight away; otherwise the role is applied once their e-mail address is confirmed. No e-mail is sent by SWETARK START itself: tell the person to register with that address."
        actions={
          <Button onClick={() => setInviting(true)} disabled={invitable.length === 0}>
            <MailPlus aria-hidden /> Invite person
          </Button>
        }
      />
      {orgOptions.length > 1 && (
        <div className="mb-4 max-w-sm">
          <FormField label="Organisation">
            <NativeSelect value={orgId} onChange={(e) => setOrgId(e.target.value)}>
              {orgOptions.map((m) => (
                <option key={m.organisation.id} value={m.organisation.id}>
                  {m.organisation.name}
                </option>
              ))}
            </NativeSelect>
          </FormField>
        </div>
      )}
      {list.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : list.data.length === 0 ? (
        <EmptyState title="No invitations yet" />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>E-mail</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell>{inv.email}</TableCell>
                    <TableCell>{inv.role?.name}</TableCell>
                    <TableCell>
                      <Badge variant={VARIANT[inv.status]}>{inv.status}</Badge>
                    </TableCell>
                    <TableCell>{inv.status === 'pending' ? formatDateTime(inv.expires_at) : '—'}</TableCell>
                    <TableCell className="text-right">
                      {inv.status === 'pending' && (
                        <Button size="sm" variant="outline" onClick={() => setRevoking(inv)}>
                          Revoke
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {inviting && (
        <InviteDialog
          organisationId={orgId}
          roles={invitable}
          onClose={() => {
            setInviting(false)
            void qc.invalidateQueries({ queryKey: ['admin', 'invitations'] })
          }}
          orgName={orgs.data?.find((o) => o.id === orgId)?.name ?? ''}
        />
      )}
      {revoking && (
        <ReasonDialog
          open
          onOpenChange={(o) => !o && setRevoking(null)}
          title="Revoke invitation"
          description={`The invitation for ${revoking.email} will no longer be applied.`}
          confirmLabel="Revoke invitation"
          destructive
          onConfirm={async (reason) => {
            await revokeInvitation(revoking.id, reason)
            toast.success('Invitation revoked')
            await qc.invalidateQueries({ queryKey: ['admin', 'invitations'] })
          }}
        />
      )}
    </>
  )
}

function InviteDialog({
  organisationId,
  orgName,
  roles,
  onClose,
}: {
  organisationId: string
  orgName: string
  roles: { id: string; name: string; is_privileged: boolean }[]
  onClose: () => void
}) {
  const [email, setEmail] = useState('')
  const [roleId, setRoleId] = useState(roles[0]?.id ?? '')
  const [note, setNote] = useState('')
  const mutation = useMutation({
    mutationFn: () =>
      invitePerson(organisationId, email.trim().toLowerCase(), roleId, note.trim() || undefined),
    onSuccess: (inv) => {
      toast.success(inv.status === 'accepted' ? 'Person added to the organisation' : 'Invitation created')
      onClose()
    },
  })
  const valid = EMAIL.test(email.trim()) && roleId !== ''

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite a person to {orgName}</DialogTitle>
          <DialogDescription>
            Privileged roles can only be invited by a platform administrator; organisation administrators
            request them on the Approvals page.
          </DialogDescription>
        </DialogHeader>
        <FormField label="E-mail address">
          <Input type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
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
        <FormField label="Note (optional)">
          <Textarea value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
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
            {mutation.isPending && <Loader2 className="animate-spin" aria-hidden />} Invite
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
