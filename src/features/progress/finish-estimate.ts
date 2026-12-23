/**
 * Finish-date estimate for a course (proposed design PD-10.6).
 * This is an ESTIMATE worked out from the learner's own recorded progress snapshots. It is never stored, never a recorded
 * figure and never a promise. It fits a straight line (ordinary least squares) through percent against days and extends
 * it to 100%.
 */
export const MIN_ESTIMATE_POINTS = 3
export const MIN_ESTIMATE_DAYS = 14
const MAX_DAYS_AHEAD = 730

export type ProgressPoint = { takenOn: string; percent: number }
export type FinishEstimate =
  | { ok: false; reason: string }
  | { ok: true; done: true }
  | { ok: true; done: false; finishOn: string | null; percentPerWeek: number; basedOnPoints: number }

const DAY = 86_400_000

function dayNumber(iso: string): number {
  return Math.floor(new Date(`${iso}T00:00:00Z`).getTime() / DAY)
}

export function estimateFinish(points: ProgressPoint[]): FinishEstimate {
  const sorted = [...points].sort((a, b) => a.takenOn.localeCompare(b.takenOn))
  const last = sorted[sorted.length - 1]
  if (last && last.percent >= 100) return { ok: true, done: true }
  if (sorted.length < MIN_ESTIMATE_POINTS) {
    return {
      ok: false,
      reason: `Not enough recorded progress yet. An estimate needs at least ${MIN_ESTIMATE_POINTS} recorded points, and there ${sorted.length === 1 ? 'is' : 'are'} ${sorted.length}.`,
    }
  }
  const xs = sorted.map((p) => dayNumber(p.takenOn))
  const span = xs[xs.length - 1]! - xs[0]!
  if (span < MIN_ESTIMATE_DAYS) {
    return {
      ok: false,
      reason: `Not enough time yet. The recorded points must cover at least ${MIN_ESTIMATE_DAYS} days; they cover ${span}.`,
    }
  }
  const n = sorted.length
  const ys = sorted.map((p) => p.percent)
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = ys.reduce((a, b) => a + b, 0) / n
  let sxx = 0
  let sxy = 0
  for (let i = 0; i < n; i++) {
    sxx += (xs[i]! - mx) ** 2
    sxy += (xs[i]! - mx) * (ys[i]! - my)
  }
  const slope = sxy / sxx // percent per day
  if (!(slope > 0)) {
    return {
      ok: false,
      reason: 'No progress has been recorded across these points, so no finish date can be estimated.',
    }
  }
  const daysLeft = Math.ceil((100 - last!.percent) / slope)
  const percentPerWeek = Math.round(slope * 7 * 10) / 10
  if (daysLeft > MAX_DAYS_AHEAD) {
    return { ok: true, done: false, finishOn: null, percentPerWeek, basedOnPoints: n }
  }
  const finish = new Date((dayNumber(last!.takenOn) + daysLeft) * DAY)
  return {
    ok: true,
    done: false,
    finishOn: finish.toISOString().slice(0, 10),
    percentPerWeek,
    basedOnPoints: n,
  }
}

export function describeEstimate(e: FinishEstimate): string {
  if (!e.ok) return e.reason
  if (e.done) return 'Completed.'
  const pace = `At the recorded pace of about ${e.percentPerWeek}% a week, `
  if (e.finishOn === null) return `${pace}finishing is more than two years away.`
  const when = new Date(`${e.finishOn}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
  return `${pace}the estimated finish is about ${when}. This is an estimate from ${e.basedOnPoints} recorded points, not a promise.`
}
