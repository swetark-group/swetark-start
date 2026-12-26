import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { CourseFilterNote } from '@/features/learning/CourseFilterNote'
import { useCourseFilter } from '@/features/learning/course-filter'
import { levelLabel } from '@/features/competency/levels'
import {
  getMyCompetencyStatus,
  listMyAssessmentResults,
  listAssessments,
  listMyCertificates,
  listProgrammes,
  verifyCertificate,
} from '@/services/learning'

export function CertificationPage() {
  const [params] = useSearchParams()
  const [number, setNumber] = useState(params.get('verify') ?? '')
  const [checked, setChecked] = useState<Awaited<ReturnType<typeof verifyCertificate>> | null>(null)
  useEffect(() => {
    const n = params.get('verify')
    if (n) void verifyCertificate(n).then(setChecked)
  }, [params])
  const course = useCourseFilter()
  const status = useQuery({ queryKey: ['cert', 'status'], queryFn: getMyCompetencyStatus })
  const { user } = useAuth()
  const certs = useQuery({
    queryKey: ['cert', 'mine', user?.id],
    queryFn: () => listMyCertificates(user!.id),
    enabled: !!user,
  })
  const results = useQuery({
    queryKey: ['assessment', 'results', 'mine', user?.id],
    queryFn: () => listMyAssessmentResults(user!.id),
    enabled: !!user,
  })
  const assessments = useQuery({ queryKey: ['assessment', 'list'], queryFn: listAssessments })
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const pName = new Map((programmes.data ?? []).map((p) => [p.id, p.name]))
  const aProgramme = new Map((assessments.data ?? []).map((a) => [a.id, a.programme_id]))
  const myCerts = (certs.data ?? []).filter((c) => !course || c.programme_id === course)
  const myResults = (results.data ?? []).filter((r) => !course || aProgramme.get(r.assessment_id) === course)
  const aTitle = new Map((assessments.data ?? []).map((a) => [a.id, a.title]))

  if (certs.isError) return <ErrorState error={certs.error} onRetry={() => certs.refetch()} />
  return (
    <>
      <PageHeader
        title="Certification"
        description="Your current competency status, certificates and assessment results. Proposed design PD-09."
      />
      {course && pName.get(course) && (
        <CourseFilterNote name={pName.get(course)!} path="/participant/certification" />
      )}
      {certs.isPending || status.isPending ? (
        <Skeleton className="h-32" />
      ) : (
        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Current competency status</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-1 text-sm">
              {status.data?.highest_certificate_number ? (
                <p>
                  Highest valid certification: <strong>{status.data.highest_programme}</strong> (
                  {status.data.highest_certificate_number}), up to {levelLabel(status.data.highest_level)}
                </p>
              ) : (
                <p>No valid certification yet.</p>
              )}
              {status.data?.latest_assessment ? (
                <p>
                  Latest assessment: {status.data.latest_assessment} — {status.data.latest_outcome}
                </p>
              ) : (
                <p>No assessment results yet.</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>My certificates</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm">
              {myCerts.length === 0 && <p className="text-muted-foreground">None yet.</p>}
              {myCerts.map((c) => (
                <p key={c.id}>
                  {c.certificate_number} · {pName.get(c.programme_id)} ·{' '}
                  <Badge variant={c.status === 'issued' ? 'success' : 'muted'}>{c.status}</Badge>
                  {c.valid_until ? ` · valid until ${c.valid_until}` : ''} ·{' '}
                  <Link className="underline" to={`/participant/certification/${c.id}`}>
                    View / print
                  </Link>
                </p>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>My assessment results</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-1 text-sm">
              {myResults.length === 0 && <p className="text-muted-foreground">None yet.</p>}
              {myResults.map((r) => (
                <p key={r.id}>
                  {aTitle.get(r.assessment_id) ?? 'Assessment'} · {r.score} · {r.outcome}
                </p>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Verify a certificate number</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                className="flex items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  void verifyCertificate(number).then(setChecked)
                }}
              >
                <FormField label="Certificate number">
                  <Input
                    value={number}
                    onChange={(e) => setNumber(e.target.value)}
                    placeholder="STDP-2026-000001"
                    required
                  />
                </FormField>
                <Button type="submit">Verify</Button>
              </form>
              {checked && (
                <p role="status" className="mt-3 text-sm">
                  {checked.length === 0
                    ? 'No certificate with that number.'
                    : `${checked[0]!.programme_name}: ${checked[0]!.is_valid ? 'valid' : checked[0]!.status}`}
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  )
}
