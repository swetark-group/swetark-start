import { useQuery } from '@tanstack/react-query'
import { Building2 } from 'lucide-react'
import { useAccess } from '@/features/access/AccessProvider'
import { NewOrganisationForm } from '@/features/organisations/NewOrganisationForm'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { RecordStatusBadge } from '@/components/common/StatusBadge'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { listOrganisations } from '@/services/admin'
import { formatDateTime } from '@/lib/utils'

export function AdminOrganisationsPage() {
  const { can } = useAccess()
  const q = useQuery({ queryKey: ['organisations'], queryFn: listOrganisations })
  const names = new Map((q.data ?? []).map((o) => [o.id, o.name]))

  return (
    <>
      <PageHeader
        title="Organisations"
        description="Organisations you are permitted to see. Organisation codes are permanent identifiers. Add a partner university or other organisation here, then link it under Partnerships."
      />
      {can('admin.organisations.manage') && <NewOrganisationForm />}
      <Card className="py-0">
        <CardContent className="px-0">
          {q.isPending ? (
            <div className="space-y-2 p-5">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-9" />
              ))}
            </div>
          ) : q.isError ? (
            <div className="p-5">
              <ErrorState error={q.error} onRetry={() => q.refetch()} />
            </div>
          ) : q.data.length === 0 ? (
            <div className="p-5">
              <EmptyState icon={<Building2 className="size-5" />} title="No organisations visible" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="hidden md:table-cell">Parent</TableHead>
                  <TableHead className="hidden sm:table-cell">Country</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden lg:table-cell">Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {q.data.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-mono text-xs">{o.org_code}</TableCell>
                    <TableCell className="font-medium">
                      {o.name}{' '}
                      {o.is_root && (
                        <Badge variant="secondary" className="ml-1">
                          Root
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="capitalize">{o.organisation_type}</TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {o.parent_organisation_id ? (names.get(o.parent_organisation_id) ?? '—') : '—'}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">{o.country_code ?? '—'}</TableCell>
                    <TableCell>
                      <RecordStatusBadge status={o.status} />
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground lg:table-cell">
                      {formatDateTime(o.created_at)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  )
}
