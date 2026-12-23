import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { downloadCsv } from '@/lib/csv'
import { downloadPdf } from '@/lib/pdf'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ActionCentre } from '@/features/management/ActionCentre'
import { fmt, overview } from '@/features/management/overview'

export function ManagementOverviewPage() {
  const q = useQuery({ queryKey: ['management', 'overview'], queryFn: overview })
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const sections = new Map<string, { metric: string; value: number; unit: string }[]>()
  for (const r of q.data ?? [])
    sections.set(r.section, [
      ...(sections.get(r.section) ?? []),
      { metric: r.metric, value: r.value, unit: r.unit },
    ])
  const pass = (q.data ?? []).find((r) => r.metric === 'Current results passed')?.value ?? 0
  const total = (q.data ?? []).find((r) => r.metric === 'Current results recorded')?.value ?? 0
  return (
    <>
      <PageHeader
        title="Management overview"
        description="Counts of what is recorded for the organisations you manage. Nothing here is sampled, estimated or projected, and an empty system shows zeros. Proposed design PD-15."
      />
      <Alert className="mb-4">
        <AlertDescription>
          Money is shown per currency and is never converted. KPI targets are on the KPI scorecard page.
        </AlertDescription>
      </Alert>
      <ActionCentre rows={q.data ?? []} />
      <div className="mb-4">
        <Button
          variant="outline"
          size="sm"
          disabled={!q.data}
          onClick={() =>
            downloadCsv(`management-overview-${new Date().toISOString().slice(0, 10)}.csv`, [
              ['Section', 'Measure', 'Value', 'Unit'],
              ...(q.data ?? []).map((r) => [r.section, r.metric, r.value, r.unit]),
            ])
          }
        >
          Download as CSV
        </Button>
        <Button
          className="ml-2"
          variant="outline"
          size="sm"
          disabled={!q.data}
          onClick={() =>
            void downloadPdf(
              `management-overview-${new Date().toISOString().slice(0, 10)}.pdf`,
              'Management overview',
              ['Section', 'Measure', 'Value', 'Unit'],
              (q.data ?? []).map((r) => [r.section, r.metric, r.value, r.unit]),
            )
          }
        >
          Download as PDF
        </Button>
      </div>
      {q.isPending ? (
        <Skeleton className="h-48" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {[...sections.entries()].map(([name, rows]) => (
            <Card key={name}>
              <CardHeader>
                <CardTitle>{name}</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-1 text-sm">
                {rows.map((r) => (
                  <p key={r.metric} className="flex justify-between gap-4">
                    <span>{r.metric}</span>
                    <strong>{fmt(r.value, r.unit)}</strong>
                  </p>
                ))}
                {name === 'Assessment' && total > 0 && (
                  <p className="flex justify-between gap-4 text-muted-foreground">
                    <span>Pass rate (of recorded results)</span>
                    <span>{Math.round((100 * pass) / total)}%</span>
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  )
}
