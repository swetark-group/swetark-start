import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Ellipsis, GitMerge, Pencil } from 'lucide-react'
import { toast } from 'sonner'
import { ReasonDialog } from '@/pages/admin/ReasonDialog'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAccess } from '@/features/access/AccessProvider'
import { useAuth } from '@/features/auth/AuthProvider'
import { toUserMessage } from '@/lib/utils'
import {
  transitionRecord,
  type MasterDataRecord,
  type MasterDataType,
  type TransitionRule,
} from '@/services/masterData'
import { availableActions, MERGEABLE, type AvailableAction } from './lifecycle'
import { MergeDialog } from './MergeDialog'
import { RecordFormDialog } from './RecordFormDialog'

/** Per-row lifecycle menu. Offers only what the person may do; the database re-checks everything. */
export function RecordActions({
  record,
  type,
  rules,
  siblings,
}: {
  record: MasterDataRecord
  type: MasterDataType
  rules: readonly TransitionRule[]
  siblings: MasterDataRecord[]
}) {
  const { can } = useAccess()
  const { user } = useAuth()
  const qc = useQueryClient()
  const [pending, setPending] = useState<AvailableAction | null>(null)
  const [merging, setMerging] = useState(false)
  const [editing, setEditing] = useState(false)

  const actions = availableActions({
    status: record.status,
    createdBy: record.created_by,
    userId: user?.id,
    rules,
    can,
  })
  const canMerge = can('masterdata.merge') && MERGEABLE.includes(record.status)
  const canEdit =
    (record.status !== 'merged' && record.status !== 'archived' && can('masterdata.manage')) ||
    (record.status === 'proposed' && record.created_by === user?.id && can('masterdata.propose'))

  const refresh = () => qc.invalidateQueries({ queryKey: ['master-data', 'records', record.type_id] })
  const direct = useMutation({
    mutationFn: (a: AvailableAction) => transitionRecord(record.id, a.rule.to_status, null),
    onSuccess: async (_d, a) => {
      toast.success(`${record.identifier}: ${a.label.toLowerCase()} done`)
      await refresh()
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })

  if (actions.length === 0 && !canMerge && !canEdit) return null

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Actions for ${record.identifier}`}>
            <Ellipsis aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>{record.identifier}</DropdownMenuLabel>
          {canEdit && (
            <DropdownMenuItem onSelect={() => setEditing(true)}>
              <Pencil aria-hidden /> Edit
            </DropdownMenuItem>
          )}
          {actions.map((a) => (
            <DropdownMenuItem
              key={a.rule.to_status}
              variant={a.destructive ? 'destructive' : undefined}
              onSelect={() => (a.rule.requires_reason ? setPending(a) : direct.mutate(a))}
            >
              {a.label}
            </DropdownMenuItem>
          ))}
          {canMerge && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setMerging(true)}>
                <GitMerge aria-hidden /> Merge into another record…
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {pending && (
        <ReasonDialog
          open
          onOpenChange={(o) => !o && setPending(null)}
          title={`${pending.label}: ${record.identifier}`}
          description={`${record.name} will move to “${pending.rule.to_status.replace(/_/g, ' ')}”. ${pending.rule.description}`}
          confirmLabel={pending.label}
          destructive={pending.destructive}
          onConfirm={async (reason) => {
            await transitionRecord(record.id, pending.rule.to_status, reason)
            toast.success(`${record.identifier}: ${pending.label.toLowerCase()} done`)
            await refresh()
          }}
        />
      )}
      {merging && <MergeDialog open onOpenChange={setMerging} source={record} candidates={siblings} />}
      {editing && (
        <RecordFormDialog
          open
          onOpenChange={setEditing}
          type={type}
          record={record}
          parentOptions={siblings.filter((s) => s.status !== 'merged' && s.status !== 'archived')}
        />
      )}
    </>
  )
}
