import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateTime, toUserMessage } from '@/lib/utils'
import {
  confirmAvailability,
  getAvailability,
  listAvailabilityHistory,
  setAvailability,
} from '@/services/passport'
import { AVAILABILITY_OPTIONS, availabilityLabel, type AvailabilityStatus } from './labels'

export function AvailabilityCard({ userId }: { userId: string }) {
  const qc = useQueryClient()
  const current = useQuery({
    queryKey: ['passport', 'availability', userId],
    queryFn: () => getAvailability(userId),
  })
  const history = useQuery({
    queryKey: ['passport', 'availability-history', userId],
    queryFn: () => listAvailabilityHistory(userId),
  })
  const [editing, setEditing] = useState(false)
  const [status, setStatus] = useState<AvailabilityStatus>('open_to_opportunities')
  const [days, setDays] = useState('')
  const [note, setNote] = useState('')
  const refresh = () => qc.invalidateQueries({ queryKey: ['passport'] })

  const save = useMutation({
    mutationFn: () => setAvailability(status, days === '' ? null : Number(days), note),
    onSuccess: () => {
      toast.success('Availability updated')
      setEditing(false)
      void refresh()
    },
  })
  const confirm = useMutation({
    mutationFn: confirmAvailability,
    onSuccess: () => {
      toast.success('Availability confirmed')
      void refresh()
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })

  const a = current.data
  const needsDays = status === 'after_notice_period'
  const daysInvalid = needsDays && (days === '' || Number(days) < 0 || Number(days) > 365)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Employment availability</CardTitle>
        <CardDescription>
          Confirm it when it changes, and regularly. If you do not, it is shown as stale — your stated status
          is kept.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {current.isPending ? (
          <Skeleton className="h-12 w-full" />
        ) : (
          <>
            {a ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{availabilityLabel(a.status!, a.notice_days)}</span>
                {a.is_stale ? (
                  <Badge variant="warning">Stale — please reconfirm</Badge>
                ) : (
                  <Badge variant="success">Confirmed</Badge>
                )}
                <span className="text-xs text-muted-foreground">
                  last confirmed {formatDateTime(a.confirmed_at)}
                </span>
                {a.note && <p className="w-full text-sm text-muted-foreground">{a.note}</p>}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">You have not stated your availability yet.</p>
            )}
            {!editing && (
              <div className="flex flex-wrap gap-2">
                {a && (
                  <Button disabled={confirm.isPending} onClick={() => confirm.mutate()}>
                    {confirm.isPending && <Loader2 className="animate-spin" aria-hidden />} Still correct —
                    confirm
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => {
                    if (a) {
                      setStatus(a.status!)
                      setDays(a.notice_days?.toString() ?? '')
                      setNote(a.note ?? '')
                    }
                    setEditing(true)
                  }}
                >
                  {a ? 'Change availability' : 'State availability'}
                </Button>
              </div>
            )}
            {editing && (
              <div className="grid max-w-md gap-3">
                <FormField label="Availability">
                  <NativeSelect
                    value={status}
                    onChange={(e) => setStatus(e.target.value as AvailabilityStatus)}
                  >
                    {AVAILABILITY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
                {needsDays && (
                  <FormField
                    label="Notice period (days)"
                    error={daysInvalid ? 'Enter 0–365 days' : undefined}
                  >
                    <Input
                      type="number"
                      min={0}
                      max={365}
                      value={days}
                      onChange={(e) => setDays(e.target.value)}
                    />
                  </FormField>
                )}
                <FormField label="Note (optional)">
                  <Input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
                </FormField>
                {save.isError && (
                  <Alert variant="destructive">
                    <AlertDescription>{toUserMessage(save.error)}</AlertDescription>
                  </Alert>
                )}
                <div className="flex gap-2">
                  <Button disabled={daysInvalid || save.isPending} onClick={() => save.mutate()}>
                    {save.isPending && <Loader2 className="animate-spin" aria-hidden />} Save
                  </Button>
                  <Button variant="outline" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
            {(history.data?.length ?? 0) > 0 && (
              <details className="text-sm">
                <summary className="cursor-pointer font-medium">History</summary>
                <ul className="mt-2 grid gap-1 text-muted-foreground">
                  {history.data!.map((h) => (
                    <li key={h.id}>
                      {formatDateTime(h.recorded_at)} —{' '}
                      {h.event === 'confirmed' ? 'Confirmed: ' : 'Changed to: '}
                      {availabilityLabel(h.status, h.notice_days)}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
