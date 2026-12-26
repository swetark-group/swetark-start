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
    <section id={IDS[i]} data-panel={i} aria-labelledby={labelledBy} className="story-panel">
      <div data-scroller>
        <div
          data-fit
          className={i === 0 ? '' : 'flex min-h-[calc(100svh-4.6rem)] flex-col justify-center pt-7 pb-16'}
        >
          {children}
        </div>
      </div>
    </section>
  )
}

/**
 * Phones: the screen stays put while the page scrolls, and the scrolled distance decides what is shown. The logo
 * travels to the top left, the four tiles leave, and each section's text appears word by word; scrolling back undoes
 * it. Nothing moves on a timer.
 */
export function StoryHome({ played }: { played: boolean }) {
  const stage = useRef<HTMLDivElement>(null)
  const homeLink = useRef<HTMLAnchorElement>(null)
  const spacer = useRef<HTMLDivElement>(null)
  const { at, atEnd, go } = useScrollStory(IDS, { stage, homeLink, spacer })
  return (
    <div className="story">
      <Backdrop className="fixed" />
      <Header at={at} go={go} homeLink={homeLink} className="fixed inset-x-0 top-0" />
      <div ref={stage} className="fixed inset-x-0 overflow-hidden text-sidebar-foreground">
        <div data-progress aria-hidden className="absolute top-0 left-0 z-10 h-[3px] w-0 bg-amber" />
        <main>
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
      </div>
      {!atEnd && (
        <button
          type="button"
          aria-label="Scroll down"
          onClick={() => window.scrollBy({ top: Math.round(window.innerHeight * 0.45), behavior: 'smooth' })}
          className="deck-next fixed right-3 bottom-3 z-30 grid size-10 cursor-pointer place-items-center rounded-full border border-white/35 bg-navy/70 text-white"
        >
          <ArrowDown className="size-5" aria-hidden />
        </button>
      )}
      {/* The only thing that scrolls: its length is the length of the story. */}
      <div ref={spacer} aria-hidden />
    </div>
  )
}
