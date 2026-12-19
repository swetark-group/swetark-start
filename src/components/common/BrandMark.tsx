import logo from '@/assets/swetark-logo.png'
import { BRAND_NAME } from '@/lib/brand'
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
        className={cn('w-auto shrink-0 object-contain', large ? 'h-16 sm:h-20' : 'h-10')}
      />
      {!compact && (
        <span className="flex flex-col leading-tight">
          <span
            className={cn(
              'font-semibold tracking-tight',
              large ? 'text-2xl sm:text-3xl' : 'text-sm',
              inverted ? 'text-sidebar-accent-foreground' : 'text-foreground',
            )}
          >
            {BRAND_NAME}
          </span>
          <span
            className={cn(
              'leading-snug font-medium',
              large ? 'mt-1 max-w-[18rem] text-sm sm:text-base' : 'max-w-[10.5rem] text-[10px]',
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
