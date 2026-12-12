import { Badge } from '@/components/ui/badge'
import { ENTRY_FIELDS, FIELD_LABEL, fieldBadge, type VerificationLike } from './labels'
import type { CurrentVerification } from '@/services/passport'

/** Field-wise verification status (decision 6.7). Fields with no decision are self-declared. */
export function VerificationBadges({
  verifications,
  fields = ENTRY_FIELDS,
}: {
  verifications: CurrentVerification[]
  fields?: readonly string[]
}) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Verification status by field">
      {fields.map((f) => {
        const b = fieldBadge(verifications.find((v) => v.field_name === f) as VerificationLike | undefined)
        return (
          <li key={f}>
            <Badge variant={b.tone}>
              {FIELD_LABEL[f]}: {b.text}
            </Badge>
          </li>
        )
      })}
    </ul>
  )
}
