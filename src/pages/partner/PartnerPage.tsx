import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PartnerStudentsPanel } from '@/features/partners/PartnerStudentsPanel'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { downloadCsv } from '@/lib/csv'
import { toUserMessage } from '@/lib/utils'
import { listPartnerships, PARTNERSHIP_LABEL } from '@/services/faculty'
import { listProgrammes } from '@/services/learning'
import {
  CONTRIBUTION_LABEL,
  listJointProgrammes,
  listNominations,
  nominateParticipant,
  partnerOutcomes,
  partnerReport,
  withdrawNomination,
} from '@/services/partner'

/** Institutional partner workspace: own partnership, joint programmes, nominations (proposed design PD-07.3). */
export function PartnerPage() {
  const qc = useQueryClient()
  const [form, setForm] = useState({ programme: '', email: '' })
  const partnerships = useQuery({ queryKey: ['partner', 'partnerships'], queryFn: listPartnerships })
  const mine = partnerships.data?.[0]
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const joint = useQuery({
    queryKey: ['partner', 'joint', mine?.id],
    queryFn: () => listJointProgrammes(mine!.id),
    enabled: !!mine,
  })
  const noms = useQuery({ queryKey: ['partner', 'nominations'], queryFn: listNominations })
  const report = useQuery({ queryKey: ['partner', 'report'], queryFn: partnerReport })
  const outcomes = useQuery({ queryKey: ['partner', 'outcomes'], queryFn: partnerOutcomes })
  const progName = new Map((programmes.data ?? []).map((p) => [p.id, p.name]))
  const refresh = () => qc.invalidateQueries({ queryKey: ['partner'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const nominate = useMutation({
    mutationFn: () => nominateParticipant(mine!.id, form.programme, form.email),
    onSuccess: () => {
      toast.success('Nomination sent for review')
      setForm({ ...form, email: '' })
      void refresh()
    },
    onError: fail,
  })
  const withdraw = useMutation({
    mutationFn: withdrawNomination,
    onSuccess: () => void refresh(),
    onError: fail,
  })

  if (partnerships.isError)
    return <ErrorState error={partnerships.error} onRetry={() => partnerships.refetch()} />
  if (partnerships.isPending) return <Skeleton className="h-40" />
  if (!mine) {
    return (
      <>
        <PageHeader title="Partner workspace" description="Your institution's partnership with Swetark." />
        <EmptyState
          title="No partnership yet"
          description="An administrator has not recorded a partnership for your organisation."
        />
      </>
    )
  }
  return (
    <>
      <PageHeader
        title="Partner workspace"
        description="Your partnership, joint programmes and nominations. You see only the people you nominated, and only their nomination, enrolment and certification status. Proposed design PD-07.3."
      />
      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Report by programme</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            {(report.data ?? []).length === 0 ? (
              <p className="text-muted-foreground">No nominations yet.</p>
            ) : (
              <>
                {(report.data ?? []).map((r) => (
                  <p key={r.programme_id}>
                    <strong>{r.programme_name}</strong>: {r.nominated} waiting, {r.accepted} accepted,{' '}
                    {r.declined} declined, {r.withdrawn} withdrawn · {r.enrolled} enrolled, {r.completed}{' '}
                    completed, {r.certified} certified
                  </p>
                ))}
                <div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      downloadCsv('partner-report.csv', [
                        [
                          'Programme',
                          'Waiting',
                          'Accepted',
                          'Declined',
                          'Withdrawn',
                          'Enrolled',
                          'Completed',
                          'Certified',
                        ],
                        ...(report.data ?? []).map((r) => [
                          r.programme_name,
                          r.nominated,
                          r.accepted,
                          r.declined,
                          r.withdrawn,
                          r.enrolled,
                          r.completed,
                          r.certified,
                        ]),
                      ])
                    }
                  >
                    Download as CSV
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              {PARTNERSHIP_LABEL[mine.partnership_type]} partnership{' '}
              <Badge variant="outline">{mine.status}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            {mine.summary && <p>{mine.summary}</p>}
            <h3 className="mt-2 font-medium">Joint programmes</h3>
            {(joint.data ?? []).length === 0 && (
              <p className="text-muted-foreground">No programmes linked yet.</p>
            )}
            {(joint.data ?? []).map((l) => (
              <div key={l.id} className="flex items-center justify-between">
                <span>{progName.get(l.programme_id) ?? 'Programme'}</span>
                <Badge variant="outline">{CONTRIBUTION_LABEL[l.contribution]}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
        {mine.status === 'active' && (joint.data ?? []).length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Nominate a participant</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                className="grid gap-3 sm:max-w-md"
                onSubmit={(e) => {
                  e.preventDefault()
                  nominate.mutate()
                }}
              >
                <FormField label="Programme">
                  <NativeSelect
                    value={form.programme}
                    onChange={(e) => setForm({ ...form, programme: e.target.value })}
                  >
                    <option value="">Choose a programme</option>
                    {(joint.data ?? []).map((l) => (
                      <option key={l.id} value={l.programme_id}>
                        {progName.get(l.programme_id)}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
                <FormField label="Participant's registered e-mail">
                  <Input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </FormField>
                <Button type="submit" disabled={!form.programme || !form.email || nominate.isPending}>
                  Nominate
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
        <Card>
          <CardHeader>
            <CardTitle>Your nominations</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            {(noms.data ?? []).length === 0 && <p className="text-muted-foreground">None yet.</p>}
            {(noms.data ?? []).map((n) => {
              const o = outcomes.data?.get(n.id)
              return (
                <div key={n.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                  <span>
                    {o?.participant_name ?? 'Participant'} → {progName.get(n.programme_id)}
                  </span>
                  <span className="flex items-center gap-2">
                    <Badge variant="outline">{n.status}</Badge>
                    {n.status === 'accepted' && (
                      <Badge variant="outline">
                        {o?.certified
                          ? 'certified'
                          : o?.enrolment_status
                            ? `enrolment ${o.enrolment_status}`
                            : 'not enrolled yet'}
                      </Badge>
                    )}
                    {(n.status === 'nominated' || n.status === 'accepted') && (
                      <Button size="sm" variant="ghost" onClick={() => withdraw.mutate(n.id)}>
                        Withdraw
                      </Button>
                    )}
                  </span>
                </div>
              )
            })}
          </CardContent>
        </Card>
        <PartnerStudentsPanel
          partnershipId={mine.id}
          code={mine.registration_code}
          canDecide={false}
          canRotate={false}
        />
      </div>
    </>
  )
}
