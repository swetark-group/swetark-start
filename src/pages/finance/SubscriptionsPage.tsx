import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAccess } from '@/features/access/AccessProvider'
import { PERIOD_LABEL } from '@/features/finance/revenue-totals'
import { toUserMessage } from '@/lib/utils'
import {
  cancelSubscription,
  createSubscription,
  createSubscriptionInvoice,
  listMembers,
  listSubscriptions,
  setSubscriptionAutoInvoice,
  subscriptionPeriods,
} from '@/services/commercial'
import { listPeopleNames } from '@/services/learning-people'

const money = (v: number, c: string) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: c }).format(v)
const inDays = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Subscriptions, billed by hand one period at a time (proposed design PD-13.11). Nothing is invoiced automatically. */
export function SubscriptionsPage() {
  const qc = useQueryClient()
  const { can, context } = useAccess()
  const manage = can('commercial.manage')
  const orgList = (context?.memberships ?? [])
    .filter((m) => m.permissions.includes('commercial.manage'))
    .map((m) => ({ id: m.organisation.id, name: m.organisation.name }))
  const [f, setF] = useState({
    org: '',
    participant: '',
    description: '',
    currency: 'INR',
    amount: '',
    months: '1',
    start: '',
    end: '',
  })
  const [open, setOpen] = useState<string | null>(null)
  const [due, setDue] = useState(() => inDays(14))
  const [cancelling, setCancelling] = useState<{ id: string; reason: string } | null>(null)
  const [auto, setAuto] = useState<{ id: string; days: string } | null>(null)
  const subs = useQuery({ queryKey: ['commercial', 'subscriptions'], queryFn: listSubscriptions })
  const members = useQuery({
    queryKey: ['commercial', 'members', f.org],
    queryFn: () => listMembers(f.org),
    enabled: !!f.org && manage,
  })
  const ids = [
    ...(subs.data ?? []).map((s) => s.participant_id),
    ...(members.data ?? []).map((m) => m.user_id),
  ].filter((x): x is string => !!x)
  const names = useQuery({
    queryKey: ['commercial', 'people', ids.length],
    queryFn: () => listPeopleNames(ids),
    enabled: ids.length > 0,
  })
  const who = (id: string | null) => (id ? (names.data?.get(id) ?? 'Person') : 'No addressee')
  const periods = useQuery({
    queryKey: ['commercial', 'subscription-periods', open],
    queryFn: () => subscriptionPeriods(open!),
    enabled: !!open,
  })
  const orgName = (id: string) => orgList.find((o) => o.id === id)?.name ?? 'Organisation'
  const refresh = () => qc.invalidateQueries({ queryKey: ['commercial'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const create = useMutation({
    mutationFn: () =>
      createSubscription({
        organisationId: f.org,
        participantId: f.participant || null,
        description: f.description,
        currency: f.currency,
        amount: Number(f.amount),
        periodMonths: Number(f.months),
        startsOn: f.start,
        endsOn: f.end || null,
      }),
    onSuccess: () => {
      toast.success('Subscription saved')
      setF({ ...f, description: '', amount: '', end: '' })
      void refresh()
    },
    onError: fail,
  })
  const bill = useMutation({
    mutationFn: (periodStart: string) => createSubscriptionInvoice(open!, periodStart, due),
    onSuccess: () => {
      toast.success('Draft invoice created. Issue it from Invoices and receivables.')
      void refresh()
    },
    onError: fail,
  })
  const setAutomatic = useMutation({
    mutationFn: (i: { id: string; enabled: boolean; days: number | null }) =>
      setSubscriptionAutoInvoice(i.id, i.enabled, i.days),
    onSuccess: (_d, i) => {
      toast.success(
        i.enabled ? 'Automatic draft invoices switched on' : 'Automatic draft invoices switched off',
      )
      setAuto(null)
      void refresh()
    },
    onError: fail,
  })
  const cancel = useMutation({
    mutationFn: () => cancelSubscription(cancelling!.id, cancelling!.reason),
    onSuccess: () => {
      toast.success('Subscription cancelled')
      setCancelling(null)
      void refresh()
    },
    onError: fail,
  })
  if (subs.isError) return <ErrorState error={subs.error} onRetry={() => subs.refetch()} />
  return (
    <>
      <PageHeader
        title="Subscriptions"
        description="A subscription is a repeating charge you bill by hand, one period at a time. Proposed design PD-13.11."
      />
      <Alert className="mb-4">
        <AlertDescription>
          Open a subscription, see which periods have started, and create a draft invoice for each. A period
          can be invoiced only once, and the draft still has to be issued by someone else. You can also switch
          a subscription to automatic: a daily background job then drafts the invoice for each new billing
          period that starts after you switch it on (never an issued invoice, and earlier periods are not
          back-filled). The job itself is switched on by a Super Administrator. Every amount is typed in by
          you, and there is no payment gateway.
        </AlertDescription>
      </Alert>
      {manage && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>New subscription</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end gap-3">
            <FormField label="Organisation">
              <NativeSelect
                value={f.org}
                onChange={(e) => setF({ ...f, org: e.target.value, participant: '' })}
              >
                <option value="">Choose…</option>
                {orgList.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Addressee (optional)">
              <NativeSelect
                value={f.participant}
                onChange={(e) => setF({ ...f, participant: e.target.value })}
              >
                <option value="">None</option>
                {(members.data ?? []).map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {who(m.user_id)}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Description">
              <Input
                className="w-56"
                maxLength={200}
                value={f.description}
                onChange={(e) => setF({ ...f, description: e.target.value })}
              />
            </FormField>
            <FormField label="Currency">
              <Input
                className="w-20"
                maxLength={3}
                value={f.currency}
                onChange={(e) => setF({ ...f, currency: e.target.value.toUpperCase() })}
              />
            </FormField>
            <FormField label="Amount each period">
              <Input
                className="w-32"
                type="number"
                min="0"
                step="0.01"
                value={f.amount}
                onChange={(e) => setF({ ...f, amount: e.target.value })}
              />
            </FormField>
            <FormField label="Billed">
              <NativeSelect value={f.months} onChange={(e) => setF({ ...f, months: e.target.value })}>
                {Object.entries(PERIOD_LABEL).map(([m, label]) => (
                  <option key={m} value={m}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Starts on">
              <Input type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} />
            </FormField>
            <FormField label="Ends on (optional)">
              <Input type="date" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} />
            </FormField>
            <Button
              disabled={
                !f.org ||
                f.description.trim().length < 3 ||
                !(Number(f.amount) > 0) ||
                !f.start ||
                create.isPending
              }
              onClick={() => create.mutate()}
            >
              Save subscription
            </Button>
          </CardContent>
        </Card>
      )}
      {subs.isPending ? (
        <Skeleton className="h-32" />
      ) : subs.data.length === 0 ? (
        <EmptyState
          title="No subscriptions yet"
          description="Nothing is pre-filled: subscriptions are created by you."
        />
      ) : (
        <Card>
          <CardContent className="overflow-x-auto p-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subscription</TableHead>
                  <TableHead>Addressee</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Billed</TableHead>
                  <TableHead>Runs</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {subs.data.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.description}</TableCell>
                    <TableCell>{who(s.participant_id)}</TableCell>
                    <TableCell className="text-right">{money(s.amount, s.currency)}</TableCell>
                    <TableCell>{PERIOD_LABEL[s.period_months] ?? `${s.period_months} months`}</TableCell>
                    <TableCell>
                      {s.starts_on} to {s.ends_on ?? 'no end date'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={s.status === 'active' ? 'default' : 'secondary'}>{s.status}</Badge>
                      {s.auto_invoice && (
                        <span className="mt-1 block text-xs">
                          Automatic drafts on, {s.auto_due_days} days to pay
                          {s.auto_last_status && (
                            <span className="block text-muted-foreground">
                              {s.auto_last_status === 'ok' ? '' : 'Last run failed: '}
                              {s.auto_last_message}
                            </span>
                          )}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          aria-expanded={open === s.id}
                          onClick={() => setOpen(open === s.id ? null : s.id)}
                        >
                          Periods
                        </Button>
                        {manage && s.status === 'active' && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={setAutomatic.isPending}
                            onClick={() =>
                              s.auto_invoice
                                ? setAutomatic.mutate({ id: s.id, enabled: false, days: null })
                                : setAuto({ id: s.id, days: '14' })
                            }
                          >
                            {s.auto_invoice ? 'Stop automatic' : 'Make automatic'}
                          </Button>
                        )}
                        {manage && s.status === 'active' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setCancelling({ id: s.id, reason: '' })}
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                      <span className="sr-only">{orgName(s.organisation_id)}</span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
      {open && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Billing periods that have started</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            {manage && (
              <FormField label="Invoice due on">
                <Input className="w-44" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
              </FormField>
            )}
            {periods.isError ? (
              <ErrorState error={periods.error} onRetry={() => periods.refetch()} />
            ) : periods.isPending ? (
              <Skeleton className="h-16" />
            ) : periods.data.length === 0 ? (
              <p className="text-sm text-muted-foreground">No period has started yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Period</TableHead>
                    <TableHead>Invoice</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {periods.data.map((p) => (
                    <TableRow key={p.period_start}>
                      <TableCell>
                        {p.period_start} to {p.period_end}
                      </TableCell>
                      <TableCell>
                        {p.invoice_id
                          ? `${p.invoice_number ?? 'Draft invoice'} (${p.invoice_status})`
                          : 'Not invoiced yet'}
                      </TableCell>
                      <TableCell className="text-right">
                        {manage &&
                          !p.invoice_id &&
                          subs.data?.find((s) => s.id === open)?.status === 'active' && (
                            <Button
                              size="sm"
                              disabled={!due || bill.isPending}
                              onClick={() => bill.mutate(p.period_start)}
                            >
                              Create draft invoice
                            </Button>
                          )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
      {auto && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Make this subscription automatic</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            <p className="text-sm text-muted-foreground">
              From now on the daily job drafts one invoice for each new billing period that starts after
              today. It only makes drafts, as you, so you must keep the finance permission. Someone still has
              to issue each draft.
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <FormField label="Days to pay (0 to 120)">
                <Input
                  className="w-32"
                  type="number"
                  min={0}
                  max={120}
                  value={auto.days}
                  onChange={(e) => setAuto({ ...auto, days: e.target.value })}
                />
              </FormField>
              <Button
                disabled={setAutomatic.isPending || auto.days === ''}
                onClick={() => setAutomatic.mutate({ id: auto.id, enabled: true, days: Number(auto.days) })}
              >
                Switch on
              </Button>
              <Button variant="ghost" onClick={() => setAuto(null)}>
                Not now
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
      {cancelling && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Cancel this subscription</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end gap-3">
            <FormField label="Reason (at least 5 characters)">
              <Input
                className="w-72"
                value={cancelling.reason}
                onChange={(e) => setCancelling({ ...cancelling, reason: e.target.value })}
              />
            </FormField>
            <Button
              disabled={cancelling.reason.trim().length < 5 || cancel.isPending}
              onClick={() => cancel.mutate()}
            >
              Cancel subscription
            </Button>
            <Button variant="ghost" onClick={() => setCancelling(null)}>
              Keep it
            </Button>
          </CardContent>
        </Card>
      )}
    </>
  )
}
