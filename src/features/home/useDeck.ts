import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { createWheelGate } from './deck'

/**
 * Which section of the home page is showing, and the gestures that change it: wheel, swipe, arrow and page keys, and
 * `#section` links. A section too tall for the screen scrolls inside itself first.
 */
export function useDeck(ids: readonly string[], enabled: boolean, stage: RefObject<HTMLElement | null>) {
  const [initial] = useState(() => Math.max(0, ids.indexOf(window.location.hash.slice(1))))
  const [at, setAt] = useState(initial)
  const current = useRef(initial)
  const [gate] = useState(createWheelGate)

  const scroller = useCallback(
    (i: number) => stage.current?.querySelector<HTMLElement>(`[data-panel="${i}"] [data-scroller]`),
    [stage],
  )

  const go = useCallback(
    (i: number) => {
      const next = Math.max(0, Math.min(ids.length - 1, i))
      if (next === current.current) return
      current.current = next
      gate.stepped(performance.now())
      const to = scroller(next)
      if (to) to.scrollTop = 0
      setAt(next)
    },
    [gate, ids.length, scroller],
  )

  useEffect(() => {
    if (!enabled) return
    const canScroll = (direction: number) => {
      const s = scroller(current.current)
      if (!s) return false
      return direction > 0 ? s.scrollTop + s.clientHeight < s.scrollHeight - 3 : s.scrollTop > 2
    }
    const onWheel = (e: WheelEvent) => {
      const direction = Math.sign(e.deltaY)
      if (e.ctrlKey || !direction) return
      const delta = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY
      const result = gate.wheel(delta, performance.now(), canScroll(direction))
      if (result !== 'inside') e.preventDefault()
      if (typeof result === 'number') go(current.current + result)
    }
    let start: { x: number; y: number; down: boolean; up: boolean } | null = null
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0]
      start = t ? { x: t.clientX, y: t.clientY, down: !canScroll(1), up: !canScroll(-1) } : null
    }
    const onTouchEnd = (e: TouchEvent) => {
      const t = e.changedTouches[0]
      if (!start || !t) return
      const dy = start.y - t.clientY
      const free = dy > 0 ? start.down : start.up
      const vertical = Math.abs(dy) > 55 && Math.abs(dy) > Math.abs(start.x - t.clientX)
      start = null
      if (vertical && free && gate.since(performance.now()) > 900) go(current.current + Math.sign(dy))
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
      const target = e.target as Element
      if (target.closest?.('input, textarea, select')) return
      if (e.key === ' ' && target.closest?.('a, button')) return
      if (e.key === 'Home') return go(0)
      if (e.key === 'End') return go(ids.length - 1)
      const direction =
        e.key === 'ArrowDown' || e.key === 'PageDown'
          ? 1
          : e.key === 'ArrowUp' || e.key === 'PageUp'
            ? -1
            : e.key === ' '
              ? e.shiftKey
                ? -1
                : 1
              : 0
      if (!direction) return
      e.preventDefault()
      const s = scroller(current.current)
      if (s && canScroll(direction)) s.scrollBy({ top: direction * s.clientHeight * 0.8, behavior: 'smooth' })
      else go(current.current + direction)
    }
    const onHash = () => {
      const i = ids.indexOf(window.location.hash.slice(1))
      if (i >= 0) go(i)
    }
    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('keydown', onKey)
    window.addEventListener('hashchange', onHash)
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('hashchange', onHash)
    }
  }, [enabled, gate, go, ids, scroller])

  return { at, go }
}
