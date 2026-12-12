import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccess } from '@/features/access/AccessProvider'
import {
  ENTRY_FIELDS,
  FIELD_LABEL,
  LEVEL_LABEL,
  formatDateRange,
  type VerificationLevel,
} from '@/features/passport/labels'
import { VerificationBadges } from '@/features/passport/VerificationBadges'
import { toUserMessage } from '@/lib/utils'
import { lookupPeople } from '@/services/admin'
import { listRecords, listTypes } from '@/services/masterData'
import {
  listCurrentVerifications,
  listReviewEntries,
  listReviewSkills,
  recordVerification,
} from '@/services/passport'
import { ReasonDialog } from '@/pages/admin/ReasonDialog'

interface Target {
  entryId?: string
  skillRowId?: string
  field: string
  label: string
}

export function PassportReviewPage() {
  const { context } = useAccess()
  const me = context!.profile!.id
  const qc = useQueryClient()
  const [target, setTarget] = useState<
    (Target & { level: VerificationLevel; outcome: 'verified' | 'rejected' }) | null
  >(null)

  const entries = useQuery({ queryKey: ['passport-review', 'entries'], queryFn: listReviewEntries })
  const skills = useQuery({ queryKey: ['passport-review', 'skills'], queryFn: listReviewSkills })
  const owners = useMemo(
    () => [
      ...new Set([
        ...(entries.data ?? []).map((e) => e.owner_id),
        ...(skills.data ?? []).map((s) => s.owner_id!),
      ]),
    ],
    [entries.data, skills.data],
  )
  const verifications = useQuery({
    queryKey: ['passport-review', 'verifications', owners.join(',')],
    queryFn: () => listCurrentVerifications(owners),
    enabled: !!entries.data && !!skills.data,
  })
  const people = useQuery({
    queryKey: ['passport-review', 'people', owners.join(',')],
    queryFn: () => lookupPeople(owners),
    enabled: owners.length > 0,
  })
  const skillTypes = useQuery({ queryKey: ['master-data', 'types'], queryFn: listTypes })
  const skillType = skillTypes.data?.find((t) => t.code === 'skill')
  const skillRecords = useQuery({
    queryKey: ['master-data', 'records', skillType?.id],
    queryFn: () => listRecords(skillType!.id),
    enabled: !!skillType,
  })
  const skillName = new Map((skillRecords.data ?? []).map((r) => [r.id, r.name]))

  const can = (code: string) =>
    !!context?.platform_permissions.includes(code) ||
    context!.memberships.some((m) => m.permissions.includes(code))
  const levels: { level: VerificationLevel; permission: string }[] = [
    { level: 'document_verified', permission: 'passport.verify.document' },
    { level: 'institution_verified', permission: 'passport.verify.institution' },
    { level: 'swetark_verified', permission: 'passport.verify.swetark' },
  ]
  const myLevels = levels.filter((l) => can(l.permission))

  const run = async (reason: string) => {
    if (!target) return
    await recordVerification({
      entryId: target.entryId,
      skillRowId: target.skillRowId,
      field: target.field,
      level: target.level,
      outcome: target.outcome,
      note: reason,
    })
    toast.success(target.outcome === 'verified' ? 'Verification recorded' : 'Rejection recorded')
    await qc.invalidateQueries({ queryKey: ['passport-review'] })
  }

  function Actions({ t }: { t: Target }) {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-muted-foreground">{t.label}:</span>
        {myLevels.map((l) => (
          <span key={l.level} className="inline-flex gap-1">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setTarget({ ...t, level: l.level, outcome: 'verified' })}
            >
              {LEVEL_LABEL[l.level]}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Reject ${t.label} (${LEVEL_LABEL[l.level]})`}
              onClick={() => setTarget({ ...t, level: l.level, outcome: 'rejected' })}
            >
              Reject
            </Button>
          </span>
        ))}
      </div>
    )
  }

  const loading = entries.isPending || skills.isPending
  const verifs = verifications.data ?? []
  const byOwner = (id: string) => people.data?.get(id)

  return (
    <>
      <PageHeader
        title="Passport review"
        description="Verify participants' passport fields. Each decision is recorded against a level (document, institution or Swetark) and kept in the history. You can never verify your own passport."
      />
      <Alert className="mb-4">
        <AlertDescription>
          Employer verification is not available until the Employer module is built. Document verification
          needs the linked document to be verified first (Documents).
        </AlertDescription>
      </Alert>
      {entries.isError || skills.isError ? (
        <ErrorState
          error={entries.error ?? skills.error}
          onRetry={() => {
            void entries.refetch()
            void skills.refetch()
          }}
        />
      ) : loading ? (
        <Skeleton className="h-40 w-full" />
      ) : entries.data!.length === 0 && skills.data!.length === 0 ? (
        <EmptyState
          title="Nothing to review"
          description="No participant in your organisations has added passport items yet."
        />
      ) : (
        <div className="grid gap-4">
          {entries.data!.map((e) => {
            const own = e.owner_id === me
            const v = verifs.filter((x) => x.entry_id === e.id)
            return (
              <Card key={e.id}>
                <CardHeader>
                  <CardTitle className="text-base">
                    {e.title} <Badge variant="muted">{e.kind}</Badge>
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {byOwner(e.owner_id)?.full_name ?? '…'} ({byOwner(e.owner_id)?.stdp_id}) ·{' '}
                    {[e.issuer_name, formatDateRange(e.start_date, e.end_date)].filter(Boolean).join(' · ')}
                  </p>
                </CardHeader>
                <CardContent className="grid gap-3">
                  <VerificationBadges verifications={v} />
                  {own ? (
                    <p className="text-sm text-muted-foreground">
                      This is your own passport; someone else must verify it.
                    </p>
                  ) : (
                    ENTRY_FIELDS.map((f) => (
                      <Actions key={f} t={{ entryId: e.id, field: f, label: FIELD_LABEL[f]! }} />
                    ))
                  )}
                </CardContent>
              </Card>
            )
          })}
          {skills.data!.map((s) => {
            const own = s.owner_id === me
            return (
              <Card key={s.id}>
                <CardHeader>
                  <CardTitle className="text-base">
                    {skillName.get(s.skill_id!) ?? 'Skill'} <Badge variant="muted">skill</Badge>
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {byOwner(s.owner_id!)?.full_name ?? '…'} ({byOwner(s.owner_id!)?.stdp_id})
                  </p>
                </CardHeader>
                <CardContent className="grid gap-3">
                  <VerificationBadges
                    fields={['claim']}
                    verifications={verifs.filter((x) => x.skill_row_id === s.id)}
                  />
                  {own ? (
                    <p className="text-sm text-muted-foreground">
                      This is your own passport; someone else must verify it.
                    </p>
                  ) : (
                    <Actions t={{ skillRowId: s.id!, field: 'claim', label: 'Skill claim' }} />
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
      {target && (
        <ReasonDialog
          open
          onOpenChange={(o) => !o && setTarget(null)}
          title={`${target.outcome === 'verified' ? 'Verify' : 'Reject'}: ${target.label}`}
          description={`${LEVEL_LABEL[target.level]} decision. Your note is stored with the decision${target.outcome === 'rejected' ? ' and shown to the participant' : ''}.`}
          confirmLabel={target.outcome === 'verified' ? 'Record verification' : 'Record rejection'}
          destructive={target.outcome === 'rejected'}
          onConfirm={async (reason) => {
            try {
              await run(reason)
            } catch (e) {
              throw new Error(toUserMessage(e))
            }
          }}
        />
      )}
    </>
  )
}
