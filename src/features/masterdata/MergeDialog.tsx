import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { toUserMessage } from '@/lib/utils'
import { mergeRecords, type MasterDataRecord } from '@/services/masterData'

/** Controlled merge of a duplicate into the surviving record (decision 10.88). */
export function MergeDialog({
  open,
  onOpenChange,
  source,
  candidates,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  source: MasterDataRecord
  /** Records of the same type that could survive. Only active ones are offered. */
  candidates: MasterDataRecord[]
}) {
  const qc = useQueryClient()
  const [targetId, setTargetId] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const targets = candidates.filter((c) => c.id !== source.id && c.status === 'active')
  const valid = targetId !== '' && reason.trim().length >= 5

  const mutation = useMutation({
    mutationFn: () => mergeRecords(source.id, targetId, reason.trim()),
    onSuccess: async () => {
      toast.success(`${source.identifier} merged`)
      await qc.invalidateQueries({ queryKey: ['master-data', 'records', source.type_id] })
      setTargetId('')
      setReason('')
      onOpenChange(false)
    },
    onError: (e) => setError(toUserMessage(e)),
  })

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setError(null)
        onOpenChange(o)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Merge {source.identifier} — {source.name}
          </DialogTitle>
          <DialogDescription>
            This record is kept for history as Merged and its identifier keeps pointing to the surviving
            record. Its name and aliases become aliases of the survivor, and any child records move to it.
            This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <FormField label="Surviving record">
          <NativeSelect value={targetId} onChange={(e) => setTargetId(e.target.value)}>
            <option value="">Choose the record to keep…</option>
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.identifier} — {t.name}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField label="Reason (recorded in the audit trail)" description="At least 5 characters.">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} />
        </FormField>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={!valid || mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Merge records
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
