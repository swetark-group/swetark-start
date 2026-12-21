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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAccess } from '@/features/access/AccessProvider'
import { toUserMessage } from '@/lib/utils'
import { listOrganisations } from '@/services/admin'
import {
  PARTNERSHIP_LABEL,
  createPartnership,
  linkPartnershipProgramme,
  listPartnershipProgrammes,
  listPartnerships,
  setPartnershipStatus,
  unlinkPartnershipProgramme,
  type PartnershipType,
} from '@/services/faculty'
import { NominationsReview } from '@/features/partner/NominationsReview'
import { PartnerStudentsPanel } from '@/features/partners/PartnerStudentsPanel'
import { listProgrammes } from '@/services/learning'
import { CONTRIBUTION_LABEL, setContribution, type Contribution } from '@/services/partner'

export function AdminPartnershipsPage() {
  const { can } = useAccess()
  const manage = can('partnerships.manage')
  const qc = useQueryClient()
  const [selected, setSelected] = useState<string | null>(null)
  const [form, setForm] = useState({
    organisation_id: '',
    partnership_type: 'university' as PartnershipType,
    starts_on: '',
    ends_on: '',
    summary: '',
  })
  const [programme, setProgramme] = useState('')
  const partnerships = useQuery({ queryKey: ['partnerships'], queryFn: listPartnerships })
  const orgs = useQuery({ queryKey: ['organisations'], queryFn: listOrganisations })
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const links = useQuery({
    queryKey: ['partnerships', 'links', selected],
    queryFn: () => listPartnershipProgrammes(selected!),
    enabled: !!selected,
  })
  const orgName = new Map((orgs.data ?? []).map((o) => [o.id, o.name]))
  const progName = new Map((programmes.data ?? []).map((p) => [p.id, p.name]))
  const refresh = () => qc.invalidateQueries({ queryKey: ['partnerships'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))

  const create = useMutation({
    mutationFn: () => createPartnership(form),
    onSuccess: () => {
      toast.success('Partnership created as proposed')
      void refresh()
    },
    onError: fail,
  })
  const link = useMutation({
    mutationFn: () => linkPartnershipProgramme(selected!, programme),
    onSuccess: () => {
      setProgramme('')
      void refresh()
    },
    onError: fail,
  })

  return (
    <>
      <PageHeader
        title="Partnerships"
        description="University, professional-body, corporate and knowledge-alliance partners, linked to programmes. Proposed design PD-07."
      />
      {manage && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>New partnership</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="grid gap-3 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault()
                create.mutate()
              }}
            >
              <FormField label="Partner organisation">
                <NativeSelect
                  value={form.organisation_id}
                  onChange={(e) => setForm({ ...form, organisation_id: e.target.value })}
                  required
                >
                  <option value="">Choose…</option>
                  {(orgs.data ?? []).map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
              <FormField label="Type">
                <NativeSelect
                  value={form.partnership_type}
                  onChange={(e) => setForm({ ...form, partnership_type: e.target.value as PartnershipType })}
                >
                  {Object.entries(PARTNERSHIP_LABEL).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
              <FormField label="Starts">
                <Input
                  type="date"
                  value={form.starts_on}
                  onChange={(e) => setForm({ ...form, starts_on: e.target.value })}
                />
              </FormField>
              <FormField label="Ends">
                <Input
                  type="date"
                  value={form.ends_on}
                  onChange={(e) => setForm({ ...form, ends_on: e.target.value })}
                />
              </FormField>
              <div className="sm:col-span-2">
                <FormField label="Summary">
                  <Input
                    value={form.summary}
                    onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  />
                </FormField>
              </div>
              <Button type="submit" className="sm:col-span-2" disabled={create.isPending}>
                Create partnership
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
      {partnerships.isError ? (
        <ErrorState error={partnerships.error} onRetry={() => partnerships.refetch()} />
      ) : partnerships.isPending ? (
        <Skeleton className="h-32" />
      ) : partnerships.data.length === 0 ? (
        <EmptyState title="No partnerships" description="Partnerships you may see appear here." />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Partner</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Term</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {partnerships.data.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{orgName.get(p.organisation_id) ?? 'Organisation'}</TableCell>
                    <TableCell>{PARTNERSHIP_LABEL[p.partnership_type]}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{p.status}</Badge>
                    </TableCell>
                    <TableCell>
                      {p.starts_on ?? '—'} → {p.ends_on ?? '—'}
                    </TableCell>
                    <TableCell className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => setSelected(p.id)}>
                        Programmes
                      </Button>
                      {manage && p.status === 'proposed' && (
                        <Button
                          size="sm"
                          onClick={() => setPartnershipStatus(p.id, 'active').then(refresh, fail)}
                        >
                          Activate
                        </Button>
                      )}
                      {manage && p.status === 'active' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setPartnershipStatus(p.id, 'ended').then(refresh, fail)}
                        >
                          End
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
      {selected && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Linked programmes</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            {(links.data ?? []).map((l) => (
              <div key={l.id} className="flex items-center justify-between">
                <span>{progName.get(l.programme_id) ?? 'Programme'}</span>
                {manage && (
                  <NativeSelect
                    aria-label={`Contribution for ${progName.get(l.programme_id) ?? 'programme'}`}
                    value={l.contribution}
                    onChange={(e) =>
                      setContribution(l.id, e.target.value as Contribution).then(refresh, fail)
                    }
                  >
                    {(Object.keys(CONTRIBUTION_LABEL) as Contribution[]).map((c) => (
                      <option key={c} value={c}>
                        {CONTRIBUTION_LABEL[c]}
                      </option>
                    ))}
                  </NativeSelect>
                )}
                {manage && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => unlinkPartnershipProgramme(l.id).then(refresh, fail)}
                  >
                    Unlink
                  </Button>
                )}
              </div>
            ))}
            {manage && (
              <form
                className="flex items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  link.mutate()
                }}
              >
                <FormField label="Link a programme">
                  <NativeSelect value={programme} onChange={(e) => setProgramme(e.target.value)} required>
                    <option value="">Choose…</option>
                    {(programmes.data ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
                <Button type="submit">Link</Button>
              </form>
            )}
          </CardContent>
        </Card>
      )}
      {selected && (
        <PartnerStudentsPanel
          partnershipId={selected}
          code={(partnerships.data ?? []).find((p) => p.id === selected)?.registration_code ?? null}
          canDecide={can('learning.enrolments.manage')}
          canRotate={manage}
          className="mt-6"
        />
      )}
      <NominationsReview />
    </>
  )
}
