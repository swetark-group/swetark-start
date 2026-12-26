import { useRef, useState } from 'react'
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
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useAccess } from '@/features/access/AccessProvider'
import { groupOf } from '@/features/documents/categories'
import { toUserMessage } from '@/lib/utils'
import { uploadDocument, validateDocumentFile, type MyDocument } from '@/services/documents'
import { addEntry, reviseEntry, type EntryInput, type PassportEntry } from '@/services/passport'
import type { PassportSection } from './sections'

/**
 * One window for the details and the file of a passport item. With `entry` it saves a new revision (the old one is
 * kept); with `file` it adds details to a file that was uploaded earlier. A CV or identity document has no details.
 */
export function PassportItemDialog({
  userId,
  section,
  entry,
  file: existing,
  onClose,
}: {
  userId: string
  section: PassportSection
  entry?: PassportEntry
  /** A file already uploaded: the one being described, or the one the entry uses now. */
  file?: MyDocument
  onClose: () => void
}) {
  const { activeMembership } = useAccess()
  const qc = useQueryClient()
  const [v, setV] = useState<Required<EntryInput>>({
    title: entry?.title ?? existing?.title ?? '',
    issuer_name: entry?.issuer_name ?? '',
    detail: entry?.detail ?? '',
    location: entry?.location ?? '',
    start_date: entry?.start_date ?? '',
    end_date: entry?.end_date ?? '',
    valid_until: entry?.valid_until ?? '',
    description: entry?.description ?? '',
    document_id: entry?.document_id ?? existing?.id ?? '',
  })
  const set = (k: keyof EntryInput) => (e: { target: { value: string } }) =>
    setV((p) => ({ ...p, [k]: e.target.value }))
  const [picked, setPicked] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  // If saving the details fails after the upload, a second try must not upload the same file again.
  const uploaded = useRef<{ file: File; id: string } | null>(null)
  const { kind } = section
  const examples = section.ownsFiles ? groupOf(section.category).examples : []
  const showValidity = kind === 'qualification' || kind === 'certification'

  const save = useMutation({
    mutationFn: async () => {
      let documentId = v.document_id
      if (picked) {
        if (uploaded.current?.file !== picked) {
          const id = await uploadDocument({
            userId,
            organisationId: activeMembership!.organisation.id,
            file: picked,
            title: v.title.trim(),
            category: section.category,
          })
          uploaded.current = { file: picked, id }
        }
        documentId = uploaded.current.id
      }
      if (!kind) return
      const input = { ...v, document_id: documentId }
      await (entry ? reviseEntry(entry.id, input) : addEntry(kind, input))
    },
    onSuccess: () => {
      toast.success(entry ? 'New revision saved; the earlier version is kept' : 'Saved in your passport')
      onClose()
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['passport'] })
      void qc.invalidateQueries({ queryKey: ['my-documents', userId] })
    },
  })
  const dateError =
    v.start_date && v.end_date && v.end_date < v.start_date ? 'End date is before the start date' : undefined
  const valid = v.title.trim().length >= 2 && !dateError && !fileError && (!!kind || !!picked)

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{entry ? `Revise ${section.one}` : `Add ${section.one}`}</DialogTitle>
          <DialogDescription>
            {entry
              ? 'Saving creates a new revision. Earlier versions stay on record, and the new one needs to be verified again.'
              : kind
                ? 'Enter the details and attach the document here. It is self-declared until someone verifies it.'
                : 'Upload only documents that are yours.'}
          </DialogDescription>
        </DialogHeader>
        {examples.length > 0 && !entry && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Examples">
            {examples.map((x) => (
              <Button
                key={x}
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setV((p) => ({ ...p, title: x }))}
              >
                {x}
              </Button>
            ))}
          </div>
        )}
        <FormField label={kind === 'employment' ? 'Job title' : 'Title'}>
          <Input value={v.title} maxLength={200} onChange={set('title')} />
        </FormField>
        {kind && (
          <>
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
          </>
        )}
        <FormField
          label={kind ? (existing ? 'Replace the document (optional)' : 'Document (optional)') : 'File'}
          description={`${existing ? `Attached now: ${existing.original_filename}. ` : ''}PDF, JPEG, PNG or WebP, up to 10 MB. Stored privately.`}
          error={fileError ?? undefined}
        >
          <Input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null
              setPicked(f)
              setFileError(f ? validateDocumentFile(f) : null)
              if (f && !v.title) setV((p) => ({ ...p, title: f.name.replace(/\.[^.]+$/, '').slice(0, 200) }))
            }}
          />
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
            {save.isPending && <Loader2 className="animate-spin" aria-hidden />} Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
