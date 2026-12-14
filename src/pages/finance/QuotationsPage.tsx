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
import {
  convertQuotation,
  createQuotation,
  listMembers,
  listQuotations,
  listTaxRates,
  sendQuotation,
} from '@/services/commercial'
import { listPeopleNames } from '@/services/learning-people'

/** Quotations: draft, send, and (after the participant accepts) turn into a draft invoice. Proposed design PD-13.3. */
export function QuotationsPage() {
  const qc = useQueryClient()
  const { can, context } = useAccess()
  const manage = can('commercial.manage')
  const orgs = (context?.memberships ?? [])
    .filter((m) => m.permissions.includes('commercial.manage'))
    .map((m) => ({ id: m.organisation.id, name: m.organisation.name }))
  const [form, setForm] = useState({
    org: '',
    participant: '',
    currency: 'INR',
    validUntil: '',
    taxRate: '',
    description: '',
    quantity: '1',
    unit: '',
  })
  const orgId = form.org || orgs[0]?.id || ''
  const quotes = useQuery({ queryKey: ['commercial', 'quotations'], queryFn: listQuotations })
  const rates = useQuery({ queryKey: ['commercial', 'tax'], queryFn: listTaxRates })
  const members = useQuery({
    queryKey: ['commercial', 'members', orgId],
    queryFn: () => listMembers(orgId),
    enabled: !!orgId && manage,
  })
  const ids = [
    ...(quotes.data ?? []).map((q) => q.participant_id),
    ...(members.data ?? []).map((m) => m.user_id),
  ]
  const names = useQuery({
    queryKey: ['commercial', 'quote-names', ids.join(',')],
    queryFn: () => listPeopleNames(ids),
    enabled: ids.length > 0,
  })
  const who = (id: string) => names.data?.get(id) ?? 'Participant'
  const refresh = () => qc.invalidateQueries({ queryKey: ['commercial'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const create = useMutation({
    mutationFn: () =>
      createQuotation({
        org: orgId,
        participant: form.participant,
        currency: form.currency,
        validUntil: form.validUntil || null,
        taxRate: form.taxRate || null,
        lines: [
          { description: form.description, quantity: Number(form.quantity), unit_amount: Number(form.unit) },
        ],
      }),
    onSuccess: () => {
      toast.success('Draft quotation saved')
      setForm({ ...form, description: '', unit: '', quantity: '1' })
      void refresh()
    },
    onError: fail,
  })
  if (quotes.isError) return <ErrorState error={quotes.error} onRetry={() => quotes.refetch()} />
  return (
    <>
      <PageHeader
        title="Quotations"
        description="Draft a quotation, send it, and when the participant accepts it, turn it into a draft invoice. Proposed design PD-13.3."
      />
      {manage && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>New quotation</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="grid gap-3 sm:grid-cols-3"
              onSubmit={(e) => {
                e.preventDefault()
                create.mutate()
              }}
            >
              {orgs.length > 1 && (
                <FormField label="Organisation">
                  <NativeSelect
                    value={orgId}
                    onChange={(e) => setForm({ ...form, org: e.target.value, participant: '', taxRate: '' })}
                  >
                    {orgs.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
              )}
              <FormField label="Addressee">
                <NativeSelect
                  value={form.participant}
                  onChange={(e) => setForm({ ...form, participant: e.target.value })}
                  required
                >
                  <option value="">Choose…</option>
                  {(members.data ?? []).map((m) => (
                    <option key={m.user_id} value={m.user_id}>
                      {who(m.user_id)}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
              <FormField label="Currency">
                <Input
                  maxLength={3}
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })}
                  required
                />
              </FormField>
              <FormField label="Valid until">
                <Input
                  type="date"
                  value={form.validUntil}
                  onChange={(e) => setForm({ ...form, validUntil: e.target.value })}
                />
              </FormField>
              <FormField label="Tax">
                <NativeSelect
                  value={form.taxRate}
                  onChange={(e) => setForm({ ...form, taxRate: e.target.value })}
                >
                  <option value="">No tax</option>
                  {(rates.data ?? [])
                    .filter((r) => r.organisation_id === null || r.organisation_id === orgId)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.percent}%)
                      </option>
                    ))}
                </NativeSelect>
              </FormField>
              <FormField label="Line description">
                <Input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  required
                />
              </FormField>
              <FormField label="Quantity">
                <Input
                  type="number"
                  min={1}
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                  required
                />
              </FormField>
              <FormField label="Unit amount">
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  required
                />
              </FormField>
              <div className="flex items-end">
                <Button type="submit" disabled={create.isPending || !form.participant}>
                  Save draft
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
      {quotes.isPending ? (
        <Skeleton className="h-32" />
      ) : quotes.data.length === 0 ? (
        <EmptyState title="No quotations" description="Quotations you draft appear here." />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Number</TableHead>
                  <TableHead>Addressee</TableHead>
                  <TableHead>Valid until</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {quotes.data.map((q) => (
                  <TableRow key={q.id}>
                    <TableCell>{q.quotation_number ?? 'Draft'}</TableCell>
                    <TableCell>{who(q.participant_id)}</TableCell>
                    <TableCell>{q.valid_until ?? '—'}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{q.status}</Badge>
                    </TableCell>
                    <TableCell>
                      {manage && q.status === 'draft' && (
                        <Button size="sm" onClick={() => sendQuotation(q.id).then(refresh, fail)}>
                          Send
                        </Button>
                      )}
                      {manage && q.status === 'accepted' && (
                        <Button
                          size="sm"
                          onClick={() =>
                            convertQuotation(q.id, null).then(() => {
                              toast.success('Draft invoice created; find it under Invoices')
                              void refresh()
                            }, fail)
                          }
                        >
                          Create draft invoice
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
    </>
  )
}
