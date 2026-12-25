import { describe, expect, it, vi } from 'vitest'
import { allRows } from './all-rows'

describe('allRows', () => {
  it('reads every page', async () => {
    const data = [1, 2, 3, 4, 5]
    const page = vi.fn(async (from: number, to: number) => ({ data: data.slice(from, to + 1), error: null }))
    expect(await allRows(page, 2)).toEqual(data)
    expect(page).toHaveBeenCalledTimes(3)
  })

  it('passes an error on', async () => {
    await expect(allRows(async () => ({ data: null, error: new Error('no') }))).rejects.toThrow('no')
  })
})
