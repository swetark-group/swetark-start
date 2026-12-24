import logo from '@/assets/swetark-start-logo.png'
import icon from '@/assets/swetark-start-icon.png'
import { BRAND_FULL_NAME, BRAND_NAME, BRAND_TAGLINE } from '@/lib/brand'
import { cn } from '@/lib/utils'

/** The logo's orange, darkened so the small bold letters stay readable on white (contrast about 5:1). */
const ACCENT = 'text-[#bf4a0a]'

/**
 * The full form of the name with the first letter of each word that spells S-T-A-R-T highlighted
 * (Swetark, Talent, Advancement, Recruitment, Transformation).
 */
function FullForm({ accent = ACCENT }: { accent?: string }) {
  return (
    <>
      {BRAND_FULL_NAME.split(' ').map((word, i) =>
        word === '&' ? (
          <span key={i}> &amp; </span>
        ) : (
          <span key={i}>
            {i > 0 && ' '}
            <span className={cn('font-extrabold', accent)}>{word[0]}</span>
            {word.slice(1)}
          </span>
        ),
      )}
    </>
  )
}

/**
 * Swetark START logo (supplied by the Project Authority, 24 Dec 2026) with the full form and the tagline.
 * The logo's navy and teal need a light background, so on a dark surface (`inverted`) it sits on a white plate.
 */
export function BrandMark({
  className,
  inverted = false,
  compact = false,
  large = false,
  lockup = false,
}: {
  className?: string
  /** The surface behind it is dark (sidebar, sign-in side panel): the logo is shown on a white plate. */
  inverted?: boolean
  compact?: boolean
  /** Big logo, full form and the tagline underneath, for the sign-in and sign-up screens. */
  large?: boolean
  /** The logo with the full form and the tagline under it, for the top of the sidebar; `compact` shows only the symbol. */
  lockup?: boolean
}) {
  const plate = inverted ? 'relative rounded-xl bg-white p-3 shadow-sm' : ''

  if (lockup && compact) {
    return (
      <span className={cn('grid size-11 place-items-center rounded-lg bg-white p-1.5', className)}>
        <img src={icon} alt="Swetark START" className="h-full w-auto object-contain" />
      </span>
    )
  }

  if (lockup || large) {
    return (
      <div className={cn('w-full text-center', large && 'max-w-lg', plate, className)}>
        <img
          src={logo}
          alt="Swetark START"
          className={cn('mx-auto h-auto', large ? 'w-64 sm:w-80' : 'w-48')}
        />
        <p
          className={cn(
            'leading-snug font-bold text-balance text-navy',
            large ? 'mt-3 text-sm sm:text-base' : 'mt-1.5 text-[10.5px]',
          )}
        >
          <FullForm />
        </p>
        <div className={cn('mx-auto h-px w-full bg-amber', large ? 'mt-2.5' : 'mt-1.5')} aria-hidden />
        <p
          className={cn(
            'leading-snug font-semibold text-balance text-primary italic',
            large ? 'mt-2 text-sm sm:text-base' : 'mt-1 text-[10px]',
          )}
        >
          {BRAND_TAGLINE}.
        </p>
      </div>
    )
  }

  return (
    <div className={cn('flex items-center gap-2.5', plate, className)}>
      <img src={icon} alt="" aria-hidden className="h-10 w-auto shrink-0 object-contain" />
      {!compact && (
        <span className="flex flex-col leading-tight">
          <span className="text-lg font-bold tracking-wide text-navy">{BRAND_NAME}</span>
          <span className="max-w-[10.5rem] text-[10px] leading-snug font-medium text-muted-foreground">
            <FullForm />
          </span>
        </span>
      )}
    </div>
  )
}
