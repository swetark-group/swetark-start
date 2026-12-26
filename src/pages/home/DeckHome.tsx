import { useRef, type ReactNode } from 'react'
import { ArrowDown } from 'lucide-react'
import { useDeck } from '@/features/home/useDeck'
import { useFitPanels } from '@/features/home/useFitPanels'
import { useLogoFlight } from '@/features/home/useLogoFlight'
import { cn } from '@/lib/utils'
import { Backdrop } from './Backdrop'
import { FooterLine } from './FooterLine'
import { Header } from './Header'
import { Hero } from './Hero'
import { About, CeoMessage, Contact, Vision } from './sections'
import { IDS, NAMES } from './shared'

/** One screenful. It scrolls inside itself only when the screen is too small for its text. */
function Panel({
  i,
  at,
  labelledBy,
  className,
  children,
}: {
  i: number
  at: number
  labelledBy: string
  className?: string
  children: ReactNode
}) {
  return (
    <section
      id={IDS[i]}
      data-panel={i}
      aria-labelledby={labelledBy}
      inert={at !== i}
      className={cn('deck-panel', at === i && 'deck-on', i < at && 'deck-before')}
    >
      <div data-scroller className="deck-scroller">
        <div data-fit className={cn('flex min-h-full flex-col', className)}>
          {children}
        </div>
      </div>
    </section>
  )
}

const SECTION = 'deck-section justify-center pt-7 pb-16'

/** Shown along the bottom of the last section. */
function Footer({ shown }: { shown: boolean }) {
  return (
    <footer
      inert={!shown}
      className={cn(
        'absolute inset-x-0 bottom-0 z-10 border-t border-white/15 bg-sidebar/80 backdrop-blur-sm transition-all duration-500',
        shown ? 'visible opacity-100 delay-700' : 'invisible translate-y-full opacity-0',
      )}
    >
      <FooterLine />
    </footer>
  )
}

/**
 * Laptops and tablets: the page is one screen tall. Moving on (wheel, swipe, keys, menu or arrow) sends the logo to the
 * top left and brings the next section in on the same dark background (approved 26 Dec 2026).
 */
export function DeckHome({ played, ready }: { played: boolean; ready: boolean }) {
  const stage = useRef<HTMLDivElement>(null)
  const homeLink = useRef<HTMLAnchorElement>(null)
  const { at, go } = useDeck(IDS, ready, stage)
  useFitPanels(stage)
  useLogoFlight(at > 0, stage, homeLink)
  const last = IDS.length - 1
  return (
    <div className="flex h-svh flex-col overflow-hidden">
      <Header at={at} go={go} homeLink={homeLink} />
      <div ref={stage} className="relative min-h-0 flex-1 overflow-hidden text-sidebar-foreground">
        <Backdrop className="absolute" />
        <div
          aria-hidden
          className="absolute top-0 left-0 z-10 h-[3px] bg-amber transition-[width] duration-700"
          style={{ width: `${(at / last) * 100}%` }}
        />
        <main>
          <Panel i={0} at={at} labelledBy="home-title">
            <Hero still={played} />
          </Panel>
          <Panel i={1} at={at} labelledBy="about-title" className={SECTION}>
            <About />
          </Panel>
          <Panel i={2} at={at} labelledBy="vision-title" className={SECTION}>
            <Vision />
          </Panel>
          <Panel i={3} at={at} labelledBy="ceo-title" className={SECTION}>
            <CeoMessage />
          </Panel>
          <Panel i={4} at={at} labelledBy="contact-title" className={cn(SECTION, 'pb-28')}>
            <Contact />
          </Panel>
        </main>
        <Footer shown={at === last} />
        {at < last && (
          <button
            type="button"
            aria-label={`Next: ${NAMES[at + 1]}`}
            onClick={() => go(at + 1)}
            className="deck-next absolute right-3 bottom-3 z-20 grid size-10 cursor-pointer place-items-center rounded-full border border-white/35 bg-navy/70 text-white hover:bg-white/20 min-[900px]:right-auto min-[900px]:left-1/2 min-[900px]:-translate-x-1/2"
          >
            <ArrowDown className="size-5" aria-hidden />
          </button>
        )}
      </div>
    </div>
  )
}
