import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Award,
  BadgeCheck,
  BookOpen,
  Briefcase,
  Download,
  FileText,
  GraduationCap,
  IdCard,
  Loader2,
  Pencil,
  Plus,
  ScrollText,
  Trash2,
  Trophy,
} from 'lucide-react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { MoreMenu } from '@/components/common/MoreMenu'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { RecordStatusBadge } from '@/components/common/StatusBadge'
import { Tile, TileGrid } from '@/components/common/Tile'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccess } from '@/features/access/AccessProvider'
import { formatDateRange, validity } from '@/features/passport/labels'
import { PassportItemDialog } from '@/features/passport/PassportItemDialog'
import { PreferencesCard } from '@/features/passport/PreferencesCard'
import { PASSPORT_SECTIONS, sectionItems, type PassportSection } from '@/features/passport/sections'
import { StartCertificates } from '@/features/passport/StartCertificates'
import { fieldOfSkill, groupSkills, searchSkills } from '@/features/passport/skills'
import { VerificationBadge } from '@/features/passport/VerificationBadges'
import { SKILL_LEVELS } from '@/features/competency/levels'
import { setSkillLevel } from '@/services/competency'
import { formatBytes, toUserMessage } from '@/lib/utils'
import { getDownloadUrl, listMyDocuments, withdrawDocument, type MyDocument } from '@/services/documents'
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

const ICONS = {
  education: GraduationCap,
  experience: Briefcase,
  professional: ScrollText,
  certification: Award,
  achievement: Trophy,
  learning: BookOpen,
  resume: FileText,
  identity: IdCard,
} as const

