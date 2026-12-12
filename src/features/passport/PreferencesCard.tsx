import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { toUserMessage } from '@/lib/utils'
import {
  getPreferences,
  listApprovedRecords,
  savePreferences,
  type EmploymentPreferences,
} from '@/services/passport'
import { EMPLOYMENT_TYPES, WORKING_MODES } from './labels'

function Checks({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string
  options: { value: string; label: string }[]
  value: string[]
  onChange: (v: string[]) => void
}) {
  return (
    <fieldset className="grid gap-1.5">
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {options.map((o) => (
          <label key={o.value} className="flex items-center gap-1.5 text-sm">
            <input
              type="checkbox"
              checked={value.includes(o.value)}
              onChange={(e) =>
                onChange(e.target.checked ? [...value, o.value] : value.filter((x) => x !== o.value))
              }
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function PreferencesForm({ initial, onDone }: { initial: EmploymentPreferences | null; onDone: () => void }) {
  const qc = useQueryClient()
  const industries = useQuery({
    queryKey: ['approved', 'industry'],
    queryFn: () => listApprovedRecords('industry'),
  })
  const jobRoles = useQuery({
    queryKey: ['approved', 'job_role'],
    queryFn: () => listApprovedRecords('job_role'),
  })
  const [ind, setInd] = useState<string[]>(initial?.industry_ids ?? [])
  const [jobs, setJobs] = useState<string[]>(initial?.job_role_ids ?? [])
  const [locations, setLocations] = useState((initial?.locations ?? []).join(', '))
  const [min, setMin] = useState(initial?.compensation_min?.toString() ?? '')
  const [max, setMax] = useState(initial?.compensation_max?.toString() ?? '')
  const [currency, setCurrency] = useState(initial?.compensation_currency ?? '')
  const [period, setPeriod] = useState(initial?.compensation_period ?? '')
  const [types, setTypes] = useState<string[]>(initial?.employment_types ?? [])
  const [modes, setModes] = useState<string[]>(initial?.working_modes ?? [])
  const [relocate, setRelocate] = useState(
    initial?.relocation_willing == null ? '' : String(initial.relocation_willing),
  )
  const [notice, setNotice] = useState(initial?.joining_notice_days?.toString() ?? '')

  const rangeError =
    min !== '' && max !== '' && Number(max) < Number(min) ? 'Maximum is below the minimum' : undefined
  const currencyError =
    currency !== '' && !/^[A-Za-z]{3}$/.test(currency) ? 'Use a 3-letter code such as INR' : undefined

  const save = useMutation({
    mutationFn: () =>
      savePreferences({
        industry_ids: ind,
        job_role_ids: jobs,
        locations: locations
          .split(',')
          .map((l) => l.trim())
          .filter(Boolean),
        compensation_min: min,
        compensation_max: max,
        compensation_currency: currency,
        compensation_period: period,
        employment_types: types,
        working_modes: modes,
        relocation_willing: relocate,
        joining_notice_days: notice,
      }),
    onSuccess: () => {
      toast.success('Preferences saved')
      void qc.invalidateQueries({ queryKey: ['passport'] })
      onDone()
    },
  })

  const toOptions = (r?: { id: string; name: string }[]) =>
    (r ?? []).map((x) => ({ value: x.id, label: x.name }))
  return (
    <div className="grid gap-4">
      <Checks legend="Industries" options={toOptions(industries.data)} value={ind} onChange={setInd} />
      {industries.data?.length === 0 && (
        <p className="text-xs text-muted-foreground">No approved industries exist yet.</p>
      )}
      <Checks legend="Job roles" options={toOptions(jobRoles.data)} value={jobs} onChange={setJobs} />
      {jobRoles.data?.length === 0 && (
        <p className="text-xs text-muted-foreground">No approved job roles exist yet.</p>
      )}
      <FormField label="Preferred locations" description="Separate with commas.">
        <Input value={locations} onChange={(e) => setLocations(e.target.value)} />
      </FormField>
      <div className="grid gap-3 sm:grid-cols-4">
        <FormField label="Minimum pay" error={rangeError}>
          <Input type="number" min={0} value={min} onChange={(e) => setMin(e.target.value)} />
        </FormField>
        <FormField label="Maximum pay">
          <Input type="number" min={0} value={max} onChange={(e) => setMax(e.target.value)} />
        </FormField>
        <FormField label="Currency" error={currencyError}>
          <Input value={currency} maxLength={3} onChange={(e) => setCurrency(e.target.value.toUpperCase())} />
        </FormField>
        <FormField label="Per">
          <NativeSelect value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="">—</option>
            <option value="hour">Hour</option>
            <option value="day">Day</option>
            <option value="month">Month</option>
            <option value="year">Year</option>
          </NativeSelect>
        </FormField>
      </div>
      <Checks legend="Employment type" options={EMPLOYMENT_TYPES} value={types} onChange={setTypes} />
      <Checks legend="Working mode" options={WORKING_MODES} value={modes} onChange={setModes} />
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Willing to relocate">
          <NativeSelect value={relocate} onChange={(e) => setRelocate(e.target.value)}>
            <option value="">Not stated</option>
            <option value="true">Yes</option>
            <option value="false">No</option>
          </NativeSelect>
        </FormField>
        <FormField label="Joining availability (days notice)">
          <Input type="number" min={0} max={365} value={notice} onChange={(e) => setNotice(e.target.value)} />
        </FormField>
      </div>
      {save.isError && (
        <Alert variant="destructive">
          <AlertDescription>{toUserMessage(save.error)}</AlertDescription>
        </Alert>
      )}
      <div className="flex gap-2">
        <Button disabled={!!rangeError || !!currencyError || save.isPending} onClick={() => save.mutate()}>
          {save.isPending && <Loader2 className="animate-spin" aria-hidden />} Save preferences
        </Button>
        <Button variant="outline" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

export function PreferencesCard({ userId }: { userId: string }) {
  const [editing, setEditing] = useState(false)
  const prefs = useQuery({
    queryKey: ['passport', 'preferences', userId],
    queryFn: () => getPreferences(userId),
  })
  const p = prefs.data
  const labels = (list: string[], opts: { value: string; label: string }[]) =>
    list.map((v) => opts.find((o) => o.value === v)?.label ?? v).join(', ') || '—'

  return (
    <Card>
      <CardHeader>
        <CardTitle>Employment preferences</CardTitle>
        <CardDescription>Industry, roles, location, pay, type, working mode and relocation.</CardDescription>
      </CardHeader>
      <CardContent>
        {prefs.isPending ? (
          <Skeleton className="h-16 w-full" />
        ) : editing ? (
          <PreferencesForm initial={p ?? null} onDone={() => setEditing(false)} />
        ) : (
          <div className="grid gap-3 text-sm">
            {p ? (
              <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-[12rem_1fr]">
                <dt className="text-muted-foreground">Locations</dt>
                <dd>{p.locations.join(', ') || '—'}</dd>
                <dt className="text-muted-foreground">Pay</dt>
                <dd>
                  {p.compensation_min != null || p.compensation_max != null
                    ? `${p.compensation_min ?? '…'} – ${p.compensation_max ?? '…'} ${p.compensation_currency ?? ''}${p.compensation_period ? ` per ${p.compensation_period}` : ''}`
                    : '—'}
                </dd>
                <dt className="text-muted-foreground">Employment type</dt>
                <dd>{labels(p.employment_types, EMPLOYMENT_TYPES)}</dd>
                <dt className="text-muted-foreground">Working mode</dt>
                <dd>{labels(p.working_modes, WORKING_MODES)}</dd>
                <dt className="text-muted-foreground">Relocation</dt>
                <dd>
                  {p.relocation_willing == null ? '—' : p.relocation_willing ? 'Willing' : 'Not willing'}
                </dd>
                <dt className="text-muted-foreground">Joining notice</dt>
                <dd>{p.joining_notice_days != null ? `${p.joining_notice_days} days` : '—'}</dd>
              </dl>
            ) : (
              <p className="text-muted-foreground">No preferences saved yet.</p>
            )}
            <Button variant="outline" className="w-fit" onClick={() => setEditing(true)}>
              {p ? 'Edit preferences' : 'Add preferences'}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
