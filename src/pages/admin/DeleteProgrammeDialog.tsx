import { useState } from 'react'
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

/** Deleting a course cannot be undone, so the person types the course code to confirm. The database refuses it when students depend on it. */
export function DeleteProgrammeDialog({
  open,
  onOpenChange,
  code,
  name,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  code: string
  name: string
  onConfirm: () => Promise<void>
}) {
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const matches = typed.trim().toUpperCase() === code.toUpperCase()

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
            This removes the course and its chapters, question banks, mock tests, fees and modules for good.
            It is refused if any student is enrolled, or any certificate, result or payment depends on it; in
            that case use Retire instead.
          </DialogDescription>
        </DialogHeader>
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
            disabled={!matches || busy}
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
