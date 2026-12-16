import logo from '@/assets/swetark-logo.png'
import { cn } from '@/lib/utils'

/** Swetark logo (supplied by the Project Authority) with the programme name. */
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
      <img src={logo} alt="" aria-hidden className="h-10 w-auto shrink-0 object-contain" />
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
