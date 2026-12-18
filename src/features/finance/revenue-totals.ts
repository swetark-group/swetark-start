/** Totals per currency for the revenue report. Amounts are added in whole minor units so decimals never drift; currencies are never mixed or converted. */
export type RevenueRow = {
  currency: string
  basis: number
  recognised_before: number
  recognised_in_period: number
  deferred_at_end: number
}
export type CurrencyTotal = {
  currency: string
  basis: number
  before: number
  inPeriod: number
  deferred: number
}

const cents = (n: number) => Math.round(n * 100)

export function totalsByCurrency(rows: RevenueRow[]): CurrencyTotal[] {
  const m = new Map<string, { basis: number; before: number; inPeriod: number; deferred: number }>()
  for (const r of rows) {
    const t = m.get(r.currency) ?? { basis: 0, before: 0, inPeriod: 0, deferred: 0 }
    t.basis += cents(Number(r.basis))
    t.before += cents(Number(r.recognised_before))
    t.inPeriod += cents(Number(r.recognised_in_period))
    t.deferred += cents(Number(r.deferred_at_end))
    m.set(r.currency, t)
  }
  return [...m.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, t]) => ({
      currency,
      basis: t.basis / 100,
      before: t.before / 100,
      inPeriod: t.inPeriod / 100,
      deferred: t.deferred / 100,
    }))
}

export function defaultRevenuePeriod(today = new Date()): { start: string; end: string } {
  const y = today.getFullYear()
  const m = today.getMonth()
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return { start: iso(new Date(y, m, 1)), end: iso(new Date(y, m + 1, 0)) }
}

export const PERIOD_LABEL: Record<number, string> = {
  1: 'Monthly',
  3: 'Quarterly',
  6: 'Half-yearly',
  12: 'Yearly',
}
