import { useEffect, useRef, useState } from 'react'
import book from '@/assets/intro-book.png'
import path from '@/assets/intro-path.png'
import star from '@/assets/intro-star.png'
import step1 from '@/assets/intro-step1.png'
import step2 from '@/assets/intro-step2.png'
import step3 from '@/assets/intro-step3.png'
import wordmark from '@/assets/intro-wordmark.png'
import { FullForm } from '@/components/common/BrandMark'
import { BRAND_TAGLINE } from '@/lib/brand'
import { cn } from '@/lib/utils'

/** The pieces of the logo's symbol (cut from the supplied artwork, each on the full canvas), in the order they arrive. */
const PIECES = [
  { src: book, className: 'intro-book' },
  { src: step1, className: 'intro-step [animation-delay:450ms]' },
  { src: step2, className: 'intro-step [animation-delay:650ms]' },
  { src: step3, className: 'intro-step [animation-delay:850ms]' },
  { src: path, className: 'intro-path' },
  { src: star, className: 'intro-star' },
]
const IMAGES = PIECES.length + 1

/** When the intro hands over to the page, and how long the hand-over takes (match the times in globals.css). */
const LEAVE_AFTER = 4300
const SLIDE = 900
const FADE = 600
/** Start anyway if a picture is slow or missing. */
const LOAD_WAIT = 1500

/** `slide`: the logo travels to its place on the page. `fade`: the person skipped, so go straight there. */
export type IntroExit = 'slide' | 'fade'

/** The moves that carry the symbol and the name onto the page's own logo (`[data-home-logo] img`, a 1400 x 402 image). */
function flight(symbol: HTMLElement | null, word: HTMLElement | null) {
  const logo = document.querySelector('[data-home-logo] img')?.getBoundingClientRect()
  if (!logo?.width || !symbol || !word) return null
  const unit = logo.width / 1400
  const move = (el: HTMLElement, x: number, y: number, width: number) => {
    const from = el.getBoundingClientRect()
    return `translate(${logo.left + x * unit - from.left}px, ${logo.top + y * unit - from.top}px) scale(${(width * unit) / from.width})`
  }
  // Where the symbol and the name sit inside the full logo, in its own pixels.
  return { symbol: move(symbol, -1, 0, 532), word: move(word, 552, 55, 848) }
}

/**
 * Opening animation of the home page: the symbol assembles itself, the name follows, then the logo slides into its
 * place as the page appears. A tap, the Skip button or the Escape key goes straight to the page.
 */
export function Intro({ onLeave, onDone }: { onLeave: (exit: IntroExit) => void; onDone: () => void }) {
  const [loaded, setLoaded] = useState(0)
  const [waited, setWaited] = useState(false)
  const [leaving, setLeaving] = useState<IntroExit | null>(null)
  const [to, setTo] = useState<{ symbol: string; word: string } | null>(null)
  const symbolRef = useRef<HTMLDivElement>(null)
  const wordRef = useRef<HTMLDivElement>(null)
  const ready = waited || loaded >= IMAGES
  const callbacks = useRef({ onLeave, onDone })
  useEffect(() => {
    callbacks.current = { onLeave, onDone }
  })

  useEffect(() => {
    const wait = window.setTimeout(() => setWaited(true), LOAD_WAIT)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setLeaving((now) => now ?? 'fade')
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.clearTimeout(wait)
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [])

  useEffect(() => {
    if (!ready || leaving) return
    const t = window.setTimeout(() => {
      const moves = flight(symbolRef.current, wordRef.current)
      setTo(moves)
      setLeaving(moves ? 'slide' : 'fade')
    }, LEAVE_AFTER)
    return () => window.clearTimeout(t)
  }, [ready, leaving])

  useEffect(() => {
    if (!leaving) return
    callbacks.current.onLeave(leaving)
    const t = window.setTimeout(() => callbacks.current.onDone(), leaving === 'slide' ? SLIDE : FADE)
    return () => window.clearTimeout(t)
  }, [leaving])

  const count = () => setLoaded((n) => n + 1)
  const skip = () => setLeaving((now) => now ?? 'fade')

  return (
    <div
      role="dialog"
      aria-label="START introduction"
      data-testid="intro"
      onClick={skip}
      className={cn(
        'fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden px-6 text-center text-sidebar-foreground',
        ready && 'intro-run',
        leaving && `intro-leave intro-${leaving}`,
      )}
    >
      <div className="intro-bg sidebar-surface absolute inset-0 bg-sidebar" aria-hidden />
      <div
        ref={symbolRef}
        className="intro-fly relative aspect-[677/512] w-[min(56vw,19rem,40vh)]"
        style={{ transform: to?.symbol }}
        aria-hidden
      >
        {PIECES.map((p) => (
          <img
            key={p.src}
            src={p.src}
            alt=""
            onLoad={count}
            className={cn('intro-part absolute inset-0 size-full', p.className)}
          />
        ))}
        <span className="intro-part intro-glow absolute top-[16.4%] left-[86.2%] size-[55%] rounded-full" />
      </div>
      <div
        ref={wordRef}
        className="intro-fly relative mt-6 w-[min(76vw,24rem,56vh)]"
        style={{ transform: to?.word }}
      >
        <img
          src={wordmark}
          alt="Swetark START"
          onLoad={count}
          className="intro-part intro-word block h-auto w-full"
        />
      </div>
      <div className="intro-aside relative">
        <p className="intro-part intro-line mx-auto mt-5 max-w-md text-sm font-bold text-balance text-sidebar-accent-foreground sm:text-base [animation-delay:3100ms]">
          <FullForm accent="text-[#ff8a4c]" />
        </p>
        <p className="intro-part intro-line mt-2 text-sm font-semibold text-balance text-[#5fe0d4] italic [animation-delay:3400ms]">
          {BRAND_TAGLINE}.
        </p>
      </div>
      <button
        type="button"
        onClick={skip}
        className="intro-aside absolute right-4 bottom-4 rounded-full border border-white/30 px-4 py-2 text-xs font-medium hover:bg-white/10"
      >
        Skip intro
      </button>
    </div>
  )
}
