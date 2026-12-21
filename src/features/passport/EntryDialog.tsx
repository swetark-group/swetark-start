import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { toUserMessage } from '@/lib/utils'
import { listMyDocuments } from '@/services/documents'
import { addEntry, reviseEntry, type EntryInput, type PassportEntry } from '@/services/passport'
import { ENTRY_KINDS, type EntryKind } from './labels'

/** Adds an entry, or — when `entry` is set — saves a new revision (the old version is kept). */
export function EntryDialog({
  userId,
  entry,
  kind,
  initial,
  onClose,
}: {
  userId: string
  entry?: PassportEntry
  kind: EntryKind
  /** Values to start with when adding (for example the title and file of an uploaded document). */
  initial?: Partial<EntryInput>
  onClose: () => void
}) {
  const qc = useQueryClient()
  const [v, setV] = useState<Required<EntryInput>>({
    title: entry?.title ?? initial?.title ?? '',
    issuer_name: entry?.issuer_name ?? initial?.issuer_name ?? '',
    detail: entry?.detail ?? initial?.detail ?? '',
    location: entry?.location ?? initial?.location ?? '',
    start_date: entry?.start_date ?? initial?.start_date ?? '',
    end_date: entry?.end_date ?? initial?.end_date ?? '',
    valid_until: entry?.valid_until ?? initial?.valid_until ?? '',
    description: entry?.description ?? initial?.description ?? '',
    document_id: entry?.document_id ?? initial?.document_id ?? '',
  })
  const set = (k: keyof EntryInput) => (e: { target: { value: string } }) =>
    setV((p) => ({ ...p, [k]: e.target.value }))
  const docs = useQuery({ queryKey: ['my-documents', userId], queryFn: () => listMyDocuments(userId) })
  const kindInfo = ENTRY_KINDS.find((k) => k.value === kind)!
  const showValidity = kind === 'qualification' || kind === 'certification'

  const save = useMutation({
    mutationFn: () => (entry ? reviseEntry(entry.id, v) : addEntry(kind, v)),
    onSuccess: () => {
      toast.success(entry ? 'New revision saved; the earlier version is kept' : 'Entry added')
      void qc.invalidateQueries({ queryKey: ['passport'] })
      onClose()
    },
  })
  const dateError =
    v.start_date && v.end_date && v.end_date < v.start_date ? 'End date is before the start date' : undefined
  const valid = v.title.trim().length >= 2 && !dateError

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {entry ? `Revise ${kindInfo.label.toLowerCase()}` : `Add ${kindInfo.label.toLowerCase()}`}
          </DialogTitle>
          <DialogDescription>
            {entry
              ? 'Saving creates a new revision. Earlier versions stay on record, and the new revision needs to be verified again.'
              : 'New entries are self-declared until a verifier or institution checks them.'}
          </DialogDescription>
        </DialogHeader>
        <FormField label={kind === 'employment' ? 'Job title' : 'Title'}>
          <Input value={v.title} maxLength={200} onChange={set('title')} />
        </FormField>
        <FormField
          label={
            kind === 'employment'
              ? 'Employer'
              : kind === 'education'
                ? 'Institution'
                : 'Issuer / organisation'
          }
        >
          <Input value={v.issuer_name} maxLength={200} onChange={set('issuer_name')} />
        </FormField>
        <FormField label={kind === 'education' ? 'Field of study' : 'Detail (optional)'}>
          <Input value={v.detail} maxLength={200} onChange={set('detail')} />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Start date">
            <Input type="date" value={v.start_date} onChange={set('start_date')} />
          </FormField>
          <FormField label="End date" error={dateError}>
            <Input type="date" value={v.end_date} onChange={set('end_date')} />
          </FormField>
        </div>
        {showValidity && (
          <FormField label="Valid until (optional)">
            <Input type="date" value={v.valid_until} onChange={set('valid_until')} />
          </FormField>
        )}
        <FormField label="Location (optional)">
          <Input value={v.location} maxLength={200} onChange={set('location')} />
        </FormField>
        <FormField label="Description (optional)">
          <Textarea value={v.description} maxLength={2000} onChange={set('description')} />
        </FormField>
        <FormField
          label="Supporting document (optional)"
          description="Documents you add under Documents on this page (or on My documents) appear here."
        >
          <NativeSelect value={v.document_id} onChange={set('document_id')}>
            <option value="">None</option>
            {(docs.data ?? [])
              .filter((d) => d.status === 'active')
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
          </NativeSelect>
        </FormField>
        {save.isError && (
          <Alert variant="destructive">
            <AlertDescription>{toUserMessage(save.error)}</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!valid || save.isPending} onClick={() => save.mutate()}>
            {save.isPending && <Loader2 className="animate-spin" aria-hidden />}{' '}
            {entry ? 'Save revision' : 'Add'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
