import { Badge } from '@/components/ui/badge'
import type { ImplementationStatus } from '@/modules/registry'

const variantFor: Record<string, 'success' | 'warning' | 'info' | 'muted' | 'destructive' | 'secondary'> = {
  Deployed: 'success',
  'Approved for Production': 'success',
  Tested: 'success',
  Developed: 'info',
  'Development in Progress': 'info',
  'Testing in Progress': 'info',
  'Testing Pending': 'info',
  'User Acceptance Pending': 'info',
  Approved: 'secondary',
  'Architecture Designed': 'secondary',
  'Development Pending': 'muted',
  'Requirement Identified': 'muted',
  'Awaiting Approval': 'warning',
  Blocked: 'destructive',
  Deferred: 'muted',
}

export function ImplementationStatusBadge({ status }: { status: ImplementationStatus }) {
  return <Badge variant={variantFor[status] ?? 'muted'}>{status}</Badge>
}

const generic: Record<string, 'success' | 'warning' | 'info' | 'muted' | 'destructive'> = {
  active: 'success',
  verified: 'success',
  submitted: 'info',
  under_review: 'info',
  pending: 'warning',
  suspended: 'warning',
  inactive: 'muted',
  ended: 'muted',
  archived: 'muted',
  withdrawn: 'muted',
  superseded: 'muted',
  revoked: 'muted',
  deactivated: 'destructive',
  rejected: 'destructive',
}

export function RecordStatusBadge({ status }: { status: string }) {
  return <Badge variant={generic[status] ?? 'muted'}>{status.replace(/_/g, ' ')}</Badge>
}
