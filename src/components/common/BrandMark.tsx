import logo from '@/assets/swetark-start-logo.png'
import logoLight from '@/assets/swetark-start-logo-light.png'
import icon from '@/assets/swetark-start-icon.png'
import iconLight from '@/assets/swetark-start-icon-light.png'
import { BRAND_FULL_NAME, BRAND_NAME, BRAND_TAGLINE } from '@/lib/brand'
import { cn } from '@/lib/utils'

/** The logo's orange: darkened on light surfaces and brightened on dark ones so the small bold letters stay readable. */
const ACCENT = 'text-[#bf4a0a]'
const ACCENT_ON_DARK = 'text-[#ff8a4c]'

/**
 * The full form of the name with the first letter of each word that spells S-T-A-R-T highlighted
 * (Swetark, Talent, Advancement, Recruitment, Transformation).
 */
export function FullForm({ accent = ACCENT }: { accent?: string }) {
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
 * On a dark surface (`inverted`) the light version of the logo is used, directly on the surface with no background panel.
 */
export function BrandMark({
  className,
  inverted = false,
  compact = false,
  large = false,
  lockup = false,
}: {
  className?: string
  /** The surface behind it is dark (sidebar, sign-in side panel): the light version of the logo is shown. */
  inverted?: boolean
  compact?: boolean
  /** Big logo, full form and the tagline underneath, for the sign-in and sign-up screens. */
  large?: boolean
  /** The logo with the full form and the tagline under it, for the top of the sidebar; `compact` shows only the symbol. */
  lockup?: boolean
}) {
  const logoSrc = inverted ? logoLight : logo
  const iconSrc = inverted ? iconLight : icon
  const accent = inverted ? ACCENT_ON_DARK : ACCENT

  if (lockup && compact) {
    return (
      <span className={cn('grid size-11 place-items-center', className)}>
        <img src={iconSrc} alt="Swetark START" className="h-full w-auto object-contain" />
      </span>
    )
  }

  if (lockup || large) {
    return (
      <div className={cn('relative w-full text-center', large && 'max-w-lg', className)}>
        <img
          src={logoSrc}
          alt="Swetark START"
          className={cn('mx-auto h-auto', large ? 'w-64 sm:w-80' : 'w-48')}
        />
        <p
          className={cn(
            'leading-snug font-bold text-balance',
            inverted ? 'text-sidebar-accent-foreground' : 'text-navy',
            large ? 'mt-3 text-sm sm:text-base' : 'mt-1.5 text-[10.5px]',
          )}
        >
          <FullForm accent={accent} />
        </p>
        <div className={cn('mx-auto h-px w-full bg-amber', large ? 'mt-2.5' : 'mt-1.5')} aria-hidden />
        <p
          className={cn(
            'leading-snug font-semibold text-balance italic',
            inverted ? 'text-[#5fe0d4]' : 'text-primary',
            large ? 'mt-2 text-sm sm:text-base' : 'mt-1 text-[10px]',
          )}
        >
          {BRAND_TAGLINE}.
        </p>
      </div>
    )
  }

  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <img src={iconSrc} alt="" aria-hidden className="h-10 w-auto shrink-0 object-contain" />
      {!compact && (
        <span className="flex flex-col leading-tight">
          <span
            className={cn(
              'text-lg font-bold tracking-wide',
              inverted ? 'text-sidebar-accent-foreground' : 'text-navy',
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
            <FullForm accent={accent} />
          </span>
        </span>
      )}
    </div>
  )
}
