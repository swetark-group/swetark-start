import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { toUserMessage } from '@/lib/utils'
import { decideQuotation, listInvoices, listPayments, listQuotations } from '@/services/commercial'

export function MyInvoicesPage() {
  const invoices = useQuery({ queryKey: ['commercial', 'invoices'], queryFn: listInvoices })
  const payments = useQuery({ queryKey: ['commercial', 'payments'], queryFn: listPayments })
  const quotes = useQuery({ queryKey: ['commercial', 'quotations'], queryFn: listQuotations })
  const qc = useQueryClient()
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
        description="Invoices addressed to you and the payments recorded against them. Payments are recorded by Swetark staff; there is no online payment here. Proposed design PD-13."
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
