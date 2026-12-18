import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAccess } from '@/features/access/AccessProvider'
import { defaultRevenuePeriod, totalsByCurrency } from '@/features/finance/revenue-totals'
import { toUserMessage } from '@/lib/utils'
import { clearRevenueSchedule, revenueRecognition, setRevenueSchedule } from '@/services/commercial'

const money = (v: number, c: string) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: c }).format(v)

/** Revenue recognition report (proposed design PD-13.12): a day-by-day spread of each invoice's net amount over its service period. A report, not accounting entries. */
export function RevenuePage() {
  const qc = useQueryClient()
  const { can } = useAccess()
  const manage = can('commercial.manage')
  const [period, setPeriod] = useState(defaultRevenuePeriod)
  const [edit, setEdit] = useState<{ id: string; start: string; end: string } | null>(null)
  const ok = !!period.start && !!period.end && period.end >= period.start
  const rows = useQuery({
    queryKey: ['commercial', 'revenue', period.start, period.end],
    queryFn: () => revenueRecognition(period.start, period.end),
    enabled: ok,
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ['commercial', 'revenue'] })
  const save = useMutation({
    mutationFn: () => setRevenueSchedule(edit!.id, edit!.start, edit!.end),
    onSuccess: () => {
      toast.success('Service period saved')
      setEdit(null)
      void refresh()
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const clear = useMutation({
    mutationFn: (id: string) => clearRevenueSchedule(id),
    onSuccess: () => {
      toast.success('Service period cleared')
      void refresh()
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const totals = totalsByCurrency(rows.data ?? [])
  return (
    <>
      <PageHeader
        title="Revenue recognition"
        description="Shows how much of each issued invoice counts as revenue in a period. Proposed design PD-13.12."
      />
      <Alert className="mb-4">
        <AlertDescription>
          This is a report, not accounting entries, and the method is a proposed policy that your finance team
          must confirm. Each issued invoice is counted before tax and after any discount, reduced in
          proportion by approved credit notes. With a service period, the amount is spread evenly day by day
          over it; without one, all of it counts on the issue date. Amounts stay in their own currency;
          nothing is converted. Draft and void invoices are left out.
        </AlertDescription>
      </Alert>
      <Card className="mb-6">
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <FormField label="From">
            <Input
              type="date"
              value={period.start}
              onChange={(e) => setPeriod({ ...period, start: e.target.value })}
            />
          </FormField>
          <FormField label="To">
            <Input
              type="date"
              value={period.end}
              onChange={(e) => setPeriod({ ...period, end: e.target.value })}
            />
          </FormField>
        </CardContent>
      </Card>
      {!ok ? (
        <p role="alert" className="text-sm">
          Choose a period that ends on or after its start.
        </p>
      ) : rows.isError ? (
        <ErrorState error={rows.error} onRetry={() => rows.refetch()} />
      ) : rows.isPending ? (
        <Skeleton className="h-32" />
      ) : (
        <>
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Totals for the period</CardTitle>
            </CardHeader>
            <CardContent>
              {totals.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nothing to report for this period.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Currency</TableHead>
                      <TableHead className="text-right">Recognised before</TableHead>
                      <TableHead className="text-right">Recognised in the period</TableHead>
                      <TableHead className="text-right">Still deferred at the end</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {totals.map((t) => (
                      <TableRow key={t.currency}>
                        <TableCell>{t.currency}</TableCell>
                        <TableCell className="text-right">{money(t.before, t.currency)}</TableCell>
                        <TableCell className="text-right font-medium">
                          {money(t.inPeriod, t.currency)}
                        </TableCell>
                        <TableCell className="text-right">{money(t.deferred, t.currency)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>By invoice</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              {rows.data.length === 0 ? (
                <EmptyState title="No issued invoices with an amount to recognise" />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice</TableHead>
                      <TableHead>Organisation</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead className="text-right">Net amount</TableHead>
                      <TableHead className="text-right">Before</TableHead>
                      <TableHead className="text-right">In the period</TableHead>
                      <TableHead className="text-right">Deferred at end</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.data.map((r) => (
                      <TableRow key={r.invoice_id}>
                        <TableCell className="font-medium">{r.invoice_number}</TableCell>
                        <TableCell>{r.organisation_name}</TableCell>
                        <TableCell>
                          {r.method}
                          {r.service_start && (
                            <span className="block text-xs text-muted-foreground">
                              {r.service_start} to {r.service_end}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">{money(r.basis, r.currency)}</TableCell>
                        <TableCell className="text-right">{money(r.recognised_before, r.currency)}</TableCell>
                        <TableCell className="text-right font-medium">
                          {money(r.recognised_in_period, r.currency)}
                        </TableCell>
                        <TableCell className="text-right">{money(r.deferred_at_end, r.currency)}</TableCell>
                        <TableCell className="text-right">
                          {manage && (
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  setEdit({
                                    id: r.invoice_id,
                                    start: r.service_start ?? '',
                                    end: r.service_end ?? '',
                                  })
                                }
                              >
                                Service period
                              </Button>
                              {r.service_start && (
                                <Button size="sm" variant="ghost" onClick={() => clear.mutate(r.invoice_id)}>
                                  Clear
                                </Button>
                              )}
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}
      {edit && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Set the service period</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end gap-3">
            <FormField label="Service starts">
              <Input
                type="date"
                value={edit.start}
                onChange={(e) => setEdit({ ...edit, start: e.target.value })}
              />
            </FormField>
            <FormField label="Service ends">
              <Input
                type="date"
                value={edit.end}
                onChange={(e) => setEdit({ ...edit, end: e.target.value })}
              />
            </FormField>
            <Button disabled={!edit.start || !edit.end || save.isPending} onClick={() => save.mutate()}>
              Save period
            </Button>
            <Button variant="ghost" onClick={() => setEdit(null)}>
              Cancel
            </Button>
          </CardContent>
        </Card>
      )}
    </>
  )
}
