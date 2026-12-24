import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, TriangleAlert } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { healthFindings } from '@/features/system/health'
import { formatDateTime } from '@/lib/utils'
import { emailQueueSummary } from '@/services/email'
import { JOB_LABEL, listBackgroundJobs } from '@/services/jobs'

const jobLabel = (k: string) => JOB_LABEL[k] ?? k

/** Read-only picture of the system: background jobs and the e-mail queue, with a plain list of anything needing a look. */
export function AdminSystemPage() {
  const jobs = useQuery({ queryKey: ['system', 'jobs'], queryFn: listBackgroundJobs })
  const emails = useQuery({ queryKey: ['system', 'emails'], queryFn: emailQueueSummary })
  const findings = jobs.data && emails.data ? healthFindings(jobs.data, emails.data, jobLabel) : null

  return (
    <>
      <PageHeader
        title="System health"
        description="What the system is doing by itself. Read only: switch jobs on or off under Background jobs, and send queued e-mail under E-mail."
      />
      {findings &&
        (findings.length === 0 ? (
          <Alert className="mb-4">
            <CheckCircle2 aria-hidden />
            <AlertTitle>Nothing needs attention</AlertTitle>
            <AlertDescription>
              Every job that is switched on has run well, and no e-mail has failed.
            </AlertDescription>
          </Alert>
        ) : (
          <Alert variant="warning" className="mb-4">
            <TriangleAlert aria-hidden />
            <AlertTitle>Needs attention</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-5">
                {findings.map((f) => (
                  <li key={f.message}>{f.message}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        ))}

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-base">
            Background jobs{' '}
            <Link to="/admin/jobs" className="ml-2 text-sm font-normal underline-offset-4 hover:underline">
              Manage
            </Link>
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {jobs.isPending ? (
            <Skeleton className="h-24" />
          ) : jobs.isError ? (
            <ErrorState error={jobs.error} onRetry={() => jobs.refetch()} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Job</TableHead>
                  <TableHead>Switch</TableHead>
                  <TableHead>Last run</TableHead>
                  <TableHead>Result</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.data.map((j) => (
                  <TableRow key={j.job_key}>
                    <TableCell className="font-medium">{jobLabel(j.job_key)}</TableCell>
                    <TableCell>
                      <Badge variant={j.enabled ? 'success' : 'muted'}>{j.enabled ? 'On' : 'Off'}</Badge>
                    </TableCell>
                    <TableCell>{j.last_run_at ? formatDateTime(j.last_run_at) : 'Never'}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {j.last_message ?? j.last_status ?? '—'}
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
          <CardTitle className="text-base">
            E-mail queue{' '}
            <Link to="/admin/email" className="ml-2 text-sm font-normal underline-offset-4 hover:underline">
              Manage
            </Link>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {emails.isPending ? (
            <Skeleton className="h-12" />
          ) : emails.isError ? (
            <ErrorState error={emails.error} onRetry={() => emails.refetch()} />
          ) : emails.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">No e-mail has been queued yet.</p>
          ) : (
            <ul className="flex flex-wrap gap-3 text-sm">
              {emails.data.map((e) => (
                <li key={e.status} className="rounded-lg border px-3 py-2">
                  <span className="block text-xs text-muted-foreground capitalize">{e.status}</span>
                  <span className="text-lg font-semibold tabular-nums">{Number(e.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  )
}
