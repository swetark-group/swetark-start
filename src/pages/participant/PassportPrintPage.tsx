import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { DownloadPdfButton } from '@/components/common/DownloadPdfButton'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccess } from '@/features/access/AccessProvider'
import { ENTRY_KINDS, fieldBadge, formatDateRange, type VerificationLike } from '@/features/passport/labels'
import { DOCUMENT_GROUPS, groupOf } from '@/features/documents/categories'
import { fieldOfSkill } from '@/features/passport/skills'
import { useStartCertificates } from '@/features/passport/useStartCertificates'
import { verifyUrlFor } from '@/features/certification/links'
import { envResult } from '@/lib/env'
import { formatDate } from '@/lib/utils'
import { generatedOn, groupSkillsByProvenance } from '@/features/passport/print-utils'
import { listMyDocuments } from '@/services/documents'
import {
  getMyIdentity,
  listApprovedRecords,
  listCurrentVerifications,
  listMyEntries,
  listMySkills,
} from '@/services/passport'

/** A printable summary of the person's passport. Verified and self-declared claims are kept apart. */
export function PassportPrintPage() {
  const { context } = useAccess()
  const userId = context!.profile!.id
  const identity = useQuery({
    queryKey: ['passport', 'identity', userId],
    queryFn: () => getMyIdentity(userId),
  })
  const entries = useQuery({
    queryKey: ['passport', 'entries', userId],
    queryFn: () => listMyEntries(userId),
  })
  const skills = useQuery({ queryKey: ['passport', 'skills', userId], queryFn: () => listMySkills(userId) })
  const catalogue = useQuery({ queryKey: ['approved', 'skill'], queryFn: () => listApprovedRecords('skill') })
  const documents = useQuery({ queryKey: ['my-documents', userId], queryFn: () => listMyDocuments(userId) })
  const verifs = useQuery({
    queryKey: ['passport', 'verifications', userId],
    queryFn: () => listCurrentVerifications([userId]),
  })
  const certificates = useStartCertificates(userId)
  const siteUrl = envResult.ok ? envResult.env.appUrl : window.location.origin
  if (certificates.isError) return <ErrorState error={certificates.error} onRetry={certificates.retry} />
  if (entries.isError) return <ErrorState error={entries.error} onRetry={() => entries.refetch()} />
  if (
    identity.isPending ||
    entries.isPending ||
    skills.isPending ||
    verifs.isPending ||
    certificates.isPending
  )
    return <Skeleton className="h-64" />
  const skillName = new Map((catalogue.data ?? []).map((s) => [s.id, s.name]))
  const fieldName = fieldOfSkill(catalogue.data ?? [])
  const groups = groupSkillsByProvenance(skills.data ?? [])
  const current = (entries.data ?? []).filter((e) => e.status === 'current')
  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title="Printable passport"
          description="Download your passport as a PDF, or print it. Anything not verified is labelled self-declared."
          actions={
            <>
              <Button variant="outline" asChild>
                <Link to="/participant/passport">Back</Link>
              </Button>
              <Button variant="outline" onClick={() => window.print()}>
                Print
              </Button>
              <DownloadPdfButton
                targetId="printable"
                filename={`START-passport-${identity.data?.stdp_id ?? 'participant'}.pdf`}
                layout="a4"
              />
            </>
          }
        />
      </div>
      <article id="printable" className="mx-auto max-w-3xl bg-white p-8 text-sm text-slate-900">
        <h2 className="text-2xl font-semibold">Digital Skill Passport</h2>
        <p className="mt-1">
          {identity.data?.full_name ?? 'Participant'} · {identity.data?.stdp_id}
        </p>
        <p className="text-xs text-slate-500">Generated {generatedOn()} from the START platform.</p>
        {certificates.list.length > 0 && (
          <section className="mt-5">
            <h3 className="border-b font-semibold">START certificates</h3>
            {certificates.list.map((c) => (
              <p key={c.id} className="mt-2">
                <strong>{c.courseName}</strong> — certificate {c.certificate_number}, issued{' '}
                {formatDate(c.issued_at)}
                {c.valid_until ? `, valid until ${formatDate(c.valid_until)}` : ''} <em>[issued by START]</em>
                <span className="block text-xs break-all text-slate-500">
                  Check it at {verifyUrlFor(siteUrl, c.verify_code)}
                </span>
              </p>
            ))}
          </section>
        )}
        {ENTRY_KINDS.map((k) => {
          const list = current.filter((e) => e.kind === k.value)
          if (list.length === 0) return null
          return (
            <section key={k.value} className="mt-5">
              <h3 className="border-b font-semibold">{k.plural}</h3>
              {list.map((e) => {
                const claim = fieldBadge(
                  (verifs.data ?? []).find((v) => v.entry_id === e.id && v.field_name === 'claim') as
                    VerificationLike | undefined,
                )
                return (
                  <p key={e.id} className="mt-2">
                    <strong>{e.title}</strong> —{' '}
                    {[e.issuer_name, e.detail, e.location].filter(Boolean).join(', ')}{' '}
                    {formatDateRange(e.start_date, e.end_date)} <em>[{claim.text}]</em>
                  </p>
                )
              })}
            </section>
          )
        })}
        {groups.map((g) => (
          <section key={g.provenance} className="mt-5">
            <h3 className="border-b font-semibold">Skills: {g.label}</h3>
            <ul className="mt-2 list-disc pl-5">
              {g.skills.map((s) => (
                <li key={s.id ?? s.skill_id}>
                  {(s.skill_id && skillName.get(s.skill_id)) || 'Skill'}
                  {s.skill_id && fieldName.get(s.skill_id) ? ` — ${fieldName.get(s.skill_id)}` : ''}
                  {s.claimed_level ? ` (level ${s.claimed_level})` : ''}
                </li>
              ))}
            </ul>
          </section>
        ))}
        {DOCUMENT_GROUPS.map((g) => {
          const list = (documents.data ?? []).filter(
            (d) => d.status === 'active' && groupOf(d.category).value === g.value,
          )
          if (list.length === 0) return null
          return (
            <section key={g.value} className="mt-5">
              <h3 className="border-b font-semibold">Documents: {g.label}</h3>
              <ul className="mt-2 list-disc pl-5">
                {list.map((d) => (
                  <li key={d.id}>
                    {d.title}{' '}
                    <em>[{d.verification_status === 'verified' ? 'verified' : 'not yet verified'}]</em>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
        <p className="mt-6 text-xs text-slate-500">
          Items marked self-declared have not been independently verified. This document is a summary, not a
          certificate.
        </p>
      </article>
    </>
  )
}
