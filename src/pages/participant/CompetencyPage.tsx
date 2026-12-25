import { useState } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { FormField } from '@/components/common/FormField'
import { GAP_LABEL, GAP_TONE, levelLabel, readiness, type GapStatus } from '@/features/competency/levels'
import { getGaps, listFrameworks } from '@/services/competency'
import { getFirstSteps, getSuggestions } from '@/services/learning'

export function CompetencyPage() {
  const [fw, setFw] = useState('')
  const frameworks = useQuery({ queryKey: ['competency', 'frameworks'], queryFn: listFrameworks })
  const active = (frameworks.data ?? []).filter((f) => f.status === 'active')
  const id = fw || active[0]?.id || ''
  const gaps = useQuery({ queryKey: ['competency', 'gaps', id], queryFn: () => getGaps(id), enabled: !!id })
  const suggestions = useQuery({
    queryKey: ['learning', 'suggestions', id],
    queryFn: () => getSuggestions(id),
    enabled: !!id,
  })
  const firstSteps = useQuery({
    queryKey: ['learning', 'first-steps', id],
    queryFn: () => getFirstSteps(id),
    enabled: !!id,
  })
  const starters = firstSteps.data ?? []
  const r = readiness((gaps.data ?? []).map((g) => ({ weight: g.weight, gap_status: g.gap_status })))

  return (
    <>
      <PageHeader
        title="My competency gaps"
        description="Your passport skills compared with what a role needs. “Met (verified)” counts only when a verifier has confirmed the claim."
      />
      {frameworks.isError ? (
        <ErrorState error={frameworks.error} onRetry={() => frameworks.refetch()} />
      ) : frameworks.isPending ? (
        <Skeleton className="h-32" />
      ) : active.length === 0 ? (
        <EmptyState
          title="No job roles to compare with yet"
          description="Your gaps appear here once START publishes the skills a job role needs. You can add your own skills in My passport now."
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
              <Card>
                <CardHeader>
                  <CardTitle>Programmes that develop your missing skills</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3 text-sm">
                  {suggestions.isPending ? (
                    <Skeleton className="h-10" />
                  ) : suggestions.isError ? (
                    <ErrorState error={suggestions.error} onRetry={() => suggestions.refetch()} />
                  ) : suggestions.data.length === 0 ? (
                    <p className="text-muted-foreground">
                      No published programme reaches the level needed for your current gaps.
                    </p>
                  ) : (
                    suggestions.data.map((s) => (
                      <div
                        key={s.programme_id}
                        className="flex flex-wrap items-center justify-between gap-2 border-b pb-2"
                      >
                        <span>{s.programme_name}</span>
                        <span className="text-muted-foreground">covers {s.skills_covered} gap skill(s)</span>
                      </div>
                    ))
                  )}
                  {starters.length > 0 && (
                    <div className="grid gap-2">
                      <p className="font-medium">A first step</p>
                      <p className="text-muted-foreground">
                        These start you on a skill. The gap stays open until you reach the level needed.
                      </p>
                      {starters.map((s) => (
                        <div key={s.programme_id} className="border-b pb-2">
                          <p>{s.programme_name}</p>
                          <p className="text-muted-foreground">Starts: {s.skill_names.join(', ')}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  <Link className="w-fit underline" to="/participant/courses">
                    Go to courses
                  </Link>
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
