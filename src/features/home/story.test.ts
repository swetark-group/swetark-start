import { describe, expect, it } from 'vitest'
import { BLOCK_LENGTH, revealStart, share, WORD_LENGTH } from './story'

describe('the phone home page', () => {
  it('starts a piece only once it has risen into the screen', () => {
    const start = revealStart(2000, 800, 5000, WORD_LENGTH)
    expect(start).toBeGreaterThan(2000 - 800)
    expect(start).toBeLessThan(2000 - 400)
    expect(share((start - 1 - start) / WORD_LENGTH)).toBe(0)
    expect(share((start + WORD_LENGTH - start) / WORD_LENGTH)).toBe(1)
  })

  it('shows lower text later than higher text', () => {
    expect(revealStart(2100, 800, 5000, BLOCK_LENGTH)).toBeGreaterThan(
      revealStart(2000, 800, 5000, BLOCK_LENGTH),
    )
  })

  it('completes even the last line of the page before the end of the scroll', () => {
    const start = revealStart(5700, 800, 5000, BLOCK_LENGTH)
    expect(start + BLOCK_LENGTH).toBeLessThan(5000)
  })
})
