import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { ShieldCheck, ShieldX } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { publicVerifyCertificate } from '@/services/learning'
import { isCertificateValid } from '@/features/certification/links'

/** Public (signed-out) certificate check. Shows only name, programme, dates and status (proposed design PD-09.5). */
export function PublicVerifyPage() {
  const { code = '' } = useParams()
  const q = useQuery({
    queryKey: ['public-verify', code],
    queryFn: () => publicVerifyCertificate(code),
    retry: false,
  })
  if (q.isPending) return <Skeleton className="h-40" />
  if (q.isError) {
    return (
      <p role="alert" className="text-center text-sm text-destructive">
        The check could not be completed. Please try again in a minute.
      </p>
    )
  }
  const c = q.data
  if (!c) {
    return (
      <div className="text-center">
        <ShieldX className="mx-auto size-10 text-destructive" aria-hidden />
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">Certificate not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This code does not match any certificate issued by the Swetark Talent Development Programme.
        </p>
      </div>
    )
  }
  const valid = isCertificateValid(c.status, c.valid_until)
  return (
    <div className="text-center" aria-live="polite">
      {valid ? (
        <ShieldCheck className="mx-auto size-10 text-emerald-600" aria-hidden />
      ) : (
        <ShieldX className="mx-auto size-10 text-destructive" aria-hidden />
      )}
      <h1 className="mt-3 text-2xl font-semibold tracking-tight">
        {valid ? 'Valid certificate' : c.status === 'revoked' ? 'Certificate revoked' : 'Certificate expired'}
      </h1>
      <dl className="mt-6 grid gap-2 text-left text-sm">
        <div>
          <dt className="text-muted-foreground">Holder</dt>
          <dd className="font-medium">{c.holder_name}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Programme</dt>
          <dd className="font-medium">{c.programme_name}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Issued</dt>
          <dd className="font-medium">{new Date(c.issued_at).toLocaleDateString()}</dd>
        </div>
        {c.valid_until ? (
          <div>
            <dt className="text-muted-foreground">Valid until</dt>
            <dd className="font-medium">{c.valid_until}</dd>
          </div>
        ) : null}
      </dl>
    </div>
  )
}
