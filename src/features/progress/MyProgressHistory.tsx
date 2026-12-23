import { useQuery } from '@tanstack/react-query'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { describeEstimate, estimateFinish } from '@/features/progress/finish-estimate'
import { listProgrammes } from '@/services/learning'
import { myProgressHistory } from '@/services/progress'

/** The learner's own recorded progress snapshots (proposed design PD-10.4). Shows nothing until a snapshot exists. */
export function MyProgressHistory() {
  const hist = useQuery({ queryKey: ['progress', 'my-history'], queryFn: myProgressHistory })
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  if (!hist.data || hist.data.length === 0) return null
  const name = new Map((programmes.data ?? []).map((p) => [p.id, p.name]))
  return (
    <Card>
      <CardHeader>
        <CardTitle>Your progress over time</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-1 text-sm">
        {hist.data.map((h) => (
          <p key={`${h.programme_id}-${h.taken_on}`}>
            {h.taken_on} · {name.get(h.programme_id) ?? 'Programme'}: {h.percent}%
          </p>
        ))}
        {[...new Set(hist.data.map((h) => h.programme_id))].map((id) => (
          <p key={`est-${id}`} className="mt-2 text-muted-foreground">
            <strong className="text-foreground">{name.get(id) ?? 'Programme'}, estimate:</strong>{' '}
            {describeEstimate(
              estimateFinish(
                hist.data
                  .filter((h) => h.programme_id === id)
                  .map((h) => ({ takenOn: h.taken_on, percent: h.percent })),
              ),
            )}
          </p>
        ))}
      </CardContent>
    </Card>
  )
}
