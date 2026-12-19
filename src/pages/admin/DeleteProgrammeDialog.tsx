import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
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
import { getProgrammeDeleteImpact, type ProgrammeDeleteImpact } from '@/services/learning'

function erasedLines(i: ProgrammeDeleteImpact): string[] {
  const n = (count: number, one: string, many = `${one}s`) =>
    count > 0 ? `${count} ${count === 1 ? one : many}` : null
  return [
    n(i.enrolments, 'student enrolment'),
    n(i.certificates, 'issued certificate'),
    n(i.assessment_results, 'assessment result'),
    n(i.exam_attempts, 'exam attempt'),
    n(i.sessions, 'session'),
    n(i.modules, 'module'),
    n(i.chapters, 'chapter'),
    n(i.questions, 'question'),
    n(i.mock_tests, 'mock test'),
    n(i.draft_invoices_deleted, 'draft invoice'),
  ].filter((x): x is string => x !== null)
}

/** Deleting a course erases it with its students' records and cannot be undone, so the person sees the counts and types the course code. */
export function DeleteProgrammeDialog({
  open,
  onOpenChange,
  programmeId,
  code,
  name,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  programmeId: string
  code: string
  name: string
  onConfirm: () => Promise<void>
}) {
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const matches = typed.trim().toUpperCase() === code.toUpperCase()
  const impact = useQuery({
    queryKey: ['learning', 'delete-impact', programmeId],
    queryFn: () => getProgrammeDeleteImpact(programmeId),
    gcTime: 0,
  })
  const lines = impact.data ? erasedLines(impact.data) : []

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (busy) return
        if (!o) {
          setTyped('')
          setError(null)
        }
        onOpenChange(o)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete course {name}?</DialogTitle>
          <DialogDescription>
            This permanently erases the course and everything tied to it. It cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2 text-sm" aria-live="polite">
          {impact.isPending && (
            <p className="text-muted-foreground">Counting the records that will be erased…</p>
          )}
          {impact.isError && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{toUserMessage(impact.error)}</AlertDescription>
            </Alert>
          )}
          {impact.data && (
            <>
              <p className="font-medium">Will be erased for good:</p>
              <p>{lines.length > 0 ? lines.join(', ') : 'Only the course itself — no student records.'}</p>
              {impact.data.certificates > 0 && (
                <p className="text-destructive">
                  Certificates already issued to students will stop verifying anywhere.
                </p>
              )}
              {(impact.data.invoices_kept > 0 || (impact.data.upi_orders_kept ?? 0) > 0) && (
                <p className="text-muted-foreground">
                  Kept for accounting: {impact.data.invoices_kept} invoice
                  {impact.data.invoices_kept === 1 ? '' : 's'} and {impact.data.upi_orders_kept ?? 0} UPI
                  payment
                  {(impact.data.upi_orders_kept ?? 0) === 1 ? '' : 's'}, no longer linked to this course. The
                  audit trail is also kept.
                </p>
              )}
            </>
          )}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="delete-programme-code">
            Type <strong>{code}</strong> to confirm
          </Label>
          <Input
            id="delete-programme-code"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
          />
        </div>
        {error && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={!matches || busy || !impact.data}
            onClick={async () => {
              setBusy(true)
              setError(null)
              try {
                await onConfirm()
                setTyped('')
                onOpenChange(false)
              } catch (e) {
                setError(toUserMessage(e))
              } finally {
                setBusy(false)
              }
            }}
          >
            {busy && <Loader2 className="animate-spin" aria-hidden />}
            Delete course
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
