import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import QRCode from 'qrcode'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { CertificateTabs } from '@/features/certification/CertificateTabs'
import { ErrorState } from '@/components/common/States'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { CertificateCanvas } from '@/features/certification/CertificateCanvas'
import { toUserMessage } from '@/lib/utils'
import {
  DEFAULT_LAYOUT,
  FIELD_LABELS,
  checkDesignImage,
  designImageUrl,
  listDesigns,
  listProgrammeDesigns,
  readPictureSize,
  retireDesign,
  saveDesign,
  setDefaultDesign,
  setProgrammeDesign,
  uploadDesignPicture,
  type CertificateDesign,
  type DesignLayout,
  type FieldKey,
} from '@/services/certificate-designs'

const SAMPLE = {
  name: 'Asha Rao',
  course: 'Name of the Course',
  date: '16 December 2026',
  number: 'STDP-2026-000001',
}
const OPTIONAL: FieldKey[] = ['number', 'qr']

function usePicture(path: string | null) {
  return useQuery({
    queryKey: ['design-image', path],
    queryFn: () => designImageUrl(path!),
    enabled: !!path,
    staleTime: 30 * 60 * 1000,
  })
}

function Thumb({ d }: { d: CertificateDesign }) {
  const pic = usePicture(d.image_path)
  if (!pic.data) return <Skeleton className="aspect-[1.414/1] w-full" />
  return (
    <CertificateCanvas
      imageUrl={pic.data}
      width={d.image_width}
      height={d.image_height}
      layout={d.layout}
      text={SAMPLE}
    />
  )
}

