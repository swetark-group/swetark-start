// UPI-TRIAL. The payment link and the UTR rule.
import { paiseToPlain } from './money'

/** upi://pay?pa=<UPI id>&pn=<name>&am=<amount>&cu=INR&tn=<order id> */
export function buildUpiLink(i: { pa: string; pn: string; amountPaise: number; orderRef: string }): string {
  return (
    `upi://pay?pa=${encodeURIComponent(i.pa)}&pn=${encodeURIComponent(i.pn)}` +
    `&am=${paiseToPlain(i.amountPaise)}&cu=INR&tn=${encodeURIComponent(i.orderRef)}`
  )
}

/** A UTR is exactly 12 digits. (The server checks again; this only saves a round trip.) */
export function isValidUtr(value: string): boolean {
  return /^[0-9]{12}$/.test(value.trim())
}
