import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { useAccess } from '@/features/access/AccessProvider'
import { toUserMessage } from '@/lib/utils'
import {
  METHOD_LABEL,
  decideCreditNote,
  decideRefund,
  listCreditNotes,
  listInvoices,
  listPayments,
  listRefunds,
  requestRefund,
  type PaymentMethod,
} from '@/services/commercial'

/** Credit notes and refunds. Requested by finance staff; approved or rejected by a Super Administrator only. Proposed designs PD-13.4, PD-13.5. */
export function AdjustmentsPage() {
  const qc = useQueryClient()
  const { can } = useAccess()
  const approver = can('commercial.credit.approve')
  const recorder = can('payments.record')
  const credits = useQuery({ queryKey: ['commercial', 'credits'], queryFn: listCreditNotes })
  const refunds = useQuery({ queryKey: ['commercial', 'refunds'], queryFn: listRefunds })
  const invoices = useQuery({ queryKey: ['commercial', 'invoices'], queryFn: listInvoices })
  const payments = useQuery({ queryKey: ['commercial', 'payments'], queryFn: listPayments })
  const [note, setNote] = useState<Record<string, string>>({})
  const [rf, setRf] = useState({
    payment: '',
    amount: '',
    method: 'bank_transfer' as PaymentMethod,
    reference: '',
    reason: '',
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ['commercial'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const num = (id: string) => invoices.data?.find((i) => i.id === id)?.invoice_number ?? 'Invoice'
  const cur = (id: string) => invoices.data?.find((i) => i.id === id)?.currency ?? ''
  if (credits.isError) return <ErrorState error={credits.error} onRetry={() => credits.refetch()} />
  const live = (payments.data ?? []).filter((p) => !p.reversed_at)
  return (
    <>
      <PageHeader
        title="Credit notes and refunds"
        description="A credit note lowers what a participant owes; a refund records money paid back (manually, no gateway). Only a Super Administrator can approve, and never their own request. Proposed designs PD-13.4 and PD-13.5."
      />
      {!approver && (
        <Alert className="mb-4">
          <AlertDescription>
            You can request adjustments. A Super Administrator decides them.
          </AlertDescription>
        </Alert>
      )}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Credit notes</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm">
          {(credits.data ?? []).length === 0 && (
            <p className="text-muted-foreground">None yet. Request one from an invoice.</p>
          )}
          {(credits.data ?? []).map((c) => (
            <div key={c.id} className="flex flex-wrap items-center gap-2 border-b pb-2">
              <span>
                {c.credit_number ?? 'Requested'} · {num(c.invoice_id)} · {cur(c.invoice_id)} {c.amount} ·{' '}
                {c.reason}
              </span>
              <Badge variant="outline">{c.status}</Badge>
              {approver && c.status === 'requested' && (
                <>
                  <Input
                    aria-label="Decision note"
                    className="w-48"
                    placeholder="Note (optional)"
                    value={note[c.id] ?? ''}
                    onChange={(e) => setNote({ ...note, [c.id]: e.target.value })}
                  />
                  <Button
                    size="sm"
                    onClick={() => decideCreditNote(c.id, true, note[c.id] ?? null).then(refresh, fail)}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => decideCreditNote(c.id, false, note[c.id] ?? null).then(refresh, fail)}
                  >
                    Reject
                  </Button>
                </>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Refunds</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm">
          {(refunds.data ?? []).length === 0 && <p className="text-muted-foreground">None yet.</p>}
          {(refunds.data ?? []).map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-2 border-b pb-2">
              <span>
                {num(r.invoice_id)} · {cur(r.invoice_id)} {r.amount} ·{' '}
                {METHOD_LABEL[r.method as PaymentMethod]} · {r.reason}
              </span>
              <Badge variant="outline">{r.status}</Badge>
              {approver && r.status === 'requested' && (
                <>
                  <Input
                    aria-label="Decision note"
                    className="w-48"
                    placeholder="Note (optional)"
                    value={note[r.id] ?? ''}
                    onChange={(e) => setNote({ ...note, [r.id]: e.target.value })}
                  />
                  <Button
                    size="sm"
                    onClick={() => decideRefund(r.id, true, note[r.id] ?? null).then(refresh, fail)}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => decideRefund(r.id, false, note[r.id] ?? null).then(refresh, fail)}
                  >
                    Reject
                  </Button>
                </>
              )}
            </div>
          ))}
          {recorder && (
            <form
              className="flex flex-wrap items-end gap-2 pt-2"
              onSubmit={(e) => {
                e.preventDefault()
                requestRefund({
                  paymentId: rf.payment,
                  amount: Number(rf.amount),
                  method: rf.method,
                  reference: rf.reference || null,
                  reason: rf.reason,
                }).then(() => {
                  toast.success('Refund requested; a Super Administrator must approve it')
                  setRf({ ...rf, amount: '', reference: '', reason: '' })
                  void refresh()
                }, fail)
              }}
            >
              <NativeSelect
                aria-label="Payment to refund"
                value={rf.payment}
                onChange={(e) => setRf({ ...rf, payment: e.target.value })}
                required
              >
                <option value="">Payment…</option>
                {live.map((p) => (
                  <option key={p.id} value={p.id}>
                    {num(p.invoice_id)} · {p.amount} · {p.received_on}
                  </option>
                ))}
              </NativeSelect>
              <Input
                aria-label="Refund amount"
                className="w-28"
                type="number"
                min={0}
                step="0.01"
                placeholder="Amount"
                value={rf.amount}
                onChange={(e) => setRf({ ...rf, amount: e.target.value })}
                required
              />
              <NativeSelect
                aria-label="Method"
                value={rf.method}
                onChange={(e) => setRf({ ...rf, method: e.target.value as PaymentMethod })}
              >
                {Object.entries(METHOD_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </NativeSelect>
              <Input
                aria-label="Reference"
                className="w-36"
                placeholder="Reference"
                value={rf.reference}
                onChange={(e) => setRf({ ...rf, reference: e.target.value })}
              />
              <Input
                aria-label="Reason"
                className="w-56"
                placeholder="Reason"
                value={rf.reason}
                onChange={(e) => setRf({ ...rf, reason: e.target.value })}
                required
              />
              <Button type="submit" size="sm">
                Request refund
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </>
  )
}
