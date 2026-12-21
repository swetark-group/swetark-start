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
import { choicePercent, feeProblem, useFeeOrganisation, useFeeTaxRates } from '@/features/course-builder/fee'
import { FeeFields } from '@/features/course-builder/FeeFields'
import { listFees, setFee } from '@/services/commercial'
import { listProgrammes } from '@/services/learning'
import { feeTotalPaise, formatRupees, paiseToPlain, percentLabel, splitGst } from './money'
import {
  approveUpiOrder,
  clearUpiQr,
  getUpiSettings,
  listUpiOrdersForReview,
  listUpiPrices,
  rejectUpiOrder,
  saveUpiSettings,
  uploadUpiQr,
  upiFileUrl,
  setUpiPrice,
  setUpiTrialOn,
  type UpiPrice,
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
        title="UPI payments"
        description="Check each UTR in your bank app before you approve. Approving enrols the student in the course at once and creates the GST invoice. See UPI_PAYMENTS.md for how it works."
      />
      <QrPanel />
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
                      {o.paid_name && (
                        <span className="block text-xs">
                          Paid as: {o.paid_name} · {formatRupees(o.paid_amount_paise ?? 0)}
                        </span>
                      )}
                      {o.proof_path && <ProofLink path={o.proof_path} />}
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
                                  `Approve ${o.order_ref}: ${formatRupees(o.amount_paise)} from ${o.paid_name ?? o.student_name}, UTR ${o.utr}? Have you checked it in your bank app?`,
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
  const feeOrg = useFeeOrganisation()
  const { rates } = useFeeTaxRates(feeOrg)
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const prices = useQuery({ queryKey: ['upi-trial', 'prices'], queryFn: listUpiPrices })
  const fees = useQuery({ queryKey: ['commercial', 'fees'], queryFn: listFees, enabled: feeOrg !== null })
  const [programme, setProgramme] = useState('')
  const [fee, setFee_] = useState('')
  const [taxChoice, setTaxChoice] = useState('')
  const [error, setError] = useState<string | null>(null)
  const percent = choicePercent(taxChoice, rates)
  const feeIssue = feeProblem(fee, percent)
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['upi-trial'] })
    void qc.invalidateQueries({ queryKey: ['commercial'] })
  }
  // The fee (without tax), the tax and the total are saved as the course fee in Finance; the total becomes the UPI price.
  const save = useMutation({
    mutationFn: () =>
      setFee({
        org: feeOrg as string,
        programme,
        currency: 'INR',
        amount: Number(fee),
        taxRateId: taxChoice || null,
      }),
    onSuccess: () => {
      setFee_('')
      setTaxChoice('')
      setProgramme('')
      invalidate()
      toast.success('Price saved')
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const remove = useMutation({
    mutationFn: (v: { id: string; paise: number }) => setUpiPrice(v.id, v.paise, false),
    onSuccess: invalidate,
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const published = (programmes.data ?? []).filter((p) => p.status === 'published')
  const feeOf = (id: string) => (fees.data ?? []).find((f) => f.programme_id === id && f.currency === 'INR')
  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Prices (fee, tax and the total the student pays)</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 text-sm">
        <p className="text-muted-foreground">
          Only programmes with a price here can be bought with UPI. Enter the fee without tax and choose the
          tax; the total is what the student pays by UPI, and the tax invoice splits that total at the chosen
          rate. It is saved as the course fee under Finance → Fees and tax, and a fee saved there (or when
          creating a course) sets the price here. For these programmes the free Enrol button is replaced by
          Enrol now, which opens the payment window. Approved students on a free-for-students course never
          pay. To test, use a total of 1 rupee.
        </p>
        {feeOrg === null ? (
          <p className="text-muted-foreground">
            Setting a price needs the Finance permission to manage fees (commercial.manage).
          </p>
        ) : (
          <form
            className="grid items-start gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              const total = feeTotalPaise(fee, percent)
              if (!programme || fee.trim() === '' || total === null || feeIssue !== null || total < 100) {
                setError(feeIssue ?? 'Choose a programme and enter a fee. The total must be at least ₹1.')
                return
              }
              setError(null)
              save.mutate()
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
            <FeeFields
              fee={fee}
              onFee={setFee_}
              taxChoice={taxChoice}
              onTaxChoice={setTaxChoice}
              rates={rates}
              percent={percent}
              error={feeIssue ?? undefined}
            />
            <div>
              <Button type="submit" disabled={save.isPending}>
                {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
                Set price
              </Button>
            </div>
          </form>
        )}
        {(prices.data?.size ?? 0) > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Programme</TableHead>
                <TableHead>Fee (without tax)</TableHead>
                <TableHead>Tax</TableHead>
                <TableHead>Total</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...(prices.data ?? new Map<string, UpiPrice>()).entries()].map(([id, p]) => {
                const f = feeOf(id)
                // the fee row shown only when it is the one behind this price
                const own = f && Math.round(Number(f.total_amount) * 100) === p.paise ? f : undefined
                const taxable = own
                  ? Math.round(Number(own.amount) * 100)
                  : splitGst(p.paise, true, p.taxPercent).taxable
                return (
                  <TableRow key={id}>
                    <TableCell>{programmes.data?.find((x) => x.id === id)?.name ?? id}</TableCell>
                    <TableCell>{formatRupees(taxable)}</TableCell>
                    <TableCell>
                      {p.taxPercent > 0
                        ? `${own?.tax_name ?? 'GST'} ${percentLabel(p.taxPercent)}% · ${formatRupees(p.paise - taxable)}`
                        : 'No tax'}
                    </TableCell>
                    <TableCell>
                      <strong>{formatRupees(p.paise)}</strong>{' '}
                      <span className="text-muted-foreground">({paiseToPlain(p.paise)})</span>
                    </TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={remove.isPending}
                        onClick={() => remove.mutate({ id, paise: p.paise })}
                      >
                        Remove price
                      </Button>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}

function ProofLink({ path }: { path: string }) {
  const [busy, setBusy] = useState(false)
  return (
    <button
      type="button"
      className="block text-xs underline disabled:opacity-60"
      disabled={busy}
      onClick={async () => {
        const w = window.open('', '_blank')
        if (w) w.opener = null
        setBusy(true)
        try {
          const url = await upiFileUrl(path)
          if (w) w.location.href = url
          else window.location.href = url
        } catch (e) {
          w?.close()
          toast.error(toUserMessage(e))
        } finally {
          setBusy(false)
        }
      }}
    >
      View screenshot
    </button>
  )
}

function QrPanel() {
  const qc = useQueryClient()
  const settings = useQuery({ queryKey: ['upi-trial', 'settings'], queryFn: getUpiSettings })
  const qrPath = settings.data?.qr_path ?? null
  const image = useQuery({
    queryKey: ['upi-trial', 'qr-image', qrPath],
    queryFn: () => upiFileUrl(qrPath!),
    enabled: qrPath !== null,
    staleTime: 4 * 60_000,
  })
  const [file, setFile] = useState<File | null>(null)
  const upload = useMutation({
    mutationFn: (f: File) => uploadUpiQr(f),
    onSuccess: () => {
      toast.success('The payment QR is saved. Students see it from now on.')
      setFile(null)
      void qc.invalidateQueries({ queryKey: ['upi-trial'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const clear = useMutation({
    mutationFn: clearUpiQr,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['upi-trial'] }),
    onError: (e) => toast.error(toUserMessage(e)),
  })
  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Payment QR code</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 text-sm">
        <p className="text-muted-foreground">
          This is the QR image students scan to pay. Upload a new image at any time to replace it; orders
          already started use the new image straight away.
        </p>
        {qrPath ? (
          image.data ? (
            <img
              src={image.data}
              alt="Current payment QR"
              className="max-h-64 w-auto max-w-full rounded border bg-white object-contain p-2"
            />
          ) : (
            <Skeleton className="size-40" />
          )
        ) : (
          <p>No QR uploaded yet.</p>
        )}
        <FormField label="Upload a QR image (JPG, PNG or WebP, up to 5 MB)">
          <Input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </FormField>
        <div className="flex flex-wrap gap-2">
          <Button disabled={!file || upload.isPending} onClick={() => file && upload.mutate(file)}>
            {upload.isPending && <Loader2 className="animate-spin" aria-hidden />}
            {qrPath ? 'Replace QR' : 'Save QR'}
          </Button>
          {qrPath && (
            <Button variant="outline" disabled={clear.isPending} onClick={() => clear.mutate()}>
              Remove QR
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
