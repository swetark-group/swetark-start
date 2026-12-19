import logo from '@/assets/swetark-logo.png'
import { BRAND_FULL_NAME, BRAND_NAME, BRAND_TAGLINE } from '@/lib/brand'
import { cn } from '@/lib/utils'

/**
 * The full form of the name with the first letter of each word that spells S-T-A-R-T highlighted
 * (Swetark, Talent, Advancement, Recruitment, Transformation).
 */
function FullForm({ inverted }: { inverted: boolean }) {
  return (
    <>
      {BRAND_FULL_NAME.split(' ').map((word, i) =>
        word === '&' ? (
          <span key={i}> &amp; </span>
        ) : (
          <span key={i}>
            {i > 0 && ' '}
            <span className={cn('font-extrabold', inverted ? 'text-amber' : 'text-violet')}>{word[0]}</span>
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
}: {
  className?: string
  inverted?: boolean
  compact?: boolean
  /** Big logo, name, full form (one line) and the tagline underneath, for the sign-in and sign-up screens. */
  large?: boolean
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

  if (large) {
    return (
      <div className={cn('flex flex-col gap-5', className)}>
        {/* The name and its full form sit inside the height of the logo. */}
        <div className="flex items-stretch gap-4">
          {logoImg}
          <div className="flex min-w-0 flex-1 flex-col justify-center [container-type:inline-size]">
            <span className={cn('text-4xl leading-none font-bold tracking-wide sm:text-6xl', nameColour)}>
              {BRAND_NAME}
            </span>
            <span
              className={cn(
                'mt-1.5 text-sm leading-snug font-medium sm:whitespace-nowrap sm:text-[length:clamp(0.6875rem,calc(100cqw_/_31),1.5rem)]',
                mutedColour,
              )}
            >
              <FullForm inverted={inverted} />
            </span>
          </div>
        </div>
        <p className={cn('text-2xl leading-tight font-semibold tracking-tight sm:text-3xl', nameColour)}>
          {BRAND_TAGLINE}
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
