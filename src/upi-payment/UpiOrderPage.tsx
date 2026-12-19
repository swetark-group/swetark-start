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
import { formatRupees } from './money'
import { getUpiOrder, submitUtr } from './service'
import { stateName } from './states'
import { UpiStatusBadge } from './StatusBadge'
import { buildUpiLink, isValidUtr } from './upiLink'

const REASON_TEXT: Record<string, string> = {
  bad_format: 'A UTR is exactly 12 digits, with no letters or spaces.',
  duplicate: 'This UTR has already been used on another order. Check it in your UPI app.',
  too_many_attempts: 'You have used all 5 attempts for this order. Please contact the administrator.',
  expired: 'This order has expired. Please start a new order from the Courses page.',
  not_awaiting: 'This order is no longer waiting for a payment reference.',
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
  const [formError, setFormError] = useState<string | null>(null)
  const [qrFor, setQrFor] = useState<{ link: string; url: string } | null>(null)

  const o = order.data
  const link =
    o?.pay?.pa && o.pay.pn
      ? buildUpiLink({ pa: o.pay.pa, pn: o.pay.pn, amountPaise: o.amount_paise, orderRef: o.order_ref })
      : null
  useEffect(() => {
    let live = true
    if (link)
      void QRCode.toDataURL(link, { margin: 1, width: 240 }).then((url) => live && setQrFor({ link, url }))
    return () => {
      live = false
    }
  }, [link])
  const qr = link && qrFor?.link === link ? qrFor.url : null

  const submit = useMutation({
    mutationFn: () => submitUtr(orderId, utr),
    onSuccess: (r) => {
      if (r.ok) {
        toast.success('Thank you. Your payment is now under review.')
        setUtr('')
        setFormError(null)
      } else {
        setFormError(
          `${REASON_TEXT[r.reason] ?? 'The UTR was not accepted.'} Attempts left: ${r.attempts_left}.`,
        )
      }
      void qc.invalidateQueries({ queryKey: ['upi-trial'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })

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
                Pay exactly <strong>{formatRupees(o.amount_paise)}</strong> and write the order ID{' '}
                <strong>{o.order_ref}</strong> in the note if your app asks for one. A different amount will
                not be accepted.
              </p>
              {qr ? (
                <img
                  src={qr}
                  alt={`UPI QR code to pay ${formatRupees(o.amount_paise)}`}
                  width={240}
                  height={240}
                />
              ) : (
                <Skeleton className="size-60" />
              )}
              {link && (
                <Button asChild className="w-fit">
                  <a href={link}>Pay with UPI app</a>
                </Button>
              )}
              <p className="text-muted-foreground">
                On a phone, press the button. On a computer, scan the QR code with any UPI app. This order
                expires on {formatDateTime(o.expires_at)}.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Step 2: enter your UPI transaction ID</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm">
              <p>
                After paying, find the 12-digit UTR (also called UPI reference number) in your UPI app and
                enter it here.
              </p>
              <form
                className="grid gap-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!isValidUtr(utr)) {
                    setFormError('A UTR is exactly 12 digits, with no letters or spaces.')
                    return
                  }
                  setFormError(null)
                  submit.mutate()
                }}
              >
                <FormField
                  label="UTR (12 digits)"
                  error={formError ?? undefined}
                  description={`Attempts left: ${o.attempts_left} of 5`}
                >
                  <Input
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={12}
                    value={utr}
                    onChange={(e) => setUtr(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456789012"
                  />
                </FormField>
                <Button type="submit" disabled={submit.isPending || o.attempts_left === 0} className="w-fit">
                  {submit.isPending && <Loader2 className="animate-spin" aria-hidden />}
                  Submit for review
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
            We received your UTR <strong>{o.utr}</strong> on {formatDateTime(o.submitted_at)}. An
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
        Order {o.order_ref} · {formatRupees(o.amount_paise)} incl. GST · state: {stateName(o.state_code)} ·
        started {formatDateTime(o.created_at)}
      </p>
    </>
  )
}
