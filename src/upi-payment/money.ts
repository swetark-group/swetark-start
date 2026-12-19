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
 * GST split of a GST-INCLUSIVE total, in paise: taxable = round(total x 100/118) (half up), gst = total - taxable.
 * Same state: CGST and SGST (an odd paisa goes to SGST). Another state: IGST. Mirrors the database function.
 */
export function splitGst(totalPaise: number, sameState: boolean) {
  const taxable = Math.floor((200 * totalPaise + 118) / 236)
  const gst = totalPaise - taxable
  return sameState
    ? { taxable, cgst: Math.floor(gst / 2), sgst: gst - Math.floor(gst / 2), igst: 0 }
    : { taxable, cgst: 0, sgst: 0, igst: gst }
}
