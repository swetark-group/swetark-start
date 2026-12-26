import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { buildStory, share, type Story } from './story'

const LOGO_DISTANCE = 440
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
const all = (root: Element | null | undefined, selector: string) => [
  ...(root?.querySelectorAll<HTMLElement>(selector) ?? []),
]

interface Refs {
  stage: RefObject<HTMLElement | null>
  homeLink: RefObject<HTMLElement | null>
  spacer: RefObject<HTMLElement | null>
}

/**
 * Measures the page, then paints it from the scrolled distance. The browser does the scrolling, so touch behaves as it
 * does anywhere else.
 */
export function useScrollStory(ids: readonly string[], { stage, homeLink, spacer }: Refs) {
  const [at, setAt] = useState(0)
  const [atEnd, setAtEnd] = useState(false)
  const plan = useRef<Story | null>(null)

  const go = useCallback((i: number) => {
    const top = i > 0 ? (plan.current?.sections[i - 1]?.full ?? 0) : 0
    window.scrollTo({ top, behavior: reduced() ? 'auto' : 'smooth' })
  }, [])

  useLayoutEffect(() => {
    const root = stage.current
    const link = homeLink.current
    const room = spacer.current
    if (!root || !link || !room) return
    const header = link.closest('header')!
    const find = <T extends HTMLElement>(from: Element, selector: string) => from.querySelector<T>(selector)!
    const panels = all(root, '[data-panel]')
    const scrollers = panels.map((p) => find(p, '[data-scroller]'))
    const hero = panels[0]!
    const icon = find(link, '[data-logo="icon"]')
    const full = find(link, '[data-logo="full"]')
    const light = find(full, '[data-shade="light"]')
    const dark = find(full, '[data-shade="dark"]')
    const big = find(hero, '[data-home-logo] img')
    const texts = all(hero, '.deck-out:not(.deck-out-right)')
    const words = all(hero, '[data-home-logo] p, [data-home-logo] div[aria-hidden]')
    const tiles = all(hero, '.deck-out-right')
    const sections = panels.slice(1).map((p) => all(p, '.deck-a:not([data-words]), .story-w'))
    const progress = find(root, '[data-progress]')

    let logoFrom = big.getBoundingClientRect()
    let slot = full.getBoundingClientRect()
    let shown = 0
    let frame = 0
    let width = window.innerWidth
    let height = window.innerHeight

    const draw = () => {
      const story = plan.current!
      const y = shown
      // the logo travels to the top left, turning dark as it reaches the white bar
      const t = share(y / LOGO_DISTANCE)
      const flying = t > 0.002
      const rest = 1 - ease(t)
      const dy = (logoFrom.top - slot.top) * rest
      const scale = slot.width ? 1 + (logoFrom.width / slot.width - 1) * rest : 1
      full.style.visibility = flying ? 'visible' : 'hidden'
      full.style.transform = `translate(${(logoFrom.left - slot.left) * rest}px, ${dy}px) scale(${scale})`
      big.style.visibility = flying ? 'hidden' : ''
      icon.style.opacity = String(1 - share(t * 1.6))
      const inBar = share((header.offsetHeight + 14 - (slot.top + dy)) / 44)
      light.style.opacity = String(1 - inBar)
      dark.style.opacity = String(inBar)
      // first screen
      const gone = share((y - story.hero.out) / (story.hero.end - story.hero.out))
      hero.style.visibility = gone < 1 ? 'visible' : 'hidden'
      hero.inert = gone > 0.5
      scrollers[0]!.style.transform = `translateY(${-Math.min(y, story.hero.extra)}px)`
      const leaving = share(gone * 1.5)
      for (const e of [...texts, ...words]) {
        e.style.opacity = String(1 - leaving)
        if (!words.includes(e)) e.style.transform = `translateX(${-110 * leaving}px)`
      }
      tiles.forEach((e, i) => {
        const q = share(gone * 1.9 - i * 0.22)
        e.style.opacity = String(1 - q)
        e.style.transform = `translateX(${150 * q}px)`
      })
      // the sections, piece by piece
      let current = 0
      story.sections.forEach((section, i) => {
        const panel = panels[i + 1]!
        const leave = section.end === Infinity ? 0 : share((y - section.out) / (section.end - section.out))
        const on = y > section.enter && leave < 1
        panel.style.visibility = on ? 'visible' : 'hidden'
        panel.inert = !on
        if (y >= section.enter) current = i + 1
        if (!on) return
        panel.style.opacity = String(1 - leave)
        let lift = 0
        section.pieces.forEach((piece, j) => {
          const e = sections[i]![j]!
          const q = share((y - piece.start) / piece.length)
          if (q > 0) lift = Math.max(lift, piece.from + (piece.lift - piece.from) * q)
          e.style.opacity = String(q)
          if (e.classList.contains('story-w')) {
            if (e.classList.contains('story-rise')) e.style.transform = `translateY(${14 * (1 - q)}px)`
            return
          }
          e.style.filter = q < 1 ? `blur(${7 * (1 - q)}px)` : 'none'
          e.style.transform = e.classList.contains('deck-line')
            ? `scaleX(${q})`
            : e.classList.contains('deck-from-left')
              ? `translateX(${-90 * (1 - q)}px)`
              : e.classList.contains('deck-from-right')
                ? `translateX(${90 * (1 - q)}px)`
                : `translateY(${44 * (1 - q)}px)`
        })
        scrollers[i + 1]!.style.transform = `translateY(${-lift - 50 * leave}px)`
      })
      progress.style.width = `${story.total ? (y / story.total) * 100 : 0}%`
      setAt(current)
      setAtEnd(y > story.total - 20)
    }

    const layout = () => {
      Object.assign(root.style, {
        top: `${header.offsetHeight}px`,
        height: `calc(100svh - ${header.offsetHeight}px)`,
      })
      // measure with everything where it comes to rest
      for (const e of [...scrollers, ...texts, ...tiles, full, ...sections.flat()]) e.style.transform = 'none'
      const view = root.clientHeight
      logoFrom = big.getBoundingClientRect()
      full.style.transform = ''
      slot = full.getBoundingClientRect()
      plan.current = buildStory(
        view,
        find(hero, '[data-fit]').getBoundingClientRect().height,
        panels.slice(1).map((panel, i) => {
          const top = panel.getBoundingClientRect().top
          return {
            height: find(panel, '[data-fit]').getBoundingClientRect().height,
            pieces: sections[i]!.map((e) => ({
              word: e.classList.contains('story-w'),
              // a card that holds words only has to show its first line: its words then pull the section up
              bottom: (e.querySelector('.story-w') ?? e).getBoundingClientRect().bottom - top,
            })),
          }
        }),
      )
      Object.assign(room.style, { height: `calc(100lvh + ${plan.current.total}px)` })
      shown = Math.min(window.scrollY, plan.current.total)
      draw()
    }

    // a short glide towards where the finger has got to
    const tick = () => {
      const target = Math.min(window.scrollY, plan.current!.total)
      const gap = target - shown
      shown = reduced() || Math.abs(gap) < 0.6 ? target : shown + gap * 0.16
      draw()
      frame = shown !== target ? window.requestAnimationFrame(tick) : 0
    }
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(tick)
    }
    const onResize = () => {
      // the address bar coming and going changes the height a little; that must not restart the story
      if (window.innerWidth === width && Math.abs(window.innerHeight - height) < 130) return
      width = window.innerWidth
      height = window.innerHeight
      layout()
    }
    const onHash = () => {
      const i = ids.indexOf(window.location.hash.slice(1))
      if (i >= 0) go(i)
    }

    const restore = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    window.scrollTo?.({ top: 0 })
    layout()
    onHash()
    let live = true
    void document.fonts?.ready.then(() => live && layout())
    root.addEventListener('load', layout, true)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    window.addEventListener('hashchange', onHash)
    return () => {
      live = false
      if (frame) window.cancelAnimationFrame(frame)
      root.removeEventListener('load', layout, true)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('hashchange', onHash)
      window.history.scrollRestoration = restore
      big.style.visibility = ''
    }
  }, [ids, stage, homeLink, spacer, go])

  // leaving for another page must not carry this page's scroll position with it
  useEffect(() => () => window.scrollTo?.({ top: 0 }), [])

  return { at, atEnd, go }
}
