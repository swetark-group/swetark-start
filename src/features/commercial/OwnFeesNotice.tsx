import { Card, CardContent } from '@/components/ui/card'
import { useAccess } from '@/features/access/AccessProvider'
import { FeesNotPaidBadge } from './FeesNotPaidBadge'
import { useFeesNotPaid } from './use-fees-not-paid'

/** Tells a person about their own unpaid fees. Shows nothing when there are none. */
export function OwnFeesNotice() {
  const { context } = useAccess()
  const me = context?.profile?.id
  const fees = useFeesNotPaid()
  const owed = me ? fees.data?.get(me) : undefined
  if (!owed) return null
  const amount = owed.amounts.map((a) => `${a.currency} ${a.amount.toLocaleString('en-IN')}`).join(', ')
  return (
    <Card className="mb-4 border-destructive/40">
      <CardContent className="flex flex-wrap items-center gap-x-3 gap-y-1 py-4 text-sm" role="status">
        <FeesNotPaidBadge userId={me} />
        <span>
          {amount ? `Balance due ${amount}. ` : ''}Please pay the invoice sent to you and tell the programme
          office.
        </span>
      </CardContent>
    </Card>
  )
}
