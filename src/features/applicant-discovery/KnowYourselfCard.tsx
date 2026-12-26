import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ArrowRight, Compass } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccess } from '@/features/access/AccessProvider'
import { getMyProgress } from '@/services/applicant-discovery'
import { ProfileProgressBar } from './ProfileProgressBar'
import { percentLabel } from './logic'
import { MODULE_NAME, MODULE_SUBTITLE, REMINDER_COMPLETE, REMINDER_INCOMPLETE } from './text'

/**
 * Know Yourself on the participant dashboard: always there, never blocking. It shows the completion, a progress bar,
 * a button to carry on and a gentle reminder until the profile is complete. Nothing else in the app waits for it.
 */
export function KnowYourselfCard() {
  const { can } = useAccess()
  const allowed = can('applicant_profile.self')
  const progress = useQuery({
    queryKey: ['know-yourself', 'progress'],
    queryFn: getMyProgress,
    enabled: allowed,
  })
  if (!allowed) return null
  if (progress.isPending) return <Skeleton className="mb-6 h-40 w-full" />
  // If the questionnaire cannot be loaded, the dashboard stays usable without it.
  if (progress.isError || !progress.data?.published) return null
  const p = progress.data as Exclude<typeof progress.data, { published: false }>
  const complete = p.percent >= 100
  const started = p.answered > 0
  return (
    <Card className="mb-6 border-t-4 border-primary/40 border-t-violet-500" data-testid="know-yourself-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Compass className="size-5 text-primary" aria-hidden /> {MODULE_NAME}
        </CardTitle>
        <CardDescription>{MODULE_SUBTITLE}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm text-muted-foreground">Profile completion</span>
            <strong className="text-2xl tabular-nums">{percentLabel(p)}</strong>
          </div>
          <ProfileProgressBar percent={p.percent} label="Know Yourself profile completion" />
          <p className="text-xs text-muted-foreground">
            {p.answered} of {p.total} questions answered
          </p>
        </div>
        <p className="text-sm">{complete ? REMINDER_COMPLETE : REMINDER_INCOMPLETE}</p>
        <div>
          <Button asChild>
            <Link to="/participant/know-yourself">
              {complete ? 'Review my profile' : started ? 'Continue My Profile' : 'Start My Profile'}{' '}
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
