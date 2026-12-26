import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { DownloadPdfButton } from '@/components/common/DownloadPdfButton'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { CertificateView } from '@/features/certification/CertificateView'
import { verifyUrlFor } from '@/features/certification/links'
import { ResultTiles } from '@/features/certification/ResultTiles'
import { useMyResults } from '@/features/certification/useMyResults'
import { useAuth } from '@/features/auth/AuthProvider'
import { envResult } from '@/lib/env'
import { designForProgramme, designImageUrl } from '@/services/certificate-designs'
import { listCertificates, listProgrammes } from '@/services/learning'
import { getMyProfileName } from '@/services/profile'

export function CertificatePage() {
  const { certificateId } = useParams()
  const { user } = useAuth()
  const certs = useQuery({ queryKey: ['cert', 'list'], queryFn: listCertificates })
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const name = useQuery({
    queryKey: ['profile', 'name', user?.id],
    queryFn: () => getMyProfileName(user!.id),
    enabled: !!user,
  })
  const results = useMyResults(user?.id)
  const programmeId = certs.data?.find((x) => x.id === certificateId)?.programme_id
  const design = useQuery({
    queryKey: ['cert', 'design', programmeId],
    queryFn: async () => {
      const d = await designForProgramme(programmeId!)
      return d ? { design: d, imageUrl: await designImageUrl(d.image_path) } : null
    },
    enabled: !!programmeId,
  })
  if (certs.isError) return <ErrorState error={certs.error} onRetry={() => certs.refetch()} />
  if (certs.isPending || programmes.isPending || name.isPending || (!!programmeId && design.isPending))
    return <Skeleton className="h-64" />
  const c = certs.data.find((x) => x.id === certificateId && x.participant_id === user?.id)
  if (!c) return <EmptyState title="Certificate not found" description="It may not belong to your account." />
  const programme = programmes.data?.find((p) => p.id === c.programme_id)?.name ?? 'Programme'
  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={programme}
          actions={
            <>
              <Button variant="outline" asChild>
                <Link to="/participant/certification">Back</Link>
              </Button>
              <DownloadPdfButton
                targetId="certificate"
                filename={`START-certificate-${c.certificate_number}.pdf`}
                layout="page"
              />
            </>
          }
        />
      </div>
      <CertificateView
        holderName={name.data ?? 'Participant'}
        programmeName={programme}
        number={c.certificate_number}
        issuedAt={c.issued_at}
        validUntil={c.valid_until}
        status={c.status}
        design={
          design.data
            ? {
                imageUrl: design.data.imageUrl,
                width: design.data.design.image_width,
                height: design.data.design.image_height,
                layout: design.data.design.layout,
              }
            : undefined
        }
        verifyUrl={verifyUrlFor(envResult.ok ? envResult.env.appUrl : window.location.origin, c.verify_code)}
      />
      <div className="mt-6 print:hidden">
        <ResultTiles results={results.list.filter((r) => r.programmeId === c.programme_id)} />
      </div>
    </>
  )
}
