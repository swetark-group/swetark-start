import type { ComponentType, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Responsive grid for tiles: one column on a phone, two on a tablet, three on a wide screen. */
export function TileGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3', className)}>{children}</div>
}

const BANNERS = [
  'from-primary to-violet',
  'from-navy to-primary',
  'from-teal-800 to-emerald-700',
  'from-navy to-sky-700',
  'from-cyan-900 to-cyan-700',
  'from-orange-800 to-orange-700',
] as const

/** The same record always gets the same colour. */
function bannerFor(seed: string): string {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  return BANNERS[h % BANNERS.length]!
}

/**
 * One tile: a coloured top band with an icon and a short label, then a title, optional lines and a footer for
 * actions. Used for courses, enrolments and chapters so every learner page looks the same.
 */
export function Tile({
  seed,
  icon: Icon,
  label,
  badge,
  title,
  titleInBand,
  children,
  footer,
  className,
}: {
  /** Picks the band colour; use the record's id. */
  seed: string
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
  /** Short text in the band, such as a course code or chapter number. */
  label?: string
  /** Something shown at the right of the band, such as a status badge. */
  badge?: ReactNode
  title: ReactNode
  /** Put the title in the coloured band, where the label would be, instead of under it. */
  titleInBand?: boolean
  children?: ReactNode
  footer?: ReactNode
  className?: string
}) {
  return (
    <section
      className={cn(
        'group/tile flex flex-col overflow-hidden rounded-xl border border-border/80 bg-card text-card-foreground shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg',
        className,
      )}
    >
      <div
        className={cn(
          'flex items-center justify-between gap-3 bg-gradient-to-br px-4 py-3 text-white',
          bannerFor(seed),
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/20 transition-transform duration-300 group-hover/tile:scale-110">
            <Icon className="size-5" aria-hidden />
          </span>
          {titleInBand ? (
            <h3 className="text-base leading-snug font-semibold">{title}</h3>
          ) : (
            label && <span className="truncate text-sm font-semibold tracking-wide">{label}</span>
          )}
        </span>
        {badge}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        {!titleInBand && <h3 className="text-base leading-snug font-semibold">{title}</h3>}
        {children && <div className="grid gap-2 text-sm text-muted-foreground">{children}</div>}
      </div>
      {footer && (
        <div className="flex flex-wrap items-center gap-2 border-t bg-muted/30 px-4 py-3">{footer}</div>
      )}
    </section>
  )
}
