import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccess } from '@/features/access/AccessProvider'
import { KpiFormulas } from '@/features/management/KpiFormulas'
import { KpiForecast } from '@/features/management/KpiForecast'
import { downloadCsv } from '@/lib/csv'
import { downloadPdf } from '@/lib/pdf'
import { toUserMessage } from '@/lib/utils'
import { listOrganisations } from '@/services/admin'
import { listProgrammes } from '@/services/learning'
import { kpiScorecard, retireKpiTarget, setKpiTarget } from '@/services/passport'

const METRICS = [
  { value: 'enrolments_started', label: 'Enrolments started' },
  { value: 'certificates_issued', label: 'Certificates issued' },
  { value: 'exams_passed', label: 'Exam results passed' },
  { value: 'members_joined', label: 'People joined' },
  { value: 'enrolments_completed', label: 'Enrolments completed' },
  { value: 'sessions_attended', label: 'Session places attended' },
]

export function KpiPage() {
  const qc = useQueryClient()
  const { can } = useAccess()
  const manage = can('management.kpi.manage')
  const [f, setF] = useState({
    org: '',
    metric: 'enrolments_started',
    target: '',
    start: '',
    end: '',
    notes: '',
    programme: '',
  })
  const programmes = useQuery({ queryKey: ['learning', 'programmes', 'all'], queryFn: listProgrammes })
  const card = useQuery({ queryKey: ['management', 'kpi'], queryFn: kpiScorecard })
  const orgs = useQuery({ queryKey: ['admin', 'organisations'], queryFn: listOrganisations, enabled: manage })
  const save = useMutation({
    mutationFn: () =>
      setKpiTarget({
        organisationId: f.org,
        metric: f.metric,
        target: Number(f.target),
        start: f.start,
        end: f.end,
        notes: f.notes || null,
        programmeId: f.programme || null,
      }),
    onSuccess: () => {
      toast.success('Target saved')
      setF({ ...f, target: '', notes: '' })
      void qc.invalidateQueries({ queryKey: ['management', 'kpi'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const retire = useMutation({
    mutationFn: (id: string) => retireKpiTarget(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['management', 'kpi'] }),
    onError: (e) => toast.error(toUserMessage(e)),
  })
  if (card.isError) return <ErrorState error={card.error} onRetry={() => card.refetch()} />
  return (
    <>
      <PageHeader
        title="KPI scorecard"
        description="Targets are set by an administrator. Actual figures are counted from recorded data for the period; nothing is estimated. Some measures can be limited to one programme. Proposed designs PD-15.3 and PD-15.5."
      />
      <div className="mb-3">
        <Button
          variant="outline"
          size="sm"
          disabled={!card.data}
          onClick={() =>
            downloadCsv('kpi-scorecard.csv', [
              ['Organisation', 'Measure', 'Programme', 'From', 'To', 'Target', 'Actual', 'Achieved %'],
              ...(card.data ?? []).map((r) => [
                r.organisation_name,
                r.metric_name,
                r.programme_name ?? 'All programmes',
                r.period_start,
                r.period_end,
                r.target_value,
                r.actual,
                r.percent,
              ]),
            ])
          }
        >
          Download as CSV
        </Button>
        <Button
          className="ml-2"
          variant="outline"
          size="sm"
          disabled={!card.data}
          onClick={() =>
            void downloadPdf(
              'kpi-scorecard.pdf',
              'KPI scorecard',
              ['Organisation', 'Measure', 'Programme', 'From', 'To', 'Target', 'Actual', 'Achieved %'],
              (card.data ?? []).map((r) => [
                r.organisation_name,
                r.metric_name,
                r.programme_name ?? 'All programmes',
                r.period_start,
                r.period_end,
                r.target_value,
                r.actual,
                r.percent,
              ]),
            )
          }
        >
          Download as PDF
        </Button>
      </div>
      <Card className="mb-6">
        <CardContent className="overflow-x-auto p-0">
          {card.isPending ? (
            <Skeleton className="h-24" />
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="p-3">Organisation</th>
                  <th className="p-3">Measure</th>
                  <th className="p-3">Period</th>
                  <th className="p-3 text-right">Target</th>
                  <th className="p-3 text-right">Actual</th>
                  <th className="p-3 text-right">Achieved</th>
                  <th className="p-3" />
                </tr>
              </thead>
              <tbody>
                {card.data.map((r) => (
                  <tr key={r.target_id} className="border-b">
                    <td className="p-3">{r.organisation_name}</td>
                    <td className="p-3">
                      {r.metric_name}
                      {r.programme_name ? ` · ${r.programme_name}` : ''}
                    </td>
                    <td className="p-3">
                      {r.period_start} to {r.period_end}
                    </td>
                    <td className="p-3 text-right">{r.target_value}</td>
                    <td className="p-3 text-right">{r.actual}</td>
                    <td className="p-3 text-right font-medium">{r.percent}%</td>
                    <td className="p-3 text-right">
                      {manage && (
                        <Button size="sm" variant="ghost" onClick={() => retire.mutate(r.target_id)}>
                          Remove
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {card.data.length === 0 && (
                  <tr>
                    <td className="p-3 text-muted-foreground" colSpan={7}>
                      No targets set yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
      {manage && (
        <Card>
          <CardHeader>
            <CardTitle>Set a target</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end gap-3">
            <FormField label="Organisation">
              <NativeSelect value={f.org} onChange={(e) => setF({ ...f, org: e.target.value })}>
                <option value="">Choose…</option>
                {(orgs.data ?? []).map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Measure">
              <NativeSelect value={f.metric} onChange={(e) => setF({ ...f, metric: e.target.value })}>
                {METRICS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Programme (optional)">
              <NativeSelect value={f.programme} onChange={(e) => setF({ ...f, programme: e.target.value })}>
                <option value="">All programmes</option>
                {(programmes.data ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Target">
              <Input
                className="w-28"
                type="number"
                min={1}
                value={f.target}
                onChange={(e) => setF({ ...f, target: e.target.value })}
              />
            </FormField>
            <FormField label="From">
              <Input type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} />
            </FormField>
            <FormField label="To">
              <Input type="date" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} />
            </FormField>
            <Button
              disabled={!f.org || !f.target || !f.start || !f.end || save.isPending}
              onClick={() => save.mutate()}
            >
              Save target
            </Button>
          </CardContent>
        </Card>
      )}
      <KpiFormulas manage={manage} orgs={orgs.data ?? []} />
      <KpiForecast orgs={orgs.data ?? []} />
    </>
  )
}
