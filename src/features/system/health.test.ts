import { describe, expect, it } from 'vitest'
import { healthFindings } from './health'

const label = (k: string) => k.toUpperCase()

describe('healthFindings', () => {
  it('is quiet when everything on has run well', () => {
    expect(
      healthFindings(
        [
          { job_key: 'a', enabled: true, last_run_at: '2026-12-24T00:00:00Z', last_status: 'ok' },
          { job_key: 'b', enabled: false, last_run_at: null, last_status: null },
        ],
        [{ status: 'sent', total: 3 }],
        label,
      ),
    ).toEqual([])
  })

  it('flags a job that is on and never ran, or ended badly, and failed e-mails', () => {
    const f = healthFindings(
      [
        { job_key: 'a', enabled: true, last_run_at: null, last_status: null },
        { job_key: 'b', enabled: true, last_run_at: '2026-12-24T00:00:00Z', last_status: 'failed' },
      ],
      [{ status: 'failed', total: '2' }],
      label,
    )
    expect(f.map((x) => x.message)).toEqual([
      'A is on but has not run yet.',
      'B last ended with "failed".',
      '2 e-mail(s) failed to send.',
    ])
  })
})
