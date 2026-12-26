import { useLayoutEffect, useRef, type RefObject } from 'react'
import logo from '@/assets/swetark-start-logo.png'
import logoLight from '@/assets/swetark-start-logo-light.png'

const DURATION = 1000

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

function picture(src: string) {
  const img = document.createElement('img')
  img.src = src
  img.alt = ''
  return img
}

/**
 * Carries the big logo of the first screen to the top left of the header (`away`) and back. The light logo suits the
 * dark background and turns into the dark one as it reaches the white header.
 */
export function useLogoFlight(
  away: boolean,
  stage: RefObject<HTMLElement | null>,
  homeLink: RefObject<HTMLElement | null>,
) {
  const was = useRef(away)

  useLayoutEffect(() => {
    const big = stage.current?.querySelector<HTMLElement>('[data-home-logo] img')
    const icon = homeLink.current?.querySelector<HTMLElement>('[data-logo="icon"]')
    const full = homeLink.current?.querySelector<HTMLElement>('[data-logo="full"]')
    if (!big || !icon || !full) return
    const settle = () => {
      big.style.visibility = away ? 'hidden' : ''
      full.style.visibility = away ? 'visible' : 'hidden'
      icon.style.opacity = away ? '0' : '1'
    }
    if (was.current === away) {
      // first showing: nothing flies (a `#section` link opens with the logo already in the header)
      if (away) settle()
      return
    }
    was.current = away

    const from = big.getBoundingClientRect()
    const to = full.getBoundingClientRect()
    if (!from.width || !to.width || reduced() || typeof big.animate !== 'function') {
      settle()
      return
    }
    big.style.visibility = 'hidden'
    full.style.visibility = 'hidden'
    icon.style.opacity = away ? '0' : '1'

    const flyer = document.createElement('div')
    flyer.className = 'home-flyer'
    flyer.setAttribute('aria-hidden', 'true')
    Object.assign(flyer.style, {
      left: `${to.left}px`,
      top: `${to.top}px`,
      width: `${to.width}px`,
      height: `${to.height}px`,
    })
    const light = picture(logoLight)
    const dark = picture(logo)
    flyer.append(light, dark)
    document.body.append(flyer)

    const start = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})`
    const timing: KeyframeAnimationOptions = {
      duration: DURATION,
      easing: 'cubic-bezier(0.7, 0, 0.2, 1)',
      fill: 'both',
    }
    const move = [{ transform: start }, { transform: 'none' }]
    const swap = away ? [0, 0.45, 0.65, 1] : [0, 0.35, 0.55, 1]
    const fade = (values: number[]) => values.map((opacity, i) => ({ opacity, offset: swap[i] }))
    const running = [
      flyer.animate(away ? move : [...move].reverse(), timing),
      light.animate(fade(away ? [1, 1, 0, 0] : [0, 0, 1, 1]), timing),
      dark.animate(fade(away ? [0, 0, 1, 1] : [1, 1, 0, 0]), timing),
    ]
    const stop = () => {
      running.forEach((a) => a.cancel())
      flyer.remove()
    }
    running[0]!.onfinish = () => {
      stop()
      settle()
    }
    return stop
  }, [away, stage, homeLink])
}
