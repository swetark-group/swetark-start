import { cn } from '@/lib/utils'

export type BarDatum = { label: string; value: number }

/**
 * A small accessible column chart drawn with SVG. Values are recorded counts, never estimates.
 * The same numbers are available to screen readers as a table.
 */
export function BarChart({
  title,
  unit,
  data,
  className,
}: {
  title: string
  unit: string
  data: BarDatum[]
  className?: string
}) {
  const max = Math.max(1, ...data.map((d) => d.value))
  const total = data.reduce((t, d) => t + d.value, 0)
  const W = 100
  const H = 40
  const gap = 1.5
  const bw = data.length > 0 ? (W - gap * (data.length - 1)) / data.length : W
  return (
    <figure className={cn('grid gap-2', className)}>
      <figcaption className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium">{title}</span>
        <span className="text-xs text-muted-foreground">
          {total} {unit} in {data.length} months
        </span>
      </figcaption>
      {data.length === 0 ? (
        <p className="text-xs text-muted-foreground">No complete month of history yet.</p>
      ) : (
        <>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            role="img"
            aria-label={`${title}: ${data.map((d) => `${d.label} ${d.value}`).join(', ')}`}
            className="h-24 w-full"
          >
            <line x1="0" y1={H} x2={W} y2={H} className="stroke-border" strokeWidth="0.4" />
            {data.map((d, i) => {
              const h = d.value === 0 ? 0.6 : (d.value / max) * (H - 2)
              return (
                <rect
                  key={d.label}
                  x={i * (bw + gap)}
                  y={H - h}
                  width={bw}
                  height={h}
                  rx="0.6"
                  className={d.value === 0 ? 'fill-muted' : 'fill-primary'}
                >
                  <title>{`${d.label}: ${d.value}`}</title>
                </rect>
              )
            })}
          </svg>
          <div className="flex justify-between text-[10px] text-muted-foreground">
            <span>{data[0]!.label}</span>
            <span>peak {max === 1 && total === 0 ? 0 : max}</span>
            <span>{data[data.length - 1]!.label}</span>
          </div>
          <table className="sr-only">
            <caption>{title}</caption>
            <tbody>
              {data.map((d) => (
                <tr key={d.label}>
                  <th scope="row">{d.label}</th>
                  <td>{d.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </figure>
  )
}
