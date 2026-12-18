import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAccess } from '@/features/access/AccessProvider'
import { useAuth } from '@/features/auth/AuthProvider'
import { computeInvoiceTotals, type InvoiceDiscount } from '@/lib/invoice-math'
import { toUserMessage } from '@/lib/utils'
import {
  METHOD_LABEL,
  createInvoice,
  issueInvoice,
  listInvoiceLines,
  listInvoices,
  listMembers,
  listPayments,
  receivablesSummary,
  listTaxRates,
  setInvoiceDiscount,
  setInvoiceTax,
  requestCreditNote,
  reconcilePayment,
  recordPayment,
  reversePayment,
  voidInvoice,
  type PaymentMethod,
} from '@/services/commercial'
import { listPeopleNames } from '@/services/learning-people'

const money = (v: number | null, c: string) =>
  v == null ? '—' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: c }).format(v)

const today = new Date().toISOString().slice(0, 10)

export function InvoicesPage() {
  const { can, context } = useAccess()
  const { user } = useAuth()
  const manage = can('commercial.manage')
  const record = can('payments.record')
  const reconcile = can('payments.reconcile')
  const qc = useQueryClient()
  const orgs = (context?.memberships ?? [])
    .filter((m) => m.permissions.includes('commercial.manage'))
    .map((m) => ({ id: m.organisation.id, name: m.organisation.name }))
  const [form, setForm] = useState({
    org: '',
    participant: '',
    currency: 'INR',
    due_on: '',
    description: '',
    quantity: '1',
    unit_amount: '',
  })
  const [open, setOpen] = useState<string | null>(null)
  const rates = useQuery({ queryKey: ['commercial', 'tax'], queryFn: listTaxRates })
  const [credit, setCredit] = useState({ amount: '', reason: '' })
  const [pay, setPay] = useState({
    amount: '',
    method: 'bank_transfer' as PaymentMethod,
    reference: '',
    received_on: today,
  })
  const [reason, setReason] = useState<Record<string, string>>({})
  const [disc, setDisc] = useState<Record<string, { type: string; value: string; reason: string }>>({})
  const orgId = form.org || orgs[0]?.id || ''

  const invoices = useQuery({ queryKey: ['commercial', 'invoices'], queryFn: listInvoices })
  const payments = useQuery({ queryKey: ['commercial', 'payments'], queryFn: listPayments })
  const summary = useQuery({ queryKey: ['commercial', 'summary'], queryFn: receivablesSummary })
  const members = useQuery({
    queryKey: ['commercial', 'members', orgId],
    queryFn: () => listMembers(orgId),
    enabled: !!orgId && manage,
  })
  const lines = useQuery({
    queryKey: ['commercial', 'lines', open],
    queryFn: () => listInvoiceLines(open!),
    enabled: !!open,
  })
  const ids = [
    ...(invoices.data ?? []).map((i) => i.participant_id),
    ...(members.data ?? []).map((m) => m.user_id),
  ].filter((x): x is string => !!x)
  const names = useQuery({
    queryKey: ['commercial', 'people', ids.length],
    queryFn: () => listPeopleNames(ids),
    enabled: ids.length > 0,
  })
  const who = (id: string | null) => (id ? (names.data?.get(id) ?? 'Person') : '—')
  const refresh = () => qc.invalidateQueries({ queryKey: ['commercial'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))

  const create = useMutation({
    mutationFn: () =>
      createInvoice({
        organisation_id: orgId,
        participant_id: form.participant,
        currency: form.currency,
        due_on: form.due_on,
        lines: [
          {
            description: form.description,
            quantity: Number(form.quantity) || 1,
            unit_amount: Number(form.unit_amount),
          },
        ],
      }),
    onSuccess: () => {
      toast.success('Draft invoice created')
      setForm({ ...form, description: '', unit_amount: '' })
      void refresh()
    },
    onError: fail,
  })
  const addPayment = useMutation({
    mutationFn: () =>
      recordPayment({
        invoice_id: open!,
        amount: Number(pay.amount),
        method: pay.method,
        reference: pay.reference,
        received_on: pay.received_on,
      }),
    onSuccess: () => {
      toast.success('Payment recorded')
      setPay({ ...pay, amount: '', reference: '' })
      void refresh()
    },
    onError: fail,
  })

  if (invoices.isError) return <ErrorState error={invoices.error} onRetry={() => invoices.refetch()} />
  const current = invoices.data?.find((i) => i.id === open)
  const dv = current
    ? (disc[current.id] ?? {
        type: current.discount_type ?? '',
        value: current.discount_value != null ? String(current.discount_value) : '',
        reason: current.discount_reason ?? '',
      })
    : { type: '', value: '', reason: '' }
  const draftRate = current ? (rates.data ?? []).find((r) => r.id === current.tax_rate_id) : undefined
  const storedDiscount: InvoiceDiscount =
    current?.discount_type && current.discount_value != null
      ? { type: current.discount_type as 'percent' | 'amount', value: Number(current.discount_value) }
      : null
  const preview = computeInvoiceTotals(
    (lines.data ?? []).map((l) => ({ quantity: Number(l.quantity), unit_amount: Number(l.unit_amount) })),
    storedDiscount,
    draftRate ? Number(draftRate.percent) : null,
  )
  const invPayments = (payments.data ?? []).filter((p) => p.invoice_id === open)

  return (
    <>
      <PageHeader
        title="Invoices and receivables"
        description="Invoices are drafted, then issued (number and total fixed). Payments are recorded by hand, or arrive from online payment once it is set up (Online payments page), and must be reconciled by a second person. Proposed design PD-13."
      />
      <Alert className="mb-4">
        <AlertDescription>
          Amounts stay in their own currency; nothing is converted. Tax rates and fees are typed in under Fees
          and tax. Credit notes and refunds need a Super Administrator to approve them. Subscriptions are
          billed by hand from the Subscriptions page, and the Revenue recognition page reports how invoices
          count as revenue.
        </AlertDescription>
      </Alert>
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Receivables</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-1 text-sm">
          {(summary.data ?? []).length === 0 && <p className="text-muted-foreground">No issued invoices.</p>}
          {(summary.data ?? []).map((s) => (
            <p key={s.currency}>
              <strong>{s.currency}</strong>: invoiced {money(s.invoiced, s.currency)} · received{' '}
              {money(s.received, s.currency)} · outstanding {money(s.outstanding, s.currency)} · overdue{' '}
              {money(s.overdue, s.currency)} · {s.unreconciled_payments} payment(s) not yet reconciled
            </p>
          ))}
        </CardContent>
      </Card>

      {manage && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>New draft invoice</CardTitle>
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
                    onChange={(e) => setForm({ ...form, org: e.target.value, participant: '' })}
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
                  value={form.currency}
                  maxLength={3}
                  onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })}
                  required
                />
              </FormField>
              <FormField label="Due on">
                <Input
                  type="date"
                  value={form.due_on}
                  onChange={(e) => setForm({ ...form, due_on: e.target.value })}
                />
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
                  step="1"
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                />
              </FormField>
              <FormField label="Unit amount">
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.unit_amount}
                  onChange={(e) => setForm({ ...form, unit_amount: e.target.value })}
                  required
                />
              </FormField>
              <Button type="submit" className="sm:col-span-3" disabled={create.isPending || !orgId}>
                Create draft
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {invoices.isPending ? (
        <Skeleton className="h-32" />
      ) : invoices.data.length === 0 ? (
        <EmptyState title="No invoices" description="Invoices you may see appear here." />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Number</TableHead>
                  <TableHead>Addressee</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.data.map((i) => (
                  <TableRow key={i.id}>
                    <TableCell>{i.invoice_number ?? 'Draft'}</TableCell>
                    <TableCell>{who(i.participant_id)}</TableCell>
                    <TableCell>{money(i.total_amount, i.currency)}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{i.status.replace('_', ' ')}</Badge>
                    </TableCell>
                    <TableCell className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setOpen(open === i.id ? null : i.id)}
                      >
                        Details
                      </Button>
                      {manage && i.status === 'draft' && (
                        <Button
                          size="sm"
                          disabled={i.participant_id === user?.id}
                          title={
                            i.participant_id === user?.id
                              ? 'You cannot issue an invoice addressed to yourself. Void it or ask someone else to issue it.'
                              : undefined
                          }
                          onClick={() => {
                            const taxAvailable = (rates.data ?? []).some(
                              (r) => r.organisation_id === null || r.organisation_id === i.organisation_id,
                            )
                            if (
                              taxAvailable &&
                              !i.tax_rate_id &&
                              !window.confirm(
                                'No tax is set on this invoice, and tax cannot be added after it is issued. Issue without tax?',
                              )
                            )
                              return
                            issueInvoice(i.id).then(refresh, fail)
                          }}
                        >
                          Issue
                        </Button>
                      )}
                      {manage && i.status === 'draft' && i.participant_id === user?.id && (
                        <span className="text-muted-foreground self-center text-xs">
                          Addressed to you — someone else must issue it
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {current && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>{current.invoice_number ?? 'Draft invoice'}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            {current.status === 'draft' && manage && (
              <FormField label="Tax">
                <NativeSelect
                  value={current.tax_rate_id ?? ''}
                  onChange={(e) => setInvoiceTax(current.id, e.target.value || null).then(refresh, fail)}
                >
                  <option value="">No tax</option>
                  {(rates.data ?? [])
                    .filter(
                      (r) => r.organisation_id === null || r.organisation_id === current.organisation_id,
                    )
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.percent}%)
                      </option>
                    ))}
                </NativeSelect>
              </FormField>
            )}
            {current.status === 'draft' &&
              manage &&
              !(rates.data ?? []).some(
                (r) => r.organisation_id === null || r.organisation_id === current.organisation_id,
              ) && (
                <p className="text-muted-foreground text-xs">
                  No tax rates are set up for this organisation. Add one under Fees and tax.
                </p>
              )}
            {current.status === 'draft' && manage && (
              <div className="grid items-end gap-3 sm:grid-cols-4">
                <FormField label="Discount">
                  <NativeSelect
                    value={dv.type}
                    onChange={(e) => setDisc({ ...disc, [current.id]: { ...dv, type: e.target.value } })}
                  >
                    <option value="">No discount</option>
                    <option value="percent">Percent (%)</option>
                    <option value="amount">Fixed amount</option>
                  </NativeSelect>
                </FormField>
                <FormField label={dv.type === 'percent' ? 'Percent' : 'Amount'}>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    disabled={!dv.type}
                    value={dv.value}
                    onChange={(e) => setDisc({ ...disc, [current.id]: { ...dv, value: e.target.value } })}
                  />
                </FormField>
                <FormField label="Reason (optional)">
                  <Input
                    maxLength={300}
                    disabled={!dv.type}
                    value={dv.reason}
                    onChange={(e) => setDisc({ ...disc, [current.id]: { ...dv, reason: e.target.value } })}
                  />
                </FormField>
                <Button
                  variant="outline"
                  onClick={() => {
                    if (dv.type && !(Number(dv.value) > 0)) {
                      toast.error('Enter a discount above zero, or choose No discount')
                      return
                    }
                    setInvoiceDiscount(
                      current.id,
                      (dv.type || null) as 'percent' | 'amount' | null,
                      dv.type ? Number(dv.value) : null,
                      dv.type ? dv.reason || null : null,
                    ).then(() => {
                      setDisc(({ [current.id]: _gone, ...rest }) => rest)
                      toast.success(dv.type ? 'Discount saved' : 'Discount removed')
                      refresh()
                    }, fail)
                  }}
                >
                  Apply discount
                </Button>
              </div>
            )}
            {current.status === 'draft' && lines.data && (
              <p className="text-muted-foreground">
                Preview: subtotal {money(preview.subtotal, current.currency)}
                {current.discount_type && <> · discount −{money(preview.discountAmount, current.currency)}</>}
                {draftRate && (
                  <>
                    {' '}
                    · {draftRate.name} {draftRate.percent}%: {money(preview.tax, current.currency)}
                  </>
                )}{' '}
                · total {money(preview.total, current.currency)}. Final figures are fixed when the invoice is
                issued.
              </p>
            )}
            {current.status !== 'draft' && current.subtotal != null && (
              <p>
                Subtotal {money(current.subtotal, current.currency)}
                {current.discount_amount != null && (
                  <>
                    {' '}
                    · Discount{current.discount_type === 'percent' ? ` ${current.discount_value}%` : ''}: −
                    {money(current.discount_amount, current.currency)}
                    {current.discount_reason ? ` (${current.discount_reason})` : ''}
                  </>
                )}
                {current.tax_name && (
                  <>
                    {' '}
                    · {current.tax_name} {current.tax_percent}%: {money(current.tax_amount, current.currency)}
                  </>
                )}{' '}
                · Total {money(current.total_amount, current.currency)}
              </p>
            )}
            {(lines.data ?? []).map((l) => (
              <p key={l.id}>
                {l.description} · {l.quantity} × {money(l.unit_amount, current.currency)}
              </p>
            ))}
            {invPayments.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-2">
                <span>
                  {money(p.amount, current.currency)} ·{' '}
                  {p.provider ? `Online (${p.provider})` : METHOD_LABEL[p.method]} · {p.received_on}
                  {p.reference ? ` · ${p.reference}` : ''}
                </span>
                {p.reversed_at ? (
                  <Badge variant="muted">reversed: {p.reverse_reason}</Badge>
                ) : p.reconciled_at ? (
                  <Badge variant="success">reconciled</Badge>
                ) : (
                  <>
                    <Badge variant="outline">not reconciled</Badge>
                    {reconcile && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => reconcilePayment(p.id).then(refresh, fail)}
                      >
                        Reconcile
                      </Button>
                    )}
                    {record && (
                      <>
                        <Input
                          aria-label="Reversal reason"
                          className="w-40"
                          placeholder="Reason to reverse"
                          value={reason[p.id] ?? ''}
                          onChange={(e) => setReason({ ...reason, [p.id]: e.target.value })}
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => reversePayment(p.id, reason[p.id] ?? '').then(refresh, fail)}
                        >
                          Reverse
                        </Button>
                      </>
                    )}
                  </>
                )}
              </div>
            ))}
            {record && ['issued', 'part_paid'].includes(current.status) && (
              <form
                className="grid gap-2 sm:grid-cols-5"
                onSubmit={(e) => {
                  e.preventDefault()
                  addPayment.mutate()
                }}
              >
                <FormField label="Amount received">
                  <Input
                    type="number"
                    min={0.01}
                    step="0.01"
                    value={pay.amount}
                    onChange={(e) => setPay({ ...pay, amount: e.target.value })}
                    required
                  />
                </FormField>
                <FormField label="Method">
                  <NativeSelect
                    value={pay.method}
                    onChange={(e) => setPay({ ...pay, method: e.target.value as PaymentMethod })}
                  >
                    {Object.entries(METHOD_LABEL).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
                <FormField label="Reference">
                  <Input
                    value={pay.reference}
                    onChange={(e) => setPay({ ...pay, reference: e.target.value })}
                  />
                </FormField>
                <FormField label="Received on">
                  <Input
                    type="date"
                    value={pay.received_on}
                    onChange={(e) => setPay({ ...pay, received_on: e.target.value })}
                    required
                  />
                </FormField>
                <Button type="submit" className="self-end" disabled={addPayment.isPending}>
                  Record payment
                </Button>
              </form>
            )}
            {manage && ['issued', 'part_paid'].includes(current.status) && (
              <div className="flex flex-wrap items-end gap-2 border-t pt-3">
                <FormField label="Request a credit note: amount">
                  <Input
                    className="w-32"
                    type="number"
                    min={0}
                    value={credit.amount}
                    onChange={(e) => setCredit({ ...credit, amount: e.target.value })}
                  />
                </FormField>
                <FormField label="Reason">
                  <Input
                    value={credit.reason}
                    onChange={(e) => setCredit({ ...credit, reason: e.target.value })}
                  />
                </FormField>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!credit.amount || credit.reason.trim().length < 5}
                  onClick={() =>
                    requestCreditNote(current.id, Number(credit.amount), credit.reason).then(() => {
                      toast.success('Credit note requested; a Super Administrator must approve it')
                      setCredit({ amount: '', reason: '' })
                    }, fail)
                  }
                >
                  Request credit note
                </Button>
              </div>
            )}
            {manage && ['draft', 'issued'].includes(current.status) && (
              <div className="flex gap-2">
                <Input
                  aria-label="Void reason"
                  className="w-56"
                  placeholder="Reason to void"
                  value={reason[current.id] ?? ''}
                  onChange={(e) => setReason({ ...reason, [current.id]: e.target.value })}
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const what = current.invoice_number ?? 'this draft'
                    if (!window.confirm(`Void ${what}? A voided invoice cannot be used again.`)) return
                    voidInvoice(current.id, reason[current.id] ?? '').then(() => {
                      setReason(({ [current.id]: _gone, ...rest }) => rest)
                      refresh()
                    }, fail)
                  }}
                >
                  Void invoice
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </>
  )
}
