import logo from '@/assets/swetark-logo.png'
import { BRAND_NAME } from '@/lib/brand'
import { cn } from '@/lib/utils'

/** Swetark logo (supplied by the Project Authority) with the product name. */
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
            {BRAND_NAME}
          </span>
          <span
            className={cn(
              'max-w-[10.5rem] text-[10px] leading-snug font-medium',
              inverted ? 'text-sidebar-muted' : 'text-muted-foreground',
            )}
          >
            Talent Advancement, Recruitment & Transformation
          </span>
        </span>
      )}
    </div>
  )
}
