import { Link } from 'react-router'
import { BookOpen } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { Tile, TileGrid } from '@/components/common/Tile'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/AuthProvider'
import { toUserMessage } from '@/lib/utils'
import { listCourses, listEnrolments, listProgrammes, requestEnrolment } from '@/services/learning'
import { getMyApproval } from '@/services/profile-approval'
import { PartnerCodeCard } from '@/features/partners/PartnerCodeCard'
import { myFreeProgrammes } from '@/services/partner-students'
// UPI-TRIAL START
import { UpiGate } from '@/upi-payment/UpiGate'
// UPI-TRIAL END

/**
 * All published courses. Anyone can look; enrolling needs the administrator to have approved the person's profile.
 * Only the courses a person is enrolled in appear under My learning (proposed design PD-13.9).
 */
export function CoursesPage() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const approval = useQuery({
    queryKey: ['profile-approval', user?.id],
    queryFn: () => getMyApproval(user!.id),
    enabled: !!user,
  })
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const enrolments = useQuery({ queryKey: ['learning', 'enrolments'], queryFn: listEnrolments })
  const courses = useQuery({
    queryKey: ['learning', 'all-courses', (programmes.data ?? []).length],
    queryFn: async () => (await Promise.all((programmes.data ?? []).map((p) => listCourses(p.id)))).flat(),
    enabled: !!programmes.data?.length,
  })
  const free = useQuery({ queryKey: ['partner-students', 'free-programmes'], queryFn: myFreeProgrammes })
  const enrol = useMutation({
    mutationFn: requestEnrolment,
    onSuccess: () => {
      toast.success('You are enrolled. Open My learning to start.')
      void qc.invalidateQueries({ queryKey: ['learning'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })

  const approved = approval.data?.status === 'approved'
  const mine = new Map(
    (enrolments.data ?? [])
      .filter((e) => e.status === 'requested' || e.status === 'active' || e.status === 'completed')
      .map((e) => [e.programme_id, e.status]),
  )
  const published = (programmes.data ?? []).filter((p) => p.status === 'published')

  return (
    <>
      <PageHeader
        title="Courses"
        description="Every course that is open. You can look at all of them; you can enrol as soon as an administrator has approved your profile. Enrolling needs no further approval. The courses you enrol in appear under My learning."
      />
      {approval.data && !approved && (
        <Alert className="mb-4" role="status">
          <AlertTitle>
            {approval.data.status === 'rejected'
              ? 'Your profile was not approved'
              : 'Your profile is waiting for approval'}
          </AlertTitle>
          <AlertDescription>
            {approval.data.status === 'rejected' && approval.data.note
              ? `Reason: ${approval.data.note}. `
              : 'An administrator will check it. '}
            You cannot enrol until it is approved. Students can speed this up by sending their ID card on the{' '}
            <Link className="underline" to="/participant/student-status">
              Student status
            </Link>{' '}
            page.
          </AlertDescription>
        </Alert>
      )}
      <PartnerCodeCard />
      {programmes.isError ? (
        <ErrorState error={programmes.error} onRetry={() => programmes.refetch()} />
      ) : programmes.isPending ? (
        <Skeleton className="h-32" />
      ) : published.length === 0 ? (
        <EmptyState title="No courses are open" description="Published courses appear here." />
      ) : (
        <TileGrid>
          {published.map((p) => {
            const state = mine.get(p.id)
            const mods = (courses.data ?? []).filter((c) => c.programme_id === p.id)
            const hours = mods.reduce((n, c) => n + (c.hours ?? 0), 0)
            return (
              <Tile
                key={p.id}
                seed={p.id}
                icon={BookOpen}
                label={p.code}
                badge={
                  free.data?.has(p.id) ? (
                    <Badge variant="success" className="bg-white/90">
                      {free.data.get(p.id)?.reason === 'partner'
                        ? `Free through ${free.data.get(p.id)?.partnerName ?? 'your partner'}`
                        : 'Free for students'}
                    </Badge>
                  ) : undefined
                }
                title={p.name}
                footer={
                  state ? (
                    <>
                      <Badge variant={state === 'requested' ? 'info' : 'success'}>
                        {state === 'requested'
                          ? 'Requested'
                          : state === 'completed'
                            ? 'Completed'
                            : 'Enrolled'}
                      </Badge>
                      <Link className="ml-auto text-sm underline" to="/participant/learning">
                        Open in My learning
                      </Link>
                    </>
                  ) : (
                    // UPI-TRIAL START
                    <UpiGate programmeId={p.id} approved={approved}>
                      {/* UPI-TRIAL END */}
                      <Button
                        size="sm"
                        disabled={!approved || enrol.isPending}
                        aria-describedby={approved ? undefined : 'enrol-blocked'}
                        onClick={() => enrol.mutate(p.id)}
                      >
                        Enrol now
                      </Button>
                      {!approved && (
                        <span id="enrol-blocked" className="text-xs text-muted-foreground">
                          {approval.isPending
                            ? 'Checking your profile…'
                            : 'Available after your profile is approved.'}
                        </span>
                      )}
                      {/* UPI-TRIAL START */}
                    </UpiGate>
                    // UPI-TRIAL END
                  )
                }
              >
                {p.description && <p className="line-clamp-3">{p.description}</p>}
                {mods.length > 0 && (
                  <ul className="grid gap-1">
                    {mods.slice(0, 4).map((c) => (
                      <li key={c.id} className="flex gap-2">
                        <span aria-hidden>•</span>
                        <span>
                          {c.title}
                          {c.hours ? ` · ${c.hours} h` : ''}
                        </span>
                      </li>
                    ))}
                    {mods.length > 4 && <li className="text-xs">+ {mods.length - 4} more</li>}
                  </ul>
                )}
                {hours > 0 && <p className="text-xs font-medium text-foreground">{hours} hours in total</p>}
              </Tile>
            )
          })}
        </TileGrid>
      )}
    </>
  )
}
