/** Shows a formula result the way a person reads it. A missing result means the formula could not be worked out (division by zero). */
export function formatFormulaResult(result: number | null, asPercent: boolean): string {
  if (result === null) return 'Not defined (divides by zero)'
  const text = Number.isInteger(result) ? String(result) : result.toFixed(2)
  return asPercent ? `${text}%` : text
}

/** The first day of the current year and today, as the default period for formula values. */
export function defaultFormulaPeriod(now: Date = new Date()): { start: string; end: string } {
  const pad = (n: number) => String(n).padStart(2, '0')
  const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  return { start: `${now.getFullYear()}-01-01`, end: iso(now) }
}
