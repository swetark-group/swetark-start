import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/native-select'
import { toUserMessage } from '@/lib/utils'
import { listManagementSnapshots, takeManagementSnapshot } from '@/services/passport'

/** Trends from snapshots you saved yourself (proposed design PD-15.4). Manual, private to you, no forecasting. */
export function TrendsPage() {
  const qc = useQueryClient()
  const [key, setKey] = useState('')
  const snaps = useQuery({ queryKey: ['management', 'snapshots'], queryFn: listManagementSnapshots })
  const take = useMutation({
    mutationFn: takeManagementSnapshot,
    onSuccess: () => {
      toast.success('Snapshot saved')
      void qc.invalidateQueries({ queryKey: ['management', 'snapshots'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  if (snaps.isError) return <ErrorState error={snaps.error} onRetry={() => snaps.refetch()} />
  const rows = snaps.data ?? []
  const keys = [...new Set(rows.map((r) => `${r.section} | ${r.metric}`))]
  const chosen = key || keys[0] || ''
  const series = rows.filter((r) => `${r.section} | ${r.metric}` === chosen)
  const max = Math.max(1, ...series.map((r) => r.value))
  const W = 560
  const H = 160
  const pts = series.map((r, i) => {
    const x = series.length === 1 ? W / 2 : 20 + (i * (W - 40)) / (series.length - 1)
    const y = H - 20 - (r.value / max) * (H - 40)
    return { x, y, r }
  })
  return (
    <>
      <PageHeader
        title="Trends"
        description="Save a snapshot of the management overview whenever you like; this page then shows how a figure moved between your snapshots. Nothing is taken automatically, snapshots are private to you, and no forecast is made. Proposed design PD-15.4."
      />
      <Alert className="mb-4">
        <AlertDescription>The line is only as long as the snapshots you have saved.</AlertDescription>
      </Alert>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Button disabled={take.isPending} onClick={() => take.mutate()}>
          Save a snapshot now
        </Button>
        {keys.length > 0 && (
          <FormField label="Figure">
            <NativeSelect value={chosen} onChange={(e) => setKey(e.target.value)}>
              {keys.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </NativeSelect>
          </FormField>
        )}
      </div>
      {series.length === 0 ? (
        <EmptyState title="No snapshots yet" description="Save a snapshot to start a trend." />
      ) : (
        <Card>
          <CardContent className="p-4">
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Trend of ${chosen}`} className="w-full">
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                points={pts.map((p) => `${p.x},${p.y}`).join(' ')}
              />
              {pts.map((p) => (
                <circle key={p.r.taken_at} cx={p.x} cy={p.y} r="3" fill="currentColor" />
              ))}
            </svg>
            <ul className="mt-2 grid gap-1 text-sm text-muted-foreground">
              {series.map((r) => (
                <li key={r.taken_at}>
                  {new Date(r.taken_at).toLocaleString()}: {r.value} {r.unit ?? ''}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </>
  )
}
