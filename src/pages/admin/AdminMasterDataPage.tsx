import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Database as DatabaseIcon, Plus, Upload, Users } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAccess } from '@/features/access/AccessProvider'
import { STATUS_LABEL, STATUS_ORDER, type MasterDataStatus } from '@/features/masterdata/lifecycle'
import { MasterDataStatusBadge } from '@/features/masterdata/MasterDataStatusBadge'
import { ImportDialog } from '@/features/masterdata/ImportDialog'
import { RecordActions } from '@/features/masterdata/RecordActions'
import { RecordDetailSheet } from '@/features/masterdata/RecordDetailSheet'
import { RecordFormDialog } from '@/features/masterdata/RecordFormDialog'
import { StewardsDialog } from '@/features/masterdata/StewardsDialog'
import { formatDateTime } from '@/lib/utils'
import { listRecords, listRules, listTypes } from '@/services/masterData'

export function AdminMasterDataPage() {
  const { can } = useAccess()
  const [params, setParams] = useSearchParams()
  const [statusFilter, setStatusFilter] = useState<MasterDataStatus | 'all'>('all')
  const [search, setSearch] = useState('')
  const [proposing, setProposing] = useState(false)
  const [importing, setImporting] = useState(false)
  const [stewardsOpen, setStewardsOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const types = useQuery({ queryKey: ['master-data', 'types'], queryFn: listTypes })
  const rules = useQuery({ queryKey: ['master-data', 'rules'], queryFn: listRules })

  const type = useMemo(
    () => types.data?.find((t) => t.code === params.get('type')) ?? types.data?.[0],
    [types.data, params],
  )
  const records = useQuery({
    queryKey: ['master-data', 'records', type?.id],
    queryFn: () => listRecords(type!.id),
    enabled: !!type,
  })

  const byId = useMemo(() => new Map((records.data ?? []).map((r) => [r.id, r])), [records.data])
  const counts = useMemo(() => {
    const c = new Map<MasterDataStatus, number>()
    for (const r of records.data ?? []) c.set(r.status, (c.get(r.status) ?? 0) + 1)
    return c
  }, [records.data])
  const visible = (records.data ?? []).filter(
    (r) =>
      (statusFilter === 'all' || r.status === statusFilter) &&
      (search.trim() === '' ||
        `${r.identifier} ${r.name}`.toLowerCase().includes(search.trim().toLowerCase())),
  )
  const selected = selectedId ? (byId.get(selectedId) ?? null) : null

  return (
    <>
      <PageHeader
        title="Master data"
        description="Governed reference data (decisions 10.85–10.88): every record has a permanent identifier, an accountable lifecycle, and is merged rather than deleted."
        actions={
          <>
            {type && can('masterdata.read') && (
              <Button variant="outline" onClick={() => setStewardsOpen(true)}>
                <Users aria-hidden /> Stewards
              </Button>
            )}
            {type && can('masterdata.propose') && (
              <Button variant="outline" onClick={() => setImporting(true)}>
                <Upload aria-hidden /> Import CSV
              </Button>
            )}
            {type && can('masterdata.propose') && (
              <Button onClick={() => setProposing(true)}>
                <Plus aria-hidden /> Propose record
              </Button>
            )}
          </>
        }
      />

      {types.isError ? (
        <ErrorState error={types.error} onRetry={() => types.refetch()} />
      ) : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(12rem,16rem)_minmax(10rem,14rem)_1fr]">
            <div>
              <label htmlFor="md-type" className="mb-1.5 block text-sm font-medium">
                Master-data type
              </label>
              <NativeSelect
                id="md-type"
                value={type?.code ?? ''}
                disabled={!types.data}
                onChange={(e) => {
                  setParams({ type: e.target.value })
                  setStatusFilter('all')
                  setSelectedId(null)
                }}
              >
                {(types.data ?? []).map((t) => (
                  <option key={t.id} value={t.code}>
                    {t.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div>
              <label htmlFor="md-status" className="mb-1.5 block text-sm font-medium">
                Status
              </label>
              <NativeSelect
                id="md-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as MasterDataStatus | 'all')}
              >
                <option value="all">All statuses ({records.data?.length ?? 0})</option>
                {STATUS_ORDER.filter((s) => counts.has(s)).map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]} ({counts.get(s)})
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div>
              <label htmlFor="md-search" className="mb-1.5 block text-sm font-medium">
                Search
              </label>
              <Input
                id="md-search"
                type="search"
                placeholder="Identifier or name"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          {type && <p className="mb-4 text-sm text-muted-foreground">{type.description}</p>}

          <Card className="py-0">
            <CardContent className="px-0">
              {types.isPending || records.isPending || rules.isPending ? (
                <div className="space-y-2 p-5">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-9" />
                  ))}
                </div>
              ) : records.isError || rules.isError ? (
                <div className="p-5">
                  <ErrorState
                    error={records.error ?? rules.error}
                    onRetry={() => {
                      void records.refetch()
                      void rules.refetch()
                    }}
                  />
                </div>
              ) : visible.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={<DatabaseIcon className="size-5" />}
                    title={
                      records.data.length === 0
                        ? `No ${type?.name.toLowerCase() ?? 'records'} have been proposed yet`
                        : 'No records match these filters'
                    }
                    description={
                      records.data.length === 0 && can('masterdata.propose')
                        ? 'Use “Propose record” to add the first one. It will be reviewed before it can be used.'
                        : undefined
                    }
                  />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Identifier</TableHead>
                      <TableHead>Name</TableHead>
                      {type?.is_hierarchical && (
                        <TableHead className="hidden md:table-cell">Parent</TableHead>
                      )}
                      <TableHead>Status</TableHead>
                      <TableHead className="hidden lg:table-cell">Updated</TableHead>
                      <TableHead className="w-12">
                        <span className="sr-only">Actions</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visible.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-mono text-xs">{r.identifier}</TableCell>
                        <TableCell className="font-medium">
                          <button
                            type="button"
                            className="rounded-sm text-left underline-offset-4 hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                            onClick={() => setSelectedId(r.id)}
                          >
                            {r.name}
                          </button>
                        </TableCell>
                        {type?.is_hierarchical && (
                          <TableCell className="hidden text-muted-foreground md:table-cell">
                            {r.parent_id ? (byId.get(r.parent_id)?.name ?? '—') : '—'}
                          </TableCell>
                        )}
                        <TableCell>
                          <MasterDataStatusBadge status={r.status} />
                        </TableCell>
                        <TableCell className="hidden text-muted-foreground lg:table-cell">
                          {formatDateTime(r.updated_at)}
                        </TableCell>
                        <TableCell>
                          {type && (
                            <RecordActions
                              record={r}
                              type={type}
                              rules={rules.data}
                              siblings={records.data}
                            />
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {type && (
        <>
          <RecordFormDialog
            open={proposing}
            onOpenChange={setProposing}
            type={type}
            parentOptions={(records.data ?? []).filter(
              (r) => r.status !== 'merged' && r.status !== 'archived',
            )}
          />
          <ImportDialog
            open={importing}
            onOpenChange={setImporting}
            type={type}
            existing={records.data ?? []}
          />
          <StewardsDialog open={stewardsOpen} onOpenChange={setStewardsOpen} type={type} />
        </>
      )}
      <RecordDetailSheet
        record={selected}
        parentName={selected?.parent_id ? byId.get(selected.parent_id)?.name : undefined}
        mergedIntoName={selected?.merged_into_id ? byId.get(selected.merged_into_id)?.name : undefined}
        onClose={() => setSelectedId(null)}
      />
    </>
  )
}
