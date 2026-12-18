import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { ErrorState } from '@/components/common/States'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { toUserMessage } from '@/lib/utils'
import { kpiFormulaValues, retireKpiFormula, saveKpiFormula } from '@/services/passport'
import { defaultFormulaPeriod, formatFormulaResult } from './kpi-formula-format'

const METRICS = [
  { value: 'enrolments_started', label: 'Enrolments started' },
  { value: 'certificates_issued', label: 'Certificates issued' },
  { value: 'exams_passed', label: 'Exam results passed' },
  { value: 'members_joined', label: 'People joined' },
  { value: 'enrolments_completed', label: 'Enrolments completed' },
  { value: 'sessions_attended', label: 'Session places attended' },
]
const OPERATORS = [
  { value: 'divide', label: '÷ divided by' },
  { value: 'multiply', label: '× multiplied by' },
  { value: 'add', label: '+ plus' },
  { value: 'subtract', label: '− minus' },
]

/** Formula measures (proposed design PD-15.7): one operation over the counted measures, never typed code. */
export function KpiFormulas({ manage, orgs }: { manage: boolean; orgs: { id: string; name: string }[] }) {
  const qc = useQueryClient()
  const [period, setPeriod] = useState(defaultFormulaPeriod)
  const [f, setF] = useState({
    org: '',
    name: '',
    left: 'exams_passed',
    operator: 'divide',
    rightKind: 'metric' as 'metric' | 'number',
    rightMetric: 'enrolments_started',
    rightNumber: '',
    percent: true,
  })
  const values = useQuery({
    queryKey: ['management', 'kpi-formulas', period.start, period.end],
    queryFn: () => kpiFormulaValues(period.start, period.end),
    enabled: !!period.start && !!period.end && period.end >= period.start,
  })
  const save = useMutation({
    mutationFn: () =>
      saveKpiFormula({
        organisationId: f.org,
        name: f.name,
        leftMetric: f.left,
        operator: f.operator,
        rightMetric: f.rightKind === 'metric' ? f.rightMetric : null,
        rightConstant: f.rightKind === 'number' ? Number(f.rightNumber) : null,
        asPercent: f.percent,
      }),
    onSuccess: () => {
      toast.success('Formula saved')
      setF({ ...f, name: '' })
      void qc.invalidateQueries({ queryKey: ['management', 'kpi-formulas'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const retire = useMutation({
    mutationFn: (id: string) => retireKpiFormula(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['management', 'kpi-formulas'] }),
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const periodOk = !!period.start && !!period.end && period.end >= period.start

  return (
    <>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Formula measures</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <p className="text-sm text-muted-foreground">
            A formula combines the counted measures above with one operation, for example exam results passed
            divided by enrolments started. Both figures are counted from recorded data for the period; if a
            formula divides by zero it shows no result instead of a made-up one. Proposed design PD-15.7.
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <FormField label="From">
              <Input
                type="date"
                value={period.start}
                onChange={(e) => setPeriod({ ...period, start: e.target.value })}
              />
            </FormField>
            <FormField label="To">
              <Input
                type="date"
                value={period.end}
                onChange={(e) => setPeriod({ ...period, end: e.target.value })}
              />
            </FormField>
          </div>
          {!periodOk ? (
            <p role="alert" className="text-sm">
              Choose a period that ends on or after its start.
            </p>
          ) : values.isError ? (
            <ErrorState error={values.error} onRetry={() => values.refetch()} />
          ) : values.isPending ? (
            <Skeleton className="h-24" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="p-3">Organisation</th>
                    <th className="p-3">Formula</th>
                    <th className="p-3 text-right">First figure</th>
                    <th className="p-3 text-right">Second figure</th>
                    <th className="p-3 text-right">Result</th>
                    <th className="p-3" />
                  </tr>
                </thead>
                <tbody>
                  {values.data.map((r) => (
                    <tr key={r.formula_id} className="border-b">
                      <td className="p-3">{r.organisation_name}</td>
                      <td className="p-3">
                        <span className="font-medium">{r.name}</span>
                        <span className="block text-xs text-muted-foreground">{r.expression}</span>
                      </td>
                      <td className="p-3 text-right">{r.left_value}</td>
                      <td className="p-3 text-right">{r.right_value}</td>
                      <td className="p-3 text-right font-medium">
                        {formatFormulaResult(r.result, r.as_percent)}
                      </td>
                      <td className="p-3 text-right">
                        {manage && (
                          <Button size="sm" variant="ghost" onClick={() => retire.mutate(r.formula_id)}>
                            Remove
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {values.data.length === 0 && (
                    <tr>
                      <td className="p-3 text-muted-foreground" colSpan={6}>
                        No formulas defined yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
      {manage && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Define a formula</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end gap-3">
            <FormField label="Organisation">
              <NativeSelect value={f.org} onChange={(e) => setF({ ...f, org: e.target.value })}>
                <option value="">Choose…</option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Name">
              <Input
                className="w-48"
                maxLength={80}
                placeholder="For example Pass rate"
                value={f.name}
                onChange={(e) => setF({ ...f, name: e.target.value })}
              />
            </FormField>
            <FormField label="First measure">
              <NativeSelect value={f.left} onChange={(e) => setF({ ...f, left: e.target.value })}>
                {METRICS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Operation">
              <NativeSelect value={f.operator} onChange={(e) => setF({ ...f, operator: e.target.value })}>
                {OPERATORS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Second term">
              <NativeSelect
                value={f.rightKind}
                onChange={(e) => setF({ ...f, rightKind: e.target.value as 'metric' | 'number' })}
              >
                <option value="metric">A measure</option>
                <option value="number">A number</option>
              </NativeSelect>
            </FormField>
            {f.rightKind === 'metric' ? (
              <FormField label="Second measure">
                <NativeSelect
                  value={f.rightMetric}
                  onChange={(e) => setF({ ...f, rightMetric: e.target.value })}
                >
                  {METRICS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
            ) : (
              <FormField label="Number">
                <Input
                  className="w-28"
                  type="number"
                  step="any"
                  value={f.rightNumber}
                  onChange={(e) => setF({ ...f, rightNumber: e.target.value })}
                />
              </FormField>
            )}
            <label className="flex items-center gap-2 pb-2 text-sm">
              <input
                type="checkbox"
                checked={f.percent}
                onChange={(e) => setF({ ...f, percent: e.target.checked })}
              />
              Show as a percentage (× 100)
            </label>
            <Button
              disabled={
                !f.org ||
                f.name.trim().length < 3 ||
                (f.rightKind === 'number' && f.rightNumber === '') ||
                save.isPending
              }
              onClick={() => save.mutate()}
            >
              Save formula
            </Button>
          </CardContent>
        </Card>
      )}
    </>
  )
}
