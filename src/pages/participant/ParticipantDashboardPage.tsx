import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ArrowRight, BadgeCheck, Clock, FileText, IdCard, UserRound } from 'lucide-react'
import { ErrorState } from '@/components/common/States'
import { ImplementationStatusBadge, RecordStatusBadge } from '@/components/common/StatusBadge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccess } from '@/features/access/AccessProvider'
import { KnowYourselfCard } from '@/features/applicant-discovery/KnowYourselfCard'
import { SuggestedCourses } from '@/features/matching/SuggestedCourses'
import { Journey } from '@/features/student-home/Journey'
import { nextStep } from '@/features/student-home/journey'
import { StudentHero } from '@/features/student-home/StudentHero'
import { useJourney } from '@/features/student-home/useJourney'
import { listMyDocuments } from '@/services/documents'
import { getModule } from '@/modules/registry'
import { formatDateTime } from '@/lib/utils'

export function ParticipantDashboardPage() {
  const { context, activeMembership, activeWorkspace, can } = useAccess()
  const profile = context!.profile!
  const docs = useQuery({
    queryKey: ['my-documents', profile.id],
    queryFn: () => listMyDocuments(profile.id),
    enabled: can('documents.self.manage'),
  })
  const activeDocs = (docs.data ?? []).filter((d) => d.status === 'active')
  const verified = activeDocs.filter((d) => d.verification_status === 'verified').length
  const awaiting = activeDocs.filter(
    (d) => d.verification_status === 'submitted' || d.verification_status === 'under_review',
  ).length
  const firstName = profile.full_name.split(' ')[0] ?? profile.full_name
  const journey = useJourney()
  const next = journey.loading ? undefined : nextStep(journey.steps)
  const comingModules = (activeWorkspace?.plannedModules ?? []).map(getModule).filter((m) => !!m)

  return (
    <>
      <StudentHero
        firstName={firstName}
        steps={journey.loading ? [] : journey.steps}
        next={next}
        streakDays={journey.streak ? journey.streak.current_streak : null}
      />
      {journey.loading ? (
        <Skeleton className="mb-6 h-48 w-full rounded-2xl" />
      ) : (
        <Journey steps={journey.steps} next={next} />
      )}

      <KnowYourselfCard />
      <SuggestedCourses />

      <div className="stagger grid gap-6 lg:grid-cols-3">
        <Card className="border-t-4 border-t-sky-500 lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <IdCard className="size-4 text-muted-foreground" aria-hidden /> Professional identity
            </CardTitle>
            <CardDescription>
              Your permanent participant identifier stays with you across every programme and organisation.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">Participant ID</dt>
                <dd className="font-mono text-lg font-semibold tracking-wide">{profile.stdp_id}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Name</dt>
                <dd className="font-medium">{profile.full_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Organisation</dt>
                <dd>{activeMembership?.organisation.name}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Member since</dt>
                <dd>{formatDateTime(profile.created_at)}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="mb-1 text-xs text-muted-foreground">Roles in this organisation</dt>
                <dd className="flex flex-wrap gap-1">
                  {activeMembership?.roles.map((r) => (
                    <Badge key={r.code} variant="secondary">
                      {r.name}
                    </Badge>
                  ))}
                </dd>
              </div>
            </dl>
            <Button asChild variant="outline" size="sm" className="mt-5">
              <Link to="/account/profile">
                <UserRound aria-hidden /> Update my profile
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="border-t-4 border-t-amber-500">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="size-4 text-muted-foreground" aria-hidden /> My documents
            </CardTitle>
            <CardDescription>
              Stored privately. Only you and authorised verifiers can open them.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {docs.isPending ? (
              <Skeleton className="h-16" />
            ) : docs.isError ? (
              <ErrorState error={docs.error} onRetry={() => docs.refetch()} />
            ) : (
              <dl className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-muted p-3">
                  <dt className="text-[11px] text-muted-foreground">Submitted</dt>
                  <dd className="text-xl font-semibold tabular-nums">{activeDocs.length}</dd>
                </div>
                <div className="rounded-lg bg-muted p-3">
                  <dt className="text-[11px] text-muted-foreground">Awaiting</dt>
                  <dd className="text-xl font-semibold tabular-nums">{awaiting}</dd>
                </div>
                <div className="rounded-lg bg-muted p-3">
                  <dt className="text-[11px] text-muted-foreground">Verified</dt>
                  <dd className="text-xl font-semibold tabular-nums">{verified}</dd>
                </div>
              </dl>
            )}
            <Button asChild size="sm" className="mt-5 w-full">
              <Link to="/participant/passport#documents">
                Manage documents <ArrowRight aria-hidden />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {comingModules.length > 0 && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BadgeCheck className="size-4 text-muted-foreground" aria-hidden /> Coming to your workspace
            </CardTitle>
            <CardDescription>
              These capabilities are approved in scope but not yet built. Nothing below is active yet.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {comingModules.map((m) => (
                <li key={m.code}>
                  <Link
                    to={`/modules/${m.code}`}
                    className="flex h-full flex-col gap-2 rounded-lg border p-4 transition-colors hover:border-ring/40 hover:bg-muted/40"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">{m.name}</span>
                      <Clock className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    </span>
                    <span className="text-xs text-muted-foreground">{m.summary}</span>
                    <span className="mt-auto flex items-center gap-2 pt-1">
                      <ImplementationStatusBadge status={m.status} />
                      <span className="text-[11px] text-muted-foreground">
                        Phase {String(m.plannedPhase).padStart(2, '0')}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <p className="mt-4 text-xs text-muted-foreground">
        Account status: <RecordStatusBadge status={profile.account_status} />
      </p>
    </>
  )
}
