import { Badge } from '@/components/ui/badge'
import { fieldBadge, itemDecision } from './labels'
import type { CurrentVerification } from '@/services/passport'

/** Whether an item is verified, and by what. An item with no decision is self-declared (decision 6.7). */
export function VerificationBadge({ verifications }: { verifications: CurrentVerification[] }) {
  const b = fieldBadge(itemDecision(verifications as never[]))
  return <Badge variant={b.tone}>{b.text}</Badge>
}
