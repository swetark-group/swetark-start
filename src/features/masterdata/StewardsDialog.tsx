import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { ErrorState } from '@/components/common/States'
import { RecordStatusBadge } from '@/components/common/StatusBadge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccess } from '@/features/access/AccessProvider'
import { toUserMessage } from '@/lib/utils'
import {
  addSteward,
  endSteward,
  listAssignablePeople,
  listStewards,
  type MasterDataType,
  type StewardRole,
} from '@/services/masterData'

const ROLES: { value: StewardRole; label: string }[] = [
  { value: 'owner', label: 'Owner' },
  { value: 'administrator', label: 'Administrator' },
  { value: 'reviewer', label: 'Reviewer' },
  { value: 'approver', label: 'Approver' },
]

/** Named accountability for a master-data type (decision 10.86). */
export function StewardsDialog({
  open,
  onOpenChange,
  type,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  type: MasterDataType
}) {
  const { can } = useAccess()
  const qc = useQueryClient()
  const canManage = can('masterdata.manage')
  const [userId, setUserId] = useState('')
  const [role, setRole] = useState<StewardRole>('owner')

  const stewards = useQuery({
    queryKey: ['master-data', 'stewards', type.id],
    queryFn: () => listStewards(type.id),
    enabled: open,
  })
  const people = useQuery({
    queryKey: ['master-data', 'assignable-people'],
    queryFn: listAssignablePeople,
    enabled: open && canManage,
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ['master-data', 'stewards', type.id] })
  const add = useMutation({
    mutationFn: () => addSteward(type.id, userId, role),
    onSuccess: async () => {
      toast.success('Steward assigned')
      setUserId('')
      await refresh()
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const end = useMutation({
    mutationFn: (id: string) => endSteward(id),
    onSuccess: refresh,
    onError: (e) => toast.error(toUserMessage(e)),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Stewards — {type.name}</DialogTitle>
          <DialogDescription>
            People accountable for this master-data type. Ending an assignment keeps it in the history.
          </DialogDescription>
        </DialogHeader>
        {stewards.isPending ? (
          <Skeleton className="h-16" />
        ) : stewards.isError ? (
          <ErrorState error={stewards.error} onRetry={() => stewards.refetch()} />
        ) : stewards.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">No stewards have been assigned to this type yet.</p>
        ) : (
          <ul className="grid gap-2">
            {stewards.data.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 text-sm">
                <span>
                  <span className="font-medium">{s.user?.full_name || s.user?.email}</span>
                  <span className="ml-2 text-muted-foreground capitalize">{s.steward_role}</span>
                </span>
                <span className="flex items-center gap-2">
                  <RecordStatusBadge status={s.status} />
                  {canManage && s.status === 'active' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={end.isPending}
                      onClick={() => end.mutate(s.id)}
                    >
                      End
                    </Button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        {canManage && (
          <div className="grid gap-3 border-t pt-4">
            <FormField label="Person">
              <NativeSelect value={userId} onChange={(e) => setUserId(e.target.value)}>
                <option value="">Choose a person…</option>
                {(people.data ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name || p.email} ({p.stdp_id})
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Responsibility">
              <NativeSelect value={role} onChange={(e) => setRole(e.target.value as StewardRole)}>
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <Button disabled={!userId || add.isPending} onClick={() => add.mutate()}>
              {add.isPending && <Loader2 className="animate-spin" aria-hidden />}
              Assign steward
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
