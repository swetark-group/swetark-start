/**
 * Straight-line forecast (proposed design PD-15.8).
 * This is an ESTIMATE worked out from past monthly counts, never a recorded figure and never a promise.
 * It fits one straight line through the actual months (ordinary least squares) and extends it forward.
 */
export const MIN_FORECAST_MONTHS = 6

export type ForecastPoint = { monthStart: string; value: number }
export type Forecast =
  | { ok: false; reason: string }
  | { ok: true; slope: number; intercept: number; estimates: ForecastPoint[]; basedOnMonths: number }

function addMonths(isoMonthStart: string, n: number): string {
  const [y, m] = isoMonthStart.split('-').map(Number) as [number, number]
  const d = new Date(Date.UTC(y, m - 1 + n, 1))
  return d.toISOString().slice(0, 10)
}

export function straightLineForecast(history: ForecastPoint[], ahead: number): Forecast {
  if (history.length < MIN_FORECAST_MONTHS) {
    return {
      ok: false,
      reason: `Not enough history yet. An estimate needs at least ${MIN_FORECAST_MONTHS} complete months of actual figures, and there ${history.length === 1 ? 'is' : 'are'} ${history.length}.`,
    }
  }
  const n = history.length
  const xs = history.map((_, i) => i)
  const ys = history.map((h) => h.value)
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = ys.reduce((a, b) => a + b, 0) / n
  let sxx = 0
  let sxy = 0
  for (let i = 0; i < n; i++) {
    sxx += (xs[i]! - mx) ** 2
    sxy += (xs[i]! - mx) * (ys[i]! - my)
  }
  const slope = sxy / sxx
  const intercept = my - slope * mx
  const last = history[n - 1]!.monthStart
  const estimates: ForecastPoint[] = []
  for (let k = 1; k <= ahead; k++) {
    // counts cannot be negative, so a falling line stops at zero
    estimates.push({
      monthStart: addMonths(last, k),
      value: Math.max(0, Math.round(intercept + slope * (n - 1 + k))),
    })
  }
  return { ok: true, slope, intercept, estimates, basedOnMonths: n }
}

export function describeTrend(slope: number): string {
  const s = Math.round(slope * 10) / 10
  if (s === 0) return 'The line is flat: about the same each month.'
  return `The line ${s > 0 ? 'rises' : 'falls'} by about ${Math.abs(s)} a month.`
}

export function monthLabel(isoMonthStart: string): string {
  return new Date(`${isoMonthStart}T00:00:00Z`).toLocaleDateString('en-GB', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
