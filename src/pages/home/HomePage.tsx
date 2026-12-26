import { useState } from 'react'
import { Intro, type IntroExit } from '@/features/home/Intro'
import { rememberIntro, shouldPlayIntro } from '@/features/home/intro-state'
import { usePhone } from '@/features/home/usePhone'
import { VisitorGuide } from '@/features/tour/VisitorGuide'
import { cn } from '@/lib/utils'
import { DeckHome } from './DeckHome'
import { StoryHome } from './StoryHome'

/**
 * The first page anyone sees when they open the START link. Signed-in people never see it (they go straight to their
 * workspace). Wording lives in `src/content/home.ts`.
 *
 * Laptops and tablets show one section per turn of the wheel; phones bring the text in as far as the visitor has
 * scrolled (the Project Authority's two approved samples, 26 Dec 2026).
 */
export function HomePage() {
  // 'play' holds the page still behind the opening animation; 'slide' and 'fade' are its two ways of handing over.
  const [played] = useState(shouldPlayIntro)
  const [intro, setIntro] = useState<'play' | IntroExit | 'done'>(played ? 'play' : 'done')
  const phone = usePhone()
  return (
    <div
      className={cn(
        'min-h-svh bg-sidebar',
        intro === 'play' && 'intro-hold',
        (intro === 'play' || intro === 'slide') && 'intro-waiting',
      )}
    >
      {intro !== 'done' && (
        <Intro
          onLeave={setIntro}
          onDone={() => {
            rememberIntro()
            setIntro('done')
          }}
        />
      )}
      {intro === 'done' && <VisitorGuide page="home" />}
      <div inert={intro === 'play'}>
        {phone ? <StoryHome played={played} /> : <DeckHome played={played} ready={intro === 'done'} />}
      </div>
    </div>
  )
}
