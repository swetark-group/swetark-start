import { useQuery } from '@tanstack/react-query'
import { useAccess } from '@/features/access/AccessProvider'
import { listTaxRates } from '@/services/commercial'
import { feeTotalPaise, rupeesToPaise } from '@/upi-payment/money'

/** The organisation a course fee is saved under: the first one where the person may manage fees. */
export function useFeeOrganisation(): string | null {
  const { context } = useAccess()
  return (
    context?.memberships.find((m) => m.permissions.includes('commercial.manage'))?.organisation.id ?? null
  )
}

export type TaxRateOption = { id: string; name: string; percent: number }

/** The saved tax rates a fee of this organisation may use: its own and the shared ones. */
export function useFeeTaxRates(org: string | null) {
  const q = useQuery({ queryKey: ['commercial', 'tax'], queryFn: listTaxRates, enabled: org !== null })
  const rates: TaxRateOption[] = (q.data ?? [])
    .filter((t) => t.organisation_id === null || t.organisation_id === org)
    .map((t) => ({ id: t.id, name: t.name, percent: Number(t.percent) }))
  return { rates, isPending: q.isPending }
}

/**
 * Checks the fee (without tax) typed in rupees, against the TOTAL it makes with the tax rate. A blank value means
 * "no change". The same rules the database applies, so the person sees the problem before saving: a total of 0 is
 * free, anything else must be at least 1 rupee (UPI cannot pay less) and at most 10,00,000.
 */
export function feeProblem(value: string, percent = 0): string | null {
  if (value.trim() === '') return null
  if (!Number.isFinite(Number(value.replace(/,/g, ''))) || Number(value.replace(/,/g, '')) < 0)
    return 'Enter the fee in rupees (0 for free).'
  if (rupeesToPaise(value) === null) return 'Enter the fee in rupees with at most two decimals (0 for free).'
  const total = feeTotalPaise(value, percent)
  if (total === null) return 'Enter the fee in rupees (0 for free).'
  if (total > 0 && total < 100) return 'The total (fee plus tax) must be 0 (free) or at least ₹1.'
  if (total > 100_000_000) return 'A total above ₹10,00,000 cannot be paid by UPI.'
  return null
}

/**
 * Which tax choice to show for a saved fee: its own rate when that rate is still saved; otherwise a saved rate of the
 * same percent; otherwise none ('').
 */
export function initialTaxChoice(
  fee: { tax_rate_id: string | null; tax_percent: number } | undefined,
  rates: TaxRateOption[],
): string {
  if (!fee || fee.tax_percent === 0) return ''
  if (fee.tax_rate_id && rates.some((r) => r.id === fee.tax_rate_id)) return fee.tax_rate_id
  return rates.find((r) => r.percent === fee.tax_percent)?.id ?? ''
}

/** The percent of the chosen rate ('' = no tax = 0). */
export function choicePercent(choice: string, rates: TaxRateOption[]): number {
  return rates.find((r) => r.id === choice)?.percent ?? 0
}
