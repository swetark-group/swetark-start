import { Award } from 'lucide-react'
import { Link } from 'react-router'
import { ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { isCertificateValid } from '@/features/certification/links'
import { formatDate } from '@/lib/utils'
import { useStartCertificates } from './useStartCertificates'

export function StartCertificates({ userId }: { userId: string }) {
  const certificates = useStartCertificates(userId)
  return (
    <Card>
      <CardHeader>
        <CardTitle>START certificates</CardTitle>
        <CardDescription>Certificates you earn in START are added here automatically.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {certificates.isError ? (
          <ErrorState error={certificates.error} onRetry={certificates.retry} />
        ) : certificates.isPending ? (
          <Skeleton className="h-16 w-full" />
        ) : certificates.list.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            None yet. Pass the final exam of a course and its certificate appears here.
          </p>
        ) : (
          certificates.list.map((c) => (
            <article
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <Award className="size-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <h3 className="font-medium">{c.courseName}</h3>
                  <p className="text-xs text-muted-foreground">
                    Certificate {c.certificate_number} · issued {formatDate(c.issued_at)}
                    {c.valid_until ? ` · valid until ${formatDate(c.valid_until)}` : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {isCertificateValid(c.status, c.valid_until) ? (
                  <Badge variant="success">Issued by START</Badge>
                ) : (
                  <Badge variant="warning">Expired</Badge>
                )}
                <Button variant="outline" size="sm" asChild>
                  <Link to={`/participant/certification/${c.id}`}>
                    View / download<span className="sr-only"> certificate for {c.courseName}</span>
                  </Link>
                </Button>
              </div>
            </article>
          ))
        )}
      </CardContent>
    </Card>
  )
}
