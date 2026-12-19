import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Plus, Search, ShieldCheck, UserX, Users, X } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { RecordStatusBadge } from '@/components/common/StatusBadge'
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
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { FeesNotPaidBadge } from '@/features/commercial/FeesNotPaidBadge'
import { useAccess } from '@/features/access/AccessProvider'
import { canAssignRole, canInOrganisation } from '@/features/access/access-utils'
import {
  grantRole,
  listMembers,
  listOrganisations,
  listRoles,
  revokeRole,
  setAccountStatus,
  type MemberRow,
  type OrganisationRow,
  type RoleRow,
} from '@/services/admin'
import { toUserMessage } from '@/lib/utils'
import { ReasonDialog } from './ReasonDialog'

type PendingAction =
  | { kind: 'revoke'; assignmentId: string; roleName: string; person: string }
  | { kind: 'status'; userId: string; person: string; next: 'suspended' | 'active' }

export function AdminPeoplePage() {
  const { context, activeMembership } = useAccess()
  const queryClient = useQueryClient()
  const [orgId, setOrgId] = useState(activeMembership!.organisation.id)
  const [search, setSearch] = useState('')
  const [grantFor, setGrantFor] = useState<MemberRow | null>(null)
  const [pending, setPending] = useState<PendingAction | null>(null)

  const orgs = useQuery({ queryKey: ['organisations'], queryFn: listOrganisations })
  const roles = useQuery({ queryKey: ['roles'], queryFn: listRoles, staleTime: 5 * 60_000 })
  const members = useQuery({ queryKey: ['members', orgId], queryFn: () => listMembers(orgId) })

  const manageableOrgs = (orgs.data ?? []).filter((o) => canInOrganisation(context, 'admin.users.read', o.id))
  const org: OrganisationRow | undefined = orgs.data?.find((o) => o.id === orgId)
  const canManageAccounts = canInOrganisation(context, 'admin.users.manage', orgId)

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase()
    const list = members.data ?? []
    if (!term) return list
    return list.filter((m) =>
      [m.profile?.full_name, m.profile?.email, m.profile?.stdp_id].some((v) =>
        v?.toLowerCase().includes(term),
      ),
    )
  }, [members.data, search])

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['members', orgId] })
    void queryClient.invalidateQueries({ queryKey: ['admin-summary'] })
    void queryClient.invalidateQueries({ queryKey: ['audit'] })
  }

  const assignable = (member: MemberRow): RoleRow[] => {
    if (!org || !roles.data) return []
    const held = new Set(member.assignments.filter((a) => a.status === 'active').map((a) => a.role?.id))
    return roles.data.filter((r) => !held.has(r.id) && canAssignRole(context, r, org, member.user_id))
  }

  return (
    <>
      <PageHeader
        title="People & roles"
        description="One identity per person. Roles are granted per organisation membership; every change is recorded in the audit trail. You cannot change your own roles or account status."
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="sm:w-72">
          <Label htmlFor="org" className="sr-only">
            Organisation
          </Label>
          <NativeSelect id="org" value={orgId} onChange={(e) => setOrgId(e.target.value)}>
            {(manageableOrgs.length ? manageableOrgs : org ? [org] : []).map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            aria-label="Search people"
            placeholder="Search by name, e-mail or participant ID"
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <Card className="py-0">
        <CardContent className="px-0">
          {members.isPending ? (
            <div className="space-y-2 p-5">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          ) : members.isError ? (
            <div className="p-5">
              <ErrorState error={members.error} onRetry={() => members.refetch()} />
            </div>
          ) : rows.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<Users className="size-5" />}
                title={search ? 'No matching people' : 'No members yet'}
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Person</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead className="hidden md:table-cell">Membership</TableHead>
                  <TableHead>Roles</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((m) => {
                  const self = m.user_id === context?.profile?.id
                  const person = m.profile?.full_name ?? 'Unknown'
                  const options = assignable(m)
                  const active = m.assignments.filter((a) => a.status === 'active')
                  return (
                    <TableRow key={m.id}>
                      <TableCell>
                        <div className="font-medium">
                          {person} <FeesNotPaidBadge userId={m.user_id} className="ml-1" />
                          {self && (
                            <Badge variant="muted" className="ml-1">
                              You
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">{m.profile?.email}</div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {m.profile?.stdp_id}
                        </div>
                      </TableCell>
                      <TableCell>
                        <RecordStatusBadge status={m.profile?.account_status ?? 'pending'} />
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <RecordStatusBadge status={m.status} />
                      </TableCell>
                      <TableCell>
                        <div className="flex max-w-xs flex-wrap gap-1">
                          {active.length === 0 && (
                            <span className="text-xs text-muted-foreground">No active roles</span>
                          )}
                          {active.map((a) => {
                            const revocable =
                              !!a.role && !!org && canAssignRole(context, a.role, org, m.user_id)
                            return (
                              <Badge
                                key={a.id}
                                variant={a.role?.is_privileged ? 'info' : 'secondary'}
                                className="gap-1 pr-1"
                              >
                                {a.role?.is_privileged && <ShieldCheck aria-hidden />}
                                {a.role?.name}
                                {revocable && (
                                  <button
                                    type="button"
                                    className="rounded-sm p-0.5 hover:bg-foreground/10"
                                    aria-label={`Revoke ${a.role?.name} from ${person}`}
                                    onClick={() =>
                                      setPending({
                                        kind: 'revoke',
                                        assignmentId: a.id,
                                        roleName: a.role?.name ?? 'role',
                                        person,
                                      })
                                    }
                                  >
                                    <X className="size-3" />
                                  </button>
                                )}
                              </Badge>
                            )
                          })}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1.5">
                          {!self && options.length > 0 && m.status === 'active' && (
                            <Button size="sm" variant="outline" onClick={() => setGrantFor(m)}>
                              <Plus aria-hidden /> Role
                            </Button>
                          )}
                          {!self &&
                            canManageAccounts &&
                            m.profile &&
                            (m.profile.account_status === 'active' ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setPending({ kind: 'status', userId: m.user_id, person, next: 'suspended' })
                                }
                              >
                                <UserX aria-hidden /> Suspend
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setPending({ kind: 'status', userId: m.user_id, person, next: 'active' })
                                }
                              >
                                Reactivate
                              </Button>
                            ))}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <p className="mt-3 text-xs text-muted-foreground">
        Adding existing people to an organisation and invitation workflows are planned for Phase 02. New
        participants join through self-registration.
      </p>

      {grantFor && (
        <GrantRoleDialog
          member={grantFor}
          roles={assignable(grantFor)}
          onClose={() => setGrantFor(null)}
          onGranted={() => {
            setGrantFor(null)
            refresh()
          }}
        />
      )}

      <ReasonDialog
        open={pending?.kind === 'revoke'}
        onOpenChange={(o) => !o && setPending(null)}
        title="Revoke role"
        description={
          pending?.kind === 'revoke' ? (
            <>
              Revoke <strong>{pending.roleName}</strong> from {pending.person}? The assignment is kept in
              history as revoked.
            </>
          ) : null
        }
        confirmLabel="Revoke role"
        destructive
        onConfirm={async (reason) => {
          if (pending?.kind !== 'revoke') return
          await revokeRole(pending.assignmentId, reason)
          toast.success('Role revoked')
          refresh()
        }}
      />
      <ReasonDialog
        open={pending?.kind === 'status'}
        onOpenChange={(o) => !o && setPending(null)}
        title={
          pending?.kind === 'status' && pending.next === 'suspended'
            ? 'Suspend account'
            : 'Reactivate account'
        }
        description={
          pending?.kind === 'status' ? (
            pending.next === 'suspended' ? (
              <>
                Suspend {pending.person}? They lose access to every workspace immediately. Their records are
                preserved.
              </>
            ) : (
              <>Restore access for {pending.person}?</>
            )
          ) : null
        }
        confirmLabel={pending?.kind === 'status' && pending.next === 'suspended' ? 'Suspend' : 'Reactivate'}
        destructive={pending?.kind === 'status' && pending.next === 'suspended'}
        onConfirm={async (reason) => {
          if (pending?.kind !== 'status') return
          await setAccountStatus(pending.userId, pending.next, reason)
          toast.success(pending.next === 'suspended' ? 'Account suspended' : 'Account reactivated')
          refresh()
        }}
      />
    </>
  )
}

function GrantRoleDialog({
  member,
  roles,
  onClose,
  onGranted,
}: {
  member: MemberRow
  roles: RoleRow[]
  onClose: () => void
  onGranted: () => void
}) {
  const [roleId, setRoleId] = useState(roles[0]?.id ?? '')
  const mutation = useMutation({
    mutationFn: () => grantRole(member.id, roleId),
    onSuccess: () => {
      toast.success('Role granted')
      onGranted()
    },
  })
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Grant role</DialogTitle>
          <DialogDescription>
            Grant an additional role to {member.profile?.full_name}. Only roles you are authorised to assign
            are listed.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label htmlFor="role">Role</Label>
          <NativeSelect id="role" value={roleId} onChange={(e) => setRoleId(e.target.value)}>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
                {r.is_privileged ? ' (privileged)' : ''}
              </option>
            ))}
          </NativeSelect>
        </div>
        {mutation.isError && (
          <Alert variant="destructive">
            <AlertDescription>{toUserMessage(mutation.error)}</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!roleId || mutation.isPending} onClick={() => mutation.mutate()}>
            {mutation.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Grant role
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
