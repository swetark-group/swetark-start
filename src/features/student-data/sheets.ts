import type { ExportRow, ExportValue, StudentExport } from '@/services/student-export'

export interface SheetColumn {
  key: string
  header: string
  width: number
}
export interface SheetSpec {
  name: string
  file: string
  columns: SheetColumn[]
  rows: ExportRow[]
}

const c = (key: string, header: string, width = 16): SheetColumn => ({ key, header, width })

/** Column order and headings are fixed here because the database returns each row as an unordered object. */
export const STUDENT_COLUMNS: SheetColumn[] = [
  c('start_id', 'START ID', 14),
  c('full_name', 'Full name', 26),
  c('email', 'E-mail', 30),
  c('phone', 'Phone', 16),
  c('country', 'Country', 10),
  c('city', 'City', 16),
  c('organisation', 'Organisation', 26),
  c('account_status', 'Account status', 14),
  c('profile_complete', 'Profile complete', 14),
  c('photo', 'Photo given', 11),
  c('education', 'Education', 40),
  c('registered_on', 'Registered on', 14),
  c('student', 'Student', 9),
  c('student_from', 'Student from', 13),
  c('student_to', 'Student until', 13),
  c('institution', 'Institution', 26),
  c('course', 'Course', 22),
  c('enrolments', 'Enrolments', 11),
  c('completed', 'Completed', 11),
  c('average_progress_percent', 'Average progress %', 12),
  c('sessions_attended', 'Sessions attended', 12),
  c('results_recorded', 'Results recorded', 12),
  c('results_passed', 'Results passed', 12),
  c('certificates', 'Certificates', 12),
  c('certificate_numbers', 'Certificate numbers', 30),
]

const ENROLMENT_COLUMNS: SheetColumn[] = [
  c('start_id', 'START ID', 14),
  c('full_name', 'Full name', 26),
  c('organisation', 'Organisation', 26),
  c('programme_code', 'Programme code', 16),
  c('programme', 'Programme', 34),
  c('status', 'Status', 12),
  c('requested_on', 'Requested on', 13),
  c('decided_on', 'Decided on', 13),
  c('completed_on', 'Completed on', 13),
  c('progress_percent', 'Progress %', 11),
]

const RESULT_COLUMNS: SheetColumn[] = [
  c('start_id', 'START ID', 14),
  c('full_name', 'Full name', 26),
  c('organisation', 'Organisation', 26),
  c('programme_code', 'Programme code', 16),
  c('programme', 'Programme', 34),
  c('assessment', 'Assessment', 30),
  c('score', 'Score', 9),
  c('max_score', 'Maximum', 9),
  c('pass_mark', 'Pass mark', 10),
  c('outcome', 'Outcome', 11),
  c('recorded_on', 'Recorded on', 13),
]

const CERTIFICATE_COLUMNS: SheetColumn[] = [
  c('start_id', 'START ID', 14),
  c('full_name', 'Full name', 26),
  c('organisation', 'Organisation', 26),
  c('programme_code', 'Programme code', 16),
  c('programme', 'Programme', 34),
  c('certificate_number', 'Certificate number', 24),
  c('status', 'Status', 11),
  c('issued_on', 'Issued on', 13),
  c('valid_until', 'Valid until', 13),
  c('revoked_on', 'Revoked on', 13),
]

export function buildSheets(data: StudentExport): SheetSpec[] {
  return [
    { name: 'Students', file: 'students', columns: STUDENT_COLUMNS, rows: data.students },
    { name: 'Enrolments', file: 'enrolments', columns: ENROLMENT_COLUMNS, rows: data.enrolments },
    { name: 'Exam results', file: 'exam-results', columns: RESULT_COLUMNS, rows: data.results },
    { name: 'Certificates', file: 'certificates', columns: CERTIFICATE_COLUMNS, rows: data.certificates },
  ]
}

/** Header line plus data lines for one sheet, in the fixed column order. */
export function sheetRows(sheet: SheetSpec): ExportValue[][] {
  return [
    sheet.columns.map((x) => x.header),
    ...sheet.rows.map((r) => sheet.columns.map((x) => r[x.key] ?? null)),
  ]
}

export function exportFileName(base: string, madeOn = new Date()): string {
  return `${base}-${madeOn.toISOString().slice(0, 10)}`
}
