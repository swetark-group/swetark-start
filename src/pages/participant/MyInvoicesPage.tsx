import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { listInvoices, listPayments } from '@/services/commercial'

export function MyInvoicesPage() {
  const invoices = useQuery({ queryKey: ['commercial', 'invoices'], queryFn: listInvoices })
  const payments = useQuery({ queryKey: ['commercial', 'payments'], queryFn: listPayments })
  if (invoices.isError) return <ErrorState error={invoices.error} onRetry={() => invoices.refetch()} />
  const fmt = (v: number | null, c: string) =>
    v == null ? '—' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: c }).format(v)
  return (
    <>
      <PageHeader
        title="My invoices"
        description="Invoices addressed to you and the payments recorded against them. Payments are recorded by Swetark staff; there is no online payment here. Proposed design PD-13."
      />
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
                      <TableCell>{fmt(i.total_amount, i.currency)}</TableCell>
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
