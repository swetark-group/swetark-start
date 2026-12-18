import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAccess } from '@/features/access/AccessProvider'
import { formatDateTime, toUserMessage } from '@/lib/utils'
import {
  listOnlinePayments,
  onlinePaymentsConfigured,
  onlinePaymentsEnabled,
  setOnlinePaymentsEnabled,
} from '@/services/payments'

const money = (v: number, c: string) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: c }).format(v)

/** Online payments: the switch, whether the provider is set up, and every attempt. Proposed design PD-13.15. */
export function OnlinePaymentsPage() {
  const qc = useQueryClient()
  const { can } = useAccess()
  const admin = can('platform.administer')
  const enabled = useQuery({ queryKey: ['payments', 'enabled'], queryFn: onlinePaymentsEnabled })
  const configured = useQuery({ queryKey: ['payments', 'configured'], queryFn: onlinePaymentsConfigured })
  const list = useQuery({ queryKey: ['payments', 'list'], queryFn: listOnlinePayments })
  const toggle = useMutation({
    mutationFn: (on: boolean) => setOnlinePaymentsEnabled(on),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['payments'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const base = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '<your Supabase URL>'
  if (list.isError) return <ErrorState error={list.error} onRetry={() => list.refetch()} />
  const review = (list.data ?? []).filter((p) => p.review_note)
  return (
    <>
      <PageHeader
        title="Online payments"
        description="People pay the outstanding balance of their own issued invoice in rupees (Razorpay first). A payment is recorded on the invoice by the system only after the provider confirms it. Proposed design PD-13.15."
      />
      <Alert className="mb-4">
        <AlertDescription>
          Refunds are not automatic: to pay money back, use the provider dashboard and then record the refund
          in Credit notes and refunds. If a payment arrives for an invoice that can no longer take it, it is
          kept and flagged here for you to refund.
        </AlertDescription>
      </Alert>
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Status</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm">
          <p className="flex flex-wrap items-center gap-2">
            Provider keys on the server:{' '}
            {configured.isPending ? (
              '…'
            ) : configured.isError ? (
              <Badge variant="secondary">could not check</Badge>
            ) : (
              <Badge variant={configured.data ? 'success' : 'secondary'}>
                {configured.data ? 'present' : 'not added yet'}
              </Badge>
            )}
          </p>
          <p className="flex flex-wrap items-center gap-2">
            Pay now button for participants:{' '}
            <Badge variant={enabled.data ? 'success' : 'secondary'}>{enabled.data ? 'On' : 'Off'}</Badge>
            {admin && (
              <Button
                size="sm"
                variant="outline"
                disabled={toggle.isPending || enabled.isPending}
                onClick={() => toggle.mutate(!enabled.data)}
              >
                {enabled.data ? 'Switch off' : 'Switch on'}
              </Button>
            )}
          </p>
          <p className="text-muted-foreground">
            To set up: the Project Authority creates a Razorpay account and adds three secrets in the Supabase
            dashboard (Edge Functions, Secrets): RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and
            RAZORPAY_WEBHOOK_SECRET. Start with Razorpay test keys. In the Razorpay dashboard, add this
            webhook address and choose the events payment.captured, order.paid and payment.failed:{' '}
            <code className="break-all">{base}/functions/v1/payments</code>. Only a Super Administrator can
            switch the button on.
          </p>
        </CardContent>
      </Card>
      {review.length > 0 && (
        <Alert className="mb-4" variant="destructive">
          <AlertDescription>
            {review.length} payment{review.length === 1 ? '' : 's'} need review (see the notes below).
          </AlertDescription>
        </Alert>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Attempts</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {list.isPending ? (
            <Skeleton className="h-24" />
          ) : list.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">No online payment has been started yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Started</TableHead>
                  <TableHead>Invoice</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.data.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{formatDateTime(p.created_at)}</TableCell>
                    <TableCell>{p.invoices?.invoice_number ?? '—'}</TableCell>
                    <TableCell>{money(p.amount, p.currency)}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          p.status === 'paid'
                            ? 'success'
                            : p.status === 'failed'
                              ? 'destructive'
                              : 'secondary'
                        }
                      >
                        {p.status === 'created' ? 'not finished' : p.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-xs whitespace-normal text-xs">
                      {p.review_note ?? p.failure_message ?? ''}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  )
}
