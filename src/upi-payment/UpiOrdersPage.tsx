// UPI-TRIAL. The student's list of their UPI orders.
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDateTime } from '@/lib/utils'
import { formatRupees } from './money'
import { listMyUpiOrders } from './service'
import { UpiStatusBadge } from './StatusBadge'

export function UpiOrdersPage() {
  const orders = useQuery({ queryKey: ['upi-trial', 'orders'], queryFn: listMyUpiOrders })
  return (
    <>
      <PageHeader
        title="My UPI orders"
        description="Courses you bought by UPI, and what happened to each payment. (Temporary trial.)"
      />
      {orders.isError ? (
        <ErrorState error={orders.error} onRetry={() => orders.refetch()} />
      ) : orders.isPending ? (
        <Skeleton className="h-32" />
      ) : (orders.data ?? []).length === 0 ? (
        <EmptyState title="No orders yet" description="Use Enrol now on the Courses page." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Order</TableHead>
              <TableHead>Course</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Started</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {(orders.data ?? []).map((o) => (
              <TableRow key={o.id}>
                <TableCell>{o.order_ref}</TableCell>
                <TableCell>{o.programme_name}</TableCell>
                <TableCell>{formatRupees(o.amount_paise)}</TableCell>
                <TableCell>
                  <UpiStatusBadge status={o.status} />
                </TableCell>
                <TableCell>{formatDateTime(o.created_at)}</TableCell>
                <TableCell>
                  <Link className="underline" to={`/participant/upi-orders/${o.id}`}>
                    Open
                  </Link>
                  {o.status === 'paid' && (
                    <>
                      {' · '}
                      <Link className="underline" to={`/participant/upi-orders/${o.id}/invoice`}>
                        Invoice
                      </Link>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </>
  )
}
