import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Upload, FileText, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { MoreMenu } from '@/components/common/MoreMenu'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccess } from '@/features/access/AccessProvider'
import { DocumentsPanel } from '@/features/documents/DocumentsPanel'
import { AvailabilityCard } from '@/features/passport/AvailabilityCard'
import { EntryDialog } from '@/features/passport/EntryDialog'
import { ENTRY_KINDS, formatDateRange, validity, type EntryKind } from '@/features/passport/labels'
import { PreferencesCard } from '@/features/passport/PreferencesCard'
import { StartCertificates } from '@/features/passport/StartCertificates'
import { fieldOfSkill, groupSkills, searchSkills } from '@/features/passport/skills'
import { VerificationBadges } from '@/features/passport/VerificationBadges'
import { SKILL_LEVELS } from '@/features/competency/levels'
import { setSkillLevel } from '@/services/competency'
import { toUserMessage } from '@/lib/utils'
import { getDownloadUrl, listMyDocuments } from '@/services/documents'
import {
  claimSkill,
  listApprovedRecords,
  listCurrentVerifications,
  listMyEntries,
  listMySkills,
  withdrawEntry,
  withdrawSkill,
  type PassportEntry,
} from '@/services/passport'

const showDocuments = () => document.getElementById('documents')?.scrollIntoView?.({ behavior: 'smooth' })

