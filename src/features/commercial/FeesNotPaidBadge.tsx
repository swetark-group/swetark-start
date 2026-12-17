import { Badge } from '@/components/ui/badge'
import { useFeesNotPaid } from './use-fees-not-paid'

/** Shows "Fees not paid" beside a person's name when they have an unpaid issued invoice; nothing otherwise. */
export function FeesNotPaidBadge({
  userId,
  className,
}: {
  userId: string | null | undefined
  className?: string
}) {
  const fees = useFeesNotPaid()
  const owed = userId ? fees.data?.get(userId) : undefined
  if (!owed) return null
  const amount = owed.amounts.map((a) => `${a.currency} ${a.amount.toLocaleString('en-IN')}`).join(', ')
  const detail = [
    amount && `Balance due ${amount}`,
    owed.oldestDueOn && `earliest due ${owed.oldestDueOn}`,
    owed.unissued > 0 && `${owed.unissued} invoice${owed.unissued === 1 ? '' : 's'} not yet issued`,
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <Badge variant="destructive" className={className} title={detail || undefined}>
      Fees not paid
    </Badge>
  )
}
