import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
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
import { Label } from '@/components/ui/label'
import { toUserMessage } from '@/lib/utils'
import { proposeRecord, type MasterDataRecord, type MasterDataType } from '@/services/masterData'
import { MAX_IMPORT_ROWS, parseImport } from './csv'

interface Outcome {
  line: number
  name: string
  ok: boolean
  message?: string
}

/** Bulk-proposes records from a CSV. Every row goes through the normal proposal path (and its checks). */
export function ImportDialog({
  open,
  onOpenChange,
  type,
  existing,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  type: MasterDataType
  existing: MasterDataRecord[]
}) {
  const qc = useQueryClient()
  const [text, setText] = useState('')
  const [fileName, setFileName] = useState('')
  const [busy, setBusy] = useState(false)
  const [results, setResults] = useState<Outcome[] | null>(null)

  const parsed = useMemo(() => (text ? parseImport(text) : null), [text])
  const parentByIdentifier = useMemo(() => new Map(existing.map((r) => [r.identifier, r.id])), [existing])
  const rows = parsed?.ok ? parsed.rows : []
  const valid = rows.filter((r) => !r.error)

  const reset = () => {
    setText('')
    setFileName('')
    setResults(null)
  }

  const run = async () => {
    setBusy(true)
    const out: Outcome[] = []
    for (const row of rows) {
      if (row.error) {
        out.push({ line: row.line, name: row.name, ok: false, message: row.error })
        continue
      }
      let parent_id: string | undefined
      if (row.parentIdentifier) {
        parent_id = parentByIdentifier.get(row.parentIdentifier)
        if (!parent_id || !type.is_hierarchical) {
          out.push({
            line: row.line,
            name: row.name,
            ok: false,
            message: type.is_hierarchical
              ? `Unknown parent ${row.parentIdentifier}`
              : 'This type has no hierarchy',
          })
          continue
        }
      }
      try {
        await proposeRecord({ type_id: type.id, name: row.name, description: row.description, parent_id })
        out.push({ line: row.line, name: row.name, ok: true })
      } catch (e) {
        out.push({ line: row.line, name: row.name, ok: false, message: toUserMessage(e) })
      }
    }
    setResults(out)
    setBusy(false)
    await qc.invalidateQueries({ queryKey: ['master-data', 'records'] })
  }

  const failed = results?.filter((r) => !r.ok) ?? []

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset()
        onOpenChange(o)
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Import {type.name} from CSV</DialogTitle>
          <DialogDescription>
            Columns: <code>name</code> (required), <code>description</code>
            {type.is_hierarchical && (
              <>
                , <code>parent</code> (a permanent identifier)
              </>
            )}
            . Up to {MAX_IMPORT_ROWS} rows. Each row becomes a draft proposal; duplicates are rejected by the
            database.
          </DialogDescription>
        </DialogHeader>

        {!results && (
          <div className="grid gap-1.5">
            <Label htmlFor="csv-file">CSV file</Label>
            <Input
              id="csv-file"
              type="file"
              accept=".csv,text/csv"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                if (!file) return
                if (file.size > 1_000_000) {
                  setText('')
                  setFileName('')
                  return
                }
                setFileName(file.name)
                setText(await file.text())
              }}
            />
            {fileName && <p className="text-xs text-muted-foreground">{fileName}</p>}
          </div>
        )}

        {parsed && !parsed.ok && (
          <Alert variant="destructive">
            <AlertDescription>{parsed.message}</AlertDescription>
          </Alert>
        )}
        {parsed?.ok && !results && (
          <div className="max-h-64 overflow-auto rounded-md border text-sm">
            <p className="border-b bg-muted px-3 py-2">
              {valid.length} row(s) ready, {rows.length - valid.length} with problems
            </p>
            <ul className="divide-y">
              {rows.map((r) => (
                <li key={r.line} className="flex justify-between gap-3 px-3 py-1.5">
                  <span>
                    <span className="text-muted-foreground">Line {r.line}:</span> {r.name || '(empty)'}
                  </span>
                  {r.error && <span className="text-destructive">{r.error}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
        {results && (
          <Alert variant={failed.length ? 'destructive' : 'default'} role="status">
            <AlertDescription>
              {results.length - failed.length} proposed, {failed.length} not proposed.
              {failed.length > 0 && (
                <ul className="mt-2 list-disc pl-5">
                  {failed.map((f) => (
                    <li key={f.line}>
                      Line {f.line} ({f.name || 'empty'}): {f.message}
                    </li>
                  ))}
                </ul>
              )}
            </AlertDescription>
          </Alert>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {results ? 'Close' : 'Cancel'}
          </Button>
          {!results && (
            <Button disabled={busy || valid.length === 0} onClick={run}>
              {busy && <Loader2 className="animate-spin" aria-hidden />} Propose {valid.length || ''}{' '}
              record(s)
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
