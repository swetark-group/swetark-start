import type { AdProgress, MyQuestionnaire } from '@/features/applicant-discovery/types'
import { requireSupabase } from '@/lib/supabase'

const client = () => requireSupabase()

export async function getMyQuestionnaire(): Promise<MyQuestionnaire> {
  const { data, error } = await client().rpc('ad_my_questionnaire')
  if (error) throw error
  return data as unknown as MyQuestionnaire
}

export async function getMyProgress(): Promise<(AdProgress & { published: boolean }) | { published: false }> {
  const { data, error } = await client().rpc('ad_my_progress')
  if (error) throw error
  return data as unknown as (AdProgress & { published: boolean }) | { published: false }
}

export async function saveAnswer(questionId: string, optionIds: string[], otherText: string | null) {
  const { data, error } = await client().rpc('ad_save_answer', {
    p_question_id: questionId,
    p_option_ids: optionIds,
    p_other_text: otherText as string,
  })
  if (error) throw error
  return data as unknown as AdProgress
}

export async function skipQuestion(questionId: string) {
  const { data, error } = await client().rpc('ad_skip_question', { p_question_id: questionId })
  if (error) throw error
  return data as unknown as AdProgress
}

export async function clearAnswer(questionId: string) {
  const { data, error } = await client().rpc('ad_clear_answer', { p_question_id: questionId })
  if (error) throw error
  return data as unknown as AdProgress
}
