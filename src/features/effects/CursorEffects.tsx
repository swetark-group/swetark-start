import { useEffect, useRef } from 'react'
import { EFFECTS_EVENT, effectsEnabled } from './effects-preference'

const LINK =
  'a[href], button, [role="button"], [role="tab"], [role="menuitem"], summary, label[for], select, input[type="checkbox"], input[type="radio"], input[type="file"]'
const TEXT =
  'input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="button"]):not([type="submit"]), textarea'

/**
 * A simple cursor accent: a small ring that follows the mouse a little behind the real pointer and grows slightly
 * over links and buttons. The normal pointer is never hidden. Only fine pointers (mouse, trackpad) get it; it is
 * off when the system asks for reduced motion or the person turns it off, and it never takes clicks.
 */
export function CursorEffects() {
  const root = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = root.current
    const ringEl = ring.current
    if (!el || !ringEl) return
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

      const tick = () => {
        rx += (x - rx) * 0.25
        ry += (y - ry) * 0.25
        ringEl.style.transform = `translate3d(${rx}px, ${ry}px, 0)`
        frame = Math.abs(x - rx) + Math.abs(y - ry) > 0.5 ? requestAnimationFrame(tick) : 0
      }
      const onMove = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
        if (el.dataset.active !== 'true') {
          rx = e.clientX
          ry = e.clientY
          el.dataset.active = 'true'
        }
        x = e.clientX
        y = e.clientY
        if (!frame) frame = requestAnimationFrame(tick)
        const target = e.target instanceof Element ? e.target : null
        ringEl.classList.toggle('is-link', !!target?.closest(LINK))
        ringEl.classList.toggle('is-text', !!target?.closest(TEXT))
      }
      const onDown = () => ringEl.classList.add('is-down')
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
      <div ref={ring} className="fx-ring" />
    </div>
  )
}
