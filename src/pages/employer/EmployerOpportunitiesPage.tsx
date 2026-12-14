import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { InterviewControls } from '@/features/employment/InterviewControls'
import { useAccess } from '@/features/access/AccessProvider'
import { SKILL_LEVELS, levelLabel } from '@/features/competency/levels'
import { toUserMessage } from '@/lib/utils'
import {
  EMPLOYMENT_TYPES,
  WORKING_MODES,
  addOpportunitySkill,
  candidateDetail,
  createOpportunity,
  decideApplication,
  listInterviews,
  listApplications,
  listOpportunities,
  listOpportunitySkills,
  removeOpportunitySkill,
  setOpportunityStatus,
  talentCandidates,
  type ApplicationStatus,
} from '@/services/employment'
import { listPeopleNames } from '@/services/learning-people'
import { listApprovedRecords } from '@/services/passport'

const NEXT: Record<string, ApplicationStatus[]> = {
  applied: ['shortlisted', 'rejected'],
  shortlisted: ['offered', 'rejected'],
  offered: ['placed', 'rejected'],
}

export function EmployerOpportunitiesPage() {
  const { context } = useAccess()
  const orgs = (context?.memberships ?? [])
    .filter(
      (m) =>
        m.organisation.organisation_type === 'employer' && m.permissions.includes('opportunities.manage'),
    )
    .map((m) => ({ id: m.organisation.id, name: m.organisation.name }))
  const qc = useQueryClient()
  const [selected, setSelected] = useState<string | null>(null)
  const [form, setForm] = useState({
    org: '',
    title: '',
    description: '',
    type: 'full_time',
    mode: 'on_site',
    location: '',
    closes_on: '',
  })
  const [skill, setSkill] = useState({ id: '', level: '3' })
  const [note, setNote] = useState<Record<string, string>>({})
  const [detail, setDetail] = useState<string | null>(null)
  const orgId = form.org || orgs[0]?.id || ''

  const opps = useQuery({ queryKey: ['employment', 'opps'], queryFn: listOpportunities })
  const skills = useQuery({ queryKey: ['approved', 'skill'], queryFn: () => listApprovedRecords('skill') })
  const reqs = useQuery({
    queryKey: ['employment', 'reqs', selected],
    queryFn: () => listOpportunitySkills(selected!),
    enabled: !!selected,
  })
  const apps = useQuery({ queryKey: ['employment', 'apps'], queryFn: listApplications })
  const interviews = useQuery({ queryKey: ['employment', 'interviews'], queryFn: listInterviews })
  const talent = useQuery({
    queryKey: ['employment', 'talent', selected],
    queryFn: () => talentCandidates(selected!),
    enabled: !!selected,
  })
  const det = useQuery({
    queryKey: ['employment', 'detail', selected, detail],
    queryFn: () => candidateDetail(selected!, detail!),
    enabled: !!selected && !!detail,
  })
  const people = useQuery({
    queryKey: ['employment', 'people', apps.data?.length ?? 0],
    queryFn: () => listPeopleNames((apps.data ?? []).map((a) => a.participant_id)),
    enabled: !!apps.data?.length,
  })
  const skillName = new Map((skills.data ?? []).map((s) => [s.id, s.name]))
  const refresh = () => qc.invalidateQueries({ queryKey: ['employment'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const mine = (opps.data ?? []).filter((o) => orgs.some((x) => x.id === o.organisation_id))
  const current = mine.find((o) => o.id === selected)

  const create = useMutation({
    mutationFn: () =>
      createOpportunity({
        organisation_id: orgId,
        title: form.title,
        description: form.description,
        employment_type: form.type,
        working_mode: form.mode,
        location: form.location,
        closes_on: form.closes_on,
      }),
    onSuccess: () => {
      toast.success('Opportunity saved as draft')
      setForm({ ...form, title: '', description: '', location: '' })
      void refresh()
    },
    onError: fail,
  })
  const addS = useMutation({
    mutationFn: () => addOpportunitySkill(selected!, skill.id, Number(skill.level)),
    onSuccess: () => {
      setSkill({ id: '', level: '3' })
      void refresh()
    },
    onError: fail,
  })
  const decide = useMutation({
    mutationFn: (v: { id: string; status: ApplicationStatus }) =>
      decideApplication(v.id, v.status, note[v.id] ?? ''),
    onSuccess: () => void refresh(),
    onError: fail,
  })

  if (opps.isError) return <ErrorState error={opps.error} onRetry={() => opps.refetch()} />
  return (
    <>
      <PageHeader
        title="Opportunities"
        description="Post opportunities, list the skills they need, decide applications and see candidates who have consented to share with you. You see only the skills your opportunity requires. Proposed design PD-12."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>New opportunity</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="grid gap-3"
              onSubmit={(e) => {
                e.preventDefault()
                create.mutate()
              }}
            >
              {orgs.length > 1 && (
                <FormField label="Employer">
                  <NativeSelect value={orgId} onChange={(e) => setForm({ ...form, org: e.target.value })}>
                    {orgs.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
              )}
              <FormField label="Title">
                <Input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                />
              </FormField>
              <FormField label="Description">
                <Input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Employment type">
                  <NativeSelect
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                  >
                    {EMPLOYMENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t.replace('_', ' ')}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
                <FormField label="Working mode">
                  <NativeSelect
                    value={form.mode}
                    onChange={(e) => setForm({ ...form, mode: e.target.value })}
                  >
                    {WORKING_MODES.map((t) => (
                      <option key={t} value={t}>
                        {t.replace('_', ' ')}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
                <FormField label="Location">
                  <Input
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                  />
                </FormField>
                <FormField label="Closes on">
                  <Input
                    type="date"
                    value={form.closes_on}
                    onChange={(e) => setForm({ ...form, closes_on: e.target.value })}
                  />
                </FormField>
              </div>
              <Button type="submit" disabled={create.isPending || !orgId}>
                Save as draft
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="grid gap-2 p-4 text-sm">
            {opps.isPending ? (
              <Skeleton className="h-24" />
            ) : mine.length === 0 ? (
              <EmptyState title="No opportunities" description="Create the first one." />
            ) : (
              mine.map((o) => (
                <div key={o.id} className="flex items-center justify-between gap-2">
                  <span>
                    {o.title} <Badge variant="outline">{o.status}</Badge>
                  </span>
                  <span className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setSelected(o.id)}>
                      Open
                    </Button>
                    {o.status !== 'open' ? (
                      <Button
                        size="sm"
                        onClick={() => setOpportunityStatus(o.id, 'open').then(refresh, fail)}
                      >
                        Publish
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setOpportunityStatus(o.id, 'closed').then(refresh, fail)}
                      >
                        Close
                      </Button>
                    )}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {current && (
        <div className="mt-6 grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Skills required — {current.title}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm">
              {(reqs.data ?? []).map((r) => (
                <div key={r.id} className="flex items-center justify-between">
                  <span>
                    {skillName.get(r.skill_id) ?? 'Skill'} · {levelLabel(r.required_level)}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => removeOpportunitySkill(r.id).then(refresh, fail)}
                  >
                    Remove
                  </Button>
                </div>
              ))}
              <form
                className="flex flex-wrap items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  addS.mutate()
                }}
              >
                <FormField label="Skill">
                  <NativeSelect
                    value={skill.id}
                    onChange={(e) => setSkill({ ...skill, id: e.target.value })}
                    required
                  >
                    <option value="">Choose…</option>
                    {(skills.data ?? []).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
                <FormField label="Level">
                  <NativeSelect
                    value={skill.level}
                    onChange={(e) => setSkill({ ...skill, level: e.target.value })}
                  >
                    {SKILL_LEVELS.map((l) => (
                      <option key={l.value} value={l.value}>
                        {l.label}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
                <Button type="submit">Add</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Applications</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm">
              {(apps.data ?? []).filter((a) => a.opportunity_id === current.id).length === 0 && (
                <p className="text-muted-foreground">No applications yet.</p>
              )}
              {(apps.data ?? [])
                .filter((a) => a.opportunity_id === current.id)
                .map((a) => (
                  <div key={a.id} className="flex flex-wrap items-center gap-2">
                    <span className="min-w-40">{people.data?.get(a.participant_id) ?? 'Applicant'}</span>
                    <Badge variant="outline">{a.status}</Badge>
                    {NEXT[a.status] && (
                      <>
                        <Input
                          aria-label="Note"
                          className="w-40"
                          placeholder="Note (needed to reject)"
                          value={note[a.id] ?? ''}
                          onChange={(e) => setNote({ ...note, [a.id]: e.target.value })}
                        />
                        {NEXT[a.status]!.map((st) => (
                          <Button
                            key={st}
                            size="sm"
                            variant={st === 'rejected' ? 'outline' : 'default'}
                            onClick={() => decide.mutate({ id: a.id, status: st })}
                          >
                            {st}
                          </Button>
                        ))}
                      </>
                    )}
                    {['shortlisted', 'offered'].includes(a.status) && (
                      <InterviewControls
                        applicationId={a.id}
                        interviews={(interviews.data ?? []).filter((i) => i.application_id === a.id)}
                      />
                    )}
                  </div>
                ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Candidates who consented to share with you</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm">
              {talent.isError ? (
                <ErrorState error={talent.error} onRetry={() => talent.refetch()} />
              ) : (talent.data ?? []).length === 0 ? (
                <p className="text-muted-foreground">No consented, available candidates.</p>
              ) : (
                (talent.data ?? []).map((c) => (
                  <div key={c.participant_id} className="grid gap-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        {c.full_name} · {c.availability.replaceAll('_', ' ')}
                        {c.availability_stale ? ' (availability not recently confirmed)' : ''}
                      </span>
                      <span className="flex items-center gap-2">
                        {c.skills_met}/{c.skills_required} skills met · {c.skills_verified} verified
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setDetail(detail === c.participant_id ? null : c.participant_id)}
                        >
                          Detail
                        </Button>
                      </span>
                    </div>
                    {detail === c.participant_id && (
                      <ul className="list-disc pl-6 text-muted-foreground">
                        {(det.data ?? []).map((d) => (
                          <li key={d.skill_name}>
                            {d.skill_name}: needs {levelLabel(d.required_level)}; candidate{' '}
                            {d.candidate_level ? levelLabel(d.candidate_level) : 'has not claimed it'}
                            {d.provenance ? ` (${d.provenance.replaceAll('_', ' ')})` : ''}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  )
}
