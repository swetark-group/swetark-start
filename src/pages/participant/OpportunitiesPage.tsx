import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuth } from '@/features/auth/AuthProvider'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { downloadIcs, toIcs } from '@/lib/ics'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { toUserMessage } from '@/lib/utils'
import {
  applyToOpportunity,
  grantConsent,
  listMyApplications,
  listEmployers,
  listMyConsents,
  deleteSavedSearch,
  listMyInterviews,
  listOpportunities,
  listSavedSearches,
  saveSearch,
  EMPLOYMENT_TYPES,
  WORKING_MODES,
  withdrawApplication,
  withdrawConsent,
} from '@/services/employment'

export function OpportunitiesPage() {
  const qc = useQueryClient()
  const [employer, setEmployer] = useState('')
  const [q, setQ] = useState({ keyword: '', mode: '', type: '', name: '' })
  const { user } = useAuth()
  const interviews = useQuery({
    queryKey: ['employment', 'interviews', 'mine', user?.id],
    queryFn: () => listMyInterviews(user!.id),
    enabled: !!user,
  })
  const myInterviews = (interviews.data ?? []).filter((i) => i.status === 'scheduled')
  const searches = useQuery({ queryKey: ['employment', 'searches'], queryFn: listSavedSearches })
  const opps = useQuery({ queryKey: ['employment', 'opps'], queryFn: listOpportunities })
  const apps = useQuery({
    queryKey: ['employment', 'apps', 'mine', user?.id],
    queryFn: () => listMyApplications(user!.id),
    enabled: !!user,
  })
  const consents = useQuery({ queryKey: ['employment', 'consents'], queryFn: listMyConsents })
  const employers = useQuery({ queryKey: ['employment', 'employers'], queryFn: listEmployers })
  const empName = new Map((employers.data ?? []).map((e) => [e.id, e.name]))
  const oppTitle = new Map((opps.data ?? []).map((o) => [o.id, o.title]))
  const refresh = () => qc.invalidateQueries({ queryKey: ['employment'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const apply = useMutation({
    mutationFn: applyToOpportunity,
    onSuccess: () => {
      toast.success('Application sent. This employer can now see the skills its opportunity asks for.')
      void refresh()
    },
    onError: fail,
  })
  const activeConsents = (consents.data ?? []).filter((c) => c.status === 'active')
  const open = (opps.data ?? []).filter(
    (o) =>
      o.status === 'open' &&
      (!q.keyword ||
        `${o.title} ${o.description ?? ''} ${o.location ?? ''}`
          .toLowerCase()
          .includes(q.keyword.toLowerCase())) &&
      (!q.mode || o.working_mode === q.mode) &&
      (!q.type || o.employment_type === q.type),
  )
  const applied = new Set(
    (apps.data ?? [])
      .filter((a) => ['applied', 'shortlisted', 'offered', 'placed'].includes(a.status))
      .map((a) => a.opportunity_id),
  )

  if (opps.isError) return <ErrorState error={opps.error} onRetry={() => opps.refetch()} />
  return (
    <>
      <PageHeader
        title="Opportunities"
        description="Open opportunities and who may see your passport summary. Employers see only the skills their own opportunity asks for, and only after you consent or apply. Proposed design PD-12."
      />
      {myInterviews.length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Your interviews</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            {myInterviews.map((i) => (
              <div key={i.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  {new Date(i.starts_at).toLocaleString()}
                  {i.location ? ` · ${i.location}` : ''}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    downloadIcs(
                      'interview.ics',
                      toIcs(
                        [
                          {
                            uid: i.id,
                            title: 'Interview',
                            start: i.starts_at,
                            end: i.ends_at,
                            location: i.location,
                          },
                        ],
                        new Date().toISOString(),
                      ),
                    )
                  }
                >
                  Add to calendar
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
      {opps.isPending ? (
        <Skeleton className="h-32" />
      ) : (
        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Open opportunities</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm">
              <div className="flex flex-wrap items-end gap-2">
                <Input
                  aria-label="Keyword"
                  className="w-48"
                  placeholder="Keyword"
                  value={q.keyword}
                  onChange={(e) => setQ({ ...q, keyword: e.target.value })}
                />
                <NativeSelect
                  aria-label="Working mode"
                  value={q.mode}
                  onChange={(e) => setQ({ ...q, mode: e.target.value })}
                >
                  <option value="">Any mode</option>
                  {WORKING_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m.replace('_', ' ')}
                    </option>
                  ))}
                </NativeSelect>
                <NativeSelect
                  aria-label="Employment type"
                  value={q.type}
                  onChange={(e) => setQ({ ...q, type: e.target.value })}
                >
                  <option value="">Any type</option>
                  {EMPLOYMENT_TYPES.map((m) => (
                    <option key={m} value={m}>
                      {m.replace('_', ' ')}
                    </option>
                  ))}
                </NativeSelect>
                <Input
                  aria-label="Name for this search"
                  className="w-44"
                  placeholder="Name to save as"
                  value={q.name}
                  onChange={(e) => setQ({ ...q, name: e.target.value })}
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!q.name.trim()}
                  onClick={() =>
                    saveSearch({ name: q.name, keyword: q.keyword, mode: q.mode, type: q.type }).then(() => {
                      toast.success('Search saved')
                      setQ({ ...q, name: '' })
                      void refresh()
                    }, fail)
                  }
                >
                  Save search
                </Button>
              </div>
              {(searches.data ?? []).length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {(searches.data ?? []).map((s) => (
                    <span key={s.id} className="flex items-center gap-1 rounded border px-2 py-1">
                      <button
                        type="button"
                        className="underline"
                        onClick={() =>
                          setQ({
                            ...q,
                            keyword: s.keyword ?? '',
                            mode: s.working_mode ?? '',
                            type: s.employment_type ?? '',
                          })
                        }
                      >
                        {s.name}
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove saved search ${s.name}`}
                        onClick={() => deleteSavedSearch(s.id).then(refresh, fail)}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
              {open.length === 0 && <p className="text-muted-foreground">No opportunities are open.</p>}
              {open.map((o) => (
                <div key={o.id} className="flex items-center justify-between gap-2">
                  <span>
                    <strong>{o.title}</strong> · {empName.get(o.organisation_id) ?? 'Employer'} ·{' '}
                    {o.employment_type.replace('_', ' ')} · {o.working_mode.replace('_', ' ')}
                    {o.location ? ` · ${o.location}` : ''}
                  </span>
                  <Button
                    size="sm"
                    disabled={applied.has(o.id) || apply.isPending}
                    onClick={() => apply.mutate(o.id)}
                  >
                    {applied.has(o.id) ? 'Applied' : 'Apply'}
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>My applications</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm">
              {(apps.data ?? []).length === 0 && <p className="text-muted-foreground">None yet.</p>}
              {(apps.data ?? []).map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-2">
                  <span>
                    {oppTitle.get(a.opportunity_id) ?? 'Opportunity'}{' '}
                    <Badge variant="outline">{a.status}</Badge>
                    {a.decision_note ? ` · ${a.decision_note}` : ''}
                  </span>
                  {['applied', 'shortlisted', 'offered'].includes(a.status) && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => withdrawApplication(a.id).then(refresh, fail)}
                    >
                      Withdraw
                    </Button>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Who can see my passport summary</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm">
              <Alert>
                <AlertDescription>
                  Consent is per employer. A consented employer sees your name, availability and your level on
                  the skills its own opportunity requires — never your documents, preferences or contact
                  details. Withdraw it at any time; the history is kept.
                </AlertDescription>
              </Alert>
              {activeConsents.length === 0 && (
                <p className="text-muted-foreground">You have not shared with any employer.</p>
              )}
              {activeConsents.map((c) => (
                <div key={c.id} className="flex items-center justify-between">
                  <span>
                    {empName.get(c.employer_org_id) ?? 'Employer'} (
                    {c.source === 'application' ? 'by applying' : 'by your choice'})
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => withdrawConsent(c.employer_org_id).then(refresh, fail)}
                  >
                    Withdraw
                  </Button>
                </div>
              ))}
              <form
                className="flex items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  void grantConsent(employer).then(() => {
                    setEmployer('')
                    toast.success('Consent recorded')
                    void refresh()
                  }, fail)
                }}
              >
                <FormField label="Share with an employer">
                  <NativeSelect value={employer} onChange={(e) => setEmployer(e.target.value)} required>
                    <option value="">Choose…</option>
                    {(employers.data ?? [])
                      .filter((e) => !activeConsents.some((c) => c.employer_org_id === e.id))
                      .map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.name}
                        </option>
                      ))}
                  </NativeSelect>
                </FormField>
                <Button type="submit">Share</Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  )
}
