import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { useAccess } from '@/features/access/AccessProvider'
import { choicePercent, feeProblem } from '@/features/course-builder/fee'
import { FeeFields } from '@/features/course-builder/FeeFields'
import { toUserMessage } from '@/lib/utils'
import { listProgrammes } from '@/services/learning'
import { percentLabel } from '@/upi-payment/money'
import { listFees, listTaxRates, retireFee, retireTaxRate, setFee, setTaxRate } from '@/services/commercial'

/** Programme fees and tax rates. Nothing is pre-filled: every figure is typed in by an administrator (proposed designs PD-13.1, PD-13.2). */
export function PricingPage() {
  const qc = useQueryClient()
  const { can, context } = useAccess()
  const manage = can('commercial.manage')
  const [org, setOrg] = useState('')
  const [fee, setFeeForm] = useState({ programme: '', currency: 'INR', amount: '', tax: '' })
  const canShare = can('commercial.shared_rates.manage')
  const [tax, setTax] = useState({ name: '', percent: '', scope: '' })
  const taxScope = tax.scope || (canShare ? 'all' : 'org')
  const orgList = (context?.memberships ?? [])
    .filter((m) => m.permissions.includes('commercial.manage'))
    .map((m) => ({ id: m.organisation.id, name: m.organisation.name }))
  const programmes = useQuery({ queryKey: ['learning', 'programmes', 'all'], queryFn: listProgrammes })
  const fees = useQuery({ queryKey: ['commercial', 'fees'], queryFn: listFees })
  const rates = useQuery({ queryKey: ['commercial', 'tax'], queryFn: listTaxRates })
  // the saved rates this fee's organisation may use: its own and the shared ones
  const feeRates = (rates.data ?? [])
    .filter((t) => t.organisation_id === null || t.organisation_id === org)
    .map((t) => ({ id: t.id, name: t.name, percent: Number(t.percent) }))
  // a tax chosen for another organisation is ignored when the organisation changes
  const feeTax = feeRates.some((r) => r.id === fee.tax) ? fee.tax : ''
  const feePercent = choicePercent(feeTax, feeRates)
  const feeIssue = fee.currency === 'INR' && org ? feeProblem(fee.amount, feePercent) : null
  const done = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['commercial'] }),
      qc.invalidateQueries({ queryKey: ['upi-trial'] }),
    ])
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const saveFee = useMutation({
    mutationFn: () =>
      setFee({
        org,
        programme: fee.programme,
        currency: fee.currency,
        amount: Number(fee.amount),
        taxRateId: feeTax || null,
      }),
    onSuccess: () => {
      toast.success('Fee saved')
      setFeeForm({ ...fee, amount: '', tax: '' })
      void done()
    },
    onError: fail,
  })
  const saveTax = useMutation({
    mutationFn: () => setTaxRate(taxScope === 'all' ? null : org, tax.name, Number(tax.percent)),
    onSuccess: () => {
      toast.success('Tax rate saved')
      setTax({ name: '', percent: '', scope: tax.scope })
      void done()
    },
    onError: fail,
  })
  const orgName = (id: string | null) =>
    id === null ? 'All organisations' : (orgList.find((o) => o.id === id)?.name ?? 'Organisation')
  const progName = (id: string) => (programmes.data ?? []).find((p) => p.id === id)?.name ?? 'Programme'
  if (fees.isError) return <ErrorState error={fees.error} onRetry={() => fees.refetch()} />
  return (
    <>
      <PageHeader
        title="Fees and tax"
        description="A fee per programme and the tax rates your organisation uses. Nothing is pre-filled: every figure is typed in by you. Proposed designs PD-13.1 and PD-13.2."
      />
      <div className="grid gap-6">
        {manage && (
          <Card>
            <CardContent className="p-4">
              <FormField label="Organisation">
                <NativeSelect value={org} onChange={(e) => setOrg(e.target.value)}>
                  <option value="">Choose…</option>
                  {orgList.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
            </CardContent>
          </Card>
        )}
        <Card>
          <CardHeader>
            <CardTitle>Programme fees</CardTitle>
            <CardDescription>
              Used to draft an invoice from an enrolment. A programme without a fee cannot be invoiced this
              way. Enter the fee without tax, choose the tax, and the total is worked out. A fee in rupees
              (INR) makes the total the UPI price students pay; a total of 0 switches the UPI price off.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            {(fees.data ?? []).map((f) => (
              <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                <span>
                  {progName(f.programme_id)}{' '}
                  <span className="text-muted-foreground">· {orgName(f.organisation_id)}</span>
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-muted-foreground">
                    {f.currency} {Number(f.amount).toFixed(2)}
                    {Number(f.tax_percent) > 0
                      ? ` + ${f.tax_name ?? 'Tax'} ${percentLabel(Number(f.tax_percent))}% =`
                      : ' ='}
                  </span>
                  <strong>
                    {f.currency} {Number(f.total_amount).toFixed(2)}
                  </strong>
                  {manage && (
                    <Button size="sm" variant="ghost" onClick={() => retireFee(f.id).then(done, fail)}>
                      Remove
                    </Button>
                  )}
                </span>
              </div>
            ))}
            {(fees.data ?? []).length === 0 && <p className="text-muted-foreground">No fees set yet.</p>}
            {manage && (
              <div className="flex flex-wrap items-end gap-3">
                <FormField label="Programme">
                  <NativeSelect
                    value={fee.programme}
                    onChange={(e) => setFeeForm({ ...fee, programme: e.target.value })}
                  >
                    <option value="">Choose…</option>
                    {(programmes.data ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
                <FormField label="Currency">
                  <Input
                    className="w-24"
                    maxLength={3}
                    value={fee.currency}
                    onChange={(e) => setFeeForm({ ...fee, currency: e.target.value.toUpperCase() })}
                  />
                </FormField>
                <FeeFields
                  className="grid w-full gap-3 sm:grid-cols-3"
                  fee={fee.amount}
                  onFee={(v) => setFeeForm({ ...fee, amount: v })}
                  taxChoice={feeTax}
                  onTaxChoice={(v) => setFeeForm({ ...fee, tax: v })}
                  rates={feeRates}
                  percent={feePercent}
                  currency={fee.currency || 'INR'}
                  error={feeIssue ?? undefined}
                />
                <Button
                  disabled={
                    !org || !fee.programme || fee.amount === '' || feeIssue !== null || saveFee.isPending
                  }
                  onClick={() => saveFee.mutate()}
                >
                  Save fee
                </Button>
                {!org && (
                  <p className="text-muted-foreground self-center text-sm">Choose an organisation first.</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Tax rates</CardTitle>
            <CardDescription>
              Chosen on a draft invoice or quotation; tax is added when the invoice is issued. Enter the rates
              your accountant gives you.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            {(rates.data ?? []).map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                <span>
                  {r.name} <span className="text-muted-foreground">· {orgName(r.organisation_id)}</span>
                </span>
                <span className="flex items-center gap-2">
                  {r.percent}%
                  {(r.organisation_id === null ? canShare : manage) && (
                    <Button size="sm" variant="ghost" onClick={() => retireTaxRate(r.id).then(done, fail)}>
                      Remove
                    </Button>
                  )}
                </span>
              </div>
            ))}
            {(rates.data ?? []).length === 0 && (
              <p className="text-muted-foreground">No tax rates set yet.</p>
            )}
            {manage && (
              <div className="flex flex-wrap items-end gap-3">
                {canShare && (
                  <FormField label="Applies to">
                    <NativeSelect
                      value={taxScope}
                      onChange={(e) => setTax({ ...tax, scope: e.target.value })}
                    >
                      <option value="all">All organisations</option>
                      <option value="org">Only the organisation chosen above</option>
                    </NativeSelect>
                  </FormField>
                )}
                <FormField label="Name">
                  <Input value={tax.name} onChange={(e) => setTax({ ...tax, name: e.target.value })} />
                </FormField>
                <FormField label="Percent">
                  <Input
                    className="w-28"
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={tax.percent}
                    onChange={(e) => setTax({ ...tax, percent: e.target.value })}
                  />
                </FormField>
                <Button
                  disabled={
                    (taxScope === 'org' && !org) ||
                    !tax.name.trim() ||
                    tax.percent === '' ||
                    saveTax.isPending
                  }
                  onClick={() => saveTax.mutate()}
                >
                  Save tax rate
                </Button>
                {taxScope === 'org' && !org && (
                  <p className="text-muted-foreground self-center text-sm">Choose an organisation first.</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}
