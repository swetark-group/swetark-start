import { useState } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { FormField } from '@/components/common/FormField'
import { GAP_LABEL, GAP_TONE, levelLabel, readiness, type GapStatus } from '@/features/competency/levels'
import { getGaps, listFrameworks } from '@/services/competency'

export function CompetencyPage() {
  const [fw, setFw] = useState('')
  const frameworks = useQuery({ queryKey: ['competency', 'frameworks'], queryFn: listFrameworks })
  const active = (frameworks.data ?? []).filter((f) => f.status === 'active')
  const id = fw || active[0]?.id || ''
  const gaps = useQuery({ queryKey: ['competency', 'gaps', id], queryFn: () => getGaps(id), enabled: !!id })
  const r = readiness((gaps.data ?? []).map((g) => ({ weight: g.weight, gap_status: g.gap_status })))

  return (
    <>
      <PageHeader
        title="My competency gaps"
        description="Your passport skills compared with what a role needs. “Met (verified)” counts only when a verifier has confirmed the claim. Proposed design PD-04."
      />
      {frameworks.isError ? (
        <ErrorState error={frameworks.error} onRetry={() => frameworks.refetch()} />
      ) : frameworks.isPending ? (
        <Skeleton className="h-32" />
      ) : active.length === 0 ? (
        <EmptyState
          title="No active competency frameworks"
          description="An administrator publishes frameworks under Administration → Competency."
        />
      ) : (
        <div className="grid gap-4">
          <div className="max-w-sm">
            <FormField label="Framework">
              <NativeSelect value={id} onChange={(e) => setFw(e.target.value)}>
                {active.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
          </div>
          {gaps.isPending ? (
            <Skeleton className="h-32" />
          ) : gaps.isError ? (
            <ErrorState error={gaps.error} onRetry={() => gaps.refetch()} />
          ) : (
            <>
              <p className="text-sm" role="status">
                Verified readiness <strong>{r.verified}%</strong> · including self-declared{' '}
                <strong>{r.claimed}%</strong>
              </p>
              <Card>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Skill</TableHead>
                        <TableHead>Required</TableHead>
                        <TableHead>Yours</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {gaps.data.map((g) => (
                        <TableRow key={g.requirement_id}>
                          <TableCell>{g.skill_name}</TableCell>
                          <TableCell>{levelLabel(g.required_level)}</TableCell>
                          <TableCell>
                            {g.gap_status === 'missing' ? '—' : levelLabel(g.claimed_level)}
                          </TableCell>
                          <TableCell>
                            <Badge variant={GAP_TONE[g.gap_status as GapStatus]}>
                              {GAP_LABEL[g.gap_status as GapStatus]}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
              <p className="text-sm text-muted-foreground">
                Add or update skills and levels in{' '}
                <Link className="underline" to="/participant/passport">
                  My passport
                </Link>
                .
              </p>
            </>
          )}
        </div>
      )}
    </>
  )
}
