import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FormField } from '@/components/common/FormField'
import { ErrorState } from '@/components/common/States'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { kpiMonthlyHistory } from '@/services/passport'
import { describeTrend, MIN_FORECAST_MONTHS, monthLabel, straightLineForecast } from './forecast'

const METRICS = [
  { value: 'enrolments_started', label: 'Enrolments started' },
  { value: 'certificates_issued', label: 'Certificates issued' },
  { value: 'exams_passed', label: 'Exam results passed' },
  { value: 'members_joined', label: 'People joined' },
  { value: 'enrolments_completed', label: 'Enrolments completed' },
  { value: 'sessions_attended', label: 'Session places attended' },
]

/** Forecast (proposed design PD-15.8): a labelled straight-line ESTIMATE from actual monthly counts. */
export function KpiForecast({ orgs }: { orgs: { id: string; name: string }[] }) {
  const [org, setOrg] = useState('')
  const [metric, setMetric] = useState('enrolments_started')
  const [months, setMonths] = useState(12)
  const orgId = org || orgs[0]?.id || ''
  const history = useQuery({
    queryKey: ['management', 'kpi-history', orgId, metric, months],
    queryFn: () => kpiMonthlyHistory(orgId, metric, months),
    enabled: !!orgId,
  })
  const forecast = useMemo(
    () => (history.data ? straightLineForecast(history.data, 3) : null),
    [history.data],
  )
  const metricLabel = METRICS.find((m) => m.value === metric)?.label ?? metric

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>Forecast (estimate)</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <p className="text-sm text-muted-foreground">
          This is an estimate, not a recorded figure and not a promise. It draws one straight line through the
          actual monthly counts and extends it three months forward. It needs at least {MIN_FORECAST_MONTHS}{' '}
          complete months of history and shows nothing until that exists. Proposed design PD-15.8.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <FormField label="Organisation">
            <NativeSelect value={orgId} onChange={(e) => setOrg(e.target.value)}>
              {orgs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField label="Measure">
            <NativeSelect value={metric} onChange={(e) => setMetric(e.target.value)}>
              {METRICS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField label="History used">
            <NativeSelect value={String(months)} onChange={(e) => setMonths(Number(e.target.value))}>
              {[6, 12, 24].map((n) => (
                <option key={n} value={n}>
                  Last {n} months
                </option>
              ))}
            </NativeSelect>
          </FormField>
        </div>
        {!orgId ? (
          <p className="text-sm text-muted-foreground">No organisation available.</p>
        ) : history.isError ? (
          <ErrorState error={history.error} onRetry={() => history.refetch()} />
        ) : history.isPending || !forecast ? (
          <Skeleton className="h-24" />
        ) : (
          <>
            {!forecast.ok ? (
              <p role="status" className="text-sm">
                {forecast.reason}
              </p>
            ) : (
              <p role="status" className="text-sm">
                {describeTrend(forecast.slope)} Estimate based on {forecast.basedOnMonths} actual months of{' '}
                {metricLabel.toLowerCase()}.
              </p>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Actual and estimated monthly figures for {metricLabel}</caption>
                <thead>
                  <tr className="border-b text-left">
                    <th className="p-3">Month</th>
                    <th className="p-3 text-right">{metricLabel}</th>
                    <th className="p-3">Kind</th>
                  </tr>
                </thead>
                <tbody>
                  {history.data.map((h) => (
                    <tr key={h.monthStart} className="border-b">
                      <td className="p-3">{monthLabel(h.monthStart)}</td>
                      <td className="p-3 text-right">{h.value}</td>
                      <td className="p-3">Actual</td>
                    </tr>
                  ))}
                  {forecast.ok &&
                    forecast.estimates.map((e) => (
                      <tr key={e.monthStart} className="border-b bg-muted/40 italic">
                        <td className="p-3">{monthLabel(e.monthStart)}</td>
                        <td className="p-3 text-right">≈ {e.value}</td>
                        <td className="p-3">Estimate</td>
                      </tr>
                    ))}
                  {history.data.length === 0 && (
                    <tr>
                      <td className="p-3 text-muted-foreground" colSpan={3}>
                        No complete month of history yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
