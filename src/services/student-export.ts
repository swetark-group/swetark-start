import { requireSupabase } from '@/lib/supabase'

export type ExportFormat = 'xlsx' | 'csv'
export type ExportValue = string | number | null
export type ExportRow = Record<string, ExportValue>

export interface StudentExport {
  students: ExportRow[]
  enrolments: ExportRow[]
  results: ExportRow[]
  certificates: ExportRow[]
}

/**
 * Asks the database for the student data of one organisation (or every organisation the person may export from).
 * The database checks the permission, keeps payments out and writes a log line for every call.
 */
export async function fetchStudentExport(
  organisationId: string | null,
  format: ExportFormat,
): Promise<StudentExport> {
  const { data, error } = await requireSupabase().rpc('export_student_data', {
    p_organisation_id: organisationId as string,
    p_format: format,
  })
  if (error) throw error
  const d = data as unknown as Partial<StudentExport> | null
  return {
    students: d?.students ?? [],
    enrolments: d?.enrolments ?? [],
    results: d?.results ?? [],
    certificates: d?.certificates ?? [],
  }
}

/** Who downloaded student data and when (the person's own lines, plus all for auditors). */
export async function listExportLog() {
  const { data, error } = await requireSupabase()
    .from('data_export_log')
    .select('id, occurred_at, actor_id, organisation_id, format, row_count')
    .order('occurred_at', { ascending: false })
    .limit(20)
  if (error) throw error
  return data
}
