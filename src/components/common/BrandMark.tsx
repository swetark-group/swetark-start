import { cn } from '@/lib/utils'

/** Temporary text-based Swetark branding until official brand assets are supplied. */
export function BrandMark({
  className,
  inverted = false,
  compact = false,
}: {
  className?: string
  inverted?: boolean
  compact?: boolean
}) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <span
        aria-hidden
        className={cn(
          'grid size-8 shrink-0 place-items-center rounded-lg text-sm font-bold',
          inverted
            ? 'bg-gradient-to-br from-sidebar-highlight to-amber text-sidebar shadow-lg shadow-sidebar-highlight/20'
            : 'brand-gradient text-primary-foreground shadow-md shadow-primary/30',
        )}
      >
        S
      </span>
      {!compact && (
        <span className="flex flex-col leading-tight">
          <span
            className={cn(
              'text-sm font-semibold tracking-tight',
              inverted ? 'text-sidebar-accent-foreground' : 'text-foreground',
            )}
          >
            Swetark
          </span>
          <span
            className={cn(
              'text-[11px] font-medium whitespace-nowrap',
              inverted ? 'text-sidebar-muted' : 'text-muted-foreground',
            )}
          >
            Talent Development Programme
          </span>
        </span>
      )}
    </div>
  )
}
