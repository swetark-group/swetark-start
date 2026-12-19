// UPI-TRIAL. Super Administrator only: review UPI payments (approve / reject), the trial switch, settings and prices.
import { useState } from 'react'
import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ReasonDialog } from '@/pages/admin/ReasonDialog'
import { formatDateTime, toUserMessage } from '@/lib/utils'
import { listProgrammes } from '@/services/learning'
import { formatRupees, paiseToPlain, rupeesToPaise } from './money'
import {
  approveUpiOrder,
  getUpiSettings,
  listUpiOrdersForReview,
  listUpiPrices,
  rejectUpiOrder,
  saveUpiSettings,
  setUpiPrice,
  setUpiTrialOn,
} from './service'
import { GST_STATES, stateName } from './states'
import { UpiStatusBadge } from './StatusBadge'
import type { UpiOrder } from './types'

export function AdminUpiOrdersPage() {
  const qc = useQueryClient()
  const [filter, setFilter] = useState('pending_review')
  const [rejecting, setRejecting] = useState<UpiOrder | null>(null)
  const orders = useQuery({
    queryKey: ['upi-trial', 'admin-orders', filter],
    queryFn: () => listUpiOrdersForReview(filter === 'all' ? null : filter),
  })
  const approve = useMutation({
    mutationFn: (id: string) => approveUpiOrder(id),
    onSuccess: () => {
      toast.success('Approved. The student is enrolled and the invoice is created.')
      void qc.invalidateQueries({ queryKey: ['upi-trial'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })

  return (
    <>
      <PageHeader
        title="UPI payments (trial)"
        description="Check each UTR in your bank app before you approve. Approving enrols the student in the course at once and creates the GST invoice. Temporary trial; see UPI_TRIAL_CHANGES.md to remove it."
      />
      <SettingsPanel />
      <PricesPanel />
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Orders</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="max-w-xs">
            <FormField label="Show">
              <NativeSelect value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="pending_review">Waiting for my review</option>
                <option value="awaiting_payment">Awaiting payment</option>
                <option value="paid">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="expired">Expired</option>
                <option value="all">All orders</option>
              </NativeSelect>
            </FormField>
          </div>
          {orders.isError ? (
            <ErrorState error={orders.error} onRetry={() => orders.refetch()} />
          ) : orders.isPending ? (
            <Skeleton className="h-32" />
          ) : (orders.data ?? []).length === 0 ? (
            <EmptyState title="Nothing here" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>UTR</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {(orders.data ?? []).map((o) => (
                  <TableRow key={o.id}>
                    <TableCell>{o.order_ref}</TableCell>
                    <TableCell>
                      {o.student_name}
                      <br />
                      <span className="text-xs text-muted-foreground">
                        {o.student_email ?? '—'} · {stateName(o.state_code)}
                      </span>
                    </TableCell>
                    <TableCell>{o.programme_name}</TableCell>
                    <TableCell>{formatRupees(o.amount_paise)}</TableCell>
                    <TableCell className="font-mono">{o.utr ?? '—'}</TableCell>
                    <TableCell>{formatDateTime(o.submitted_at ?? o.created_at)}</TableCell>
                    <TableCell>
                      <UpiStatusBadge status={o.status} />
                      {o.reject_reason && (
                        <span className="block text-xs text-muted-foreground">{o.reject_reason}</span>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {o.status === 'pending_review' && (
                        <span className="flex gap-2">
                          <Button
                            size="sm"
                            disabled={approve.isPending}
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Approve ${o.order_ref}: ${formatRupees(o.amount_paise)} from ${o.student_name}, UTR ${o.utr}? Have you checked it in your bank app?`,
                                )
                              )
                                approve.mutate(o.id)
                            }}
                          >
                            Approve
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setRejecting(o)}>
                            Reject
                          </Button>
                        </span>
                      )}
                      {o.status === 'paid' && (
                        <Link className="underline" to={`/admin/upi-orders/${o.id}/invoice`}>
                          Invoice
                        </Link>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      {rejecting && (
        <ReasonDialog
          open
          onOpenChange={(o) => !o && setRejecting(null)}
          title={`Reject ${rejecting.order_ref}`}
          description="The student sees this reason on their status page. The UTR stays reserved so it cannot be used on another order."
          confirmLabel="Reject payment"
          destructive
          onConfirm={async (reason) => {
            await rejectUpiOrder(rejecting.id, reason)
            toast.success('Rejected.')
            await qc.invalidateQueries({ queryKey: ['upi-trial'] })
          }}
        />
      )}
    </>
  )
}

function SettingsPanel() {
  const qc = useQueryClient()
  const settings = useQuery({ queryKey: ['upi-trial', 'settings'], queryFn: getUpiSettings })
  const toggle = useMutation({
    mutationFn: (on: boolean) => setUpiTrialOn(on),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['upi-trial'] }),
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const [form, setForm] = useState<{
    upi_id: string
    business_name: string
    gstin: string
    address: string
    state_code: string
  } | null>(null)
  const s = settings.data
  const f =
    form ??
    (s
      ? {
          upi_id: s.upi_id ?? '',
          business_name: s.business_name ?? '',
          gstin: s.gstin ?? '',
          address: s.supplier_address ?? '',
          state_code: s.supplier_state_code ?? '',
        }
      : null)
  const save = useMutation({
    mutationFn: () => saveUpiSettings(f!),
    onSuccess: () => {
      toast.success('Saved.')
      setForm(null)
      void qc.invalidateQueries({ queryKey: ['upi-trial'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  if (settings.isError) return <ErrorState error={settings.error} onRetry={() => settings.refetch()} />
  if (!s || !f) return <Skeleton className="mb-6 h-40" />
  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Switch and settings</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 text-sm">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            UPI payment is <strong>{s.enabled ? 'ON' : 'OFF'}</strong>.
          </span>
          <Button
            size="sm"
            variant={s.enabled ? 'outline' : 'default'}
            disabled={toggle.isPending}
            onClick={() => toggle.mutate(!s.enabled)}
          >
            {s.enabled ? 'Switch off' : 'Switch on'}
          </Button>
        </div>
        <Alert>
          <AlertDescription>
            These details appear on the QR code and on every invoice. Nothing is built in. The first two
            digits of the GSTIN must match the state.
          </AlertDescription>
        </Alert>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Your UPI ID (e.g. name@bank)">
            <Input value={f.upi_id} onChange={(e) => setForm({ ...f, upi_id: e.target.value })} />
          </FormField>
          <FormField label="Business name (shown on the payment and invoice)">
            <Input
              value={f.business_name}
              onChange={(e) => setForm({ ...f, business_name: e.target.value })}
            />
          </FormField>
          <FormField label="GSTIN">
            <Input
              value={f.gstin}
              onChange={(e) => setForm({ ...f, gstin: e.target.value.toUpperCase() })}
              maxLength={15}
            />
          </FormField>
          <FormField label="Your state">
            <NativeSelect
              value={f.state_code}
              onChange={(e) => setForm({ ...f, state_code: e.target.value })}
            >
              <option value="">Choose…</option>
              {GST_STATES.map((st) => (
                <option key={st.code} value={st.code}>
                  {st.name}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField label="Business address (on the invoice)" className="sm:col-span-2">
            <Input value={f.address} onChange={(e) => setForm({ ...f, address: e.target.value })} />
          </FormField>
        </div>
        <Button className="w-fit" disabled={save.isPending || !f.state_code} onClick={() => save.mutate()}>
          {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
          Save settings
        </Button>
      </CardContent>
    </Card>
  )
}

function PricesPanel() {
  const qc = useQueryClient()
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const prices = useQuery({ queryKey: ['upi-trial', 'prices'], queryFn: listUpiPrices })
  const [programme, setProgramme] = useState('')
  const [rupees, setRupees] = useState('')
  const [error, setError] = useState<string | null>(null)
  const save = useMutation({
    mutationFn: (v: { id: string; paise: number; active: boolean }) => setUpiPrice(v.id, v.paise, v.active),
    onSuccess: () => {
      setRupees('')
      void qc.invalidateQueries({ queryKey: ['upi-trial'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const published = (programmes.data ?? []).filter((p) => p.status === 'published')
  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Prices (what the student pays, GST included)</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 text-sm">
        <p className="text-muted-foreground">
          Only programmes with a price here can be bought with UPI. For these programmes the free Enrol button
          is replaced by Buy. To test, set a price of 1 rupee.
        </p>
        <form
          className="grid items-end gap-3 sm:grid-cols-[2fr_1fr_auto]"
          onSubmit={(e) => {
            e.preventDefault()
            const paise = rupeesToPaise(rupees)
            if (!programme || paise === null || paise < 100) {
              setError('Choose a programme and enter a price of at least ₹1 (up to two decimals).')
              return
            }
            setError(null)
            save.mutate({ id: programme, paise, active: true })
          }}
        >
          <FormField label="Programme" error={error ?? undefined}>
            <NativeSelect value={programme} onChange={(e) => setProgramme(e.target.value)}>
              <option value="">Choose…</option>
              {published.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField label="Price in rupees">
            <Input
              inputMode="decimal"
              value={rupees}
              onChange={(e) => setRupees(e.target.value)}
              placeholder="1180"
            />
          </FormField>
          <Button type="submit" disabled={save.isPending}>
            Set price
          </Button>
        </form>
        {(prices.data?.size ?? 0) > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Programme</TableHead>
                <TableHead>Price</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...(prices.data ?? new Map<string, number>()).entries()].map(([id, paise]) => (
                <TableRow key={id}>
                  <TableCell>{programmes.data?.find((p) => p.id === id)?.name ?? id}</TableCell>
                  <TableCell>
                    {formatRupees(paise)}{' '}
                    <span className="text-muted-foreground">({paiseToPlain(paise)})</span>
                  </TableCell>
                  <TableCell>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={save.isPending}
                      onClick={() => save.mutate({ id, paise, active: false })}
                    >
                      Remove price
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