/** Create or change a design: choose the picture, then click on it to place each item. */
function Editor({ design, onDone }: { design: CertificateDesign | null; onDone: () => void }) {
  const qc = useQueryClient()
  const [name, setName] = useState(design?.name ?? '')
  const [description, setDescription] = useState(design?.description ?? '')
  const [layout, setLayout] = useState<DesignLayout>(design?.layout ?? DEFAULT_LAYOUT)
  const [picture, setPicture] = useState<{ file: File; url: string; width: number; height: number } | null>(
    null,
  )
  const [problem, setProblem] = useState('')
  const [field, setField] = useState<FieldKey>('name')
  const [sampleQr, setSampleQr] = useState('')
  const stored = usePicture(design?.image_path ?? null)
  useEffect(() => {
    void QRCode.toDataURL('https://example.org/verify/sample', { margin: 1, width: 160 }).then(setSampleQr)
  }, [])
  useEffect(() => {
    if (!picture) return
    return () => URL.revokeObjectURL(picture.url)
  }, [picture])

  const imageUrl = picture?.url ?? stored.data ?? null
  const width = picture?.width ?? design?.image_width ?? 0
  const height = picture?.height ?? design?.image_height ?? 0
  const current = layout[field]

  const pick = async (file: File) => {
    setProblem('')
    const bad = checkDesignImage(file)
    if (bad) return setProblem(bad)
    try {
      const size = await readPictureSize(file)
      setPicture({ file, url: URL.createObjectURL(file), ...size })
    } catch (e) {
      setProblem(toUserMessage(e))
    }
  }
  const patch = (k: FieldKey, v: Partial<{ x: number; y: number; size: number; color: string }>) =>
    setLayout((l) => ({ ...l, [k]: { ...(l[k] ?? DEFAULT_LAYOUT.name), ...v } }))

  const save = useMutation({
    mutationFn: async () => {
      if (!design && !picture) throw new Error('Choose the design picture first.')
      let imagePath = design?.image_path ?? ''
      let w = design?.image_width ?? 0
      let h = design?.image_height ?? 0
      if (picture) {
        const up = await uploadDesignPicture(picture.file)
        imagePath = up.path
        w = up.width
        h = up.height
      }
      await saveDesign({ id: design?.id ?? null, name, description, imagePath, width: w, height: h, layout })
    },
    onSuccess: () => {
      toast.success('Design saved')
      void qc.invalidateQueries({ queryKey: ['cert-designs'] })
      onDone()
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle>{design ? `Change “${design.name}”` : 'New certificate design'}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Design name">
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
          </FormField>
          <FormField label="Note (optional)">
            <Input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} />
          </FormField>
        </div>
        <FormField
          label={design ? 'Replace the picture (optional)' : 'Design picture (PNG, JPG or WEBP, up to 5 MB)'}
        >
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void pick(f)
              e.target.value = ''
            }}
          />
        </FormField>
        <p className="text-xs text-muted-foreground">
          Leave the lines for the name, course and date empty in the picture; the app writes them. A picture
          in A4 landscape proportions (like 1.41 : 1) prints best.
        </p>
        {problem && (
          <Alert variant="destructive">
            <AlertDescription>{problem}</AlertDescription>
          </Alert>
        )}
        {imageUrl ? (
          <div className="grid gap-4 lg:grid-cols-[1fr_16rem]">
            <div className="grid gap-2">
              <p className="text-sm">
                Choose an item on the right, then <strong>click on the picture</strong> where it should be
                written.
              </p>
              <div className="border">
                <CertificateCanvas
                  imageUrl={imageUrl}
                  width={width}
                  height={height}
                  layout={layout}
                  text={{ ...SAMPLE, qrUrl: sampleQr }}
                  selected={field}
                  onPlace={(x, y) => patch(field, { x, y })}
                />
              </div>
            </div>
            <div className="grid content-start gap-3">
              <FormField label="Item to place">
                <NativeSelect value={field} onChange={(e) => setField(e.target.value as FieldKey)}>
                  {(Object.keys(FIELD_LABELS) as FieldKey[]).map((k) => (
                    <option key={k} value={k}>
                      {FIELD_LABELS[k]}
                      {OPTIONAL.includes(k) && !layout[k] ? ' (not shown)' : ''}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
              {OPTIONAL.includes(field) && (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={!!current}
                    onChange={(e) =>
                      setLayout((l) => {
                        const next = { ...l }
                        if (e.target.checked)
                          next[field] =
                            field === 'qr'
                              ? { x: 50, y: 90, size: 5 }
                              : { x: 29, y: 86, size: 0.8, color: '#8a6d2f' }
                        else delete next[field]
                        return next
                      })
                    }
                  />
                  Show {FIELD_LABELS[field].toLowerCase()} on the certificate
                </label>
              )}
              {current && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <FormField label="Across (%)">
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        value={current.x}
                        onChange={(e) => patch(field, { x: Number(e.target.value) })}
                      />
                    </FormField>
                    <FormField label="Down (%)">
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        value={current.y}
                        onChange={(e) => patch(field, { y: Number(e.target.value) })}
                      />
                    </FormField>
                  </div>
                  <FormField label={field === 'qr' ? 'Width (% of the page)' : 'Letter size'}>
                    <Input
                      type="number"
                      min={0.3}
                      max={field === 'qr' ? 20 : 12}
                      step={0.1}
                      value={current.size}
                      onChange={(e) => patch(field, { size: Number(e.target.value) })}
                    />
                  </FormField>
                  {field !== 'qr' && (
                    <FormField label="Letter colour">
                      <input
                        type="color"
                        aria-label="Letter colour"
                        value={current.color ?? '#0f1f45'}
                        onChange={(e) => patch(field, { color: e.target.value })}
                      />
                    </FormField>
                  )}
                </>
              )}
            </div>
          </div>
        ) : (
          design && <Skeleton className="h-40 w-full" />
        )}
        <div className="flex gap-2">
          <Button
            disabled={save.isPending || name.trim().length < 2 || !imageUrl}
            onClick={() => save.mutate()}
          >
            Save design
          </Button>
          <Button variant="outline" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

/** Choose the certificate design: one default for every course, or a different design for a course (proposed design PD-09.7). */
export function AdminCertificateDesignsPage() {
  const qc = useQueryClient()
  const [editing, setEditing] = useState<CertificateDesign | 'new' | null>(null)
  const designs = useQuery({ queryKey: ['cert-designs'], queryFn: listDesigns })
  const programmes = useQuery({ queryKey: ['cert-designs', 'programmes'], queryFn: listProgrammeDesigns })
  const refresh = () => qc.invalidateQueries({ queryKey: ['cert-designs'] })
  const act = useMutation({
    mutationFn: (f: () => Promise<void>) => f(),
    onSuccess: () => {
      toast.success('Saved')
      void refresh()
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const active = (designs.data ?? []).filter((d) => d.status === 'active')

  return (
    <>
      <PageHeader
        title="Certificate design"
        description="The picture every certificate is drawn on. The app writes the participant's name, the course name and the date on it. Pick one default design, or give a course its own. Proposed design PD-09.7."
        actions={<Button onClick={() => setEditing('new')}>New design</Button>}
      />
      <CertificateTabs />
      {designs.isError && <ErrorState error={designs.error} onRetry={() => designs.refetch()} />}
      {designs.isPending && <Skeleton className="h-40 w-full" />}
      <div className="grid gap-6">
        {editing && (
          <Editor
            key={editing === 'new' ? 'new' : editing.id}
            design={editing === 'new' ? null : editing}
            onDone={() => setEditing(null)}
          />
        )}
        <div className="grid gap-4 md:grid-cols-2">
          {(designs.data ?? []).map((d) => (
            <Card key={d.id}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2 text-base">
                  <span>{d.name}</span>
                  <span className="flex gap-1">
                    {d.is_default && <Badge variant="success">Default</Badge>}
                    {d.status === 'retired' && <Badge variant="muted">Retired</Badge>}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                <div className="border">
                  <Thumb d={d} />
                </div>
                {d.description && <p className="text-sm text-muted-foreground">{d.description}</p>}
                {d.status === 'active' && (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => setEditing(d)}>
                      Change
                    </Button>
                    {!d.is_default && (
                      <>
                        <Button size="sm" onClick={() => act.mutate(() => setDefaultDesign(d.id))}>
                          Make default
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => act.mutate(() => retireDesign(d.id))}
                        >
                          Retire
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Design for each course</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Course</TableHead>
                  <TableHead>Certificate design</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(programmes.data ?? []).map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{p.name}</TableCell>
                    <TableCell>
                      <NativeSelect
                        aria-label={`Certificate design for ${p.name}`}
                        value={p.certificate_design_id ?? ''}
                        onChange={(e) => act.mutate(() => setProgrammeDesign(p.id, e.target.value || null))}
                      >
                        <option value="">Use the default design</option>
                        {active.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </NativeSelect>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
