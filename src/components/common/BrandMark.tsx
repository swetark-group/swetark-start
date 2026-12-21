import logo from '@/assets/swetark-logo.png'
import startMark from '@/assets/swetark-start-mark.png'
import startMarkLight from '@/assets/swetark-start-mark-light.png'
import { BRAND_FULL_NAME, BRAND_NAME, BRAND_TAGLINE } from '@/lib/brand'
import { cn } from '@/lib/utils'

/**
 * The full form of the name with the first letter of each word that spells S-T-A-R-T highlighted
 * (Swetark, Talent, Advancement, Recruitment, Transformation).
 */
function FullForm({ inverted, accent }: { inverted: boolean; accent?: string }) {
  return (
    <>
      {BRAND_FULL_NAME.split(' ').map((word, i) =>
        word === '&' ? (
          <span key={i}> &amp; </span>
        ) : (
          <span key={i}>
            {i > 0 && ' '}
            <span className={cn('font-extrabold', accent ?? (inverted ? 'text-amber' : 'text-violet'))}>
              {word[0]}
            </span>
            {word.slice(1)}
          </span>
        ),
      )}
    </>
  )
}

/** Swetark logo (supplied by the Project Authority) with the product name. */
export function BrandMark({
  className,
  inverted = false,
  compact = false,
  large = false,
  lockup = false,
}: {
  className?: string
  inverted?: boolean
  compact?: boolean
  /** Big logo, name, full form (one line) and the tagline underneath, for the sign-in and sign-up screens. */
  large?: boolean
  /**
   * The Swetark START logo as supplied (no background), with the full name and the tagline under it, coloured for the surface.
   * Used at the top of the sidebar; when the sidebar is collapsed (`compact`) the small logo is shown instead.
   */
  lockup?: boolean
}) {
  const nameColour = inverted ? 'text-sidebar-accent-foreground' : 'text-foreground'
  const mutedColour = inverted ? 'text-sidebar-muted' : 'text-muted-foreground'
  const logoImg = (
    <img
      src={logo}
      alt=""
      aria-hidden
      className={cn('w-auto shrink-0 object-contain', large ? 'h-20 sm:h-24' : 'h-10')}
    />
  )

  if (lockup) {
    // No background card: on a dark surface the dark-blue letters of the logo are drawn light, the star and swoosh keep their colours.
    const mark = inverted ? startMarkLight : startMark
    if (compact) {
      return <img src={mark} alt="Swetark START" className={cn('h-auto w-11', className)} />
    }
    return (
      <div className={cn('w-full text-center', className)}>
        <img src={mark} alt="Swetark START" className="mx-auto h-auto w-48" />
        <p
          className={cn(
            'mt-1.5 text-[10.5px] leading-snug font-bold text-balance',
            inverted ? 'text-sidebar-accent-foreground' : 'text-[#001a46]',
          )}
        >
          <FullForm inverted={inverted} accent={inverted ? 'text-[#ffc233]' : 'text-[#c47f00]'} />
        </p>
        <div className="mx-auto mt-1.5 h-px w-full bg-[#ecaa00]" aria-hidden />
        <p
          className={cn(
            'mt-1 text-[10px] leading-snug font-semibold text-balance italic',
            inverted ? 'text-[#5fd6a8]' : 'text-[#0a6b4d]',
          )}
        >
          {BRAND_TAGLINE}.
        </p>
      </div>
    )
  }

  if (large) {
    // The sign-in and sign-up screens: the same lockup as the sidebar, bigger, coloured for the surface.
    const mark = inverted ? startMarkLight : startMark
    return (
      <div className={cn('w-full max-w-lg text-center', className)}>
        <img src={mark} alt="Swetark START" className="mx-auto h-auto w-64 sm:w-80" />
        <p
          className={cn(
            'mt-3 text-sm leading-snug font-bold text-balance sm:text-base',
            inverted ? 'text-sidebar-accent-foreground' : 'text-[#001a46]',
          )}
        >
          <FullForm inverted={inverted} accent={inverted ? 'text-[#ffc233]' : 'text-[#c47f00]'} />
        </p>
        <div className="mx-auto mt-2.5 h-px w-full bg-[#ecaa00]" aria-hidden />
        <p
          className={cn(
            'mt-2 text-sm leading-snug font-semibold text-balance italic sm:text-base',
            inverted ? 'text-[#5fd6a8]' : 'text-[#0a6b4d]',
          )}
        >
          {BRAND_TAGLINE}.
        </p>
      </div>
    )
  }

  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      {logoImg}
      {!compact && (
        <span className="flex flex-col leading-tight">
          <span className={cn('text-lg font-bold tracking-wide', nameColour)}>{BRAND_NAME}</span>
          <span className={cn('max-w-[10.5rem] text-[10px] leading-snug font-medium', mutedColour)}>
            <FullForm inverted={inverted} />
          </span>
        </span>
      )}
    </div>
  )
}
