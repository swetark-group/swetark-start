import { describe, expect, it } from 'vitest'
import { shuffled, shufflePaper } from './shuffle'

describe('shuffled', () => {
  const items = Array.from({ length: 20 }, (_, i) => i)
  it('is stable for the same seed and keeps every item', () => {
    expect(shuffled(items, 'a')).toEqual(shuffled(items, 'a'))
    expect([...shuffled(items, 'a')].sort((x, y) => x - y)).toEqual(items)
  })
  it('differs between seeds and does not change the input', () => {
    expect(shuffled(items, 'a')).not.toEqual(shuffled(items, 'b'))
    expect(items[0]).toBe(0)
  })
})

describe('shufflePaper', () => {
  it('keeps each option with its own question', () => {
    const qs = [
      { id: 'q1', options: ['a', 'b', 'c', 'd'] },
      { id: 'q2', options: ['e', 'f'] },
    ]
    const out = shufflePaper(qs, 'attempt')
    expect(out.map((q) => q.id).sort()).toEqual(['q1', 'q2'])
    expect([...(out.find((q) => q.id === 'q1')?.options ?? [])].sort()).toEqual(['a', 'b', 'c', 'd'])
  })
})
