import { allRows } from '@/lib/all-rows'
import { renderPdfCover } from '@/features/course-builder/pdf-cover'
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
  // Read page by page: the API returns at most 1,000 rows at a time.
  const data = await allRows((from, to) =>
    requireSupabase()
      .from('assessment_questions')
      .select('assessment_id')
      .eq('status', 'active')
      .order('id')
      .range(from, to),
  )
  const m = new Map<string, number>()
  for (const r of data) if (r.assessment_id) m.set(r.assessment_id, (m.get(r.assessment_id) ?? 0) + 1)
  return m
}

export async function myExams() {
  const { data, error } = await requireSupabase().rpc('my_exams')
  if (error) throw error
  return data
}
export type MyExam = Awaited<ReturnType<typeof myExams>>[number]

export async function myExamLimits() {
  const { data, error } = await requireSupabase().rpc('my_exam_limits')
  if (error) throw error
  return data
}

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

export async function getExamPaper(attemptId: string, assessmentId: string) {
  const sb = requireSupabase()
  const [{ data: a, error: ae }, { data: rows, error: re }] = await Promise.all([
    sb
      .from('assessments')
      .select('id, title, max_score, pass_mark, duration_minutes')
      .eq('id', assessmentId)
      .maybeSingle(),
    sb.rpc('exam_paper', { p_attempt_id: attemptId }),
  ])
  if (ae) throw ae
  if (re) throw re
  const byQuestion = new Map<
    string,
    {
      id: string
      sequence: number
      prompt: string
      marks: number
      options: { id: string; question_id: string; sequence: number; option_text: string }[]
    }
  >()
  for (const r of rows ?? []) {
    const q = byQuestion.get(r.question_id) ?? {
      id: r.question_id,
      sequence: r.question_position,
      prompt: r.prompt,
      marks: r.marks,
      options: [],
    }
    q.options.push({
      id: r.option_id,
      question_id: r.question_id,
      sequence: r.option_sequence,
      option_text: r.option_text,
    })
    byQuestion.set(r.question_id, q)
  }
  return { assessment: a, questions: [...byQuestion.values()].sort((x, y) => x.sequence - y.sequence) }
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

/** Chapter question banks, drawn exams and mock tests (proposed design PD-08.4). */
export async function listChapters() {
  const { data, error } = await requireSupabase()
    .from('exam_chapters')
    .select(
      'id, programme_id, title, sequence, status, material_path, material_name, material_size, material_cover_path, material_updated_at',
    )
    .eq('status', 'active')
    .order('programme_id')
    .order('sequence')
  if (error) throw error
  return data
}
export async function createChapter(programmeId: string, title: string) {
  const { data, error } = await requireSupabase().rpc('create_exam_chapter', {
    p_programme_id: programmeId,
    p_title: title,
  })
  if (error) throw error
  return data
}
export async function retireChapter(id: string) {
  const { error } = await requireSupabase().rpc('retire_exam_chapter', { p_chapter_id: id })
  if (error) throw error
}
/** Questions sent to the database in one call. A file of any length is sent in several. */
export const IMPORT_BATCH = 250

export async function importChapterQuestions(chapterId: string, questions: ImportQuestion[]) {
  const total = { added: 0, skipped: 0, updated: 0 }
  for (let from = 0; from < questions.length; from += IMPORT_BATCH) {
    const { data, error } = await requireSupabase().rpc('import_chapter_questions', {
      p_chapter_id: chapterId,
      p_questions: questions.slice(from, from + IMPORT_BATCH) as unknown as Json,
    })
    if (error) {
      if (from === 0) throw error
      // Earlier batches are saved; uploading the same file again skips them.
      throw new Error(
        `${from} questions were saved, then it stopped (${error.message}). Upload the same file again: saved questions are skipped.`,
      )
    }
    for (const k of ['added', 'skipped', 'updated'] as const) total[k] += data?.[0]?.[k] ?? 0
  }
  return total
}

export async function countBankQuestions(): Promise<Map<string, number>> {
  // Read page by page: the API returns at most 1,000 rows at a time.
  const data = await allRows((from, to) =>
    requireSupabase()
      .from('assessment_questions')
      .select('chapter_id')
      .eq('status', 'active')
      .not('chapter_id', 'is', null)
      .order('id')
      .range(from, to),
  )
  const m = new Map<string, number>()
  for (const r of data) if (r.chapter_id) m.set(r.chapter_id, (m.get(r.chapter_id) ?? 0) + 1)
  return m
}
/** How many Basic, Intermediate and Hard questions each chapter of a programme has. */
export async function bankLevelCounts(programmeId: string) {
  const { data, error } = await requireSupabase().rpc('bank_level_counts', { p_programme: programmeId })
  if (error) throw error
  return data ?? []
}
export async function getBankKey(chapterId: string) {
  const { data, error } = await requireSupabase().rpc('bank_answer_key', { p_chapter_id: chapterId })
  if (error) throw error
  return data
}
export async function retireBankQuestion(id: string) {
  const { error } = await requireSupabase().rpc('retire_bank_question', { p_question_id: id })
  if (error) throw error
}
export async function setDrawCount(assessmentId: string, drawCount: number | null) {
  const { error } = await requireSupabase()
    .from('assessments')
    .update({ draw_count: drawCount })
    .eq('id', assessmentId)
  if (error) throw error
}

export async function mockChapters() {
  const { data, error } = await requireSupabase().rpc('mock_chapters')
  if (error) throw error
  return data ?? []
}
export async function setMockTestTimer(mockId: string, minutes: number) {
  const { data, error } = await requireSupabase().rpc('set_mock_test_timer', {
    p_mock_id: mockId,
    p_minutes: minutes,
  })
  if (error) throw error
  return data
}

export async function startMockTestFromMistakes(chapterIds: string[], count: number) {
  const { data, error } = await requireSupabase().rpc('start_mock_test_from_mistakes', {
    p_chapter_ids: chapterIds,
    p_count: count,
  })
  if (error) throw error
  return data
}

export async function myActivityStreak() {
  const { data, error } = await requireSupabase().rpc('my_activity_streak')
  if (error) throw error
  return data?.[0] ?? { current_streak: 0, longest_streak: 0, active_days: 0, last_active: null }
}

export async function startMockTest(chapterIds: string[], count: number) {
  const { data, error } = await requireSupabase().rpc('start_mock_test', {
    p_chapter_ids: chapterIds,
    p_count: count,
  })
  if (error) throw error
  return data
}
/** A mock over every chapter of one course: 30% Basic, 60% Intermediate, 10% Hard. */
export async function startFullMockTest(programmeId: string, count: number) {
  const { data, error } = await requireSupabase().rpc('start_full_mock_test', {
    p_programme_id: programmeId,
    p_count: count,
  })
  if (error) throw error
  return data
}
export async function myMockTests() {
  const { data, error } = await requireSupabase().rpc('my_mock_tests')
  if (error) throw error
  return data ?? []
}
export async function mockPaper(mockId: string) {
  const { data, error } = await requireSupabase().rpc('mock_paper', { p_mock_id: mockId })
  if (error) throw error
  const byQ = new Map<
    string,
    {
      id: string
      position: number
      prompt: string
      marks: number
      chosen: string | null
      options: { id: string; sequence: number; option_text: string }[]
    }
  >()
  for (const r of data ?? []) {
    const q = byQ.get(r.question_id) ?? {
      id: r.question_id,
      position: r.question_position,
      prompt: r.prompt,
      marks: r.marks,
      chosen: r.chosen_option_id,
      options: [],
    }
    q.options.push({ id: r.option_id, sequence: r.option_sequence, option_text: r.option_text })
    byQ.set(r.question_id, q)
  }
  return [...byQ.values()].sort((a, b) => a.position - b.position)
}
export async function saveMockAnswer(mockId: string, questionId: string, optionId: string) {
  const { error } = await requireSupabase().rpc('save_mock_answer', {
    p_mock_id: mockId,
    p_question_id: questionId,
    p_option_id: optionId,
  })
  if (error) throw error
}
export async function submitMockTest(mockId: string) {
  const { data, error } = await requireSupabase().rpc('submit_mock_test', { p_mock_id: mockId })
  if (error) throw error
  return data?.[0] ?? null
}
export async function mockReview(mockId: string) {
  const { data, error } = await requireSupabase().rpc('mock_review', { p_mock_id: mockId })
  if (error) throw error
  return data ?? []
}

export async function setFinalExamSettings(i: {
  programmeId: string
  drawCount: number
  durationMinutes: number | null
  passPercent: number
}) {
  const { error } = await requireSupabase().rpc('set_final_exam_settings', {
    p_programme_id: i.programmeId,
    p_draw_count: i.drawCount,
    p_duration_minutes: i.durationMinutes as number, // null means no time limit (the generated type does not allow null)
    p_pass_percent: i.passPercent,
  })
  if (error) throw error
}

/** How many attempts a final exam allows and how many days must pass between them (proposed design PD-08.9). */
export async function setExamAttemptRules(i: { programmeId: string; maxAttempts: number; gapDays: number }) {
  const { error } = await requireSupabase().rpc('set_exam_attempt_rules', {
    p_programme_id: i.programmeId,
    p_max_attempts: i.maxAttempts,
    p_gap_days: i.gapDays,
  })
  if (error) throw error
}

export async function examChapterBreakdown(attemptId: string) {
  const { data, error } = await requireSupabase().rpc('exam_chapter_breakdown', {
    p_attempt_id: attemptId,
  })
  if (error) throw error
  return data ?? []
}

// ---- trainer-assigned remedial plans (proposed design PD-11.2)
export async function listRemedialPlans() {
  const { data, error } = await requireSupabase()
    .from('remedial_plans')
    .select('id, organisation_id, participant_id, chapter_id, note, due_on, status, assigned_at')
    .order('assigned_at', { ascending: false })
    .limit(300)
  if (error) throw error
  return data
}
export async function assignRemedialPlan(i: {
  org: string
  participant: string
  chapter: string
  note: string | null
  dueOn: string | null
}) {
  const { error } = await requireSupabase().rpc('assign_remedial_plan', {
    p_org: i.org,
    p_participant: i.participant,
    p_chapter: i.chapter,
    p_note: i.note as string,
    p_due_on: i.dueOn as string,
  })
  if (error) throw error
}
export async function completeRemedialPlan(id: string) {
  const { error } = await requireSupabase().rpc('complete_remedial_plan', { p_plan_id: id })
  if (error) throw error
}
export async function withdrawRemedialPlan(id: string) {
  const { error } = await requireSupabase().rpc('withdraw_remedial_plan', { p_plan_id: id })
  if (error) throw error
}

// ---- course builder: study material, chapter rename and question replacement (proposed design PD-08.5)
export const MATERIAL_BUCKET = 'course-materials'
export const MAX_MATERIAL_BYTES = 50 * 1024 * 1024

/** Storage path for a chapter's PDF: <programme>/<chapter>/<timestamp>-<safe name>. A replacement is always a new path. */
export function buildMaterialPath(
  programmeId: string,
  chapterId: string,
  fileName: string,
  now = Date.now(),
) {
  const safe =
    fileName
      .normalize('NFKD')
      .replace(/[^A-Za-z0-9._-]+/g, '-')
      .replace(/^[.-]+/, '')
      .slice(-80) || 'material.pdf'
  return `${programmeId}/${chapterId}/${now}-${safe}`
}

export function checkMaterialFile(file: File): string | null {
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf'))
    return 'Study material must be a PDF.'
  if (file.size === 0) return 'The PDF is empty.'
  if (file.size > MAX_MATERIAL_BYTES) return 'The PDF is larger than 50 MB.'
  return null
}

/**
 * Uploads a chapter's PDF. With `cover`, page 1 is also saved as the picture shown to students (used for the one
 * book of a course without chapters). Returns whether a cover was saved.
 */
export async function uploadChapterMaterial(
  programmeId: string,
  chapterId: string,
  file: File,
  { cover = false }: { cover?: boolean } = {},
): Promise<{ coverSaved: boolean }> {
  const problem = checkMaterialFile(file)
  if (problem) throw new Error(problem)
  const sb = requireSupabase()
  const path = buildMaterialPath(programmeId, chapterId, file.name)
  const image = cover ? await renderPdfCover(file) : null
  const put = async (name: string, body: Blob, contentType: string) => {
    const { error } = await sb.storage
      .from(MATERIAL_BUCKET)
      .upload(name, body, { upsert: false, contentType, cacheControl: 'private, max-age=0' })
    if (error) throw error
  }
  await put(path, file, 'application/pdf')
  const coverPath = image ? `${path}.cover.jpg` : null
  if (image && coverPath) await put(coverPath, image, 'image/jpeg')
  const { error } = await sb.rpc('set_chapter_material', {
    p_chapter_id: chapterId,
    p_path: path,
    p_name: file.name.slice(0, 200),
    p_size: file.size,
    ...(coverPath ? { p_cover_path: coverPath } : {}),
  })
  if (error) throw error
  return { coverSaved: coverPath !== null }
}

/** The participant opened this chapter's PDF; it then counts in their progress. */
export async function recordChapterOpened(chapterId: string) {
  const { error } = await requireSupabase().rpc('record_chapter_opened', { p_chapter_id: chapterId })
  if (error) throw error
}

export async function materialUrl(path: string): Promise<string> {
  const { data, error } = await requireSupabase().storage.from(MATERIAL_BUCKET).createSignedUrl(path, 300)
  if (error) throw error
  return data.signedUrl
}

export async function renameChapter(chapterId: string, title: string) {
  const { error } = await requireSupabase().rpc('rename_exam_chapter', {
    p_chapter_id: chapterId,
    p_title: title,
  })
  if (error) throw error
}

export async function replaceBankQuestion(
  questionId: string,
  q: { prompt: string; explanation: string; marks: number; options: { text: string; correct: boolean }[] },
) {
  const { data, error } = await requireSupabase().rpc('replace_bank_question', {
    p_question_id: questionId,
    p_prompt: q.prompt,
    p_explanation: q.explanation,
    p_marks: q.marks,
    p_options: q.options as unknown as Json,
  })
  if (error) throw error
  return data
}

export async function myStudyMaterial() {
  const { data, error } = await requireSupabase().rpc('my_study_material')
  if (error) throw error
  return data ?? []
}

export async function finalExamFor(programmeId: string) {
  const { data, error } = await requireSupabase()
    .from('assessments')
    .select('id, draw_count, pass_mark, duration_minutes')
    .eq('programme_id', programmeId)
    .not('draw_count', 'is', null)
    .maybeSingle()
  if (error) throw error
  return data
}
