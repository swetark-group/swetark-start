export interface JobHealthInput {
  job_key: string
  enabled: boolean
  last_run_at: string | null
  last_status: string | null
}

export interface EmailCountInput {
  status: string
  total: number | string | bigint
}

export interface HealthFinding {
  level: 'attention'
  message: string
}

/**
 * Plain findings from recorded facts only. A job that is switched off is not a problem; a job that is switched on and
 * has never run, or whose last run did not end well, is. Failed e-mails always need a look.
 */
export function healthFindings(
  jobs: JobHealthInput[],
  emails: EmailCountInput[],
  label: (k: string) => string,
) {
  const out: HealthFinding[] = []
  for (const j of jobs) {
    if (!j.enabled) continue
    if (!j.last_run_at)
      out.push({ level: 'attention', message: `${label(j.job_key)} is on but has not run yet.` })
    else if (j.last_status && j.last_status !== 'ok')
      out.push({ level: 'attention', message: `${label(j.job_key)} last ended with "${j.last_status}".` })
  }
  const failed = emails.find((e) => e.status === 'failed')
  if (failed && Number(failed.total) > 0)
    out.push({ level: 'attention', message: `${Number(failed.total)} e-mail(s) failed to send.` })
  return out
}
