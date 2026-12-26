import { cn } from '@/lib/utils'

export interface Result {
  id: string
  title: string
  score: number
  maxScore: number | null
  passMark: number | null
  outcome: string
}

/** The marks of each assessment as tiles. */
export function ResultTiles({ results }: { results: Result[] }) {
  return (
    <div className="grid gap-4">
      {results.map((r) => {
        const tiles = [
          { label: 'Marks', value: r.maxScore ? `${r.score} / ${r.maxScore}` : String(r.score) },
          ...(r.maxScore
            ? [{ label: 'Percentage', value: `${Math.round((100 * r.score) / r.maxScore)}%` }]
            : []),
          ...(r.passMark !== null ? [{ label: 'Pass mark', value: String(r.passMark) }] : []),
          { label: 'Result', value: r.outcome === 'pass' ? 'Pass' : 'Not passed' },
        ]
        return (
          <section key={r.id} aria-label={`Result of ${r.title}`}>
            <h3 className="mb-2 text-sm font-semibold">{r.title}</h3>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {tiles.map((t) => (
                <div key={t.label} className="rounded-xl border bg-card p-4 text-center">
                  <dt className="text-xs text-muted-foreground">{t.label}</dt>
                  <dd
                    className={cn(
                      'mt-1 text-2xl font-semibold',
                      t.label === 'Result' &&
                        (r.outcome === 'pass' ? 'text-emerald-700' : 'text-destructive'),
                    )}
                  >
                    {t.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )
      })}
    </div>
  )
}
