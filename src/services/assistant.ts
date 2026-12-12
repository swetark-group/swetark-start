import { FunctionsHttpError } from '@supabase/supabase-js'
import { requireSupabase } from '@/lib/supabase'

export type AssistantProvider = 'claude' | 'chatgpt'

export interface AssistantAnswer {
  answer: string
  provider: AssistantProvider
}

/** Turns a failed function call into a message a learner can act on. */
export async function assistantErrorMessage(error: unknown): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = (await error.context.json()) as { error?: string }
      if (body.error) return body.error
    } catch {
      /* fall through */
    }
  }
  return 'The assistant is not available right now.'
}

export async function askAssistant(provider: AssistantProvider, question: string): Promise<AssistantAnswer> {
  const { data, error } = await requireSupabase().functions.invoke<AssistantAnswer>('ai-assistant', {
    body: { provider, question },
  })
  if (error) throw new Error(await assistantErrorMessage(error))
  if (!data?.answer) throw new Error('The assistant returned no answer.')
  return data
}
