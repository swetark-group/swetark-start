import { requireSupabase } from '@/lib/supabase'
import type { ImportQuestion } from '@/features/exam/csv'
import type { Json } from '@/types/database.types'

export async function importExamQuestions(
  assessmentId: string,
  questions: ImportQuestion[],
): Promise<number> {
  const { data, error } = await requireSupabase().rpc('import_exam_questions', {
    p_assessment_id: assessmentId,
    p_questions: questions as unknown as Json,
  })
  if (error) throw error
  return data
}

export async function getAnswerKey(assessmentId: string) {
  const { data, error } = await requireSupabase().rpc('exam_answer_key', { p_assessment_id: assessmentId })
  if (error) throw error
  return data
}

export async function countQuestions(): Promise<Map<string, number>> {
  const { data, error } = await requireSupabase()
    .from('assessment_questions')
    .select('assessment_id')
    .eq('status', 'active')
  if (error) throw error
  const m = new Map<string, number>()
  for (const r of data) m.set(r.assessment_id, (m.get(r.assessment_id) ?? 0) + 1)
  return m
}

export async function myExams() {
  const { data, error } = await requireSupabase().rpc('my_exams')
  if (error) throw error
  return data
}
export type MyExam = Awaited<ReturnType<typeof myExams>>[number]

export async function startExam(assessmentId: string) {
  const { data, error } = await requireSupabase().rpc('start_exam', { p_assessment_id: assessmentId })
  if (error) throw error
  return data
}

export async function getAttempt(attemptId: string) {
  const { data, error } = await requireSupabase()
    .from('exam_attempts')
    .select(
      'id, assessment_id, status, started_at, expires_at, submitted_at, raw_score, total_marks, result_id',
    )
    .eq('id', attemptId)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function getExamPaper(assessmentId: string) {
  const sb = requireSupabase()
  const [{ data: a, error: ae }, { data: q, error: qe }] = await Promise.all([
    sb
      .from('assessments')
      .select('id, title, max_score, pass_mark, duration_minutes')
      .eq('id', assessmentId)
      .maybeSingle(),
    sb
      .from('assessment_questions')
      .select('id, sequence, prompt, marks')
      .eq('assessment_id', assessmentId)
      .eq('status', 'active')
      .order('sequence'),
  ])
  if (ae) throw ae
  if (qe) throw qe
  const ids = (q ?? []).map((x) => x.id)
  const { data: o, error: oe } = ids.length
    ? await sb
        .from('assessment_options')
        .select('id, question_id, sequence, option_text')
        .in('question_id', ids)
        .order('sequence')
    : { data: [], error: null }
  if (oe) throw oe
  return {
    assessment: a,
    questions: (q ?? []).map((x) => ({ ...x, options: (o ?? []).filter((y) => y.question_id === x.id) })),
  }
}
export type ExamPaper = Awaited<ReturnType<typeof getExamPaper>>

export async function getMyAnswers(attemptId: string): Promise<Map<string, string>> {
  const { data, error } = await requireSupabase()
    .from('exam_answers')
    .select('question_id, option_id')
    .eq('attempt_id', attemptId)
  if (error) throw error
  return new Map(data.map((r) => [r.question_id, r.option_id]))
}

export async function saveAnswer(attemptId: string, questionId: string, optionId: string) {
  const { data, error } = await requireSupabase().rpc('save_exam_answer', {
    p_attempt_id: attemptId,
    p_question_id: questionId,
    p_option_id: optionId,
  })
  if (error) throw error
  return data
}

export async function submitExam(attemptId: string) {
  const { data, error } = await requireSupabase().rpc('submit_exam', { p_attempt_id: attemptId })
  if (error) throw error
  return data
}

export async function getReview(attemptId: string) {
  const { data, error } = await requireSupabase().rpc('exam_review', { p_attempt_id: attemptId })
  if (error) throw error
  return data
}

export async function voidAttempt(attemptId: string, reason: string) {
  const { error } = await requireSupabase().rpc('void_exam_attempt', {
    p_attempt_id: attemptId,
    p_reason: reason,
  })
  if (error) throw error
}

export async function listAttempts() {
  const { data, error } = await requireSupabase()
    .from('exam_attempts')
    .select('id, assessment_id, participant_id, status, started_at, submitted_at, raw_score, total_marks')
    .order('started_at', { ascending: false })
    .limit(200)
  if (error) throw error
  return data
}

export async function getAssessmentInfo(assessmentId: string) {
  const { data, error } = await requireSupabase()
    .from('assessments')
    .select('id, title, max_score, pass_mark, duration_minutes')
    .eq('id', assessmentId)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function getResult(resultId: string) {
  const { data, error } = await requireSupabase()
    .from('assessment_results')
    .select('id, score, outcome')
    .eq('id', resultId)
    .maybeSingle()
  if (error) throw error
  return data
}
