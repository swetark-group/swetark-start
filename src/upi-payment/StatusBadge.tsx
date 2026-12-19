// UPI-TRIAL. Order status as a badge.
import { Badge } from '@/components/ui/badge'
import type { UpiOrderStatus } from './types'

const LABEL: Record<
  UpiOrderStatus,
  { text: string; variant: 'info' | 'warning' | 'success' | 'destructive' | 'muted' }
> = {
  awaiting_payment: { text: 'Awaiting payment', variant: 'warning' },
  pending_review: { text: 'Under review', variant: 'info' },
  paid: { text: 'Approved', variant: 'success' },
  rejected: { text: 'Rejected', variant: 'destructive' },
  expired: { text: 'Expired', variant: 'muted' },
}

export function UpiStatusBadge({ status }: { status: UpiOrderStatus }) {
  const l = LABEL[status]
  return <Badge variant={l.variant}>{l.text}</Badge>
}
