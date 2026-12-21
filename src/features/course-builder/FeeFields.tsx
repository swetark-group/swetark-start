import { FormField } from '@/components/common/FormField'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import type { TaxRateOption } from '@/features/course-builder/fee'
import { feeTotalPaise, formatRupees, percentLabel } from '@/upi-payment/money'

/**
 * The fee of a course: the fee WITHOUT tax, the tax rate (one of the saved rates), and the read-only total. The total is
 * what a student pays by UPI. The same fields are used in Finance, on the UPI prices tab and when creating or
 * editing a course, so that the total is worked out the same way everywhere.
 */
export function FeeFields({
  fee,
  onFee,
  taxChoice,
  onTaxChoice,
  rates,
  percent,
  error,
  className,
  currency = 'INR',
}: {
  fee: string
  onFee: (v: string) => void
  taxChoice: string
  onTaxChoice: (v: string) => void
  rates: TaxRateOption[]
  percent: number
  error?: string
  className?: string
  /** Only rupees are paid by UPI; another currency just shows the sum. */
  currency?: string
}) {
  const money = (paise: number) =>
    currency === 'INR' ? formatRupees(paise) : `${currency} ${(paise / 100).toFixed(2)}`
  const total = feeTotalPaise(fee, percent)
  const feePaise = fee.trim() === '' ? null : feeTotalPaise(fee, 0)
  const tax = total !== null && feePaise !== null ? total - feePaise : null
  return (
    <div className={className ?? 'grid gap-3 sm:grid-cols-3'}>
      <FormField
        label={currency === 'INR' ? 'Fee in rupees (without tax)' : `Fee in ${currency} (without tax)`}
        error={error}
      >
        <Input
          inputMode="decimal"
          value={fee}
          onChange={(e) => onFee(e.target.value)}
          placeholder="e.g. 1000"
        />
      </FormField>
      <FormField
        label="Tax"
        description={
          rates.length === 0 ? 'No tax rate is saved yet. Add one under Finance → Fees and tax.' : undefined
        }
      >
        <NativeSelect value={taxChoice} onChange={(e) => onTaxChoice(e.target.value)}>
          <option value="">No tax</option>
          {rates.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} ({percentLabel(r.percent)}%)
            </option>
          ))}
        </NativeSelect>
      </FormField>
      <FormField
        label={currency === 'INR' ? 'Total (what the student pays by UPI)' : 'Total (fee plus tax)'}
        description={tax !== null && tax > 0 ? `Includes tax of ${money(tax)}` : undefined}
      >
        <Input
          readOnly
          value={total === null || fee.trim() === '' ? '' : money(total)}
          placeholder="Fee plus tax"
        />
      </FormField>
    </div>
  )
}
