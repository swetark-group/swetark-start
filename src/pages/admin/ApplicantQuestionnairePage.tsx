import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAccess } from '@/features/access/AccessProvider'
import { formatDateTime, toUserMessage } from '@/lib/utils'
import {
  addOption,
  createDraft,
  discardDraft,
  getVersion,
  listVersions,
  publishVersion,
  removeOption,
  updateOptionLabel,
  updatePrompt,
} from '@/services/applicant-profiles'

/**
 * The Know Yourself wording and options (PD-18.1, proposed). Changes are made on a draft copy and published as a new
 * version; earlier versions and every answer given under them are kept, and answers carry across by code.
 */
export function ApplicantQuestionnairePage() {
  const { can } = useAccess()
  const manage = can('applicant_profile.manage')
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [viewId, setViewId] = useState<string | null>(null)
  const versions = useQuery({ queryKey: ['ad-admin', 'versions'], queryFn: listVersions })
  const draft = versions.data?.find((v) => v.status === 'draft')
  const published = versions.data?.find((v) => v.status === 'published')
  const shownId = viewId ?? draft?.id ?? published?.id
  const shown = versions.data?.find((v) => v.id === shownId)
  const structure = useQuery({
    queryKey: ['ad-admin', 'structure', shownId],
    queryFn: () => getVersion(shownId!),
    enabled: !!shownId,
  })
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['ad-admin', 'versions'] })
    void qc.invalidateQueries({ queryKey: ['ad-admin', 'structure'] })
  }
  const opts = (ok?: string) => ({
    onSuccess: () => {
      refresh()
      if (ok) toast.success(ok)
    },
    onError: (e: unknown) => toast.error(toUserMessage(e)),
  })
  const create = useMutation({ mutationFn: (n: string) => createDraft(n), ...opts('Draft created') })
  const publish = useMutation({
    mutationFn: (id: string) => publishVersion(id),
    ...opts('Published. Earlier answers were carried across.'),
  })
  const discard = useMutation({ mutationFn: (id: string) => discardDraft(id), ...opts('Draft discarded') })
  const savePrompt = useMutation({
    mutationFn: (v: { id: string; text: string }) => updatePrompt(v.id, v.text),
    ...opts('Saved'),
  })
  const saveLabel = useMutation({
    mutationFn: (v: { id: string; text: string }) => updateOptionLabel(v.id, v.text),
    ...opts('Saved'),
  })
  const add = useMutation({
    mutationFn: (v: { id: string; text: string }) => addOption(v.id, v.text, false, false),
    ...opts('Answer added'),
  })
  const remove = useMutation({ mutationFn: (id: string) => removeOption(id), ...opts('Answer removed') })

  if (versions.isError) return <ErrorState error={versions.error} onRetry={() => versions.refetch()} />
  const editable = manage && shown?.status === 'draft'

  return (
    <>
      <PageHeader
        title="Know Yourself questionnaire"
        description="Wording and answers of the 36 questions. Edit a draft, then publish it as a new version. Proposed design PD-18.1."
      />
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Versions</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          {versions.isPending ? (
            <Skeleton className="h-16 w-full" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Version</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Published</TableHead>
                  <TableHead className="text-right">Applicants with answers</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {versions.data.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell>{v.code}</TableCell>
                    <TableCell>{v.name}</TableCell>
                    <TableCell>
                      <Badge variant={v.status === 'published' ? 'success' : 'muted'}>{v.status}</Badge>
                    </TableCell>
                    <TableCell>{v.published_at ? formatDateTime(v.published_at) : '—'}</TableCell>
                    <TableCell className="text-right tabular-nums">{v.applicants}</TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setViewId(v.id)}
                        aria-label={`Show ${v.code}`}
                      >
                        Show
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {manage && !draft && (
            <div className="flex flex-wrap items-end gap-2">
              <FormField label="Name for a new draft">
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="For example: Second version"
                />
              </FormField>
              <Button
                disabled={name.trim().length < 3 || create.isPending}
                onClick={() => create.mutate(name.trim())}
              >
                Create draft from the published version
              </Button>
            </div>
          )}
          {manage && draft && (
            <div className="flex flex-wrap gap-2">
              <Button disabled={publish.isPending} onClick={() => publish.mutate(draft.id)}>
                Publish {draft.code}
              </Button>
              <Button variant="outline" disabled={discard.isPending} onClick={() => discard.mutate(draft.id)}>
                Discard draft
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {structure.isPending && shownId && <Skeleton className="h-40 w-full" />}
      {structure.isError && <ErrorState error={structure.error} />}
      {structure.data && (
        <>
          <p className="mb-3 text-sm text-muted-foreground">
            Showing {shown?.code}
            {editable ? ' (draft: you can edit the wording and the answers)' : ' (read only)'}.
          </p>
          {structure.data.sections.map((s) => (
            <Card key={s.id} className="mb-4">
              <CardHeader>
                <CardTitle className="text-base">
                  {s.code} {s.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-5">
                {s.questions.map((q) => (
                  <div key={q.id} className="grid gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-16 shrink-0 text-xs text-muted-foreground">{q.code}</span>
                      {editable ? (
                        <EditableText
                          label={`Wording of ${q.code}`}
                          value={q.prompt}
                          onSave={(text) => savePrompt.mutate({ id: q.id, text })}
                        />
                      ) : (
                        <span className="font-medium">{q.prompt}</span>
                      )}
                      <Badge variant="muted">
                        {q.selection === 'single' ? 'one answer' : 'several answers'}
                      </Badge>
                    </div>
                    <ul className="ml-16 grid gap-1">
                      {q.options.map((o) => (
                        <li key={o.id} className="flex items-center gap-2 text-sm">
                          {editable ? (
                            <EditableText
                              label={`Answer ${o.code}`}
                              value={o.label}
                              onSave={(text) => saveLabel.mutate({ id: o.id, text })}
                            />
                          ) : (
                            <span>{o.label}</span>
                          )}
                          {o.is_exclusive && <Badge variant="muted">on its own</Badge>}
                          {o.is_other && <Badge variant="muted">own words</Badge>}
                          {editable && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => remove.mutate(o.id)}
                              aria-label={`Remove ${o.label}`}
                            >
                              Remove
                            </Button>
                          )}
                        </li>
                      ))}
                    </ul>
                    {editable && <AddAnswer code={q.code} onAdd={(text) => add.mutate({ id: q.id, text })} />}
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </>
      )}
    </>
  )
}

function EditableText({
  label,
  value,
  onSave,
}: {
  label: string
  value: string
  onSave: (text: string) => void
}) {
  const [text, setText] = useState(value)
  const dirty = text.trim() !== value && text.trim().length > 0
  return (
    <span className="flex flex-1 items-center gap-2">
      <Input aria-label={label} value={text} onChange={(e) => setText(e.target.value)} />
      {dirty && (
        <Button size="sm" onClick={() => onSave(text.trim())}>
          Save
        </Button>
      )}
    </span>
  )
}

function AddAnswer({ code, onAdd }: { code: string; onAdd: (text: string) => void }) {
  const [text, setText] = useState('')
  return (
    <div className="ml-16 flex items-center gap-2">
      <Input
        aria-label={`New answer for ${code}`}
        placeholder="New answer"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <Button
        size="sm"
        variant="outline"
        disabled={text.trim().length === 0}
        onClick={() => {
          onAdd(text.trim())
          setText('')
        }}
      >
        Add answer
      </Button>
    </div>
  )
}
