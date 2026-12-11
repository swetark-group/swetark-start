import { useParams } from 'react-router'
import { CheckCircle2, Clock } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { ImplementationStatusBadge } from '@/components/common/StatusBadge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { getModule } from '@/modules/registry'
import { NotFoundPage } from '@/pages/system/NotFoundPage'

export function ModuleDetailPage() {
  const { moduleCode } = useParams()
  const m = moduleCode ? getModule(moduleCode) : undefined
  if (!m) return <NotFoundPage />
  return (
    <>
      <PageHeader
        title={`${m.code} · ${m.name}`}
        description={m.summary}
        actions={<ImplementationStatusBadge status={m.status} />}
      />
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Delivered so far</CardTitle>
          </CardHeader>
          <CardContent>
            {m.delivered.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="size-4" aria-hidden /> Not yet implemented — planned for Phase{' '}
                {String(m.plannedPhase).padStart(2, '0')}.
              </p>
            ) : (
              <ul className="space-y-2 text-sm">
                {m.delivered.map((d) => (
                  <li key={d} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> {d}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Approved decision sources</CardTitle>
          </CardHeader>
          <CardContent>
            {m.decisionSources.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No approved decision text has been supplied for this module yet. Requirements must be
                reconciled before development.
              </p>
            ) : (
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {m.decisionSources.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            )}
            <p className="mt-4 text-xs text-muted-foreground">
              Full references: docs/decisions/MASTER_DECISION_REGISTER.md
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
