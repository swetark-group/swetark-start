import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatBytes, formatDateTime } from '@/lib/utils'
import { cleanUpOrphans, listOrphanUploads } from '@/services/workflows'
import { ReasonDialog } from './ReasonDialog'

export function AdminStorageCleanupPage() {
  const qc = useQueryClient()
  const [hours, setHours] = useState('24')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [confirming, setConfirming] = useState(false)
  const query = useQuery({
    queryKey: ['admin', 'orphans', hours],
    queryFn: () => listOrphanUploads(Number(hours)),
  })
  const key = (bucket: string, path: string) => `${bucket}\u0000${path}`
  const toggle = (k: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(k)) next.delete(k)
      else next.add(k)
      return next
    })

  return (
    <>
      <PageHeader
        title="Orphan uploads"
        description="Files that were uploaded but never received a document record, for example after an interrupted upload. Nothing is removed automatically; each removal needs a reason and is logged."
      />
      <div className="mb-4 max-w-xs">
        <FormField label="Older than">
          <NativeSelect value={hours} onChange={(e) => setHours(e.target.value)}>
            <option value="1">1 hour</option>
            <option value="24">24 hours</option>
            <option value="168">7 days</option>
          </NativeSelect>
        </FormField>
      </div>
      {query.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.data.length === 0 ? (
        <EmptyState title="No orphan uploads found" />
      ) : (
        <>
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <span className="sr-only">Select</span>
                    </TableHead>
                    <TableHead>Bucket</TableHead>
                    <TableHead>Path</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead>Uploaded</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {query.data.map((o) => {
                    const k = key(o.bucket_id, o.object_path)
                    return (
                      <TableRow key={k}>
                        <TableCell>
                          <input
                            type="checkbox"
                            aria-label={`Select ${o.object_path}`}
                            checked={selected.has(k)}
                            onChange={() => toggle(k)}
                          />
                        </TableCell>
                        <TableCell>{o.bucket_id}</TableCell>
                        <TableCell className="font-mono text-xs break-all whitespace-normal">
                          {o.object_path}
                        </TableCell>
                        <TableCell>{formatBytes(o.size_bytes)}</TableCell>
                        <TableCell>{formatDateTime(o.created_at)}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          <div className="mt-4">
            <Button variant="destructive" disabled={selected.size === 0} onClick={() => setConfirming(true)}>
              <Trash2 aria-hidden /> Remove {selected.size || ''} selected
            </Button>
          </div>
        </>
      )}
      {confirming && (
        <ReasonDialog
          open
          onOpenChange={(o) => !o && setConfirming(false)}
          title="Remove orphan uploads"
          description={`${selected.size} file(s) will be permanently removed from storage. This cannot be undone.`}
          confirmLabel="Remove files"
          destructive
          onConfirm={async (reason) => {
            const byBucket = new Map<string, string[]>()
            for (const k of selected) {
              const [bucket, path] = k.split('\u0000') as [string, string]
              byBucket.set(bucket, [...(byBucket.get(bucket) ?? []), path])
            }
            let removed = 0
            for (const [bucket, paths] of byBucket) removed += await cleanUpOrphans(bucket, paths, reason)
            toast.success(`${removed} file(s) removed`)
            setSelected(new Set())
            await qc.invalidateQueries({ queryKey: ['admin', 'orphans'] })
          }}
        />
      )}
    </>
  )
}
