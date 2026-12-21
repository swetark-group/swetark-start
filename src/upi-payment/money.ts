// UPI-TRIAL. Money is whole paise (integers). Nothing here uses floating point for amounts.

/** 118000 -> "1180.00" (the plain format UPI expects in the am= parameter). */
export function paiseToPlain(paise: number): string {
  const p = Math.trunc(paise)
  return `${Math.floor(p / 100)}.${String(p % 100).padStart(2, '0')}`
}

/** 118000 -> "₹1,180.00" */
export function formatRupees(paise: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(paise / 100)
}

/** "1180", "1180.5", "1,180.50" -> paise, or null if it is not a plain amount with at most two decimals. */
export function rupeesToPaise(input: string): number | null {
  const t = input.replace(/,/g, '').trim()
  const m = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(t)
  if (!m) return null
  return Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || '0')
}

/**
 * GST split of a tax-INCLUSIVE total, in paise, at a rate in percent (18 when not given): taxable = round(total x 100 / (100 + rate))
 * (half up), gst = total - taxable. Same state: CGST and SGST (an odd paisa goes to SGST). Another state: IGST.
 * A rate of 0 means no GST. Mirrors the database function.
 */
export function splitGst(totalPaise: number, sameState: boolean, percent = 18) {
  // rate in hundredths of a percent keeps this in whole numbers: taxable = floor(total x 10000 / H + 1/2), H = 10000 + rate x 100
  const h = 10000 + Math.round(percent * 100)
  const taxable = Math.floor((20000 * totalPaise + h) / (2 * h))
  const gst = totalPaise - taxable
  return sameState
    ? { taxable, cgst: Math.floor(gst / 2), sgst: gst - Math.floor(gst / 2), igst: 0 }
    : { taxable, cgst: 0, sgst: 0, igst: gst }
}

/** A rate such as 18 or 2.5 for headings and labels ("18", "2.5"). */
export function percentLabel(percent: number): string {
  return String(Number(percent.toFixed(2)))
}

/**
 * The total a student pays: the fee (without tax) plus tax at the chosen rate, to the paisa, rounded half up.
 * Works in whole paise so that it matches the database (round(amount x (100 + rate) / 100, 2)). Returns null when the
 * fee is not a valid amount.
 */
export function feeTotalPaise(feeRupees: string, percent: number): number | null {
  const feePaise = feeRupees.trim() === '' ? 0 : rupeesToPaise(feeRupees)
  if (feePaise === null) return null
  // rate in hundredths of a percent keeps the arithmetic in whole numbers
  const hundredths = Math.round(percent * 100)
  return Math.floor((feePaise * (10000 + hundredths) + 5000) / 10000)
}
