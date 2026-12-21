import { useAccess } from '@/features/access/AccessProvider'

/** The organisation a course fee is saved under: the first one where the person may manage fees. */
export function useFeeOrganisation(): string | null {
  const { context } = useAccess()
  return (
    context?.memberships.find((m) => m.permissions.includes('commercial.manage'))?.organisation.id ?? null
  )
}

/**
 * Checks the fee typed in rupees. A blank value means "no change". The same rules the database applies, so the
 * person sees the problem before saving: 0 is free, anything else must be at least 1 rupee (UPI cannot pay less)
 * and at most 10,00,000.
 */
export function feeProblem(value: string): string | null {
  if (value.trim() === '') return null
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0) return 'Enter the fee in rupees (0 for free).'
  if (n > 0 && n < 1) return 'A fee must be 0 (free) or at least ₹1.'
  if (n > 1_000_000) return 'A fee above ₹10,00,000 cannot be paid by UPI.'
  return null
}
