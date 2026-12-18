import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { downloadCsv } from '@/lib/csv'
import { downloadPdf } from '@/lib/pdf'
import { formatDateTime, toUserMessage } from '@/lib/utils'
import {
  REPORT_LABEL,
  WEEKDAYS,
  createScheduledExport,
  getExportFile,
  listExportFiles,
  listScheduledExports,
  runScheduledExportNow,
  scheduleLabel,
  scheduledExportsJobOn,
  setScheduledExportActive,
  type ExportReport,
} from '@/services/exports'

/** Scheduled exports, saved inside the app (proposed design PD-16.2). Copies hold the figures as they were that day. */
export function ScheduledExportsPage() {
  const qc = useQueryClient()
  const [report, setReport] = useState<ExportReport>('management_overview')
  const [frequency, setFrequency] = useState<'weekly' | 'monthly'>('weekly')
  const [runDay, setRunDay] = useState(1)
  const schedules = useQuery({ queryKey: ['exports', 'schedules'], queryFn: listScheduledExports })
  const files = useQuery({ queryKey: ['exports', 'files'], queryFn: listExportFiles })
  const jobOn = useQuery({ queryKey: ['exports', 'job'], queryFn: scheduledExportsJobOn })
  const refresh = () => qc.invalidateQueries({ queryKey: ['exports'] })
  const onError = (e: unknown) => toast.error(toUserMessage(e))
  const create = useMutation({
    mutationFn: () => createScheduledExport({ report, frequency, runDay }),
    onSuccess: () => {
      toast.success('Schedule saved')
      void refresh()
    },
    onError,
  })
  const toggle = useMutation({
    mutationFn: (i: { id: string; active: boolean }) => setScheduledExportActive(i.id, i.active),
    onSuccess: () => void refresh(),
    onError,
  })
  const runNow = useMutation({
    mutationFn: (id: string) => runScheduledExportNow(id),
    onSuccess: () => {
      toast.success('A copy was saved')
      void refresh()
    },
    onError,
  })
  const download = useMutation({
    mutationFn: async (i: { id: string; as: 'csv' | 'pdf' }) => {
      const f = await getExportFile(i.id)
      const day = f.madeAt.slice(0, 10)
      const name = `${f.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${day}`
      if (i.as === 'csv') downloadCsv(`${name}.csv`, [f.columns, ...f.rows])
      else await downloadPdf(`${name}.pdf`, f.title, f.columns, f.rows)
    },
    onError,
  })
  if (schedules.isError) return <ErrorState error={schedules.error} onRetry={() => schedules.refetch()} />
  return (
    <>
      <PageHeader
        title="Scheduled exports"
        description="Save a copy of a management report on a day you choose. Copies are kept inside the app and can be downloaded as CSV or PDF. Only you can see your schedules and copies. Proposed design PD-16.2."
      />
      <Alert className="mb-4">
        <AlertDescription>
          {jobOn.data === false
            ? 'The daily run is switched off, so schedules will not make copies by themselves yet. A Super Administrator switches it on at Admin > Background jobs. You can still press Save a copy now.'
            : 'Copies are made once a day around 02:00 India time, on the day you chose, showing what you are allowed to see on that day. If you no longer have access that day, no copy is made. Nothing is sent by e-mail.'}{' '}
          A copy shows the figures as they were when it was made; it is never updated.
        </AlertDescription>
      </Alert>
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>New schedule</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4 sm:grid-cols-4 sm:items-end"
            onSubmit={(e) => {
              e.preventDefault()
              create.mutate()
            }}
          >
            <FormField label="Report">
              <NativeSelect value={report} onChange={(e) => setReport(e.target.value as ExportReport)}>
                {Object.entries(REPORT_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="How often">
              <NativeSelect
                value={frequency}
                onChange={(e) => {
                  setFrequency(e.target.value as 'weekly' | 'monthly')
                  setRunDay(1)
                }}
              >
                <option value="weekly">Every week</option>
                <option value="monthly">Every month</option>
              </NativeSelect>
            </FormField>
            <FormField label={frequency === 'weekly' ? 'Day of the week' : 'Day of the month (1 to 28)'}>
              <NativeSelect value={runDay} onChange={(e) => setRunDay(Number(e.target.value))}>
                {frequency === 'weekly'
                  ? WEEKDAYS.map((d, i) => (
                      <option key={d} value={i + 1}>
                        {d}
                      </option>
                    ))
                  : Array.from({ length: 28 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {i + 1}
                      </option>
                    ))}
              </NativeSelect>
            </FormField>
            <Button type="submit" disabled={create.isPending}>
              Save schedule
            </Button>
          </form>
        </CardContent>
      </Card>
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>My schedules</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {schedules.isPending ? (
            <Skeleton className="h-20" />
          ) : schedules.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">You have no schedules yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Report</TableHead>
                  <TableHead>When</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last run</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {schedules.data.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>{REPORT_LABEL[s.report] ?? s.report}</TableCell>
                    <TableCell>{scheduleLabel(s.frequency, s.run_day)}</TableCell>
                    <TableCell>
                      <Badge variant={s.status === 'active' ? 'success' : 'secondary'}>
                        {s.status === 'active' ? 'Active' : 'Stopped'}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-xs whitespace-normal text-xs">
                      {s.last_run_on ? (
                        <>
                          {s.last_run_on} ({s.last_status})
                          <span className="block text-muted-foreground">{s.last_message}</span>
                        </>
                      ) : (
                        'Never run'
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={runNow.isPending}
                          onClick={() => runNow.mutate(s.id)}
                        >
                          Save a copy now
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={toggle.isPending}
                          onClick={() => toggle.mutate({ id: s.id, active: s.status !== 'active' })}
                        >
                          {s.status === 'active' ? 'Stop' : 'Resume'}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Saved copies</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {files.isError ? (
            <ErrorState error={files.error} onRetry={() => files.refetch()} />
          ) : files.isPending ? (
            <Skeleton className="h-20" />
          ) : files.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">No copy has been saved yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Made</TableHead>
                  <TableHead>Report</TableHead>
                  <TableHead>How</TableHead>
                  <TableHead>Rows</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {files.data.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell>{formatDateTime(f.made_at)}</TableCell>
                    <TableCell>{f.title}</TableCell>
                    <TableCell>{f.trigger === 'schedule' ? 'Schedule' : 'Saved by me'}</TableCell>
                    <TableCell>{f.row_count}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={download.isPending}
                          onClick={() => download.mutate({ id: f.id, as: 'csv' })}
                        >
                          CSV
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={download.isPending}
                          onClick={() => download.mutate({ id: f.id, as: 'pdf' })}
                        >
                          PDF
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  )
}
