import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Download, UserRound } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Tile, TileGrid } from '@/components/common/Tile'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccess } from '@/features/access/AccessProvider'
import {
  LEVEL_LABEL,
  formatDateRange,
  itemDecision,
  type VerificationLevel,
} from '@/features/passport/labels'
import { VerificationBadge } from '@/features/passport/VerificationBadges'
import { toUserMessage } from '@/lib/utils'
import { lookupPeople } from '@/services/admin'
import { getDownloadUrl, listDocumentsByIds } from '@/services/documents'
import { listRecords, listTypes } from '@/services/masterData'
import {
  listCurrentVerifications,
  listReviewEntries,
  listReviewSkills,
  recordVerification,
} from '@/services/passport'
import { ReasonDialog } from '@/pages/admin/ReasonDialog'

const LEVELS: { level: VerificationLevel; permission: string }[] = [
  { level: 'document_verified', permission: 'passport.verify.document' },
  { level: 'institution_verified', permission: 'passport.verify.institution' },
  { level: 'swetark_verified', permission: 'passport.verify.swetark' },
]

interface Target {
  entryId?: string
  skillRowId?: string
  title: string
  level: VerificationLevel
  outcome: 'verified' | 'rejected'
}

/**
 * Passport review, one participant at a time (Project Authority, 26 Dec 2026): choose a person, then verify or reject
 * each item with one decision, saying by whom it was verified.
 */
