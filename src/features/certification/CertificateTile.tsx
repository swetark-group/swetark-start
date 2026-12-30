import { Award } from 'lucide-react'
import { Link } from 'react-router'
import { Tile } from '@/components/common/Tile'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { envResult } from '@/lib/env'
import { CertificateView } from './CertificateView'
import { verifyUrlFor } from './links'
import { useProgrammeDesign } from './useProgrammeDesign'

export interface CertificateTileProps {
  to: string
  holderName: string
  programmeName: string
  certificate: {
    programme_id: string
    certificate_number: string
    verify_code: string
    issued_at: string
    valid_until: string | null
    status: string
  }
}

/** One earned certificate: the course name, then a picture of the certificate itself. */
export function CertificateTile({ to, holderName, programmeName, certificate: c }: CertificateTileProps) {
  const design = useProgrammeDesign(c.programme_id)
  return (
    <Tile
      seed={c.programme_id}
      icon={Award}
      label={c.certificate_number}
      title={programmeName}
      badge={
        <Badge variant="outline" className="bg-white/90 text-foreground">
          {c.status}
        </Badge>
      }
      footer={
        <Button size="sm" asChild>
          <Link to={to} aria-label={`Open certificate: ${programmeName}`}>
            Open certificate
          </Link>
        </Button>
      }
    >
      {design.isPending ? (
        <Skeleton className="aspect-[1.414/1] w-full" />
      ) : design.data ? (
        <CertificateView
          preview
          holderName={holderName}
          programmeName={programmeName}
          number={c.certificate_number}
          issuedAt={c.issued_at}
          validUntil={c.valid_until}
          status={c.status}
          design={design.data}
          verifyUrl={verifyUrlFor(
            envResult.ok ? envResult.env.appUrl : window.location.origin,
            c.verify_code,
          )}
        />
      ) : (
        // The plain built-in layout has fixed text sizes and does not shrink into a tile.
        <span className="grid aspect-[1.414/1] w-full place-items-center rounded-md bg-muted">
          <Award className="size-12" aria-hidden />
        </span>
      )}
      <p>Issued {new Date(c.issued_at).toLocaleDateString('en-GB')}</p>
    </Tile>
  )
}
