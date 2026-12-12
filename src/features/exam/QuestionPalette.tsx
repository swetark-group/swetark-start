import { cn } from '@/lib/utils'

export type QuestionMark = 'answered' | 'review' | 'none'

/** Question number grid: green = answered, blue = marked for review, plain = skipped (PD-08.4). */
export function QuestionPalette({
  count,
  current,
  markOf,
  onSelect,
}: {
  count: number
  current: number
  markOf: (index: number) => QuestionMark
  onSelect: (index: number) => void
}) {
  return (
    <div>
      <div className="grid grid-cols-5 gap-2">
        {Array.from({ length: count }, (_, i) => {
          const mark = markOf(i)
          return (
            <button
              key={i}
              type="button"
              aria-label={`Question ${i + 1}, ${mark === 'review' ? 'marked for review' : mark === 'answered' ? 'answered' : 'not answered'}`}
              aria-current={i === current ? 'true' : undefined}
              onClick={() => onSelect(i)}
              className={cn(
                'h-9 rounded-md border text-sm font-medium focus-visible:ring-2 focus-visible:ring-ring',
                mark === 'answered' && 'border-green-700 bg-green-600 text-white',
                mark === 'review' && 'border-blue-700 bg-blue-600 text-white',
                mark === 'none' && 'bg-background',
                i === current && 'ring-2 ring-ring ring-offset-2',
              )}
            >
              {i + 1}
            </button>
          )
        })}
      </div>
      <ul className="mt-3 grid gap-1 text-xs text-muted-foreground">
        <li className="flex items-center gap-2">
          <span className="inline-block size-3 rounded-sm bg-green-600" aria-hidden /> Answered
        </li>
        <li className="flex items-center gap-2">
          <span className="inline-block size-3 rounded-sm bg-blue-600" aria-hidden /> Marked for review
        </li>
        <li className="flex items-center gap-2">
          <span className="inline-block size-3 rounded-sm border bg-background" aria-hidden /> Skipped / not
          answered
        </li>
      </ul>
    </div>
  )
}
