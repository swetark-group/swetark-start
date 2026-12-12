import { Badge } from '@/components/ui/badge'
import { STATUS_LABEL, type MasterDataStatus } from './lifecycle'

const variant: Record<
  MasterDataStatus,
  'success' | 'warning' | 'info' | 'muted' | 'destructive' | 'secondary'
> = {
  proposed: 'muted',
  under_review: 'info',
  approved: 'secondary',
  active: 'success',
  inactive: 'warning',
  deprecated: 'warning',
  merged: 'muted',
  archived: 'muted',
}

export function MasterDataStatusBadge({ status }: { status: MasterDataStatus }) {
  return <Badge variant={variant[status]}>{STATUS_LABEL[status]}</Badge>
}
