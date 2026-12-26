import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/AuthProvider'
import { Button } from '@/components/ui/button'
import { toUserMessage } from '@/lib/utils'
import { decideQuotation, listMyInvoices, listMyQuotations, listPayments } from '@/services/commercial'
import { onlinePaymentsEnabled, payInvoiceOnline } from '@/services/payments'
import { useMutation } from '@tanstack/react-query'

export function MyInvoicesPage() {
  const { user } = useAuth()
  const invoices = useQuery({
    queryKey: ['commercial', 'invoices', 'mine', user?.id],
    queryFn: () => listMyInvoices(user!.id),
    enabled: !!user,
  })
  const payments = useQuery({ queryKey: ['commercial', 'payments'], queryFn: listPayments })
  const quotes = useQuery({
    queryKey: ['commercial', 'quotations', 'mine', user?.id],
    queryFn: () => listMyQuotations(user!.id),
    enabled: !!user,
  })
  const qc = useQueryClient()
  const online = useQuery({ queryKey: ['payments', 'enabled'], queryFn: onlinePaymentsEnabled })
  const pay = useMutation({
    mutationFn: (invoiceId: string) => payInvoiceOnline(invoiceId),
    onSuccess: (r) => {
      if (r === 'paid') toast.success('Payment received. Thank you.')
      void qc.invalidateQueries({ queryKey: ['commercial'] })
    },
    onError: (e: unknown) => {
      toast.error(toUserMessage(e))
      void qc.invalidateQueries({ queryKey: ['commercial'] })
    },
  })
  const answer = (id: string, accept: boolean) =>
    decideQuotation(id, accept).then(
      () => qc.invalidateQueries({ queryKey: ['commercial'] }),
      (e: unknown) => toast.error(toUserMessage(e)),
    )
  if (invoices.isError) return <ErrorState error={invoices.error} onRetry={() => invoices.refetch()} />
  const fmt = (v: number | null, c: string) =>
    v == null ? '—' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: c }).format(v)
  return (
    <>
      <PageHeader
        title="My invoices"
        description="Invoices addressed to you and the payments recorded against them. You can pay an issued invoice online when online payment is switched on, or pay another way and Swetark staff record it. Proposed design PD-13."
      />
      {(quotes.data ?? []).length > 0 && (
        <Card className="mb-6">
          <CardContent className="grid gap-2 p-4 text-sm">
            <p className="font-medium">Quotations for you</p>
            {(quotes.data ?? []).map((q) => (
              <div key={q.id} className="flex flex-wrap items-center gap-2">
                <span>
                  {q.quotation_number} · valid until {q.valid_until ?? 'no date'}
                </span>
                <Badge variant="outline">{q.status}</Badge>
                {q.status === 'sent' && (
                  <>
                    <Button size="sm" onClick={() => answer(q.id, true)}>
                      Accept
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => answer(q.id, false)}>
                      Decline
                    </Button>
                  </>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
      {invoices.isPending ? (
        <Skeleton className="h-32" />
      ) : invoices.data.length === 0 ? (
        <EmptyState title="No invoices" description="Invoices issued to you appear here." />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Number</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Paid</TableHead>
                  <TableHead>Due</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.data.map((i) => {
                  const paid = (payments.data ?? [])
                    .filter((p) => p.invoice_id === i.id && !p.reversed_at)
                    .reduce((a, p) => a + p.amount, 0)
                  return (
                    <TableRow key={i.id}>
                      <TableCell>{i.invoice_number}</TableCell>
                      <TableCell>
                        {fmt(i.total_amount, i.currency)}
                        {i.discount_amount ? (
                          <span className="text-muted-foreground block text-xs">
                            includes a discount of {fmt(i.discount_amount, i.currency)}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell>{fmt(paid, i.currency)}</TableCell>
                      <TableCell>{i.due_on ?? '—'}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{i.status.replace('_', ' ')}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {online.data === true &&
                          (i.status === 'issued' || i.status === 'part_paid') &&
                          i.currency === 'INR' && (
                            <Button size="sm" disabled={pay.isPending} onClick={() => pay.mutate(i.id)}>
                              Pay now
                            </Button>
                          )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </>
  )
}
