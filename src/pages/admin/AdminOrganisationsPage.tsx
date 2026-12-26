import { useQuery } from '@tanstack/react-query'
import { Building2, Handshake, Settings } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { useAccess } from '@/features/access/AccessProvider'
import { canInOrganisation } from '@/features/access/access-utils'
import { NominationsReview } from '@/features/partner/NominationsReview'
import { OrganisationPartnership } from '@/features/partnerships/OrganisationPartnership'
import { NewOrganisationForm } from '@/features/organisations/NewOrganisationForm'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { RecordStatusBadge } from '@/components/common/StatusBadge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { listOrganisations } from '@/services/admin'
import { listPartnerships } from '@/services/faculty'
import { formatDateTime } from '@/lib/utils'

export function AdminOrganisationsPage() {
  const { can, context } = useAccess()
  const q = useQuery({ queryKey: ['organisations'], queryFn: listOrganisations })
  const names = new Map((q.data ?? []).map((o) => [o.id, o.name]))
  const partnerships = useQuery({
    queryKey: ['partnerships'],
    queryFn: listPartnerships,
    enabled: can('partnerships.read'),
  })
  const partnerStatus = new Map<string, string>()
  for (const p of partnerships.data ?? [])
    if (!partnerStatus.has(p.organisation_id) || p.status === 'active')
      partnerStatus.set(p.organisation_id, p.status)
  const [params] = useSearchParams()
  const partner = q.data?.find((o) => o.id === params.get('partner'))

  return (
    <>
      <PageHeader
        title="Organisations"
        description="Organisations you are permitted to see, with each one’s settings and partnership. Organisation codes are permanent identifiers."
      />
      {partner && (
        <OrganisationPartnership
          key={partner.id}
          organisationId={partner.id}
          organisationName={partner.name}
        />
      )}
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
                  <TableHead>Actions</TableHead>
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
                    <TableCell>
                      <span className="flex flex-wrap items-center gap-2">
                        {canInOrganisation(context, 'admin.organisation.settings', o.id) && (
                          <Button size="sm" variant="outline" asChild>
                            <Link
                              to={`/admin/organisation-settings?org=${o.id}`}
                              aria-label={`Settings of ${o.name}`}
                            >
                              <Settings aria-hidden /> Settings
                            </Link>
                          </Button>
                        )}
                        {!o.is_root &&
                          (partnerStatus.has(o.id) || can('partnerships.manage')) &&
                          can('partnerships.read') && (
                            <Button size="sm" variant="outline" asChild>
                              <Link
                                to={`/admin/organisations?partner=${o.id}`}
                                aria-label={
                                  partnerStatus.has(o.id)
                                    ? `Partnership with ${o.name} (${partnerStatus.get(o.id)})`
                                    : `Form partnership with ${o.name}`
                                }
                              >
                                <Handshake aria-hidden />
                                {partnerStatus.has(o.id)
                                  ? `Partnership: ${partnerStatus.get(o.id)}`
                                  : 'Form partnership'}
                              </Link>
                            </Button>
                          )}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      {can('partnerships.read') && <NominationsReview />}
    </>
  )
}
