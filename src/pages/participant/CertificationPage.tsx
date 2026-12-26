import { useQuery } from '@tanstack/react-query'
import { Award } from 'lucide-react'
import { Link, Navigate } from 'react-router'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Tile, TileGrid } from '@/components/common/Tile'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/AuthProvider'
import { ResultTiles } from '@/features/certification/ResultTiles'
import { useMyResults } from '@/features/certification/useMyResults'
import { CourseFilterNote } from '@/features/learning/CourseFilterNote'
import { useCourseFilter } from '@/features/learning/course-filter'
import { listMyCertificates, listProgrammes } from '@/services/learning'

const PATH = '/participant/certification'

/**
 * Certificates: a tile for each one; it opens the certificate itself with the marks. Opened from one course, the
 * certificate of that course is shown straight away, or its marks if there is no certificate yet.
 */
export function CertificationPage() {
  const course = useCourseFilter()
  const { user } = useAuth()
  const certs = useQuery({
    queryKey: ['cert', 'mine', user?.id],
    queryFn: () => listMyCertificates(user!.id),
    enabled: !!user,
  })
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const results = useMyResults(user?.id)
  const pName = new Map((programmes.data ?? []).map((p) => [p.id, p.name]))

  if (certs.isError) return <ErrorState error={certs.error} onRetry={() => certs.refetch()} />
  if (certs.isPending || results.isPending) return <Skeleton className="h-64" />

  const mine = certs.data.filter((c) => !course || c.programme_id === course)
  const myResults = results.list.filter((r) => !course || r.programmeId === course)
  const issued = mine.find((c) => c.status === 'issued')
  if (course && issued) return <Navigate to={`${PATH}/${issued.id}`} replace />

  return (
    <>
      <PageHeader title="Certificates" description="Open a certificate to see it with your marks." />
      {course && pName.get(course) && <CourseFilterNote name={pName.get(course)!} path={PATH} />}
      <div className="grid gap-8">
        {mine.length === 0 ? (
          <EmptyState
            title="No certificate yet"
            description="A certificate appears here once you pass the final exam of a course."
          />
        ) : (
          <TileGrid>
            {mine.map((c) => (
              <Link
                key={c.id}
                to={`${PATH}/${c.id}`}
                className="grid rounded-xl focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
              >
                <Tile
                  seed={c.programme_id}
                  icon={Award}
                  label={c.certificate_number}
                  title={pName.get(c.programme_id) ?? 'Certificate'}
                  badge={
                    <Badge variant="outline" className="bg-white/90 text-foreground">
                      {c.status}
                    </Badge>
                  }
                >
                  <p>Issued {new Date(c.issued_at).toLocaleDateString('en-GB')}</p>
                </Tile>
              </Link>
            ))}
          </TileGrid>
        )}
        {(course || mine.length === 0) && myResults.length > 0 && <ResultTiles results={myResults} />}
      </div>
    </>
  )
}
