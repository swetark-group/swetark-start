import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ArrowRight, Building2, FileClock, KeyRound, ScrollText, Users } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { ImplementationStatusBadge } from '@/components/common/StatusBadge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccess } from '@/features/access/AccessProvider'
import { getAdminSummary, listAuditEvents } from '@/services/admin'
import { MODULES } from '@/modules/registry'
import { formatDateTime } from '@/lib/utils'

function Metric({
  label,
  value,
  icon: Icon,
  to,
  loading,
}: {
  label: string
  value: number | null | undefined
  icon: typeof Users
  to?: string
  loading: boolean
}) {
  const body = (
    <Card className="gap-2 py-4 transition-colors hover:border-ring/40">
      <CardContent className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
          {loading ? (
            <Skeleton className="mt-2 h-7 w-12" />
          ) : (
            <p className="mt-1 text-2xl font-semibold tabular-nums">{value ?? '—'}</p>
          )}
        </div>
        <div className="grid size-10 place-items-center rounded-lg bg-accent text-accent-foreground">
          <Icon className="size-5" aria-hidden />
        </div>
      </CardContent>
    </Card>
  )
  return to ? (
    <Link to={to} className="rounded-xl focus-visible:ring-2 focus-visible:ring-ring">
      {body}
    </Link>
  ) : (
    body
  )
}

export function AdminDashboardPage() {
  const { activeMembership, can } = useAccess()
  const org = activeMembership!.organisation
  const canDocs = can('documents.read')
  const canAudit = can('audit.read')

  const summary = useQuery({
    queryKey: ['admin-summary', org.id, canDocs],
    queryFn: () => getAdminSummary(org.id, { documents: canDocs }),
  })
  const audit = useQuery({
    queryKey: ['audit', org.id, 'recent'],
    queryFn: () => listAuditEvents({ organisationId: org.id, limit: 6 }),
    enabled: canAudit,
  })

  const inProgress = MODULES.filter((m) => m.status === 'Development in Progress' || m.status === 'Developed')

  return (
    <>
      <PageHeader
        title="Administration dashboard"
        description={
          <>
            Live figures for <strong className="text-foreground">{org.name}</strong> drawn directly from the
            START database. No sample or estimated data is shown.
          </>
        }
      />

      {summary.isError ? (
        <ErrorState error={summary.error} onRetry={() => summary.refetch()} />
      ) : (
        <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric
            label="Active members"
            value={summary.data?.people}
            icon={Users}
            to="/admin/people"
            loading={summary.isPending}
          />
          <Metric
            label="Active role assignments"
            value={summary.data?.assignments}
            icon={KeyRound}
            to="/admin/people"
            loading={summary.isPending}
          />
          <Metric
            label="Organisations visible to you"
            value={summary.data?.organisations}
            icon={Building2}
            to="/admin/organisations"
            loading={summary.isPending}
          />
          {canDocs && (
            <Metric
              label="Documents awaiting verification"
              value={summary.data?.pendingDocuments}
              icon={FileClock}
              loading={summary.isPending}
            />
          )}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Recent administrative activity</CardTitle>
            <CardDescription>From the append-only audit trail for this organisation.</CardDescription>
          </CardHeader>
          <CardContent>
            {!canAudit ? (
              <p className="text-sm text-muted-foreground">Your role does not include audit access.</p>
            ) : audit.isPending ? (
              <div className="space-y-2">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-8" />
                ))}
              </div>
            ) : audit.isError ? (
              <ErrorState error={audit.error} onRetry={() => audit.refetch()} />
            ) : audit.data.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No audit events recorded for this organisation yet.
              </p>
            ) : (
              <ul className="divide-y">
                {audit.data.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="flex items-center gap-2">
                      <ScrollText className="size-4 text-muted-foreground" aria-hidden />
                      <span className="font-medium">{e.action}</span>
                      <span className="text-muted-foreground">{e.table_name.replace(/_/g, ' ')}</span>
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {formatDateTime(e.occurred_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {canAudit && (
              <Link
                to="/audit/trail"
                className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                Open audit trail <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Platform build status</CardTitle>
            <CardDescription>
              Built and in-progress modules. Built means the features exist and are tested by machine; it does
              not mean accepted for production. Everything else is planned.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {inProgress.map((m) => (
              <Link
                key={m.code}
                to={`/modules/${m.code}`}
                className="flex items-center justify-between gap-2 rounded-md p-2 text-sm hover:bg-muted"
              >
                <span>
                  <span className="font-mono text-xs text-muted-foreground">{m.code}</span> {m.name}
                </span>
                <ImplementationStatusBadge status={m.status} />
              </Link>
            ))}
            <Link
              to="/modules"
              className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              Full module register <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
