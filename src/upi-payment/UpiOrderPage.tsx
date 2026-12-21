// UPI-TRIAL. One order: pay (QR + UPI button + UTR form), and also the student's status page.
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import QRCode from 'qrcode'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateTime, toUserMessage } from '@/lib/utils'
import { formatRupees, paiseToPlain, rupeesToPaise } from './money'
import { checkUpiFile, getUpiOrder, submitPayment, upiFileUrl } from './service'
import { stateName } from './states'
import { UpiStatusBadge } from './StatusBadge'
import { buildUpiLink, isValidUtr } from './upiLink'

const REASON_TEXT: Record<string, string> = {
  bad_format: 'A UTR is exactly 12 digits, with no letters or spaces.',
  bad_name: 'Enter your full name (2 to 100 letters).',
  wrong_amount: 'The amount must be exactly the amount of this order.',
  no_proof: 'The screenshot was not received. Choose it again.',
  duplicate: 'This UTR has already been used on another order. Check it in your UPI app.',
  too_many_attempts: 'You have used all 5 attempts for this order. Please contact the administrator.',
  expired: 'This order has expired. Please start a new order from the Courses page.',
  not_awaiting: 'This order is no longer waiting for a payment.',
}

export function UpiOrderPage() {
  const { orderId = '' } = useParams()
  const qc = useQueryClient()
  const order = useQuery({
    queryKey: ['upi-trial', 'order', orderId],
    queryFn: () => getUpiOrder(orderId),
    refetchInterval: (q) => (q.state.data?.status === 'pending_review' ? 20_000 : false),
  })
  const [utr, setUtr] = useState('')
  const [name, setName] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [errors, setErrors] = useState<{
    utr?: string
    name?: string
    amount?: string
    file?: string
    form?: string
  }>({})
  const [qrFor, setQrFor] = useState<{ link: string; url: string } | null>(null)

  const o = order.data
  const qrPath = o?.pay?.qr_path ?? null
  const uploadedQr = useQuery({
    queryKey: ['upi-trial', 'qr-image', qrPath],
    queryFn: () => upiFileUrl(qrPath!),
    enabled: qrPath !== null,
    staleTime: 4 * 60_000,
  })
  const link =
    o?.pay?.pa && o.pay.pn
      ? buildUpiLink({ pa: o.pay.pa, pn: o.pay.pn, amountPaise: o.amount_paise, orderRef: o.order_ref })
      : null
  useEffect(() => {
    let live = true
    if (link && !qrPath)
      void QRCode.toDataURL(link, { margin: 1, width: 240 }).then((url) => live && setQrFor({ link, url }))
    return () => {
      live = false
    }
  }, [link, qrPath])
  const qr = qrPath ? (uploadedQr.data ?? null) : link && qrFor?.link === link ? qrFor.url : null

  const submit = useMutation({
    mutationFn: (v: { amountPaise: number; file: File }) =>
      submitPayment(orderId, {
        utr,
        name: (name ?? o?.student_name ?? '').trim(),
        amountPaise: v.amountPaise,
        file: v.file,
      }),
    onSuccess: (r) => {
      if (r.ok) {
        toast.success('Sent for verification. We will tell you when it is approved.')
        setUtr('')
        setFile(null)
        setErrors({})
      } else {
        setErrors({
          form: `${REASON_TEXT[r.reason] ?? 'The payment was not accepted.'} Attempts left: ${r.attempts_left}.`,
        })
      }
      void qc.invalidateQueries({ queryKey: ['upi-trial'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })

  function send() {
    if (!o) return
    const e: typeof errors = {}
    const fullName = (name ?? o.student_name).trim()
    if (fullName.length < 2 || fullName.length > 100) e.name = 'Enter your full name.'
    const paise = rupeesToPaise(amount)
    if (paise === null) e.amount = 'Enter the amount you paid, for example 1180 or 1180.00.'
    else if (paise !== o.amount_paise)
      e.amount = `The amount must be exactly ${formatRupees(o.amount_paise)}.`
    if (!isValidUtr(utr)) e.utr = 'A UTR is exactly 12 digits, with no letters or spaces.'
    if (!file) e.file = 'Choose the screenshot of your payment.'
    else {
      const problem = checkUpiFile(file)
      if (problem) e.file = problem
    }
    setErrors(e)
    if (Object.keys(e).length > 0 || paise === null || !file) return
    submit.mutate({ amountPaise: paise, file })
  }

  if (order.isError) return <ErrorState error={order.error} onRetry={() => order.refetch()} />
  if (!o) return <Skeleton className="h-64" />

  return (
    <>
      <PageHeader
        title={`Payment for ${o.programme_name}`}
        description={
          <>
            Order <strong>{o.order_ref}</strong> · <UpiStatusBadge status={o.status} />
          </>
        }
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/participant/upi-orders">All my orders</Link>
          </Button>
        }
      />

      {o.status === 'awaiting_payment' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Step 1: pay {formatRupees(o.amount_paise)}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm">
              <p>
                Scan this QR code with any UPI app and pay exactly{' '}
                <strong>{formatRupees(o.amount_paise)}</strong>. Write <strong>{o.order_ref}</strong> in the
                note if your app asks for one.
              </p>
              {qr ? (
                <img
                  src={qr}
                  alt={`UPI QR code to pay ${formatRupees(o.amount_paise)}`}
                  className="max-h-80 w-auto max-w-full rounded border bg-white object-contain p-2"
                />
              ) : qrPath || link ? (
                <Skeleton className="size-60" />
              ) : (
                <Alert variant="destructive">
                  <AlertDescription>
                    The payment QR is not set up yet. Please contact the administrator.
                  </AlertDescription>
                </Alert>
              )}
              <p className="text-muted-foreground">
                Paying from the same phone? Take a screenshot of this QR code, then open your UPI app, choose
                scan, and pick the screenshot from your gallery.
              </p>
              {o.pay?.pa && (
                <div className="flex flex-wrap items-center gap-2">
                  <span>
                    Or pay to the UPI ID <strong className="break-all">{o.pay.pa}</strong>
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      void navigator.clipboard
                        ?.writeText(o.pay?.pa ?? '')
                        .then(() => toast.success('UPI ID copied'))
                        .catch(() => toast.error('Could not copy. Select the UPI ID and copy it.'))
                    }}
                  >
                    Copy UPI ID
                  </Button>
                </div>
              )}
              {link && (
                <div className="grid gap-1">
                  <Button asChild variant="outline" className="w-fit">
                    <a href={link}>Open my UPI app (on a phone)</a>
                  </Button>
                  <p className="text-muted-foreground">
                    If your app shows a payment alert such as &ldquo;may fail as per UPI risk policy&rdquo;,
                    that message comes from the UPI app, not from this site. Use the QR code or the UPI ID
                    above instead.
                  </p>
                </div>
              )}
              <p className="text-muted-foreground">This order expires on {formatDateTime(o.expires_at)}.</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Step 2: send your payment for verification</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm">
              <form
                className="grid gap-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  send()
                }}
              >
                <FormField label="Your name" error={errors.name}>
                  <Input
                    value={name ?? o.student_name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                  />
                </FormField>
                <FormField
                  label="Amount paid (rupees)"
                  error={errors.amount}
                  description={`This order is ${paiseToPlain(o.amount_paise)}`}
                >
                  <Input
                    inputMode="decimal"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder={paiseToPlain(o.amount_paise)}
                  />
                </FormField>
                <FormField label="UTR / transaction ID (12 digits)" error={errors.utr}>
                  <Input
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={12}
                    value={utr}
                    onChange={(e) => setUtr(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456789012"
                  />
                </FormField>
                <FormField
                  label="Screenshot of the payment"
                  error={errors.file}
                  description="A photo (JPG, PNG, WebP) or PDF, up to 5 MB"
                >
                  <Input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  />
                </FormField>
                {errors.form && (
                  <Alert variant="destructive" role="alert">
                    <AlertDescription>{errors.form}</AlertDescription>
                  </Alert>
                )}
                <p className="text-muted-foreground">Attempts left: {o.attempts_left} of 5</p>
                <Button type="submit" disabled={submit.isPending || o.attempts_left === 0} className="w-fit">
                  {submit.isPending && <Loader2 className="animate-spin" aria-hidden />}
                  Send for verification
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {o.status === 'pending_review' && (
        <Alert role="status">
          <AlertTitle>Your payment is under review</AlertTitle>
          <AlertDescription>
            We received your payment (UTR <strong>{o.utr}</strong>) on {formatDateTime(o.submitted_at)}. An
            administrator checks it against the bank statement. You will get a notification when it is
            decided. This page updates by itself.
          </AlertDescription>
        </Alert>
      )}

      {o.status === 'paid' && (
        <Alert role="status">
          <AlertTitle>Payment approved</AlertTitle>
          <AlertDescription className="grid gap-2">
            <span>You are enrolled in {o.programme_name}.</span>
            <span className="flex flex-wrap gap-4">
              <Link className="underline" to="/participant/learning">
                Open the course in My learning
              </Link>
              <Link className="underline" to={`/participant/upi-orders/${o.id}/invoice`}>
                View the invoice
              </Link>
            </span>
          </AlertDescription>
        </Alert>
      )}

      {o.status === 'rejected' && (
        <Alert variant="destructive" role="status">
          <AlertTitle>Payment not accepted</AlertTitle>
          <AlertDescription className="grid gap-2">
            <span>Reason: {o.reject_reason}</span>
            <Link className="underline" to="/participant/courses">
              Go back to the courses to start a new order
            </Link>
          </AlertDescription>
        </Alert>
      )}

      {o.status === 'expired' && (
        <Alert role="status">
          <AlertTitle>This order expired</AlertTitle>
          <AlertDescription>
            Unpaid orders expire after 24 hours. If you already paid, contact the administrator with your UTR.
            Otherwise{' '}
            <Link className="underline" to="/participant/courses">
              start a new order
            </Link>
            .
          </AlertDescription>
        </Alert>
      )}

      <p className="mt-4 text-xs text-muted-foreground">
        Order {o.order_ref} · {formatRupees(o.amount_paise)}
        {o.tax_percent > 0 ? ' incl. GST' : ''} · state: {stateName(o.state_code)} · started{' '}
        {formatDateTime(o.created_at)}
      </p>
    </>
  )
}
