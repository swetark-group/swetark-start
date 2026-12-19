import logo from '@/assets/swetark-logo.png'
import { BRAND_FULL_NAME, BRAND_NAME } from '@/lib/brand'
import { cn } from '@/lib/utils'

/** Swetark logo (supplied by the Project Authority) with the product name. */
export function BrandMark({
  className,
  inverted = false,
  compact = false,
  large = false,
}: {
  className?: string
  inverted?: boolean
  compact?: boolean
  /** Bigger logo and name, for the sign-in and sign-up screens. */
  large?: boolean
}) {
  return (
    <div className={cn('flex items-center', large ? 'gap-4' : 'gap-2.5', className)}>
      <img
        src={logo}
        alt=""
        aria-hidden
        className={cn('w-auto shrink-0 object-contain', large ? 'h-20 sm:h-24' : 'h-10')}
      />
      {!compact && (
        <span className="flex flex-col leading-tight">
          <span
            className={cn(
              'tracking-tight',
              large ? 'text-5xl font-bold tracking-wide sm:text-6xl' : 'text-lg font-bold tracking-wide',
              inverted ? 'text-sidebar-accent-foreground' : 'text-foreground',
            )}
          >
            {BRAND_NAME}
          </span>
          <span
            className={cn(
              'leading-snug font-medium',
              large ? 'mt-2 max-w-[26rem] text-xl sm:text-2xl' : 'max-w-[10.5rem] text-[10px]',
              inverted ? 'text-sidebar-muted' : 'text-muted-foreground',
            )}
          >
            {BRAND_FULL_NAME}
          </span>
        </span>
      )}
    </div>
  )
}
