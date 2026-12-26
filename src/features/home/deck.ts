/**
 * The home page shows one section at a time and a turn of the wheel moves to the next one. A wheel or trackpad sends a
 * stream of small events for one gesture, so this gate lets through one step per gesture.
 */
export function createWheelGate() {
  let moved = -Infinity
  let last = -Infinity
  let total = 0
  // this gesture has been scrolling a long section, so it may not also leave it
  let held = false
  return {
    /** A section has just changed, by any means. */
    stepped(now: number) {
      moved = now
      total = 0
    },
    since: (now: number) => now - moved,
    /**
     * `inside`: the current section still has text to scroll, so let the browser do it. `wait`: ignore this event.
     * 1 or -1: go to the next or the previous section.
     */
    wheel(delta: number, now: number, canScrollInside: boolean): 'inside' | 'wait' | 1 | -1 {
      const gap = now - last
      last = now
      if (gap > 200) {
        total = 0
        held = false
      }
      if (canScrollInside && now - moved > 1100) {
        held = true
        return 'inside'
      }
      if (held || now - moved < 1100 || (gap < 160 && now - moved < 1900)) return 'wait'
      total += delta
      if (Math.abs(total) < 30) return 'wait'
      const step = total > 0 ? 1 : -1
      total = 0
      return step
    },
  }
}
