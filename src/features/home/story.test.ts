import { describe, expect, it } from 'vitest'
import { buildStory, type SectionSize } from './story'

const words = (n: number, bottom = 300): SectionSize => ({
  height: 600,
  pieces: Array.from({ length: n }, () => ({ word: true, bottom })),
})

describe('phone home page timeline', () => {
  it('brings the words in one after another, not the whole section at once', () => {
    const [first] = buildStory(700, 700, [words(50)]).sections
    const starts = first!.pieces.map((p) => p.start)
    expect(starts).toEqual([...starts].sort((a, b) => a - b))
    expect(new Set(starts).size).toBe(50)
    expect(starts[49]! - starts[0]!).toBeGreaterThan(150)
  })

  it('moves a section up as far as its last piece needs on a short screen', () => {
    const tall: SectionSize = { height: 1500, pieces: [{ word: false, bottom: 1460 }] }
    const [only] = buildStory(700, 700, [tall]).sections
    expect(only!.pieces[0]!.lift).toBe(800)
  })

  it('lets one section leave before the next is read, and keeps the last', () => {
    const story = buildStory(700, 1200, [words(20), words(20)])
    const [a, b] = story.sections
    expect(story.hero.extra).toBe(500)
    expect(b!.enter).toBeGreaterThan(a!.out)
    expect(b!.end).toBe(Infinity)
    expect(story.total).toBeGreaterThan(b!.pieces[19]!.start)
  })
})
