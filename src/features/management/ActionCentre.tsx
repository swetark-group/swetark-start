import { Link } from 'react-router'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const ACTIONS = [
  {
    metric: 'Enrolment requests waiting',
    label: 'enrolment requests are waiting for a decision',
    to: '/admin/programmes',
  },
  { metric: 'Overdue invoices', label: 'invoices are overdue', to: '/finance/invoices' },
  {
    metric: 'Availability not recently reconfirmed',
    label: 'people have not reconfirmed their availability',
    to: '',
  },
]

/** Things that need someone's attention, counted from recorded data. Only counts above zero are listed. */
export function ActionCentre({ rows }: { rows: { metric: string; value: number }[] }) {
  const items = ACTIONS.map((a) => ({
    ...a,
    n: rows.filter((r) => r.metric === a.metric).reduce((t, r) => t + r.value, 0),
  })).filter((a) => a.n > 0)
  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>Needs attention</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-1 text-sm">
        {items.length === 0 ? (
          <p className="text-muted-foreground">Nothing is waiting.</p>
        ) : (
          items.map((a) => (
            <p key={a.metric}>
              <strong>{a.n}</strong> {a.label}.{' '}
              {a.to && (
                <Link className="underline" to={a.to}>
                  Open
                </Link>
              )}
            </p>
          ))
        )}
      </CardContent>
    </Card>
  )
}
