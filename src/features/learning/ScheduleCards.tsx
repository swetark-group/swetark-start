import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/AuthProvider'
import { toUserMessage } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { groupPathways, upcomingSessions } from '@/features/learning/schedule-utils'
import {
  bookSession,
  cancelBooking,
  listBookings,
  listSessions,
  MODE_LABEL,
  myPathways,
  sessionSeats,
  STEP_LABEL,
} from '@/services/schedule'

type Course = { id: string; title: string }

/** Upcoming scheduled sessions and the learner's place on each published pathway. */
export function ScheduleCards({ courses }: { courses: Course[] }) {
  const sessions = useQuery({ queryKey: ['schedule', 'sessions'], queryFn: listSessions })
  const paths = useQuery({ queryKey: ['schedule', 'mine'], queryFn: myPathways })
  const qc = useQueryClient()
  const { user } = useAuth()
  const bookings = useQuery({ queryKey: ['schedule', 'bookings'], queryFn: listBookings })
  const seats = useQuery({ queryKey: ['schedule', 'seats'], queryFn: sessionSeats })
  const mine = (bookings.data ?? []).filter((b) => b.participant_id === user?.id && b.status === 'booked')
  const refresh = () => qc.invalidateQueries({ queryKey: ['schedule'] })
  const book = useMutation({
    mutationFn: bookSession,
    onSuccess: () => {
      toast.success('Session booked')
      void refresh()
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const unbook = useMutation({
    mutationFn: cancelBooking,
    onSuccess: () => void refresh(),
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const title = new Map(courses.map((c) => [c.id, c.title]))
  const upcoming = upcomingSessions(sessions.data ?? [])
  const grouped = groupPathways(paths.data ?? [])
  if (upcoming.length === 0 && grouped.length === 0) return null
  return (
    <>
      {grouped.map((g) => (
        <Card key={g.id}>
          <CardHeader>
            <CardTitle>Pathway: {g.name}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-1 text-sm">
            {g.steps.map((s) => (
              <p key={s.programme_id}>
                {s.step_no}. {s.programme_name}{' '}
                <Badge variant={s.step_state === 'completed' ? 'success' : 'outline'}>
                  {STEP_LABEL[s.step_state] ?? s.step_state}
                </Badge>
                {s.is_next ? ' · next step' : ''}
              </p>
            ))}
            <p className="text-muted-foreground">
              A pathway guides you; it does not stop you enrolling elsewhere.
            </p>
          </CardContent>
        </Card>
      ))}
      {upcoming.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Upcoming sessions</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-1 text-sm">
            {upcoming.map((x) => {
              const booking = mine.find((b) => b.session_id === x.id)
              const taken = seats.data?.get(x.id) ?? 0
              const full = x.capacity !== null && taken >= x.capacity
              return (
                <div key={x.id} className="flex flex-wrap items-center justify-between gap-2">
                  <p>
                    {title.get(x.course_id) ?? 'Course'} · {new Date(x.starts_at).toLocaleString()} ·{' '}
                    {MODE_LABEL[x.mode]}
                    {x.location ? ` · ${x.location}` : ''}
                    {x.capacity !== null ? ` · ${taken}/${x.capacity} seats` : ''}
                  </p>
                  {booking ? (
                    <Button size="sm" variant="outline" onClick={() => unbook.mutate(booking.id)}>
                      Cancel my booking
                    </Button>
                  ) : (
                    <Button size="sm" disabled={full || book.isPending} onClick={() => book.mutate(x.id)}>
                      {full ? 'Full' : 'Book'}
                    </Button>
                  )}
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}
    </>
  )
}