export function PassportPage() {
  const { context } = useAccess()
  const userId = context!.profile!.id
  const qc = useQueryClient()
  const [dialog, setDialog] = useState<{ kind: EntryKind; entry?: PassportEntry } | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [fieldId, setFieldId] = useState('')
  const [skillId, setSkillId] = useState('')
  const [skillNote, setSkillNote] = useState('')
  const [skillSearch, setSkillSearch] = useState('')

  const entries = useQuery({
    queryKey: ['passport', 'entries', userId],
    queryFn: () => listMyEntries(userId),
  })
  const skills = useQuery({ queryKey: ['passport', 'skills', userId], queryFn: () => listMySkills(userId) })
  const catalogue = useQuery({ queryKey: ['approved', 'skill'], queryFn: () => listApprovedRecords('skill') })
  const verifications = useQuery({
    queryKey: ['passport', 'verifications', userId],
    queryFn: () => listCurrentVerifications([userId]),
  })
  const documents = useQuery({ queryKey: ['my-documents', userId], queryFn: () => listMyDocuments(userId) })
  const refresh = () => qc.invalidateQueries({ queryKey: ['passport'] })
  // Links that used to open "My documents" land on the documents part of this page.
  const { hash } = useLocation()
  useEffect(() => {
    if (hash === '#documents' && !entries.isPending) showDocuments()
  }, [hash, entries.isPending])

  const withdraw = useMutation({
    mutationFn: withdrawEntry,
    onSuccess: () => {
      toast.success('Entry withdrawn (kept in your history)')
      void refresh()
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const claim = useMutation({
    mutationFn: () => claimSkill(skillId, skillNote),
    onSuccess: () => {
      toast.success('Skill added as self-declared')
      setSkillId('')
      setFieldId('')
      setSkillNote('')
      setSkillSearch('')
      void refresh()
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const level = useMutation({
    mutationFn: (v: { id: string; level: number }) => setSkillLevel(v.id, v.level),
    onSuccess: () => void refresh(),
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const dropSkill = useMutation({
    mutationFn: withdrawSkill,
    onSuccess: () => void refresh(),
    onError: (e) => toast.error(toUserMessage(e)),
  })

  const current = (entries.data ?? []).filter((e) => e.status === 'current')
  const past = (entries.data ?? []).filter((e) => e.status !== 'current')
  const skillName = new Map((catalogue.data ?? []).map((s) => [s.id, `${s.name}`]))
  const fieldName = fieldOfSkill(catalogue.data ?? [])
  const skillFields = groupSkills(catalogue.data ?? [])
  const fieldSkills = skillFields.find((f) => f.id === fieldId)?.skills ?? []
  const docOf = new Map((documents.data ?? []).map((d) => [d.id, d]))
  const downloadDoc = async (bucket: string, path: string) => {
    try {
      window.location.assign(await getDownloadUrl(bucket, path))
    } catch (e) {
      toast.error(toUserMessage(e))
    }
  }
  const claimed = new Set((skills.data ?? []).map((s) => s.skill_id))
  const verifs = verifications.data ?? []

  return (
    <>
      <PageHeader
        title="My Skill Passport"
        description="Your education, experience, qualifications, documents, skills and availability. Everything is labelled as self-declared until someone with authority verifies it, field by field. Edits create revisions; earlier versions stay on record."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button onClick={showDocuments}>
              <Upload aria-hidden /> Upload documents
            </Button>
            <Button variant="outline" asChild>
              <Link to="/participant/passport/print">Printable version</Link>
            </Button>
          </div>
        }
      />
      <div className="grid gap-6">
        <StartCertificates userId={userId} />
        <AvailabilityCard userId={userId} />

        {entries.isError ? (
          <ErrorState error={entries.error} onRetry={() => entries.refetch()} />
        ) : entries.isPending ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          ENTRY_KINDS.map((k) => {
            const list = current.filter((e) => e.kind === k.value)
            return (
              <Card key={k.value}>
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <CardTitle>{k.plural}</CardTitle>
                  <Button className="w-full sm:w-auto" onClick={() => setDialog({ kind: k.value })}>
                    <Plus aria-hidden /> Add {k.label.toLowerCase()}
                  </Button>
                </CardHeader>
                <CardContent className="grid gap-4">
                  {list.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nothing added yet.</p>
                  ) : (
                    list.map((e) => {
                      const val = validity(e.valid_until)
                      return (
                        <article key={e.id} className="grid gap-2 rounded-md border p-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <h3 className="font-medium">{e.title}</h3>
                              <p className="text-sm text-muted-foreground">
                                {[e.issuer_name, e.detail, e.location].filter(Boolean).join(' · ')}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {formatDateRange(e.start_date, e.end_date)}
                                {e.revision > 1 && ` · revision ${e.revision}`}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              {val !== 'none' && (
                                <Badge variant={val === 'valid' ? 'success' : 'warning'}>
                                  {val === 'valid'
                                    ? `Valid until ${e.valid_until}`
                                    : `Expired ${e.valid_until}`}
                                </Badge>
                              )}
                              <Button variant="outline" onClick={() => setDialog({ kind: e.kind, entry: e })}>
                                <Pencil aria-hidden /> Revise
                              </Button>
                              <MoreMenu
                                label={`More actions for ${e.title}`}
                                items={[
                                  {
                                    label: 'Withdraw',
                                    icon: <Trash2 aria-hidden />,
                                    destructive: true,
                                    disabled: withdraw.isPending,
                                    onSelect: () => withdraw.mutate(e.id),
                                  },
                                ]}
                              />
                            </div>
                          </div>
                          {e.description && <p className="text-sm">{e.description}</p>}
                          {e.document_id && docOf.get(e.document_id) && (
                            <p className="flex flex-wrap items-center gap-1.5 text-sm">
                              <FileText className="size-4 text-muted-foreground" aria-hidden />
                              <span className="text-muted-foreground">Document:</span>
                              {docOf.get(e.document_id)!.title}
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  void downloadDoc(
                                    docOf.get(e.document_id!)!.bucket_id,
                                    docOf.get(e.document_id!)!.object_path,
                                  )
                                }
                              >
                                Download
                              </Button>
                            </p>
                          )}
                          <VerificationBadges verifications={verifs.filter((v) => v.entry_id === e.id)} />
                        </article>
                      )
                    })
                  )}
                </CardContent>
              </Card>
            )
          })
        )}

        <div id="documents" className="scroll-mt-20">
          <DocumentsPanel />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Skills</CardTitle>
            <CardDescription>
              Choose a field (for example Communication, Computer and office tools or Finance), then a skill
              in it, such as Microsoft Excel or PowerPoint. A skill is self-declared until it is verified, and
              is then shown as externally verified. “Swetark-certified” appears only once the certification
              module exists.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            {skills.isPending ? (
              <Skeleton className="h-12 w-full" />
            ) : (skills.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No skills claimed yet.</p>
            ) : (
              <ul className="grid gap-2">
                {skills.data!.map((s) => (
                  <li
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"
                  >
                    <div className="grid gap-1">
                      <span className="font-medium">
                        {skillName.get(s.skill_id ?? '') ?? 'Skill'}
                        {fieldName.get(s.skill_id ?? '') && (
                          <span className="ml-2 text-xs font-normal text-muted-foreground">
                            {fieldName.get(s.skill_id ?? '')}
                          </span>
                        )}
                      </span>
                      {s.note && <span className="text-sm text-muted-foreground">{s.note}</span>}
                      <VerificationBadges
                        fields={['claim']}
                        verifications={verifs.filter((v) => v.skill_row_id === s.id)}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <NativeSelect
                        aria-label="Skill level"
                        className="w-44"
                        value={s.claimed_level ?? ''}
                        onChange={(e) => level.mutate({ id: s.id!, level: Number(e.target.value) })}
                      >
                        <option value="" disabled>
                          Set level…
                        </option>
                        {SKILL_LEVELS.map((l) => (
                          <option key={l.value} value={l.value}>
                            {l.label}
                          </option>
                        ))}
                      </NativeSelect>
                      <Badge
                        variant={
                          s.provenance === 'externally_verified' || s.provenance === 'swetark_certified'
                            ? 'success'
                            : 'muted'
                        }
                      >
                        {s.provenance === 'swetark_certified'
                          ? 'Swetark-certified'
                          : s.provenance === 'externally_verified'
                            ? 'Externally verified'
                            : 'Self-declared'}
                      </Badge>
                      <MoreMenu
                        label={`More actions for ${skillName.get(s.skill_id ?? '') ?? 'skill'}`}
                        items={[
                          {
                            label: 'Remove skill',
                            icon: <Trash2 aria-hidden />,
                            destructive: true,
                            onSelect: () => dropSkill.mutate(s.id!),
                          },
                        ]}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="grid max-w-3xl gap-2">
              <FormField label="Find a skill">
                <Input
                  type="search"
                  value={skillSearch}
                  placeholder="Type at least 2 letters, for example Excel"
                  onChange={(e) => setSkillSearch(e.target.value)}
                />
              </FormField>
              {skillSearch.trim().length >= 2 && (
                <ul className="flex flex-wrap gap-2" aria-label="Matching skills">
                  {searchSkills(skillFields, skillSearch, claimed).map((m) => (
                    <li key={m.id}>
                      <Button
                        type="button"
                        size="sm"
                        className="h-auto max-w-full shrink py-1.5 text-left whitespace-normal"
                        variant={skillId === m.id ? 'default' : 'outline'}
                        aria-pressed={skillId === m.id}
                        onClick={() => {
                          setFieldId(m.fieldId)
                          setSkillId(m.id)
                        }}
                      >
                        {m.name} <span className="opacity-70">· {m.field}</span>
                      </Button>
                    </li>
                  ))}
                  {searchSkills(skillFields, skillSearch, claimed).length === 0 && (
                    <li className="text-sm text-muted-foreground">
                      No matching skill that you have not added.
                    </li>
                  )}
                </ul>
              )}
            </div>
            <div className="grid max-w-3xl gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end">
              <FormField label="Field">
                <NativeSelect
                  value={fieldId}
                  onChange={(e) => {
                    setFieldId(e.target.value)
                    setSkillId('')
                  }}
                >
                  <option value="">Choose a field…</option>
                  {skillFields.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
              <FormField label="Skill">
                <NativeSelect
                  value={skillId}
                  disabled={!fieldId}
                  onChange={(e) => setSkillId(e.target.value)}
                >
                  <option value="">{fieldId ? 'Choose a skill…' : 'Choose a field first'}</option>
                  {fieldSkills
                    .filter((x) => !claimed.has(x.id))
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                </NativeSelect>
              </FormField>
              <FormField label="Note (optional)">
                <Input value={skillNote} maxLength={1000} onChange={(e) => setSkillNote(e.target.value)} />
              </FormField>
              <Button disabled={!skillId || claim.isPending} onClick={() => claim.mutate()}>
                {claim.isPending && <Loader2 className="animate-spin" aria-hidden />} Add
              </Button>
            </div>
            {(catalogue.data ?? []).length === 0 && !catalogue.isPending && (
              <EmptyState
                title="The skill catalogue is empty"
                description="Approved skills appear once administrators approve them in Master data."
              />
            )}
          </CardContent>
        </Card>

        <PreferencesCard userId={userId} />

        {past.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Earlier versions and withdrawn entries</CardTitle>
              <CardDescription>Kept for your history; they are never deleted.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" size="sm" onClick={() => setShowHistory((s) => !s)}>
                {showHistory ? 'Hide' : `Show ${past.length}`}
              </Button>
              {showHistory && (
                <ul className="mt-3 grid gap-1 text-sm">
                  {past.map((e) => (
                    <li key={e.id} className="text-muted-foreground">
                      {e.title} — revision {e.revision}, {e.status}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        )}
      </div>
      {dialog && (
        <EntryDialog
          key={dialog.entry?.id ?? dialog.kind}
          userId={userId}
          kind={dialog.kind}
          entry={dialog.entry}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  )
}
