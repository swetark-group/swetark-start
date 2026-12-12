import { FunctionsHttpError } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { assistantErrorMessage } from './assistant'

describe('assistantErrorMessage', () => {
  it('shows the server message from a failed call', async () => {
    const res = new Response(
      JSON.stringify({ error: 'Daily assistant limit reached. Try again tomorrow.' }),
      {
        status: 429,
      },
    )
    expect(await assistantErrorMessage(new FunctionsHttpError(res))).toBe(
      'Daily assistant limit reached. Try again tomorrow.',
    )
  })
  it('falls back to a plain message for anything else', async () => {
    expect(await assistantErrorMessage(new Error('boom'))).toBe('The assistant is not available right now.')
    expect(
      await assistantErrorMessage(new FunctionsHttpError(new Response('not json', { status: 500 }))),
    ).toBe('The assistant is not available right now.')
  })
})
