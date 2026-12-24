// UPI-TRIAL. Wraps the normal "Enrol now" block on the Courses page.
// Trial off  -> shows exactly the normal block (children).
// Trial on, programme has a UPI price -> shows an Enrol-now button that opens the payment window (or the order's status) INSTEAD of the free Enrol button.
// Trial on, programme has no UPI price -> the normal block.
// A course that is free for this person (an approved student on a free-for-students course, or an approved partner student on a course of that partner) -> the normal (free) block: there is nothing to pay.
import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FormField } from '@/components/common/FormField'
import { NativeSelect } from '@/components/ui/native-select'
import { toUserMessage } from '@/lib/utils'
import { myFreeProgrammes } from '@/services/partner-students'
import { upiTrialEnabled } from './flag'
import { formatRupees, percentLabel } from './money'
import { createUpiOrder, isUpiTrialOn, listMyUpiOrders, listUpiPrices } from './service'
import { GST_STATES } from './states'
import { UpiStatusBadge } from './StatusBadge'

export function UpiGate({
  programmeId,
  approved,
  children,
}: {
  programmeId: string
  approved: boolean
  children: ReactNode
}) {
  if (!upiTrialEnabled) return <>{children}</>
  return (
    <GateInner programmeId={programmeId} approved={approved}>
      {children}
    </GateInner>
  )
}

function GateInner({
  programmeId,
  approved,
  children,
}: {
  programmeId: string
  approved: boolean
  children: ReactNode
}) {
  const navigate = useNavigate()
  const on = useQuery({ queryKey: ['upi-trial', 'on'], queryFn: isUpiTrialOn })
  const prices = useQuery({
    queryKey: ['upi-trial', 'prices'],
    queryFn: listUpiPrices,
    enabled: on.data === true,
  })
  const orders = useQuery({
    queryKey: ['upi-trial', 'orders'],
    queryFn: listMyUpiOrders,
    enabled: on.data === true,
  })
  const free = useQuery({
    queryKey: ['partner-students', 'free-programmes'],
    queryFn: myFreeProgrammes,
    enabled: on.data === true,
  })
  const [open, setOpen] = useState(false)
  const [state, setState] = useState('')
  const buy = useMutation({
    mutationFn: () => createUpiOrder(programmeId, state),
    onSuccess: (o) => {
      setOpen(false)
      void navigate(`/participant/upi-orders/${o.id}`)
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })

  const priceRow = prices.data?.get(programmeId)
  const price = priceRow?.paise
  if (on.data !== true || price === undefined || priceRow === undefined) return <>{children}</>
  // A course that is free for this person: show the normal free Enrol button.
  if (free.isPending)
    return (
      <span className="text-sm text-muted-foreground">Checking whether this course is free for you…</span>
    )
  if (free.data?.has(programmeId)) return <>{children}</>

  const open_ = (orders.data ?? []).find(
    (o) =>
      o.programme_id === programmeId && (o.status === 'awaiting_payment' || o.status === 'pending_review'),
  )
  if (open_) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <UpiStatusBadge status={open_.status} />
        <Link className="underline" to={`/participant/upi-orders/${open_.id}`}>
          {open_.status === 'awaiting_payment' ? 'Continue to payment' : 'See the status of your payment'}
        </Link>
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button size="sm" disabled={!approved} onClick={() => setOpen(true)}>
        Enrol now · {formatRupees(price)}
      </Button>
      <span className="text-muted-foreground">
        {approved
          ? 'Pay by UPI. The course opens after the payment is approved.'
          : 'Available after your profile is complete.'}
      </span>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enrol in this course</DialogTitle>
            <DialogDescription>
              {priceRow.taxPercent > 0
                ? `The price is ${formatRupees(price)} including ${percentLabel(priceRow.taxPercent)}% GST. Choose your state; it decides how GST is shown on your invoice.`
                : `The price is ${formatRupees(price)}. Choose your state; it is shown on your invoice.`}
            </DialogDescription>
          </DialogHeader>
          <FormField label="Your state">
            <NativeSelect value={state} onChange={(e) => setState(e.target.value)}>
              <option value="">Choose…</option>
              {GST_STATES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={!state || buy.isPending} onClick={() => buy.mutate()}>
              {buy.isPending && <Loader2 className="animate-spin" aria-hidden />}
              Continue to payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
