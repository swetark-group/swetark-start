import { requireSupabase } from '@/lib/supabase'

export type FeesNotPaid = {
  invoices: number
  /** How many of those are drafts, not yet issued to the person. */
  unissued: number
  /** Empty when the viewer may know that fees are unpaid but not the amount. */
  amounts: { currency: string; amount: number }[]
  oldestDueOn: string | null
}

/** People (by id) with an issued or part-paid invoice that still has a balance. */
export async function listFeesNotPaid() {
  const { data, error } = await requireSupabase().rpc('fees_not_paid')
  if (error) throw error
  const byPerson = new Map<string, FeesNotPaid>()
  for (const r of data ?? []) {
    const entry = byPerson.get(r.participant_id) ?? {
      invoices: 0,
      unissued: 0,
      amounts: [],
      oldestDueOn: null,
    }
    entry.invoices += r.invoice_count
    entry.unissued += r.unissued_count
    if (r.outstanding !== null) entry.amounts.push({ currency: r.currency, amount: Number(r.outstanding) })
    if (r.oldest_due_on && (!entry.oldestDueOn || r.oldest_due_on < entry.oldestDueOn)) {
      entry.oldestDueOn = r.oldest_due_on
    }
    byPerson.set(r.participant_id, entry)
  }
  return byPerson
}
