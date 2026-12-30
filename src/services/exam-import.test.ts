import { describe, expect, it, vi } from 'vitest'
import { IMPORT_BATCH, importChapterQuestions } from './exam'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('@/lib/supabase', () => ({ requireSupabase: () => ({ rpc }), supabase: null }))

const questions = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    prompt: `Q${i}`,
    marks: 1,
    options: [
      { text: 'a', correct: true },
      { text: 'b', correct: false },
    ],
  }))

describe('importChapterQuestions', () => {
  it('sends a file of any length in batches and adds up the result', async () => {
    rpc
      .mockReset()
      .mockImplementation((_n, a: { p_questions: unknown[] }) =>
        Promise.resolve({ data: [{ added: a.p_questions.length, skipped: 0, updated: 0 }], error: null }),
      )
    await expect(importChapterQuestions('c1', questions(4000))).resolves.toEqual({
      added: 4000,
      skipped: 0,
      updated: 0,
    })
    expect(rpc).toHaveBeenCalledTimes(4000 / IMPORT_BATCH)
  })
  it('says how many were saved when a later batch fails', async () => {
    rpc
      .mockReset()
      .mockResolvedValueOnce({ data: [{ added: IMPORT_BATCH, skipped: 0, updated: 0 }], error: null })
      .mockResolvedValueOnce({ data: null, error: { message: 'connection lost' } })
    await expect(importChapterQuestions('c1', questions(600))).rejects.toThrow(
      /250 questions were saved.*connection lost/,
    )
  })
})
