import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { WORKSPACES } from '@/features/access/workspaces'
import { formatDateTime, toUserMessage } from '@/lib/utils'
import { getDeveloperStatus, lookupPerson } from '@/services/developer'

/**
 * Hidden developer panel (proposed design PD-17.1). Opens only at /developer for the one account on the developer list.
 * It does not delete people, memberships, role assignments, documents or audit rows, and it cannot delete the app.
 */
export function DeveloperPage() {
  const status = useQuery({ queryKey: ['developer', 'status'], queryFn: getDeveloperStatus })
  const [query, setQuery] = useState('')
  const find = useMutation({
    mutationFn: () => lookupPerson(query),
    onError: (e) => toast.error(toUserMessage(e)),
  })

  const figures: [string, number | undefined][] = [
    ['People', status.data?.people],
    ['Active people', status.data?.active_people],
    ['Organisations', status.data?.organisations],
    ['Published programmes', status.data?.programmes_published],
    ['Draft or retired programmes', status.data?.programmes_other],
    ['Active enrolments', status.data?.enrolments_active],
    ['Certificates issued', status.data?.certificates_issued],
    ['Audit events', status.data?.audit_events],
    ['Student data downloads', status.data?.student_downloads],
  ]

  return (
    <>
      <PageHeader
        title="Developer"
        description="Every tool of the app in one place, system status, and a view of who holds which rights. Only your account can open this page."
      />

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>System status</CardTitle>
        </CardHeader>
        <CardContent>
          {status.isError ? (
            <ErrorState error={status.error} onRetry={() => status.refetch()} />
          ) : (
            <>
              <dl className="grid gap-3 sm:grid-cols-3">
                {figures.map(([label, value]) => (
                  <div key={label} className="rounded-md border p-3">
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="text-xl font-semibold tabular-nums">{value ?? '…'}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-sm text-muted-foreground">
                Database changes applied: {status.data?.migrations.applied ?? 'not reported'}
                {status.data?.migrations.latest ? `, latest ${status.data.migrations.latest}` : ''}.
              </p>
              {status.data?.jobs.length ? (
                <Table className="mt-3">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Background job</TableHead>
                      <TableHead>Switched</TableHead>
                      <TableHead>Last run</TableHead>
                      <TableHead>Result</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {status.data.jobs.map((j) => (
                      <TableRow key={j.job}>
                        <TableCell>{j.job}</TableCell>
                        <TableCell>{j.enabled ? 'On' : 'Off'}</TableCell>
                        <TableCell>{j.last_run_at ? formatDateTime(j.last_run_at) : 'Never'}</TableCell>
                        <TableCell>{j.last_status ?? '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Who holds which rights</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              find.mutate()
            }}
          >
            <FormField
              label="E-mail, START ID or name (at least three characters)"
              className="min-w-72 flex-1"
            >
              <Input value={query} onChange={(e) => setQuery(e.target.value)} />
            </FormField>
            <Button type="submit" disabled={find.isPending || query.trim().length < 3}>
              Find
            </Button>
          </form>
          {find.data?.length === 0 && <p className="mt-3 text-sm text-muted-foreground">Nobody matches.</p>}
          <div className="mt-4 space-y-4">
            {find.data?.map((p) => (
              <div key={p.start_id} className="rounded-md border p-3">
                <p className="font-medium">
                  {p.full_name} <span className="text-sm text-muted-foreground">{p.start_id}</span>{' '}
                  <Badge variant="outline">{p.account_status}</Badge>
                </p>
                <p className="text-sm text-muted-foreground">{p.email ?? 'no e-mail on record'}</p>
                {p.memberships.map((m) => (
                  <div key={m.organisation} className="mt-2 text-sm">
                    <p>
                      <strong>{m.organisation}</strong> ({m.membership_status}):{' '}
                      {m.roles.length ? m.roles.map((r) => `${r.role} (${r.status})`).join(', ') : 'no roles'}
                    </p>
                    <details>
                      <summary className="cursor-pointer text-muted-foreground">
                        {m.permissions.length} permissions from active roles
                      </summary>
                      <p className="mt-1 text-xs break-words">{m.permissions.join(', ') || 'none'}</p>
                    </details>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Data and clean-up</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            <Link className="underline" to="/admin/student-data">
              Student data download
            </Link>{' '}
            (Excel and CSV, every organisation).
          </p>
          <p>
            <Link className="underline" to="/admin/programmes">
              Programmes
            </Link>
            : a programme or draft with no learner records can be erased for good (you type its code to
            confirm, and the erase is recorded in the audit trail). Anything with enrolments, results,
            certificates or payments can only be retired, which keeps every record.
          </p>
          <Alert>
            <AlertDescription>
              People, memberships, role assignments, documents and audit rows are never erased: they are
              closed with a status and a history. There is no option to delete the app itself.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Every tool</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {WORKSPACES.filter((w) => w.nav.length > 0).map((w) => (
            <div key={w.key}>
              <p className="mb-1 text-sm font-medium">{w.label}</p>
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {w.nav.map((n) => (
                  <li key={`${w.key}-${n.to}`}>
                    <Link className="underline" to={n.to}>
                      {n.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </CardContent>
      </Card>
    </>
  )
}