export function PassportReviewPage() {
  const { context } = useAccess()
  const me = context!.profile!.id
  const qc = useQueryClient()
  const [params] = useSearchParams()
  const chosen = params.get('participant')
  const [target, setTarget] = useState<Target | null>(null)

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

  const myEntries = (entries.data ?? []).filter((e) => e.owner_id === chosen)
  const mySkills = (skills.data ?? []).filter((s) => s.owner_id === chosen)
  const documentIds = myEntries.map((e) => e.document_id).filter((id): id is string => !!id)
  const documents = useQuery({
    queryKey: ['passport-review', 'documents', documentIds.join(',')],
    queryFn: () => listDocumentsByIds(documentIds),
    enabled: documentIds.length > 0,
  })
  const docOf = new Map((documents.data ?? []).map((d) => [d.id, d]))

  const can = (code: string) =>
    !!context?.platform_permissions.includes(code) ||
    context!.memberships.some((m) => m.permissions.includes(code))
  const myLevels = LEVELS.filter((l) => can(l.permission))
  const verifs = verifications.data ?? []
  const person = (id: string) => people.data?.get(id)

  const open = async (bucket: string, path: string) => {
    try {
      window.location.assign(await getDownloadUrl(bucket, path))
    } catch (e) {
      toast.error(toUserMessage(e))
    }
  }

  const run = async (reason: string) => {
    if (!target) return
    await recordVerification({
      entryId: target.entryId,
      skillRowId: target.skillRowId,
      field: 'claim',
      level: target.level,
      outcome: target.outcome,
      note: reason,
    })
    toast.success(target.outcome === 'verified' ? 'Verification recorded' : 'Rejection recorded')
    await qc.invalidateQueries({ queryKey: ['passport-review'] })
  }

  const loading = entries.isPending || skills.isPending
  const waiting = (id: string) =>
    (entries.data ?? []).filter((e) => e.owner_id === id && !verifs.some((v) => v.entry_id === e.id)).length +
    (skills.data ?? []).filter((s) => s.owner_id === id && !verifs.some((v) => v.skill_row_id === s.id))
      .length

  return (
    <>
      <PageHeader
        title={chosen ? (person(chosen)?.full_name ?? 'Passport') : 'Passport review'}
        description={
          chosen
            ? [person(chosen)?.stdp_id, 'Verify or reject each item. You can never verify your own passport.']
                .filter(Boolean)
                .join(' · ')
            : 'Open a participant to verify their passport.'
        }
        actions={
          chosen ? (
            <Button variant="outline" asChild>
              <Link to="/passport-review">
                <ArrowLeft aria-hidden /> All participants
              </Link>
            </Button>
          ) : undefined
        }
      />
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
      ) : !chosen ? (
        owners.length === 0 ? (
          <EmptyState
            title="Nothing to review"
            description="No participant in your organisations has added passport items yet."
          />
        ) : (
          <TileGrid>
            {[...owners]
              .sort((a, b) => waiting(b) - waiting(a))
              .map((id) => {
                const items =
                  (entries.data ?? []).filter((e) => e.owner_id === id).length +
                  (skills.data ?? []).filter((s) => s.owner_id === id).length
                return (
                  <Link
                    key={id}
                    to={`/passport-review?participant=${id}`}
                    className="grid rounded-xl focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                  >
                    <Tile
                      seed={id}
                      icon={UserRound}
                      label={person(id)?.stdp_id}
                      title={person(id)?.full_name ?? 'Participant'}
                      badge={
                        <Badge variant="outline" className="bg-white/90 text-foreground">
                          {waiting(id) ? `${waiting(id)} waiting` : 'All decided'}
                        </Badge>
                      }
                    >
                      <p>
                        {items} item{items === 1 ? '' : 's'}
                      </p>
                    </Tile>
                  </Link>
                )
              })}
          </TileGrid>
        )
      ) : myEntries.length + mySkills.length === 0 ? (
        <EmptyState title="Nothing to review" description="This passport has no current items." />
      ) : (
        <div className="grid gap-4">
          {myEntries.map((e) => {
            const v = verifs.filter((x) => x.entry_id === e.id)
            const doc = e.document_id ? docOf.get(e.document_id) : undefined
            return (
              <Card key={e.id}>
                <CardHeader>
                  <CardTitle className="text-base">
                    {e.title} <Badge variant="muted">{e.kind}</Badge>
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {[e.issuer_name, e.detail, e.location, formatDateRange(e.start_date, e.end_date)]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  {e.description && <p className="text-sm">{e.description}</p>}
                </CardHeader>
                <CardContent className="grid gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <VerificationBadge verifications={v} />
                    {doc && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void open(doc.bucket_id, doc.object_path)}
                      >
                        <Download aria-hidden /> {doc.original_filename}
                      </Button>
                    )}
                    {!doc && (
                      <span className="text-sm text-muted-foreground">
                        {e.document_id ? 'Document attached (you cannot open it)' : 'No document attached'}
                      </span>
                    )}
                  </div>
                  <Decide
                    own={e.owner_id === me}
                    title={e.title}
                    decided={itemDecision(v as never[]) as { level: VerificationLevel } | undefined}
                    levels={myLevels
                      .map((l) => l.level)
                      .filter((l) => l !== 'document_verified' || doc?.verification_status === 'verified')}
                    onDecide={(level, outcome) =>
                      setTarget({ entryId: e.id, title: e.title, level, outcome })
                    }
                  />
                </CardContent>
              </Card>
            )
          })}
          {mySkills.map((s) => {
            const v = verifs.filter((x) => x.skill_row_id === s.id)
            const name = skillName.get(s.skill_id!) ?? 'Skill'
            return (
              <Card key={s.id}>
                <CardHeader>
                  <CardTitle className="text-base">
                    {name} <Badge variant="muted">skill</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3">
                  <div>
                    <VerificationBadge verifications={v} />
                  </div>
                  <Decide
                    own={s.owner_id === me}
                    title={name}
                    decided={itemDecision(v as never[]) as { level: VerificationLevel } | undefined}
                    levels={myLevels.map((l) => l.level).filter((l) => l !== 'document_verified')}
                    onDecide={(level, outcome) =>
                      setTarget({ skillRowId: s.id!, title: name, level, outcome })
                    }
                  />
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
          title={`${target.outcome === 'verified' ? 'Verify' : 'Reject'}: ${target.title}`}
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

/** One "Verified by" choice, then Verify or Reject. */
function Decide({
  own,
  title,
  decided,
  levels,
  onDecide,
}: {
  own: boolean
  title: string
  decided: { level: VerificationLevel } | undefined
  levels: VerificationLevel[]
  onDecide: (level: VerificationLevel, outcome: 'verified' | 'rejected') => void
}) {
  const [picked, setPicked] = useState<VerificationLevel | ''>('')
  const level = picked || (decided && levels.includes(decided.level) ? decided.level : levels[0])
  if (own)
    return (
      <p className="text-sm text-muted-foreground">This is your own passport; someone else must verify it.</p>
    )
  if (!level) return <p className="text-sm text-muted-foreground">Your role can view but not verify.</p>
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 text-sm">
        Verified by
        <NativeSelect
          aria-label={`Verified by, for ${title}`}
          className="w-56"
          value={level}
          onChange={(e) => setPicked(e.target.value as VerificationLevel)}
        >
          {levels.map((l) => (
            <option key={l} value={l}>
              {LEVEL_LABEL[l]}
            </option>
          ))}
        </NativeSelect>
      </label>
      <Button size="sm" onClick={() => onDecide(level, 'verified')}>
        Verify
      </Button>
      <Button size="sm" variant="outline" onClick={() => onDecide(level, 'rejected')}>
        Reject
      </Button>
    </div>
  )
}
