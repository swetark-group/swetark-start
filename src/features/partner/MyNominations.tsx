import { useQuery } from '@tanstack/react-query'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { listProgrammes } from '@/services/learning'
import { listNominations } from '@/services/partner'

/** A participant sees partner nominations made for them (proposed design PD-07.3). */
export function MyNominations({ userId }: { userId: string }) {
  const noms = useQuery({ queryKey: ['partner', 'nominations'], queryFn: listNominations })
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const mine = (noms.data ?? []).filter((n) => n.participant_id === userId && n.status === 'accepted')
  if (mine.length === 0) return null
  const name = new Map((programmes.data ?? []).map((p) => [p.id, p.name]))
  return (
    <Card>
      <CardHeader>
        <CardTitle>Nominated by a partner</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-1 text-sm">
        {mine.map((n) => (
          <p key={n.id}>
            You were nominated for <strong>{name.get(n.programme_id) ?? 'a programme'}</strong>. Request
            enrolment below to take part.
          </p>
        ))}
      </CardContent>
    </Card>
  )
}
