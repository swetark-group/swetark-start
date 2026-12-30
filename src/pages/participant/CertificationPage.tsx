import { useQuery } from '@tanstack/react-query'
import { Navigate } from 'react-router'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { TileGrid } from '@/components/common/Tile'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/AuthProvider'
import { CertificateTile } from '@/features/certification/CertificateTile'
import { ResultTiles } from '@/features/certification/ResultTiles'
import { useMyResults } from '@/features/certification/useMyResults'
import { CourseFilterNote } from '@/features/learning/CourseFilterNote'
import { useCourseFilter } from '@/features/learning/course-filter'
import { listMyCertificates, listProgrammes } from '@/services/learning'
import { getMyProfileName } from '@/services/profile'

const PATH = '/participant/certification'

/**
 * Certificates: a tile for each one earned, with the course name and a picture of the certificate (PA-30-08); it
 * opens the certificate itself with the marks. Opened from one course, the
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
  const name = useQuery({
    queryKey: ['profile', 'name', user?.id],
    queryFn: () => getMyProfileName(user!.id),
    enabled: !!user,
  })
  const results = useMyResults(user?.id)
  const pName = new Map((programmes.data ?? []).map((p) => [p.id, p.name]))

  if (certs.isError) return <ErrorState error={certs.error} onRetry={() => certs.refetch()} />
  if (certs.isPending || results.isPending || name.isPending) return <Skeleton className="h-64" />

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
              <CertificateTile
                key={c.id}
                to={`${PATH}/${c.id}`}
                holderName={name.data ?? 'Participant'}
                programmeName={pName.get(c.programme_id) ?? 'Certificate'}
                certificate={c}
              />
            ))}
          </TileGrid>
        )}
        {(course || mine.length === 0) && myResults.length > 0 && <ResultTiles results={myResults} />}
      </div>
    </>
  )
}
