/**
 * The phone home page as one timeline measured in scrolled pixels: what leaves and what appears at each distance.
 * Pure arithmetic, so it can be checked without a browser.
 */
export interface PieceSize {
  /** One word of running text; otherwise a whole block (heading, card, photo). */
  word: boolean
  /** Bottom edge, measured from the top of its section. */
  bottom: number
}

export interface SectionSize {
  pieces: PieceSize[]
  height: number
}

export interface Piece {
  start: number
  length: number
  /** How far the section has moved up before this piece, and once it is fully in. */
  from: number
  lift: number
}

export interface Section {
  pieces: Piece[]
  enter: number
  /** It starts to leave at `out` and has gone at `end`. The last one stays. */
  out: number
  end: number
  /** Where the menu takes you: the first screenful of the section, complete. */
  full: number
}

export interface Story {
  hero: { extra: number; out: number; end: number }
  sections: Section[]
  total: number
}

const WORD_STEP = 4
const WORD_LENGTH = 70
/** Keep the newest text this far above the bottom edge. */
const MARGIN = 70

export function buildStory(view: number, heroHeight: number, sizes: SectionSize[]): Story {
  // A first screen taller than the phone scrolls up first, so that all four tiles are seen, and then leaves.
  const extra = Math.max(0, heroHeight - view)
  const hero = { extra, out: Math.max(0, extra - 80), end: extra + 420 }
  let at = hero.end - 180
  const sections = sizes.map((size, index): Section => {
    const most = Math.max(0, size.height - view)
    const enter = at
    let lifted = 0
    let full: number | null = null
    const pieces = size.pieces.map((p): Piece => {
      const lift = Math.max(lifted, Math.min(most, p.bottom - view + MARGIN))
      const step = p.word ? WORD_STEP : Math.max(90, (lift - lifted) * 0.9)
      const length = p.word ? WORD_LENGTH : Math.max(150, step)
      const piece = { start: at, length, from: lifted, lift }
      at += step
      lifted = lift
      if (lift <= 0) full = piece.start + length
      return piece
    })
    const last = pieces[pieces.length - 1]
    const done = last ? last.start + last.length : enter
    const out = done + 260
    const end = index === sizes.length - 1 ? Infinity : out + 220
    at = out + 170
    return { pieces, enter, out, end, full: Math.min(full ?? enter + 400, done) }
  })
  const total = Math.ceil(sections[sections.length - 1]?.out ?? hero.end)
  return { hero, sections, total }
}

export const share = (value: number) => Math.max(0, Math.min(1, value))
