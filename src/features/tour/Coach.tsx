import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { XIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { placeCard, type Box } from './place-card'

const visible = (el: Element) => {
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'
}

/**
 * Where the thing to press is right now. Pages load, menus open and people scroll, so it is looked up again often.
 * `blocked` means a dialog is in the way: the guide then keeps out of sight.
 */
function useTarget(selectors: string[]) {
  const [state, setState] = useState<{ box: Box | null; blocked: boolean }>({ box: null, blocked: false })
  const key = selectors.join('|')
  const shown = useRef<Element | null>(null)
  useEffect(() => {
    const look = () => {
      const el =
        key
          .split('|')
          .filter(Boolean)
          .flatMap((s) => [...document.querySelectorAll(s)])
          .find(visible) ?? null
      const dialogs = [...document.querySelectorAll('[role="dialog"]')].filter(visible)
      const blocked = dialogs.length > 0 && !(el && dialogs.some((d) => d.contains(el)))
      if (el && el !== shown.current) {
        shown.current = el
        const r = el.getBoundingClientRect()
        if (r.top < 0 || r.bottom > window.innerHeight) el.scrollIntoView?.({ block: 'center' })
      }
      const r = el?.getBoundingClientRect()
      const box = r ? { top: r.top, left: r.left, width: r.width, height: r.height } : null
      setState((prev) =>
        prev.blocked === blocked && JSON.stringify(prev.box) === JSON.stringify(box)
          ? prev
          : { box, blocked },
      )
    }
    look()
    const t = window.setInterval(look, 250)
    window.addEventListener('scroll', look, true)
    window.addEventListener('resize', look)
    return () => {
      window.clearInterval(t)
      window.removeEventListener('scroll', look, true)
      window.removeEventListener('resize', look)
    }
  }, [key])
  return state
}

/**
 * One instruction on the live page. It never takes clicks away from the app: the person presses the real button,
 * which is ringed, and fills in the real form.
 */
export function Coach({
  targets,
  dim,
  dock,
  inline,
  label,
  title,
  children,
  actions,
  onClose,
  closeLabel = 'End guide',
}: {
  /** CSS selectors, best first. The first one on screen is ringed. */
  targets: string[]
  /** Darken the rest of the page while pointing at something. */
  dim?: boolean
  /** Ring the target but keep the card in the corner, clear of a form. */
  dock?: boolean
  /** Put the card in the page where it is written, so it can never cover anything. */
  inline?: boolean
  label: string
  title: string
  children: ReactNode
  actions?: ReactNode
  /** The small cross at the top of the card. */
  onClose: () => void
  closeLabel?: string
}) {
  const { box, blocked } = useTarget(targets)
  const card = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState<{ left: number; top: number } | null>(null)
  // A card in the corner shrinks to a small button while the person fills in a form, so it never hides a field.
  const docked = !inline && (!!dock || targets.length === 0)
  const [typingFor, setTypingFor] = useState<string | null>(null)
  const small = docked && typingFor === title
  useEffect(() => {
    const focus = (e: FocusEvent) => {
      if (e.target instanceof Element && e.target.matches('main input, main select, main textarea'))
        setTypingFor(title)
    }
    document.addEventListener('focusin', focus)
    return () => document.removeEventListener('focusin', focus)
  }, [title])
  useLayoutEffect(() => {
    const el = card.current
    if (!el || inline) return
    const next = placeCard(
      docked ? null : box,
      { width: el.offsetWidth, height: el.offsetHeight },
      window.innerWidth,
      window.innerHeight,
    )
    setAt((prev) => (prev && prev.left === next.left && prev.top === next.top ? prev : next))
  }, [box, blocked, inline, docked, small, title, children])
  if (blocked) return null
  if (small) {
    return createPortal(
      <button
        type="button"
        data-guide-card
        onClick={() => setTypingFor(null)}
        className="pointer-events-auto fixed right-3 bottom-3 z-[55] rounded-full border-2 border-primary/40 bg-card px-4 py-2 text-sm font-semibold text-navy shadow-xl focus-visible:ring-2 focus-visible:ring-ring"
      >
        Show guide
      </button>,
      document.body,
    )
  }
  const panel = (
    <div
      ref={card}
      role="region"
      aria-label="App guide"
      data-guide-card
      className={cn(
        'rounded-xl border-2 border-primary/40 bg-card p-4 text-left',
        inline
          ? 'mb-4 w-full'
          : 'pointer-events-auto fixed z-[55] w-[min(20rem,calc(100vw-1.5rem))] shadow-xl',
        !inline && !at && 'invisible',
      )}
      style={inline ? undefined : (at ?? { left: 0, top: 0 })}
    >
      <div className="relative">
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          title={closeLabel}
          className="absolute -top-2 -right-2 rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-navy focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          <XIcon className="size-4" aria-hidden />
        </button>
        <div aria-live="polite" className="pr-7">
          <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{label}</p>
          <p className="mt-0.5 font-semibold text-navy">{title}</p>
          <p className="mt-1 text-sm leading-snug text-muted-foreground">{children}</p>
        </div>
      </div>
      {actions && <div className="mt-3 flex flex-wrap items-center justify-between gap-2">{actions}</div>}
    </div>
  )
  const marks = createPortal(
    <>
      {box && (
        <div
          aria-hidden
          data-testid="guide-ring"
          className="pointer-events-none fixed z-[55] rounded-lg border-[3px] border-[#f26a1b]"
          style={{
            top: box.top - 5,
            left: box.left - 5,
            width: box.width + 10,
            height: box.height + 10,
            boxShadow: dim ? '0 0 0 9999px rgb(2 12 27 / 0.45)' : undefined,
          }}
        >
          <span className="absolute -inset-[3px] rounded-lg border-[3px] border-[#f26a1b] motion-safe:animate-ping" />
        </div>
      )}
      {!inline && panel}
    </>,
    document.body,
  )
  return (
    <>
      {inline && panel}
      {marks}
    </>
  )
}
