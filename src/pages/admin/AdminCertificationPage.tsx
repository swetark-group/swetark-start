import { FeesNotPaidBadge } from '@/features/commercial/FeesNotPaidBadge'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { CertificateTabs } from '@/features/certification/CertificateTabs'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAccess } from '@/features/access/AccessProvider'
import { toUserMessage } from '@/lib/utils'
import {
  getCertificateBlockers,
  issueCertificate,
  listCertificates,
  listEnrolments,
  listProgrammes,
  revokeCertificate,
} from '@/services/learning'
import { listPeopleNames } from '@/services/learning-people'

export function AdminCertificationPage() {
  const { can } = useAccess()
  const manage = can('certification.manage')
  const canRevoke = can('certification.revoke')
  const qc = useQueryClient()
  const [expiry, setExpiry] = useState('')
  const [reason, setReason] = useState<Record<string, string>>({})
  const [check, setCheck] = useState<string | null>(null)
  const certs = useQuery({ queryKey: ['cert', 'list'], queryFn: listCertificates })
  const enrolments = useQuery({
    queryKey: ['learning', 'enrolments'],
    queryFn: () => listEnrolments(),
    enabled: manage,
  })
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const blockers = useQuery({
    queryKey: ['cert', 'blockers', check],
    queryFn: () => getCertificateBlockers(check!),
    enabled: !!check,
  })
  const ids = [
    ...(certs.data ?? []).map((c) => c.participant_id),
    ...(enrolments.data ?? []).map((e) => e.participant_id),
  ]
  const names = useQuery({
    queryKey: ['cert', 'people', ids.length],
    queryFn: () => listPeopleNames(ids),
    enabled: ids.length > 0,
  })
  const who = (id: string) => names.data?.get(id) ?? 'Participant'
  const pName = new Map((programmes.data ?? []).map((p) => [p.id, p.name]))
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['cert'] })
    void qc.invalidateQueries({ queryKey: ['learning'] })
  }
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const active = (enrolments.data ?? []).filter((e) => e.status === 'active')

  const issue = useMutation({
    mutationFn: (id: string) => issueCertificate(id, expiry),
    onSuccess: () => {
      toast.success('Certificate issued')
      setCheck(null)
      refresh()
    },
    onError: fail,
  })
  const revoke = useMutation({
    mutationFn: (id: string) => revokeCertificate(id, reason[id] ?? ''),
    onSuccess: () => refresh(),
    onError: fail,
  })

  return (
    <>
      <PageHeader
        title="Certificates"
        description="A certificate is issued only when every course is complete and every published assessment is passed. You cannot certify yourself. Proposed design PD-09."
      />
      <CertificateTabs />
      {manage && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Ready to certify</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            <div className="max-w-xs">
              <FormField label="Expiry date (optional)">
                <Input type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} />
              </FormField>
            </div>
            {active.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active enrolments.</p>
            ) : (
              active.map((e) => (
                <div key={e.id} className="grid gap-1 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span>
                      {who(e.participant_id)} <FeesNotPaidBadge userId={e.participant_id} className="mx-1" />—{' '}
                      {pName.get(e.programme_id)}
                    </span>
                    <span className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setCheck(check === e.id ? null : e.id)}
                      >
                        Check eligibility
                      </Button>
                      <Button size="sm" onClick={() => issue.mutate(e.id)} disabled={issue.isPending}>
                        Issue
                      </Button>
                    </span>
                  </div>
                  {check === e.id && (
                    <p role="status" className="text-muted-foreground">
                      {blockers.isPending
                        ? 'Checking…'
                        : blockers.data?.length
                          ? blockers.data.join('; ')
                          : 'Eligible.'}
                    </p>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}
      {certs.isError ? (
        <ErrorState error={certs.error} onRetry={() => certs.refetch()} />
      ) : certs.isPending ? (
        <Skeleton className="h-32" />
      ) : certs.data.length === 0 ? (
        <EmptyState title="No certificates" description="Issued certificates appear here." />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Number</TableHead>
                  <TableHead>Holder</TableHead>
                  <TableHead>Programme</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {certs.data.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>{c.certificate_number}</TableCell>
                    <TableCell>
                      {who(c.participant_id)} <FeesNotPaidBadge userId={c.participant_id} className="ml-1" />
                    </TableCell>
                    <TableCell>{pName.get(c.programme_id)}</TableCell>
                    <TableCell>
                      <Badge variant={c.status === 'issued' ? 'success' : 'muted'}>{c.status}</Badge>
                    </TableCell>
                    <TableCell>
                      {canRevoke && c.status === 'issued' && (
                        <div className="flex gap-2">
                          <Input
                            aria-label={`Revocation reason for ${c.certificate_number}`}
                            className="w-44"
                            placeholder="Reason to revoke"
                            value={reason[c.id] ?? ''}
                            onChange={(e) => setReason({ ...reason, [c.id]: e.target.value })}
                          />
                          <Button size="sm" variant="outline" onClick={() => revoke.mutate(c.id)}>
                            Revoke
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </>
  )
}
