import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { BLOCK_LENGTH, revealStart, share, WORD_LENGTH } from './story'

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
const all = (root: Element | null | undefined, selector: string) => [
  ...(root?.querySelectorAll<HTMLElement>(selector) ?? []),
]
/** Distance from the top (or left) of the page as laid out, whatever an element is currently being moved by. */
function place(element: HTMLElement) {
  let top = 0
  let left = 0
  for (let e: HTMLElement | null = element; e; e = e.offsetParent as HTMLElement | null) {
    top += e.offsetTop
    left += e.offsetLeft
  }
  return { top, left }
}

interface Refs {
  root: RefObject<HTMLElement | null>
  homeLink: RefObject<HTMLElement | null>
  progress: RefObject<HTMLElement | null>
}

interface Piece {
  element: HTMLElement
  word: boolean
  start: number
  length: number
  shown: number
}

/**
 * The page scrolls as any page does, moved by the phone itself, so it stays smooth. This only fades each piece in as it
 * rises into the screen, carries the logo to the top left and sends the first screen's words and tiles aside. It writes
 * only what has changed and measures nothing while the finger is moving.
 */
export function useScrollStory(ids: readonly string[], { root, homeLink, progress }: Refs) {
  const [at, setAt] = useState(0)
  const [atEnd, setAtEnd] = useState(false)
  const headerHeight = useRef(0)

  const go = useCallback(
    (i: number) => {
      const section = root.current?.querySelector<HTMLElement>(`[data-panel='${i}']`)
      const top = i > 0 && section ? place(section).top - headerHeight.current : 0
      window.scrollTo({ top, behavior: reduced() ? 'auto' : 'smooth' })
    },
    [root],
  )

  useLayoutEffect(() => {
    const main = root.current
    const link = homeLink.current
    const bar = progress.current
    if (!main || !link || !bar) return
    const header = link.closest('header')!
    const find = <T extends HTMLElement>(from: Element, selector: string) => from.querySelector<T>(selector)!
    const panels = all(main, '[data-panel]')
    const hero = panels[0]!
    const icon = find(link, '[data-logo="icon"]')
    const full = find(link, '[data-logo="full"]')
    const light = find(full, '[data-shade="light"]')
    const dark = find(full, '[data-shade="dark"]')
    const big = find(hero, '[data-home-logo] img')
    const words = all(hero, '[data-home-logo] p, [data-home-logo] div[aria-hidden]')
    const exits = all(hero, '.deck-out').map((element) => ({
      element,
      side: element.classList.contains('deck-out-right') ? 1 : -1,
      from: 0,
      length: 1,
      shown: -1,
    }))
    const pieces: Piece[] = panels.slice(1).flatMap((panel) =>
      all(panel, '.deck-a:not([data-words]), .story-w').map((element) => {
        const word = element.classList.contains('story-w')
        return { element, word, start: 0, length: word ? WORD_LENGTH : BLOCK_LENGTH, shown: -1 }
      }),
    )

    let slot = { left: 0, top: 0, width: 0, height: 0 }
    let home = { left: 0, top: 0, width: 0 }
    let distance = 1
    let most = 0
    let tops: number[] = []
    let frame = 0
    let flight = -1

    const draw = () => {
      frame = 0
      const y = Math.max(0, window.scrollY)
      const still = reduced()
      // the logo travels to the top left, turning dark as it reaches the white bar
      const t = still ? (y > distance / 2 ? 1 : 0) : share(y / distance)
      if (!(t === 1 && flight === 1) && !(t === 0 && flight === 0)) {
        flight = t
        const flying = t > 0.002
        const e = ease(t)
        const x = (home.left - slot.left) * (1 - e)
        const top = (home.top - y) * (1 - e) + slot.top * e
        const scale = slot.width ? 1 + (home.width / slot.width - 1) * (1 - e) : 1
        full.style.visibility = flying ? 'visible' : 'hidden'
        full.style.transform = `translate3d(${x}px, ${top - slot.top}px, 0) scale(${scale})`
        big.style.visibility = flying ? 'hidden' : ''
        icon.style.opacity = String(1 - share(t * 8))
        // dark where it is over the white bar, light where it is still over the background: never washed out
        const cut = Math.max(0, Math.min(slot.height, (headerHeight.current - top) / scale))
        light.style.opacity = '1'
        light.style.clipPath = `inset(${cut}px 0 0 0)`
        dark.style.clipPath = `inset(0 0 ${slot.height - cut}px 0)`
        for (const word of words) word.style.opacity = String(1 - share(t * 1.4))
      }
      // the first screen leaves to both sides as it goes off the top
      for (const exit of exits) {
        const q = still ? 0 : share((y - exit.from) / exit.length)
        if (q === exit.shown) continue
        exit.shown = q
        exit.element.style.opacity = String(1 - q)
        exit.element.style.transform = `translate3d(${exit.side * 90 * q}px, 0, 0)`
      }
      // the sections, piece by piece
      for (const piece of pieces) {
        const q = still ? 1 : Math.round(share((y - piece.start) / piece.length) * 50) / 50
        if (q === piece.shown) continue
        piece.shown = q
        const { element } = piece
        element.style.opacity = String(q)
        if (piece.word) {
          if (element.classList.contains('story-rise'))
            element.style.transform = `translate3d(0, ${12 * (1 - q)}px, 0)`
          continue
        }
        element.style.transform = element.classList.contains('deck-line')
          ? `scaleX(${q})`
          : element.classList.contains('deck-from-left')
            ? `translate3d(${-48 * (1 - q)}px, 0, 0)`
            : element.classList.contains('deck-from-right')
              ? `translate3d(${48 * (1 - q)}px, 0, 0)`
              : `translate3d(0, ${32 * (1 - q)}px, 0)`
      }
      bar.style.transform = `scaleX(${most ? share(y / most) : 0})`
      setAt(tops.reduce((current, top, i) => (top <= y + window.innerHeight / 2 ? i : current), 0))
      setAtEnd(y > most - 20)
    }

    const measure = () => {
      headerHeight.current = header.offsetHeight
      Object.assign(main.style, { paddingTop: `${header.offsetHeight}px` })
      Object.assign(bar.style, { top: `${header.offsetHeight}px` })
      const view = window.innerHeight
      most = Math.max(0, document.documentElement.scrollHeight - view)
      tops = panels.map((panel) => place(panel).top)
      full.style.transform = ''
      slot = full.getBoundingClientRect()
      home = { ...place(big), width: big.offsetWidth }
      distance = Math.max(120, home.top - slot.top + 40)
      for (const exit of exits) {
        exit.from = place(exit.element).top - headerHeight.current - 8
        exit.length = Math.max(120, exit.element.offsetHeight * 0.9)
        exit.shown = -1
      }
      for (const piece of pieces) {
        const { element } = piece
        let { top, left } = place(element)
        // words on one line arrive from left to right, not all at once
        const line = piece.word ? element.closest('p') : null
        if (line?.offsetWidth) {
          left -= place(line).left
          top += share(left / line.offsetWidth) * element.offsetHeight * 1.4
        }
        // a short screen (a phone held sideways) has less room to finish appearing in
        piece.length = Math.min(piece.word ? WORD_LENGTH : BLOCK_LENGTH, view * 0.15)
        piece.start = revealStart(top, view, most, piece.length)
        piece.shown = -1
      }
      flight = -1
      draw()
    }

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(draw)
    }
    const onHash = () => {
      const i = ids.indexOf(window.location.hash.slice(1))
      if (i >= 0) go(i)
    }

    const restore = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    window.scrollTo?.({ top: 0 })
    measure()
    onHash()
    let live = true
    void document.fonts?.ready.then(() => live && measure())
    // text reflowing, pictures arriving and the phone being turned all change where things are
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => measure())
    watch?.observe(main)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('hashchange', onHash)
    return () => {
      live = false
      if (frame) window.cancelAnimationFrame(frame)
      watch?.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('hashchange', onHash)
      window.history.scrollRestoration = restore
      big.style.visibility = ''
    }
  }, [ids, root, homeLink, progress, go])

  // leaving for another page must not carry this page's scroll position with it
  useEffect(() => () => window.scrollTo?.({ top: 0 }), [])

  return { at, atEnd, go }
}
