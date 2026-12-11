import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, FileText, Loader2, Lock, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { RecordStatusBadge } from '@/components/common/StatusBadge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAccess } from '@/features/access/AccessProvider'
import {
  DOCUMENT_CATEGORIES,
  getDownloadUrl,
  listMyDocuments,
  uploadDocument,
  validateDocumentFile,
  withdrawDocument,
  type DocumentCategory,
} from '@/services/documents'
import { formatBytes, formatDateTime, toUserMessage } from '@/lib/utils'

export function DocumentsPage() {
  const { context, activeMembership } = useAccess()
  const userId = context!.profile!.id
  const queryClient = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<DocumentCategory>('education')
  const [fileError, setFileError] = useState<string | null>(null)

  const docs = useQuery({ queryKey: ['my-documents', userId], queryFn: () => listMyDocuments(userId) })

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
      setFile(null)
      setTitle('')
      if (fileRef.current) fileRef.current.value = ''
      void queryClient.invalidateQueries({ queryKey: ['my-documents', userId] })
    },
  })

  const withdraw = useMutation({
    mutationFn: withdrawDocument,
    onSuccess: () => {
      toast.success('Document withdrawn')
      void queryClient.invalidateQueries({ queryKey: ['my-documents', userId] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })

  const download = async (bucket: string, path: string) => {
    try {
      const url = await getDownloadUrl(bucket, path)
      window.location.assign(url)
    } catch (e) {
      toast.error(toUserMessage(e))
    }
  }

  return (
    <>
      <PageHeader
        title="My documents"
        description="Upload evidence such as qualifications and experience certificates. Files are stored in a private, access-controlled store; verification status is recorded by authorised verifiers only — never by the owner."
      />

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="size-4 text-muted-foreground" aria-hidden /> Upload a document
          </CardTitle>
          <CardDescription className="flex items-center gap-1.5">
            <Lock className="size-3.5" aria-hidden /> PDF, JPEG, PNG or WebP · maximum 10 MB · do not upload
            documents that are not yours.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4 md:grid-cols-[1fr_1fr_12rem_auto] md:items-end"
            onSubmit={(e) => {
              e.preventDefault()
              if (!file) {
                setFileError('Choose a file to upload.')
                return
              }
              const problem = validateDocumentFile(file)
              if (problem) {
                setFileError(problem)
                return
              }
              if (!title.trim()) return
              upload.mutate()
            }}
          >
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
            <FormField label="Title">
              <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required />
            </FormField>
            <FormField label="Category">
              <NativeSelect
                value={category}
                onChange={(e) => setCategory(e.target.value as DocumentCategory)}
              >
                {DOCUMENT_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <Button type="submit" disabled={upload.isPending || !file || !!fileError || !title.trim()}>
              {upload.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
              Upload
            </Button>
          </form>
          {upload.isError && (
            <Alert variant="destructive" className="mt-4">
              <AlertDescription>{toUserMessage(upload.error)}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <Card className="py-0">
        <CardContent className="px-0">
          {docs.isPending ? (
            <div className="space-y-2 p-5">
              {[0, 1].map((i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </div>
          ) : docs.isError ? (
            <div className="p-5">
              <ErrorState error={docs.error} onRetry={() => docs.refetch()} />
            </div>
          ) : docs.data.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<FileText className="size-5" />}
                title="No documents yet"
                description="Uploaded documents appear here with their verification status."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Document</TableHead>
                  <TableHead className="hidden sm:table-cell">Category</TableHead>
                  <TableHead>Verification</TableHead>
                  <TableHead className="hidden md:table-cell">Uploaded</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {docs.data.map((d) => (
                  <TableRow key={d.id} className={d.status !== 'active' ? 'opacity-60' : undefined}>
                    <TableCell>
                      <div className="font-medium">{d.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {d.original_filename} · {formatBytes(d.size_bytes)}
                      </div>
                    </TableCell>
                    <TableCell className="hidden capitalize sm:table-cell">{d.category}</TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <RecordStatusBadge
                          status={d.status === 'active' ? d.verification_status : d.status}
                        />
                        {d.verification_note && (
                          <span className="max-w-48 text-xs text-muted-foreground">
                            {d.verification_note}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground md:table-cell">
                      {formatDateTime(d.created_at)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void download(d.bucket_id, d.object_path)}
                          aria-label={`Download ${d.title}`}
                        >
                          <Download aria-hidden />
                        </Button>
                        {d.status === 'active' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={withdraw.isPending}
                            onClick={() => withdraw.mutate(d.id)}
                          >
                            Withdraw
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  )
}
