/** Mirrors `public.issue_invoice` (Phase 39): total = (subtotal - discount) + tax on the discounted amount. Display only; the database fixes the real figures when an invoice is issued. */
export type InvoiceDiscount = { type: 'percent' | 'amount'; value: number } | null

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

export function computeInvoiceTotals(
  lines: { quantity: number; unit_amount: number }[],
  discount: InvoiceDiscount,
  taxPercent: number | null,
) {
  const subtotal = round2(lines.reduce((a, l) => a + l.quantity * l.unit_amount, 0))
  let discountAmount = 0
  if (discount?.type === 'percent') discountAmount = round2((subtotal * discount.value) / 100)
  else if (discount?.type === 'amount') discountAmount = discount.value
  discountAmount = Math.min(discountAmount, subtotal)
  const taxable = round2(subtotal - discountAmount)
  const tax = taxPercent == null ? 0 : round2((taxable * taxPercent) / 100)
  return { subtotal, discountAmount, taxable, tax, total: round2(taxable + tax) }
}
