import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { CertificateView } from '@/features/certification/CertificateView'
import { verifyUrlFor } from '@/features/certification/links'
import { useAuth } from '@/features/auth/AuthProvider'
import { envResult } from '@/lib/env'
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
  if (certs.isError) return <ErrorState error={certs.error} onRetry={() => certs.refetch()} />
  if (certs.isPending || programmes.isPending || name.isPending) return <Skeleton className="h-64" />
  const c = certs.data.find((x) => x.id === certificateId && x.participant_id === user?.id)
  if (!c) return <EmptyState title="Certificate not found" description="It may not belong to your account." />
  const programme = programmes.data?.find((p) => p.id === c.programme_id)?.name ?? 'Programme'
  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title="Certificate"
          description="Use Print, then choose Save as PDF in the print dialog."
          actions={
            <>
              <Button variant="outline" asChild>
                <Link to="/participant/certification">Back</Link>
              </Button>
              <Button onClick={() => window.print()}>Print / save as PDF</Button>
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
        verifyUrl={verifyUrlFor(
          envResult.ok ? envResult.env.appUrl : window.location.origin,
          c.certificate_number,
        )}
      />
    </>
  )
}
