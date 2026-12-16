import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Link } from 'react-router'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { downloadCsv } from '@/lib/csv'
import { downloadPdf } from '@/lib/pdf'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { requireSupabase } from '@/lib/supabase'

async function overview() {
  const { data, error } = await requireSupabase().rpc('management_overview')
  if (error) throw error
  return data ?? []
}

const fmt = (value: number, unit: string) =>
  /^[A-Z]{3}$/.test(unit)
    ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: unit }).format(value)
    : new Intl.NumberFormat('en-IN').format(value)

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

const ACTIONS = [
  {
    metric: 'Enrolment requests waiting',
    label: 'enrolment requests are waiting for a decision',
    to: '/admin/enrolments',
  },
  { metric: 'Overdue invoices', label: 'invoices are overdue', to: '/finance/invoices' },
  {
    metric: 'Availability not recently reconfirmed',
    label: 'people have not reconfirmed their availability',
    to: '',
  },
]

/** Things that need someone's attention, counted from recorded data. Only counts above zero are listed. */
function ActionCentre({ rows }: { rows: { metric: string; value: number }[] }) {
  const items = ACTIONS.map((a) => ({
    ...a,
    n: rows.filter((r) => r.metric === a.metric).reduce((t, r) => t + r.value, 0),
  })).filter((a) => a.n > 0)
  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>Needs attention</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-1 text-sm">
        {items.length === 0 ? (
          <p className="text-muted-foreground">Nothing is waiting.</p>
        ) : (
          items.map((a) => (
            <p key={a.metric}>
              <strong>{a.n}</strong> {a.label}.{' '}
              {a.to && (
                <Link className="underline" to={a.to}>
                  Open
                </Link>
              )}
            </p>
          ))
        )}
      </CardContent>
    </Card>
  )
}
