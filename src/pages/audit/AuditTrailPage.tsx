import { Fragment, useState } from 'react'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { ChevronDown, ChevronRight, ScrollText } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAccess } from '@/features/access/AccessProvider'
import { canInOrganisation } from '@/features/access/access-utils'
import { listAuditEvents, listOrganisations, lookupPeople } from '@/services/admin'
import { formatDateTime } from '@/lib/utils'

const PAGE = 50
const ALL = '__all__'

export function AuditTrailPage() {
  const { context, activeMembership } = useAccess()
  const platformAudit = !!context?.platform_permissions.includes('audit.read')
  const [orgId, setOrgId] = useState<string>(activeMembership!.organisation.id)
  const [open, setOpen] = useState<number | null>(null)

  const orgs = useQuery({ queryKey: ['organisations'], queryFn: listOrganisations })
  const auditable = (orgs.data ?? []).filter((o) => canInOrganisation(context, 'audit.read', o.id))

  const events = useInfiniteQuery({
    queryKey: ['audit', orgId, 'list'],
    queryFn: ({ pageParam }) =>
      listAuditEvents({
        organisationId: orgId === ALL ? null : orgId,
        limit: PAGE,
        before: pageParam ?? undefined,
      }),
    initialPageParam: null as number | null,
    getNextPageParam: (last) => (last.length === PAGE ? last[last.length - 1]!.id : null),
  })
  const rows = events.data?.pages.flat() ?? []
  const actorIds = [...new Set(rows.map((r) => r.actor_id).filter((v): v is string => !!v))]
  const actors = useQuery({
    queryKey: ['people-lookup', actorIds],
    queryFn: () => lookupPeople(actorIds),
    enabled: actorIds.length > 0,
  })

  return (
    <>
      <PageHeader
        title="Audit trail"
        description="Append-only record of changes to governed data. Entries cannot be edited or deleted by anyone, including administrators."
      />
      <div className="mb-4 sm:w-72">
        <Label htmlFor="audit-org" className="sr-only">
          Organisation
        </Label>
        <NativeSelect id="audit-org" value={orgId} onChange={(e) => setOrgId(e.target.value)}>
          {platformAudit && <option value={ALL}>All organisations and platform events</option>}
          {auditable.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </NativeSelect>
      </div>

      <Card className="py-0">
        <CardContent className="px-0">
          {events.isPending ? (
            <div className="space-y-2 p-5">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-9" />
              ))}
            </div>
          ) : events.isError ? (
            <div className="p-5">
              <ErrorState error={events.error} onRetry={() => events.refetch()} />
            </div>
          ) : rows.length === 0 ? (
            <div className="p-5">
              <EmptyState icon={<ScrollText className="size-5" />} title="No audit events" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8">
                    <span className="sr-only">Details</span>
                  </TableHead>
                  <TableHead>When</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Record</TableHead>
                  <TableHead className="hidden md:table-cell">Changed</TableHead>
                  <TableHead>Actor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((e) => {
                  const actor = e.actor_id ? actors.data?.get(e.actor_id) : null
                  const expanded = open === e.id
                  return (
                    <Fragment key={e.id}>
                      <TableRow>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            aria-expanded={expanded}
                            aria-label={expanded ? 'Hide details' : 'Show details'}
                            onClick={() => setOpen(expanded ? null : e.id)}
                          >
                            {expanded ? <ChevronDown aria-hidden /> : <ChevronRight aria-hidden />}
                          </Button>
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap tabular-nums">
                          {formatDateTime(e.occurred_at)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              e.action === 'DELETE'
                                ? 'destructive'
                                : e.action === 'INSERT'
                                  ? 'success'
                                  : 'info'
                            }
                          >
                            {e.action}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm">{e.table_name.replace(/_/g, ' ')}</TableCell>
                        <TableCell className="hidden max-w-xs truncate text-xs text-muted-foreground md:table-cell">
                          {e.changed_fields?.join(', ') ?? '—'}
                        </TableCell>
                        <TableCell className="text-sm">
                          {e.actor_id ? (
                            actor ? (
                              actor.full_name
                            ) : (
                              <span className="font-mono text-xs">{e.actor_id.slice(0, 8)}…</span>
                            )
                          ) : (
                            <span className="text-muted-foreground">System</span>
                          )}
                        </TableCell>
                      </TableRow>
                      {expanded && (
                        <TableRow className="bg-muted/40 hover:bg-muted/40">
                          <TableCell colSpan={6}>
                            <div className="grid gap-3 md:grid-cols-2">
                              <div>
                                <p className="mb-1 text-xs font-medium text-muted-foreground">Before</p>
                                <pre className="max-h-64 overflow-auto rounded-md bg-card p-3 text-[11px]">
                                  {JSON.stringify(e.old_data, null, 2) ?? '—'}
                                </pre>
                              </div>
                              <div>
                                <p className="mb-1 text-xs font-medium text-muted-foreground">After</p>
                                <pre className="max-h-64 overflow-auto rounded-md bg-card p-3 text-[11px]">
                                  {JSON.stringify(e.new_data, null, 2) ?? '—'}
                                </pre>
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      {events.hasNextPage && (
        <div className="mt-4 text-center">
          <Button
            variant="outline"
            onClick={() => events.fetchNextPage()}
            disabled={events.isFetchingNextPage}
          >
            Load older events
          </Button>
        </div>
      )}
    </>
  )
}