export function PassportPage() {
  const { context } = useAccess()
  const userId = context!.profile!.id
  const qc = useQueryClient()
  const [params] = useSearchParams()
  const section = PASSPORT_SECTIONS.find((s) => s.key === params.get('section'))
  const [dialog, setDialog] = useState<{ entry?: PassportEntry; file?: MyDocument } | null>(null)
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
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['passport'] })
    void qc.invalidateQueries({ queryKey: ['my-documents', userId] })
  }
  // Links that used to open "My documents" land on the tiles.
  const { hash } = useLocation()
  useEffect(() => {
    if (hash === '#documents' && !entries.isPending)
      document.getElementById('documents')?.scrollIntoView?.({ behavior: 'smooth' })
  }, [hash, entries.isPending])

  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const withdraw = useMutation({
    mutationFn: withdrawEntry,
    onSuccess: () => {
      toast.success('Entry withdrawn (kept in your history)')
      refresh()
    },
    onError: fail,
  })
  const dropFile = useMutation({
    mutationFn: withdrawDocument,
    onSuccess: () => {
      toast.success('Document withdrawn')
      refresh()
    },
    onError: fail,
  })
  const claim = useMutation({
    mutationFn: () => claimSkill(skillId, skillNote),
    onSuccess: () => {
      toast.success('Skill added as self-declared')
      setSkillId('')
      setFieldId('')
      setSkillNote('')
      setSkillSearch('')
      refresh()
    },
    onError: fail,
  })
  const level = useMutation({
    mutationFn: (v: { id: string; level: number }) => setSkillLevel(v.id, v.level),
    onSuccess: refresh,
    onError: fail,
  })
  const dropSkill = useMutation({ mutationFn: withdrawSkill, onSuccess: refresh, onError: fail })

  const all = entries.data ?? []
  const past = all.filter((e) => e.status !== 'current')
  const skillName = new Map((catalogue.data ?? []).map((s) => [s.id, `${s.name}`]))
  const fieldName = fieldOfSkill(catalogue.data ?? [])
  const skillFields = groupSkills(catalogue.data ?? [])
  const fieldSkills = skillFields.find((f) => f.id === fieldId)?.skills ?? []
  const docOf = new Map((documents.data ?? []).map((d) => [d.id, d]))
  const download = async (d: MyDocument) => {
    try {
      window.location.assign(await getDownloadUrl(d.bucket_id, d.object_path))
    } catch (e) {
      fail(e)
    }
  }
  const claimed = new Set((skills.data ?? []).map((s) => s.skill_id))
  const verifs = verifications.data ?? []
  const items = (s: PassportSection) => sectionItems(s, all, documents.data ?? [])

  const loadError = entries.error ?? documents.error
  const loading = entries.isPending || documents.isPending

  return (
    <>
      <PageHeader
        title={section ? section.label : 'My Skill Passport'}
        description={
          section
            ? `${section.hint} Details and the document are added together.`
            : 'Your education, experience, documents and skills. Everything is self-declared until someone with authority verifies it.'
        }
        actions={
          <div className="flex flex-wrap gap-2">
            {section ? (
              <>
                <Button onClick={() => setDialog({})}>
                  <Plus aria-hidden /> Add {section.one}
                </Button>
                <Button variant="outline" asChild>
                  <Link to="/participant/passport">
                    <ArrowLeft aria-hidden /> All sections
                  </Link>
                </Button>
              </>
            ) : (
              <Button variant="outline" asChild>
                <Link to="/participant/passport/print">Printable version</Link>
              </Button>
            )}
          </div>
        }
      />
      <div className="grid gap-6">
        {loadError ? (
          <ErrorState
            error={loadError}
            onRetry={() => {
              void entries.refetch()
              void documents.refetch()
            }}
          />
        ) : loading ? (
          <Skeleton className="h-40 w-full" />
        ) : section ? (
          <SectionList
            section={section}
            {...items(section)}
            docOf={docOf}
            verifications={verifs}
            onDownload={(d) => void download(d)}
            onRevise={(entry) =>
              setDialog({ entry, file: entry.document_id ? docOf.get(entry.document_id) : undefined })
            }
            onDescribe={(file) => setDialog({ file })}
            onWithdraw={(id) => withdraw.mutate(id)}
            onWithdrawFile={(id) => dropFile.mutate(id)}
          />
        ) : (
          <section id="documents" aria-label="Passport sections" className="scroll-mt-20">
            <TileGrid>
              {PASSPORT_SECTIONS.map((s) => {
                const { entries: mine, files } = items(s)
                const count = mine.length + files.length
                return (
                  <Link
                    key={s.key}
                    to={`/participant/passport?section=${s.key}`}
                    className="grid rounded-xl focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                  >
                    <Tile
                      seed={s.key}
                      icon={ICONS[s.key as keyof typeof ICONS] ?? BadgeCheck}
                      title={s.label}
                      badge={
                        <Badge variant="outline" className="bg-white/90 text-foreground">
                          {count}
                        </Badge>
                      }
                    >
                      <p>{s.hint}</p>
                    </Tile>
                  </Link>
                )
              })}
            </TileGrid>
          </section>
        )}

        {!section && (
          <>
            <StartCertificates userId={userId} />
            <Card>
              <CardHeader>
                <CardTitle>Skills</CardTitle>
                <CardDescription>
                  Choose a field (for example Communication, Computer and office tools or Finance), then a
                  skill in it, such as Microsoft Excel or PowerPoint. A skill is self-declared until it is
                  verified, and is then shown as externally verified. “Swetark-certified” appears only once
                  the certification module exists.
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
                          <span>
                            <VerificationBadge
                              verifications={verifs.filter((v) => v.skill_row_id === s.id)}
                            />
                          </span>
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
                    <Input
                      value={skillNote}
                      maxLength={1000}
                      onChange={(e) => setSkillNote(e.target.value)}
                    />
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
          </>
        )}
      </div>
      {dialog && section && (
        <PassportItemDialog
          key={dialog.entry?.id ?? dialog.file?.id ?? section.key}
          userId={userId}
          section={section}
          entry={dialog.entry}
          file={dialog.file}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  )
}

/** What one section holds: each item with its details and document together, then files still without details. */
function SectionList({
  section,
  entries,
  files,
  docOf,
  verifications,
  onDownload,
  onRevise,
  onDescribe,
  onWithdraw,
  onWithdrawFile,
}: {
  section: PassportSection
  entries: PassportEntry[]
  files: MyDocument[]
  docOf: Map<string, MyDocument>
  verifications: Awaited<ReturnType<typeof listCurrentVerifications>>
  onDownload: (d: MyDocument) => void
  onRevise: (e: PassportEntry) => void
  onDescribe: (d: MyDocument) => void
  onWithdraw: (entryId: string) => void
  onWithdrawFile: (documentId: string) => void
}) {
  if (entries.length + files.length === 0)
    return <EmptyState title="Nothing added yet" description={`Press “Add ${section.one}” to begin.`} />
  return (
    <TileGrid>
      {entries.map((e) => {
        const val = validity(e.valid_until)
        const doc = e.document_id ? docOf.get(e.document_id) : undefined
        return (
          <article key={e.id} className="flex flex-col gap-2 rounded-xl border bg-card p-4">
            <h3 className="font-semibold">{e.title}</h3>
            <p className="text-sm text-muted-foreground">
              {[e.issuer_name, e.detail, e.location].filter(Boolean).join(' · ')}
            </p>
            <p className="text-xs text-muted-foreground">
              {formatDateRange(e.start_date, e.end_date)}
              {e.revision > 1 && ` · revision ${e.revision}`}
            </p>
            {e.description && <p className="text-sm">{e.description}</p>}
            <div className="flex flex-wrap gap-1.5">
              <VerificationBadge verifications={verifications.filter((v) => v.entry_id === e.id)} />
              {val !== 'none' && (
                <Badge variant={val === 'valid' ? 'success' : 'warning'}>
                  {val === 'valid' ? `Valid until ${e.valid_until}` : `Expired ${e.valid_until}`}
                </Badge>
              )}
            </div>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <FileText className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{doc ? doc.original_filename : 'No document attached'}</span>
            </p>
            <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
              {doc && (
                <Button size="sm" variant="outline" onClick={() => onDownload(doc)}>
                  <Download aria-hidden /> Download
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => onRevise(e)}>
                <Pencil aria-hidden /> Revise
              </Button>
              <MoreMenu
                label={`More actions for ${e.title}`}
                items={[
                  {
                    label: 'Withdraw',
                    icon: <Trash2 aria-hidden />,
                    destructive: true,
                    onSelect: () => onWithdraw(e.id),
                  },
                ]}
              />
            </div>
          </article>
        )
      })}
      {files.map((d) => (
        <article key={d.id} className="flex flex-col gap-2 rounded-xl border bg-card p-4">
          <h3 className="font-semibold">{d.title}</h3>
          <p className="truncate text-xs text-muted-foreground">
            {d.original_filename} · {formatBytes(d.size_bytes)}
          </p>
          {d.verification_note && <p className="text-xs text-muted-foreground">{d.verification_note}</p>}
          <div>
            <RecordStatusBadge status={d.verification_status} />
          </div>
          <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
            <Button size="sm" variant="outline" onClick={() => onDownload(d)}>
              <Download aria-hidden /> Download
            </Button>
            {section.kind && (
              <Button size="sm" variant="outline" onClick={() => onDescribe(d)}>
                <Pencil aria-hidden /> Add details
              </Button>
            )}
            <MoreMenu
              label={`More actions for ${d.title}`}
              items={[
                {
                  label: 'Withdraw',
                  icon: <Trash2 aria-hidden />,
                  destructive: true,
                  onSelect: () => onWithdrawFile(d.id),
                },
              ]}
            />
          </div>
        </article>
      ))}
    </TileGrid>
  )
}
