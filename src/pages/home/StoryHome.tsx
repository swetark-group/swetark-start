import { useRef, type ReactNode } from 'react'
import { ArrowDown } from 'lucide-react'
import { useScrollStory } from '@/features/home/useScrollStory'
import { Backdrop } from './Backdrop'
import { FooterLine } from './FooterLine'
import { Header } from './Header'
import { Hero } from './Hero'
import { About, CeoMessage, Contact, Vision } from './sections'
import { IDS } from './shared'

function Panel({ i, labelledBy, children }: { i: number; labelledBy: string; children: ReactNode }) {
  return (
    <section id={IDS[i]} data-panel={i} aria-labelledby={labelledBy}>
      <div className={i === 0 ? undefined : 'pt-10 pb-12'}>{children}</div>
    </section>
  )
}

/**
 * Phones: an ordinary scrolling page, so it moves with the finger. The logo travels to the top left, the first screen
 * leaves to both sides, and each section's text appears word by word as it rises into view; scrolling back undoes it.
 */
export function StoryHome({ played }: { played: boolean }) {
  const root = useRef<HTMLElement>(null)
  const homeLink = useRef<HTMLAnchorElement>(null)
  const progress = useRef<HTMLDivElement>(null)
  const { at, atEnd, go } = useScrollStory(IDS, { root, homeLink, progress })
  return (
    <div className="story">
      <Backdrop className="fixed" still />
      <Header at={at} go={go} homeLink={homeLink} className="fixed inset-x-0 top-0" />
      <div
        ref={progress}
        aria-hidden
        className="fixed inset-x-0 z-30 h-[3px] origin-left scale-x-0 bg-amber"
      />
      <main ref={root} className="relative overflow-clip text-sidebar-foreground">
        <Panel i={0} labelledBy="home-title">
          <Hero still={played} />
        </Panel>
        <Panel i={1} labelledBy="about-title">
          <About />
        </Panel>
        <Panel i={2} labelledBy="vision-title">
          <Vision />
        </Panel>
        <Panel i={3} labelledBy="ceo-title">
          <CeoMessage />
        </Panel>
        <Panel i={4} labelledBy="contact-title">
          <Contact>
            <footer className="deck-a mt-6 border-t border-white/15">
              <FooterLine className="px-0" />
            </footer>
          </Contact>
        </Panel>
      </main>
      {!atEnd && (
        <button
          type="button"
          aria-label="Scroll down"
          onClick={() => window.scrollBy({ top: Math.round(window.innerHeight * 0.45), behavior: 'smooth' })}
          className="deck-next fixed right-3 bottom-3 z-30 grid size-10 cursor-pointer place-items-center rounded-full border border-white/35 bg-navy/85 text-white"
        >
          <ArrowDown className="size-5" aria-hidden />
        </button>
      )}
    </div>
  )
}
