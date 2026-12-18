import { requireSupabase } from '@/lib/supabase'

export type ExportReport = 'management_overview' | 'kpi_scorecard' | 'geography_report'

export const REPORT_LABEL: Record<string, string> = {
  management_overview: 'Management overview',
  kpi_scorecard: 'KPI scorecard',
  geography_report: 'Geography',
}
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export function scheduleLabel(frequency: string, runDay: number): string {
  return frequency === 'weekly' ? `Every ${WEEKDAYS[runDay - 1] ?? '?'}` : `Day ${runDay} of every month`
}

export async function listScheduledExports() {
  const { data, error } = await requireSupabase()
    .from('scheduled_exports')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export async function listExportFiles() {
  const { data, error } = await requireSupabase()
    .from('scheduled_export_files')
    .select('id, export_id, report, title, trigger, made_at, row_count')
    .order('made_at', { ascending: false })
    .limit(60)
  if (error) throw error
  return data
}

/** The saved figures of one copy, ready to be turned into a CSV or PDF in the browser. */
export async function getExportFile(id: string) {
  const { data, error } = await requireSupabase()
    .from('scheduled_export_files')
    .select('title, made_at, columns, rows')
    .eq('id', id)
    .single()
  if (error) throw error
  return {
    title: data.title,
    madeAt: data.made_at,
    columns: (data.columns as unknown[]).map(String),
    rows: data.rows as (string | number | null)[][],
  }
}

export async function scheduledExportsJobOn(): Promise<boolean> {
  const { data, error } = await requireSupabase().rpc('scheduled_exports_job_on')
  if (error) throw error
  return data === true
}

export async function createScheduledExport(i: {
  report: ExportReport
  frequency: 'weekly' | 'monthly'
  runDay: number
}) {
  const { error } = await requireSupabase().rpc('create_scheduled_export', {
    p_report: i.report,
    p_frequency: i.frequency,
    p_run_day: i.runDay,
  })
  if (error) throw error
}

export async function setScheduledExportActive(id: string, active: boolean) {
  const { error } = await requireSupabase().rpc('set_scheduled_export_active', { p_id: id, p_active: active })
  if (error) throw error
}

export async function runScheduledExportNow(id: string) {
  const { error } = await requireSupabase().rpc('run_scheduled_export_now', { p_id: id })
  if (error) throw error
}
