import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BookmarkPlus, Download, FileText, Loader2, Lock, Plus, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { MoreMenu } from '@/components/common/MoreMenu'
import { RecordStatusBadge } from '@/components/common/StatusBadge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
import { Skeleton } from '@/components/ui/skeleton'
import { useAccess } from '@/features/access/AccessProvider'
import { ErrorState } from '@/components/common/States'
import { EntryDialog } from '@/features/passport/EntryDialog'
import { formatBytes, formatDateTime, toUserMessage } from '@/lib/utils'
import {
  getDownloadUrl,
  listMyDocuments,
  uploadDocument,
  validateDocumentFile,
  withdrawDocument,
  type DocumentCategory,
  type MyDocument,
} from '@/services/documents'
import { listMyEntries } from '@/services/passport'
import { DOCUMENT_GROUPS, groupOf, type DocumentGroup } from './categories'

/**
 * The person's documents in the six categories, with the upload form and the link to the Skill Passport. It is the
 * same component on My documents and on My Skill Passport, and both read the same records, so the two always show the
 * same documents. A document of a category that has a passport section can be added to the passport in one click; a
 * passport entry shows the document it uses.
 */
export function DocumentsPanel() {
  const { context } = useAccess()
  const userId = context!.profile!.id
  const qc = useQueryClient()
  const docs = useQuery({ queryKey: ['my-documents', userId], queryFn: () => listMyDocuments(userId) })
  const entries = useQuery({
    queryKey: ['passport', 'entries', userId],
    queryFn: () => listMyEntries(userId),
  })
  const [uploadFor, setUploadFor] = useState<DocumentGroup | null>(null)
  const [toPassport, setToPassport] = useState<MyDocument | null>(null)

  const withdraw = useMutation({
    mutationFn: withdrawDocument,
    onSuccess: () => {
      toast.success('Document withdrawn')
      void qc.invalidateQueries({ queryKey: ['my-documents', userId] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const download = async (bucket: string, path: string) => {
    try {
      window.location.assign(await getDownloadUrl(bucket, path))
    } catch (e) {
      toast.error(toUserMessage(e))
    }
  }

  if (docs.isError) return <ErrorState error={docs.error} onRetry={() => docs.refetch()} />
  if (docs.isPending) return <Skeleton className="h-48 w-full" />

  const current = (entries.data ?? []).filter((e) => e.status === 'current')
  const usedBy = (docId: string) => current.filter((e) => e.document_id === docId)

  return (
    <section aria-labelledby="documents-heading" className="grid gap-4">
      <div>
        <h2 id="documents-heading" className="text-lg font-semibold">
          Documents
        </h2>
        <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          <Lock className="size-3.5" aria-hidden /> Private, access-controlled store · PDF, JPEG, PNG or WebP
          · maximum 10 MB · verification is recorded by authorised verifiers only, never by you. These are the
          same documents on My documents and on your Skill Passport.
        </p>
      </div>
      {DOCUMENT_GROUPS.map((g) => {
        const list = docs.data.filter((d) => groupOf(d.category).value === g.value && d.status === 'active')
        return (
          <Card key={g.value}>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="grid gap-1">
                <CardTitle className="flex items-center gap-2">
                  {g.label} <Badge variant="outline">{list.length}</Badge>
                </CardTitle>
                <CardDescription>{g.hint}</CardDescription>
                <p className="text-xs text-muted-foreground">
                  <span className="font-medium">For example:</span> {g.examples.slice(0, 5).join(' · ')}
                </p>
              </div>
              <Button className="w-full sm:w-auto" onClick={() => setUploadFor(g)}>
                <Plus aria-hidden /> Add {g.label.toLowerCase()}
              </Button>
            </CardHeader>
            <CardContent className="grid gap-2">
              {list.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nothing uploaded in this category yet.</p>
              ) : (
                list.map((d) => {
                  const used = usedBy(d.id)
                  return (
                    <article
                      key={d.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"
                    >
                      <div className="grid gap-1">
                        <div className="flex items-center gap-2 font-medium">
                          <FileText className="size-4 text-muted-foreground" aria-hidden /> {d.title}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {d.original_filename} · {formatBytes(d.size_bytes)} · {formatDateTime(d.created_at)}
                        </div>
                        {d.verification_note && (
                          <div className="text-xs text-muted-foreground">{d.verification_note}</div>
                        )}
                        {used.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 text-xs">
                            <Badge variant="success">In your passport</Badge>
                            <span className="text-muted-foreground">
                              {used.map((e) => e.title).join(', ')}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <RecordStatusBadge status={d.verification_status} />
                        <Button variant="outline" onClick={() => void download(d.bucket_id, d.object_path)}>
                          <Download aria-hidden /> Download
                        </Button>
                        <MoreMenu
                          label={`More actions for ${d.title}`}
                          items={[
                            ...(g.passportKind && used.length === 0
                              ? [
                                  {
                                    label: 'Add to passport',
                                    icon: <BookmarkPlus aria-hidden />,
                                    onSelect: () => setToPassport(d),
                                  },
                                ]
                              : []),
                            {
                              label: 'Withdraw',
                              icon: <Trash2 aria-hidden />,
                              destructive: true,
                              disabled: withdraw.isPending,
                              onSelect: () => withdraw.mutate(d.id),
                            },
                          ]}
                        />
                      </div>
                    </article>
                  )
                })
              )}
            </CardContent>
          </Card>
        )
      })}
      {uploadFor && <UploadDialog userId={userId} group={uploadFor} onClose={() => setUploadFor(null)} />}
      {toPassport && (
        <EntryDialog
          key={toPassport.id}
          userId={userId}
          kind={groupOf(toPassport.category).passportKind ?? 'certification'}
          initial={{ title: toPassport.title, document_id: toPassport.id }}
          onClose={() => setToPassport(null)}
        />
      )}
    </section>
  )
}

function UploadDialog({
  userId,
  group,
  onClose,
}: {
  userId: string
  group: DocumentGroup
  onClose: () => void
}) {
  const { activeMembership } = useAccess()
  const qc = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<DocumentCategory>(group.value)
  const [fileError, setFileError] = useState<string | null>(null)
  const current = DOCUMENT_GROUPS.find((g) => g.value === category) ?? group

  const upload = useMutation({
    mutationFn: () =>
      uploadDocument({
        userId,
        organisationId: activeMembership!.organisation.id,
        file: file!,
        title: title.trim(),
        category,
      }),
    onSuccess: () => {
      toast.success('Document uploaded and submitted for verification')
      void qc.invalidateQueries({ queryKey: ['my-documents', userId] })
      onClose()
    },
  })

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="size-4 text-muted-foreground" aria-hidden /> Add a document
          </DialogTitle>
          <DialogDescription>
            Do not upload documents that are not yours. Pick an example below to fill in the title.
          </DialogDescription>
        </DialogHeader>
        <FormField label="Category">
          <NativeSelect value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory)}>
            {DOCUMENT_GROUPS.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Examples for ${current.label}`}>
          {current.examples.map((x) => (
            <Button key={x} type="button" size="sm" variant="outline" onClick={() => setTitle(x)}>
              {x}
            </Button>
          ))}
        </div>
        <FormField label="Title">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
        </FormField>
        <FormField label="File" error={fileError ?? undefined}>
          <Input
            ref={fileRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null
              setFile(f)
              setFileError(f ? validateDocumentFile(f) : null)
              if (f && !title) setTitle(f.name.replace(/\.[^.]+$/, '').slice(0, 200))
            }}
          />
        </FormField>
        {upload.isError && (
          <Alert variant="destructive">
            <AlertDescription>{toUserMessage(upload.error)}</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={upload.isPending || !file || !!fileError || !title.trim()}
            onClick={() => upload.mutate()}
          >
            {upload.isPending && <Loader2 className="animate-spin" aria-hidden />} Upload
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
