import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccess } from '@/features/access/AccessProvider'
import { formatDateTime, toUserMessage } from '@/lib/utils'
import {
  addAlias,
  getPeopleNames,
  listAliases,
  listHistory,
  setAliasStatus,
  type MasterDataRecord,
} from '@/services/masterData'
import { STATUS_LABEL } from './lifecycle'
import { MasterDataStatusBadge } from './MasterDataStatusBadge'
import { aliasSchema, type AliasValues } from './schemas'

function AddAliasForm({ recordId }: { recordId: string }) {
  const qc = useQueryClient()
  const form = useForm<{ alias: string }, unknown, AliasValues>({
    resolver: zodResolver(aliasSchema),
    defaultValues: { alias: '' },
  })
  const mutation = useMutation({
    mutationFn: (v: AliasValues) => addAlias(recordId, v.alias),
    onSuccess: async () => {
      toast.success('Alias added')
      form.reset()
      await qc.invalidateQueries({ queryKey: ['master-data', 'aliases', recordId] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  return (
    <form
      className="mt-3 flex items-start gap-2"
      onSubmit={form.handleSubmit((v) => mutation.mutate(v))}
      noValidate
    >
      <div className="grid flex-1 gap-1">
        <Input
          aria-label="New alias"
          placeholder="Add an alternative name…"
          maxLength={200}
          aria-invalid={form.formState.errors.alias ? true : undefined}
          {...form.register('alias')}
        />
        {form.formState.errors.alias && (
          <p className="text-xs font-medium text-destructive">{form.formState.errors.alias.message}</p>
        )}
      </div>
      <Button type="submit" variant="outline" disabled={mutation.isPending}>
        <Plus aria-hidden /> Add
      </Button>
    </form>
  )
}

/** Side panel: details, aliases and the full status history of one record. */
export function RecordDetailSheet({
  record,
  parentName,
  mergedIntoName,
  onClose,
}: {
  record: MasterDataRecord | null
  parentName?: string
  mergedIntoName?: string
  onClose: () => void
}) {
  const { can } = useAccess()
  const qc = useQueryClient()
  const id = record?.id
  const canManage = can('masterdata.manage')

  const aliases = useQuery({
    queryKey: ['master-data', 'aliases', id],
    queryFn: () => listAliases(id!),
    enabled: !!id,
  })
  const history = useQuery({
    queryKey: ['master-data', 'history', id],
    queryFn: () => listHistory(id!),
    enabled: !!id,
  })
  const actorIds = (history.data ?? []).map((h) => h.actor_id).filter((a): a is string => !!a)
  const names = useQuery({
    queryKey: ['master-data', 'actors', actorIds.join(',')],
    queryFn: () => getPeopleNames(actorIds),
    enabled: actorIds.length > 0,
  })

  const retire = useMutation({
    mutationFn: (a: { id: string; status: 'active' | 'inactive' }) => setAliasStatus(a.id, a.status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['master-data', 'aliases', id] }),
    onError: (e) => toast.error(toUserMessage(e)),
  })

  const editableAliases = !!record && record.status !== 'merged' && record.status !== 'archived'

  return (
    <Sheet open={!!record} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-[28rem] max-w-[95vw] overflow-y-auto bg-card p-6">
        {record && (
          <div className="grid gap-6">
            <div>
              <SheetTitle className="text-lg font-semibold">{record.name}</SheetTitle>
              <SheetDescription className="mt-1 flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs">{record.identifier}</span>
                <MasterDataStatusBadge status={record.status} />
              </SheetDescription>
            </div>

            <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Description</dt>
              <dd>{record.description || '—'}</dd>
              <dt className="text-muted-foreground">Parent</dt>
              <dd>{parentName ?? '—'}</dd>
              {record.status === 'merged' && (
                <>
                  <dt className="text-muted-foreground">Merged into</dt>
                  <dd>{mergedIntoName ?? 'Surviving record'}</dd>
                </>
              )}
              <dt className="text-muted-foreground">Latest reason</dt>
              <dd>{record.status_reason ?? '—'}</dd>
              <dt className="text-muted-foreground">Approved</dt>
              <dd>{record.approved_at ? formatDateTime(record.approved_at) : '—'}</dd>
              <dt className="text-muted-foreground">Created</dt>
              <dd>{formatDateTime(record.created_at)}</dd>
            </dl>

            <section aria-labelledby="aliases-heading">
              <h2 id="aliases-heading" className="text-sm font-semibold">
                Aliases
              </h2>
              {aliases.isPending ? (
                <Skeleton className="mt-2 h-8" />
              ) : aliases.isError ? (
                <ErrorState error={aliases.error} onRetry={() => aliases.refetch()} />
              ) : aliases.data.length === 0 ? (
                <p className="mt-1 text-sm text-muted-foreground">No aliases.</p>
              ) : (
                <ul className="mt-2 grid gap-1.5">
                  {aliases.data.map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className={a.status === 'inactive' ? 'text-muted-foreground line-through' : ''}>
                        {a.alias}
                      </span>
                      {canManage && editableAliases && (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={retire.isPending}
                          onClick={() =>
                            retire.mutate({ id: a.id, status: a.status === 'active' ? 'inactive' : 'active' })
                          }
                        >
                          {a.status === 'active' ? 'Retire' : 'Reactivate'}
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {canManage && editableAliases && <AddAliasForm recordId={record.id} />}
            </section>

            <section aria-labelledby="history-heading">
              <h2 id="history-heading" className="text-sm font-semibold">
                Status history
              </h2>
              {history.isPending ? (
                <Skeleton className="mt-2 h-16" />
              ) : history.isError ? (
                <ErrorState error={history.error} onRetry={() => history.refetch()} />
              ) : (
                <ol className="mt-2 grid gap-3 border-l pl-4">
                  {history.data.map((h) => (
                    <li key={h.id} className="text-sm">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {h.from_status && (
                          <>
                            <Badge variant="muted">{STATUS_LABEL[h.from_status]}</Badge>
                            <span aria-hidden>→</span>
                          </>
                        )}
                        <Badge variant="secondary">{STATUS_LABEL[h.to_status]}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatDateTime(h.occurred_at)}
                        {h.actor_id && names.data?.get(h.actor_id) ? ` · ${names.data.get(h.actor_id)}` : ''}
                      </p>
                      {h.reason && <p className="mt-0.5">{h.reason}</p>}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
