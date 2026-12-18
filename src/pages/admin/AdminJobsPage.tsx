import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAccess } from '@/features/access/AccessProvider'
import { formatDateTime, toUserMessage } from '@/lib/utils'
import {
  JOB_LABEL,
  idCardsDueCount,
  sessionRemindersDueCount,
  subscriptionInvoicesDueCount,
  listBackgroundJobs,
  listJobRuns,
  runJobNow,
  setJobEnabled,
} from '@/services/jobs'

/** Background jobs: a switch for each, a way to run one now, and a log of every run. Proposed design PD-16.1. */
export function AdminJobsPage() {
  const qc = useQueryClient()
  const { can } = useAccess()
  const admin = can('platform.administer')
  const jobs = useQuery({ queryKey: ['jobs', 'list'], queryFn: listBackgroundJobs })
  const runs = useQuery({ queryKey: ['jobs', 'runs'], queryFn: listJobRuns })
  const due = useQuery({ queryKey: ['jobs', 'due'], queryFn: idCardsDueCount })
  const invoicesDue = useQuery({ queryKey: ['jobs', 'invoices-due'], queryFn: subscriptionInvoicesDueCount })
  const remindersDue = useQuery({ queryKey: ['jobs', 'reminders-due'], queryFn: sessionRemindersDueCount })
  const refresh = () => qc.invalidateQueries({ queryKey: ['jobs'] })
  const toggle = useMutation({
    mutationFn: (i: { job: string; enabled: boolean }) => setJobEnabled(i.job, i.enabled),
    onSuccess: () => void refresh(),
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const run = useMutation({
    mutationFn: (job: string) => runJobNow(job),
    onSuccess: (r) => {
      toast[r.status === 'ok' ? 'success' : 'error'](r.message)
      void refresh()
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  if (jobs.isError) return <ErrorState error={jobs.error} onRetry={() => jobs.refetch()} />
  return (
    <>
      <PageHeader
        title="Background jobs"
        description="Tasks the system can do by itself once a day, such as removing old ID card photos. Proposed design PD-16.1."
      />
      <Alert className="mb-4">
        <AlertDescription>
          Every job starts switched off. A switched-on job runs once a day at 02:00 India time, but only after
          the daily schedule has been set up on the database. Press Run now to do a job straight away,
          whatever its switch says. Removing an ID card photo cannot be undone; the approval decision is kept.
          Only a Super Administrator can switch or run jobs.
        </AlertDescription>
      </Alert>
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Jobs</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {jobs.isPending ? (
            <Skeleton className="h-24" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Job</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last run</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.data.map((j) => (
                  <TableRow key={j.job_key}>
                    <TableCell className="max-w-sm whitespace-normal">
                      <span className="font-medium">{JOB_LABEL[j.job_key] ?? j.job_key}</span>
                      <span className="block text-xs text-muted-foreground">{j.description}</span>
                      {j.job_key === 'student_id_card_cleanup' && (
                        <span className="block text-xs">
                          Waiting to be removed now: <strong>{due.data ?? '…'}</strong>
                        </span>
                      )}
                      {j.job_key === 'subscription_invoices' && (
                        <span className="block text-xs">
                          Draft invoices waiting to be made now: <strong>{invoicesDue.data ?? '…'}</strong>
                        </span>
                      )}
                      {j.job_key === 'session_reminders' && (
                        <span className="block text-xs">
                          Sessions tomorrow still waiting for a reminder:{' '}
                          <strong>{remindersDue.data ?? '…'}</strong>
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={j.enabled ? 'success' : 'secondary'}>{j.enabled ? 'On' : 'Off'}</Badge>
                    </TableCell>
                    <TableCell className="max-w-xs whitespace-normal text-xs">
                      {j.last_run_at ? (
                        <>
                          {formatDateTime(j.last_run_at)} ({j.last_status})
                          <span className="block text-muted-foreground">{j.last_message}</span>
                        </>
                      ) : (
                        'Never run'
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {admin && (
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={toggle.isPending}
                            onClick={() => toggle.mutate({ job: j.job_key, enabled: !j.enabled })}
                          >
                            {j.enabled ? 'Switch off' : 'Switch on'}
                          </Button>
                          <Button size="sm" disabled={run.isPending} onClick={() => run.mutate(j.job_key)}>
                            Run now
                          </Button>
                        </div>
                      )}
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
          <CardTitle>Run log</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {runs.isError ? (
            <ErrorState error={runs.error} onRetry={() => runs.refetch()} />
          ) : (runs.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No job has run yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Job</TableHead>
                  <TableHead>How</TableHead>
                  <TableHead>Result</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {runs.data!.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{formatDateTime(r.started_at)}</TableCell>
                    <TableCell>{JOB_LABEL[r.job_key] ?? r.job_key}</TableCell>
                    <TableCell>{r.trigger === 'schedule' ? 'Daily schedule' : 'Run now'}</TableCell>
                    <TableCell className="whitespace-normal">
                      <Badge variant={r.status === 'ok' ? 'success' : 'destructive'}>{r.status}</Badge>{' '}
                      {r.message}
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
