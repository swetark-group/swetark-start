export const SKILL_LEVELS = [
  { value: 1, label: '1 · Foundation' },
  { value: 2, label: '2 · Developing' },
  { value: 3, label: '3 · Proficient' },
  { value: 4, label: '4 · Advanced' },
  { value: 5, label: '5 · Expert' },
] as const

export const levelLabel = (n: number | null | undefined) =>
  SKILL_LEVELS.find((l) => l.value === n)?.label ?? 'Level not set'

export type GapStatus = 'missing' | 'below' | 'met_self_declared' | 'met_verified'

export const GAP_LABEL: Record<GapStatus, string> = {
  missing: 'Missing',
  below: 'Below required level',
  met_self_declared: 'Met (self-declared)',
  met_verified: 'Met (verified)',
}
export const GAP_TONE: Record<GapStatus, 'destructive' | 'warning' | 'info' | 'success'> = {
  missing: 'destructive',
  below: 'warning',
  met_self_declared: 'info',
  met_verified: 'success',
}

export interface GapRow {
  weight: number
  gap_status: string
}

/** Weighted share of requirements that are met and verified, and met at all (0–100). */
export function readiness(rows: GapRow[]): { verified: number; claimed: number } {
  const total = rows.reduce((n, r) => n + r.weight, 0)
  if (total === 0) return { verified: 0, claimed: 0 }
  const sum = (f: (r: GapRow) => boolean) => rows.filter(f).reduce((n, r) => n + r.weight, 0)
  const pct = (n: number) => Math.round((n / total) * 100)
  return {
    verified: pct(sum((r) => r.gap_status === 'met_verified')),
    claimed: pct(sum((r) => r.gap_status === 'met_verified' || r.gap_status === 'met_self_declared')),
  }
}
