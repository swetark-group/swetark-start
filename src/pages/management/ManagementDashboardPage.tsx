import { useState } from 'react'
import { useQueries, useQuery } from '@tanstack/react-query'
import { FormField } from '@/components/common/FormField'
import { BarChart } from '@/components/common/BarChart'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { monthLabel } from '@/features/management/forecast'
import { listOrganisations } from '@/services/admin'
import { kpiMonthlyHistory } from '@/services/passport'
import { ActionCentre } from '@/features/management/ActionCentre'
import { fmt, overview } from '@/features/management/overview'

const MEASURES = [
  { value: 'members_joined', label: 'People joined', unit: 'people' },
  { value: 'enrolments_started', label: 'Enrolments started', unit: 'enrolments' },
  { value: 'enrolments_completed', label: 'Enrolments completed', unit: 'enrolments' },
  { value: 'exams_passed', label: 'Exam results passed', unit: 'results' },
  { value: 'certificates_issued', label: 'Certificates issued', unit: 'certificates' },
  { value: 'sessions_attended', label: 'Session places attended', unit: 'places' },
]

const HEADLINES = [
  'Active members',
  'Active enrolments',
  'Completed enrolments',
  'Valid certificates',
  'Open opportunities',
  'Placements',
]

/**
 * Executive dashboard (M15, proposed design PD-15.9): headline counts, a needs-attention list and monthly activity
 * charts, all counted from recorded data. Nothing is sampled, estimated or projected; forecasts live on the KPI page.
 */
export function ManagementDashboardPage() {
  const [org, setOrg] = useState('')
  const [months, setMonths] = useState(12)
  const ov = useQuery({ queryKey: ['management', 'overview'], queryFn: overview })
  const orgs = useQuery({ queryKey: ['admin', 'organisations'], queryFn: listOrganisations })
  const orgId = org || orgs.data?.[0]?.id || ''
  const charts = useQueries({
    queries: MEASURES.map((m) => ({
      queryKey: ['management', 'kpi-history', orgId, m.value, months],
      queryFn: () => kpiMonthlyHistory(orgId, m.value, months),
      enabled: !!orgId,
    })),
  })
  if (ov.isError) return <ErrorState error={ov.error} onRetry={() => ov.refetch()} />
  const rows = ov.data ?? []
  const pass = rows.find((r) => r.metric === 'Current results passed')?.value ?? 0
  const total = rows.find((r) => r.metric === 'Current results recorded')?.value ?? 0
  const money = rows.filter((r) => r.metric === 'Outstanding')
  return (
    <>
      <PageHeader
        title="Management dashboard"
        description="The whole picture at a glance, counted from recorded data. Nothing here is sampled, estimated or projected. Proposed design PD-15.9."
      />
      <ActionCentre rows={rows} />
      {ov.isPending ? (
        <Skeleton className="h-28" />
      ) : (
        <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {HEADLINES.map((name) => {
            const r = rows.find((x) => x.metric === name)
            return <Tile key={name} label={name} value={r ? fmt(r.value, r.unit) : '0'} />
          })}
          <Tile
            label="Exam pass rate"
            value={total > 0 ? `${Math.round((100 * pass) / total)}%` : 'No results yet'}
          />
          {money.map((m) => (
            <Tile key={m.unit} label={`Outstanding (${m.unit})`} value={fmt(m.value, m.unit)} />
          ))}
        </div>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Monthly activity</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5">
          <div className="flex flex-wrap items-end gap-3">
            <FormField label="Organisation">
              <NativeSelect value={orgId} onChange={(e) => setOrg(e.target.value)}>
                {(orgs.data ?? []).map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Months shown">
              <NativeSelect value={String(months)} onChange={(e) => setMonths(Number(e.target.value))}>
                {[6, 12, 24].map((n) => (
                  <option key={n} value={n}>
                    Last {n} months
                  </option>
                ))}
              </NativeSelect>
            </FormField>
          </div>
          <p className="text-xs text-muted-foreground">
            One bar per complete calendar month, counted from recorded dates. Months before the organisation
            existed are not shown. For an estimate of the coming months, see the KPI scorecard.
          </p>
          <div className="stagger grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {MEASURES.map((m, i) => {
              const q = charts[i]!
              if (q.isError) return <ErrorState key={m.value} error={q.error} onRetry={() => q.refetch()} />
              if (!q.data) return <Skeleton key={m.value} className="h-36" />
              return (
                <BarChart
                  key={m.value}
                  title={m.label}
                  unit={m.unit}
                  data={q.data.map((d) => ({ label: monthLabel(d.monthStart), value: d.value }))}
                />
              )
            })}
          </div>
        </CardContent>
      </Card>
    </>
  )
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold">{value}</p>
      </CardContent>
    </Card>
  )
}
