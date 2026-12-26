import { useLayoutEffect, type RefObject } from 'react'

/** On wide screens a section slightly taller than the screen is drawn a little smaller, so that it fits in one view. */
const SMALLEST = 0.8

export function useFitPanels(stage: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const root = stage.current
    if (!root) return
    let live = true
    const fit = () => {
      if (!live) return
      root.querySelectorAll<HTMLElement>('[data-fit]').forEach((el) => {
        el.style.zoom = ''
        if (window.innerWidth < 900) return
        const held = el.style.minHeight
        el.style.minHeight = '0'
        const need = el.scrollHeight
        el.style.minHeight = held
        if (need <= 0) return
        const zoom = Math.max(SMALLEST, Math.min(1, root.clientHeight / need))
        if (zoom < 1) el.style.zoom = String(zoom)
      })
    }
    fit()
    window.addEventListener('resize', fit)
    // pictures and fonts arriving change the height; image `load` does not bubble, so listen on the way down
    root.addEventListener('load', fit, true)
    void document.fonts?.ready.then(fit)
    return () => {
      live = false
      window.removeEventListener('resize', fit)
      root.removeEventListener('load', fit, true)
    }
  }, [stage])
}
