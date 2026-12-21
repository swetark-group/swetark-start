// UPI-TRIAL. GST invoice of an approved order (printable). Amounts are shown from whole paise stored by the database.
import { useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate } from '@/lib/utils'
import { formatRupees, percentLabel } from './money'
import { getUpiInvoice } from './service'
import { stateName } from './states'

export function UpiInvoicePage() {
  const { orderId = '' } = useParams()
  const inv = useQuery({ queryKey: ['upi-trial', 'invoice', orderId], queryFn: () => getUpiInvoice(orderId) })
  if (inv.isError) return <ErrorState error={inv.error} onRetry={() => inv.refetch()} />
  const i = inv.data
  if (!i) return <Skeleton className="h-64" />
  const intra = i.igst_paise === 0
  const hasTax = i.tax_percent > 0
  const rate = percentLabel(i.tax_percent)
  const half = percentLabel(i.tax_percent / 2)
  return (
    <>
      <PageHeader
        title="Tax invoice"
        description="Paid by UPI and approved by the administrator."
        actions={
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            Print
          </Button>
        }
      />
      <Card>
        <CardContent className="grid gap-4 pt-6 text-sm">
          <div className="flex flex-wrap justify-between gap-4">
            <div>
              <p className="text-base font-semibold">{i.supplier_name}</p>
              <p>{i.supplier_address}</p>
              <p>GSTIN: {i.supplier_gstin}</p>
              <p>State: {stateName(i.supplier_state_code)}</p>
            </div>
            <div className="text-right">
              <p className="text-base font-semibold">{i.invoice_number}</p>
              <p>Date: {formatDate(i.issued_at)}</p>
              <p>Order: {i.order_ref}</p>
              {i.utr && <p>UPI reference (UTR): {i.utr}</p>}
            </div>
          </div>
          <div>
            <p className="font-medium">Billed to</p>
            <p>{i.buyer_name}</p>
            {i.buyer_email && <p>{i.buyer_email}</p>}
            <p>Place of supply: {stateName(i.buyer_state_code)}</p>
          </div>
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b">
                <th className="py-2">Description</th>
                <th className="py-2">SAC</th>
                <th className="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b">
                <td className="py-2">{i.description}</td>
                <td className="py-2">{i.sac}</td>
                <td className="py-2 text-right">{formatRupees(i.taxable_paise)}</td>
              </tr>
              {!hasTax ? null : intra ? (
                <>
                  <tr>
                    <td className="py-1" colSpan={2}>
                      CGST {half}%
                    </td>
                    <td className="py-1 text-right">{formatRupees(i.cgst_paise)}</td>
                  </tr>
                  <tr>
                    <td className="py-1" colSpan={2}>
                      SGST {half}%
                    </td>
                    <td className="py-1 text-right">{formatRupees(i.sgst_paise)}</td>
                  </tr>
                </>
              ) : (
                <tr>
                  <td className="py-1" colSpan={2}>
                    IGST {rate}%
                  </td>
                  <td className="py-1 text-right">{formatRupees(i.igst_paise)}</td>
                </tr>
              )}
              <tr className="border-t font-semibold">
                <td className="py-2" colSpan={2}>
                  {hasTax ? 'Total (incl. GST)' : 'Total'}
                </td>
                <td className="py-2 text-right">{formatRupees(i.total_paise)}</td>
              </tr>
            </tbody>
          </table>
          {hasTax && (
            <p className="text-muted-foreground">
              Taxable value = total × 100 ÷ {percentLabel(100 + i.tax_percent)}, rounded to the nearest paisa.
              GST = total − taxable value.
            </p>
          )}
        </CardContent>
      </Card>
    </>
  )
}
