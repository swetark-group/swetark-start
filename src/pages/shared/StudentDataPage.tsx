import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/native-select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAccess } from '@/features/access/AccessProvider'
import { canInOrganisation } from '@/features/access/access-utils'
import { downloadSheetCsv, downloadWorkbook } from '@/features/student-data/download'
import { buildSheets, exportFileName } from '@/features/student-data/sheets'
import { formatDateTime, toUserMessage } from '@/lib/utils'
import { listOrganisations, lookupPeople } from '@/services/admin'
import { fetchStudentExport, listExportLog, type ExportFormat } from '@/services/student-export'

const ALL = 'all'

/**
 * Student data download for Management and Administration (proposed design PD-15.10). The file holds profile,
 * learning, exam and certificate data for the chosen organisation. Payments are never included.
 * Every download is recorded; the database decides who may download.
 */
export function StudentDataPage() {
  const { context } = useAccess()
  const qc = useQueryClient()
  const [orgId, setOrgId] = useState(ALL)
  const [csvSheet, setCsvSheet] = useState(0)
  const orgs = useQuery({ queryKey: ['student-data', 'orgs'], queryFn: listOrganisations })
  const log = useQuery({ queryKey: ['student-data', 'log'], queryFn: listExportLog })
  const people = useQuery({
    queryKey: ['student-data', 'log-people', log.data?.map((l) => l.actor_id).join(',')],
    queryFn: () => lookupPeople([...new Set((log.data ?? []).map((l) => l.actor_id))]),
    enabled: !!log.data?.length,
  })
  const allowed = (orgs.data ?? []).filter((o) => canInOrganisation(context, 'students.export', o.id))
  const orgName = (id: string | null) =>
    orgs.data?.find((o) => o.id === id)?.name ?? 'All allowed organisations'

  const download = useMutation({
    mutationFn: async (format: ExportFormat) => {
      const data = await fetchStudentExport(orgId === ALL ? null : orgId, format)
      const sheets = buildSheets(data)
      const slug =
        orgId === ALL ? 'all' : (orgs.data?.find((o) => o.id === orgId)?.org_code ?? 'organisation')
      const base = exportFileName(`start-students-${slug.toLowerCase()}`)
      if (format === 'xlsx') await downloadWorkbook(`${base}.xlsx`, sheets)
      else {
        const sheet = sheets[csvSheet] ?? sheets[0]!
        downloadSheetCsv(`${base}-${sheet.file}.csv`, sheet)
      }
      return data.students.length
    },
    onSuccess: (n) => {
      toast.success(`Download ready: ${n} student${n === 1 ? '' : 's'}`)
      void qc.invalidateQueries({ queryKey: ['student-data', 'log'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })

  if (orgs.isError) return <ErrorState error={orgs.error} onRetry={() => orgs.refetch()} />
  const sheetNames = buildSheets({ students: [], enrolments: [], results: [], certificates: [] })
  return (
    <>
      <PageHeader
        title="Student data"
        description="Download the data of participants and students for one organisation as an Excel file or as CSV. Proposed design PD-15.10."
      />
      <Alert className="mb-4">
        <AlertDescription>
          The file holds profile details, learning progress, exam results and certificates. It contains
          personal data: keep it safe and share it only with people who need it. Payments and uploaded
          documents are not included. Every download is recorded with your name and the time.
        </AlertDescription>
      </Alert>
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Download</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3 sm:items-end">
          <FormField label="Organisation">
            <NativeSelect value={orgId} onChange={(e) => setOrgId(e.target.value)}>
              <option value={ALL}>All organisations I may download from</option>
              {allowed.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Excel (all four tabs in one file)</span>
            <Button disabled={download.isPending || orgs.isLoading} onClick={() => download.mutate('xlsx')}>
              Download Excel
            </Button>
          </div>
          <div className="flex flex-col gap-2">
            <FormField label="CSV (one table per file)">
              <NativeSelect value={csvSheet} onChange={(e) => setCsvSheet(Number(e.target.value))}>
                {sheetNames.map((s, i) => (
                  <option key={s.file} value={i}>
                    {s.name}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <Button
              variant="outline"
              disabled={download.isPending || orgs.isLoading}
              onClick={() => download.mutate('csv')}
            >
              Download CSV
            </Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Recent downloads</CardTitle>
        </CardHeader>
        <CardContent>
          {log.isError ? (
            <ErrorState error={log.error} onRetry={() => log.refetch()} />
          ) : !log.data?.length ? (
            <p className="text-sm text-muted-foreground">No downloads recorded yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Who</TableHead>
                  <TableHead>Organisation</TableHead>
                  <TableHead>Format</TableHead>
                  <TableHead className="text-right">Students</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {log.data.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>{formatDateTime(l.occurred_at)}</TableCell>
                    <TableCell>{people.data?.get(l.actor_id)?.full_name ?? '—'}</TableCell>
                    <TableCell>{orgName(l.organisation_id)}</TableCell>
                    <TableCell>{l.format === 'xlsx' ? 'Excel' : 'CSV'}</TableCell>
                    <TableCell className="text-right">{l.row_count}</TableCell>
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
