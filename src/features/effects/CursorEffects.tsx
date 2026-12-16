import { useEffect, useRef } from 'react'
import { EFFECTS_EVENT, effectsEnabled } from './effects-preference'

const LINK =
  'a[href], button, [role="button"], [role="tab"], [role="menuitem"], summary, label[for], select, input[type="checkbox"], input[type="radio"], input[type="file"]'
const TEXT =
  'input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="button"]):not([type="submit"]), textarea'

/**
 * Decorative cursor effects: a soft coloured glow that follows the pointer, a trailing ring that grows over
 * links and buttons, a small sparkle trail, a ripple where you click, and a light that follows the pointer
 * across cards. The normal mouse pointer is never hidden. Only fine pointers (mouse, trackpad) get it, it is
 * off when the system asks for reduced motion or the person turns it off, and it never takes clicks.
 */
export function CursorEffects() {
  const root = useRef<HTMLDivElement>(null)
  const spot = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const dot = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = root.current
    const spotEl = spot.current
    const ringEl = ring.current
    const dotEl = dot.current
    const layerEl = layer.current
    if (!el || !spotEl || !ringEl || !dotEl || !layerEl) return
    const fine = window.matchMedia('(pointer: fine)')
    let cleanup: (() => void) | undefined

    const start = () => {
      cleanup?.()
      cleanup = undefined
      el.dataset.active = 'false'
      if (!fine.matches || !effectsEnabled()) return

      let x = -100
      let y = -100
      let rx = x
      let ry = y
      let frame = 0
      let lastTrail = 0
      let lastCard: HTMLElement | null = null

      const place = (node: HTMLElement, px: number, py: number) => {
        node.style.transform = `translate3d(${px}px, ${py}px, 0)`
      }
      const tick = () => {
        rx += (x - rx) * 0.2
        ry += (y - ry) * 0.2
        place(ringEl, rx, ry)
        frame = Math.abs(x - rx) + Math.abs(y - ry) > 0.5 ? requestAnimationFrame(tick) : 0
      }
      const onMove = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
        x = e.clientX
        y = e.clientY
        el.dataset.active = 'true'
        place(dotEl, x, y)
        place(spotEl, x, y)
        if (!frame) frame = requestAnimationFrame(tick)
        const target = e.target instanceof Element ? e.target : null
        ringEl.classList.toggle('is-link', !!target?.closest(LINK))
        ringEl.classList.toggle('is-text', !!target?.closest(TEXT))
        const card = target?.closest<HTMLElement>('[data-slot="card"]') ?? null
        if (card) {
          const box = card.getBoundingClientRect()
          card.style.setProperty('--mx', `${x - box.left}px`)
          card.style.setProperty('--my', `${y - box.top}px`)
        }
        if (lastCard && lastCard !== card) {
          lastCard.style.removeProperty('--mx')
          lastCard.style.removeProperty('--my')
        }
        lastCard = card
        const now = performance.now()
        if (now - lastTrail > 45) {
          lastTrail = now
          const spark = document.createElement('span')
          spark.className = 'fx-trail'
          spark.style.left = `${x}px`
          spark.style.top = `${y}px`
          layerEl.appendChild(spark)
          spark.addEventListener('animationend', () => spark.remove(), { once: true })
        }
      }
      const onDown = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
        ringEl.classList.add('is-down')
        const burst = document.createElement('span')
        burst.className = 'fx-burst'
        burst.style.left = `${e.clientX}px`
        burst.style.top = `${e.clientY}px`
        layerEl.appendChild(burst)
        burst.addEventListener('animationend', () => burst.remove(), { once: true })
      }
      const onUp = () => ringEl.classList.remove('is-down')
      const onLeave = (e: MouseEvent) => {
        if (!e.relatedTarget) el.dataset.active = 'false'
      }

      window.addEventListener('pointermove', onMove, { passive: true })
      window.addEventListener('pointerdown', onDown, { passive: true })
      window.addEventListener('pointerup', onUp, { passive: true })
      document.addEventListener('mouseout', onLeave)
      cleanup = () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerdown', onDown)
        window.removeEventListener('pointerup', onUp)
        document.removeEventListener('mouseout', onLeave)
        if (frame) cancelAnimationFrame(frame)
        layerEl.replaceChildren()
        lastCard?.style.removeProperty('--mx')
        lastCard?.style.removeProperty('--my')
      }
    }

    start()
    window.addEventListener(EFFECTS_EVENT, start)
    fine.addEventListener('change', start)
    return () => {
      window.removeEventListener(EFFECTS_EVENT, start)
      fine.removeEventListener('change', start)
      cleanup?.()
    }
  }, [])

  return (
    <div ref={root} className="cursor-fx" aria-hidden="true" data-active="false">
      <div ref={spot} className="fx-spot" />
      <div ref={layer} className="absolute inset-0" style={{ opacity: 1 }} />
      <div ref={ring} className="fx-ring" />
      <div ref={dot} className="fx-dot" />
    </div>
  )
}
