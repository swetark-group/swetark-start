import { useQuery } from '@tanstack/react-query'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { groupPathways, upcomingSessions } from '@/features/learning/schedule-utils'
import { listSessions, MODE_LABEL, myPathways, STEP_LABEL } from '@/services/schedule'

type Course = { id: string; title: string }

/** Upcoming scheduled sessions and the learner's place on each published pathway. */
export function ScheduleCards({ courses }: { courses: Course[] }) {
  const sessions = useQuery({ queryKey: ['schedule', 'sessions'], queryFn: listSessions })
  const paths = useQuery({ queryKey: ['schedule', 'mine'], queryFn: myPathways })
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
            {upcoming.map((x) => (
              <p key={x.id}>
                {title.get(x.course_id) ?? 'Course'} · {new Date(x.starts_at).toLocaleString()} ·{' '}
                {MODE_LABEL[x.mode]}
                {x.location ? ` · ${x.location}` : ''}
              </p>
            ))}
          </CardContent>
        </Card>
      )}
    </>
  )
}
