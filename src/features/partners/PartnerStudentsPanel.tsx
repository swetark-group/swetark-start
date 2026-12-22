import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, Loader2, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { appUrl } from '@/lib/supabase'
import { cn, toUserMessage } from '@/lib/utils'
import {
  decidePartnershipStudent,
  endPartnershipStudent,
  PARTNER_STUDENT_LABEL,
  partnershipStudents,
  rotatePartnershipCode,
} from '@/services/partner-students'
import { DomainsEditor } from './DomainsEditor'

const VARIANT = { pending: 'info', approved: 'success', rejected: 'destructive', ended: 'outline' } as const

/**
 * The code a partner gives its students, and the students who joined with it.
 * Administrators approve, decline or end each student; the partner's own users see names and status only.
 */
export function PartnerStudentsPanel({
  partnershipId,
  code,
  canDecide,
  canRotate,
  className,
}: {
  partnershipId: string
  code: string | null
  /** The viewer may approve, decline and end (learning administrators). */
  canDecide: boolean
  /** The viewer may issue a new code (partnership managers). */
  canRotate: boolean
  className?: string
}) {
  const qc = useQueryClient()
  const students = useQuery({
    queryKey: ['partner-students', 'list', partnershipId],
    queryFn: () => partnershipStudents(partnershipId),
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ['partner-students'] })
  const refreshAll = () => Promise.all([refresh(), qc.invalidateQueries({ queryKey: ['partnerships'] })])
  const [asking, setAsking] = useState<{ id: string; kind: 'decline' | 'end'; name: string } | null>(null)
  const [reason, setReason] = useState('')
  const approve = useMutation({
    mutationFn: (id: string) => decidePartnershipStudent(id, true, ''),
    onSuccess: () => {
      toast.success('Approved. The partner’s courses are now free for this student.')
      void refresh()
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const closeWith = useMutation({
    mutationFn: () =>
      asking!.kind === 'decline'
        ? decidePartnershipStudent(asking!.id, false, reason)
        : endPartnershipStudent(asking!.id, reason),
    onSuccess: () => {
      toast.success(asking!.kind === 'decline' ? 'Declined' : 'Ended')
      setAsking(null)
      setReason('')
      void refresh()
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const rotate = useMutation({
    mutationFn: () => rotatePartnershipCode(partnershipId),
    onSuccess: () => {
      toast.success('A new code was issued. The old code no longer works.')
      void refreshAll()
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const link = code ? appUrl(`/register?code=${code}`) : ''
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success('Copied')
    } catch {
      toast.error('Could not copy. Select the text and copy it.')
    }
  }

  return (
    <Card className={cn(className)}>
      <CardHeader>
        <CardTitle>Students from this partner</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 text-sm">
        <p className="text-muted-foreground">
          Students who join with the partner code, and students whose verified e-mail ends in one of the
          partner’s domains (listed below), join at once. Courses marked “free for students who come through
          any partner university”, and the programmes linked to this partnership, are free for them until the
          partnership ends. Other courses stay paid.
        </p>
        <DomainsEditor partnershipId={partnershipId} canEdit={canRotate} />
        {code && (
          <div className="grid gap-2 rounded-md border p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-muted-foreground">Partner code</span>
              <code className="rounded bg-muted px-2 py-1 text-base font-semibold tracking-widest">
                {code}
              </code>
              <Button size="sm" variant="outline" onClick={() => void copy(code)}>
                <Copy aria-hidden /> Copy code
              </Button>
              <Button size="sm" variant="outline" onClick={() => void copy(link)}>
                <Copy aria-hidden /> Copy sign-up link
              </Button>
              {canRotate && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={rotate.isPending}
                  onClick={() => {
                    if (window.confirm('Issue a new code? The old code stops working straight away.'))
                      rotate.mutate()
                  }}
                >
                  {rotate.isPending ? (
                    <Loader2 className="animate-spin" aria-hidden />
                  ) : (
                    <RefreshCw aria-hidden />
                  )}
                  New code
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Share the code or the sign-up link with the partner’s students. Anyone who enters the code joins
              at once and gets the free courses, so share it only with the partner’s students. You can end a
              student at any time and issue a new code.
            </p>
          </div>
        )}
        {students.isPending ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : (students.data ?? []).length === 0 ? (
          <p className="text-muted-foreground">No student has joined with this code yet.</p>
        ) : (
          <ul className="grid gap-2" aria-label="Students from this partner">
            {(students.data ?? []).map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-2 border-b pb-2 last:border-b-0">
                <strong>{s.student_name}</strong>
                {s.student_email && <span className="text-muted-foreground">{s.student_email}</span>}
                <Badge variant={VARIANT[s.status]}>{PARTNER_STUDENT_LABEL[s.status]}</Badge>
                {s.joined_via === 'domain' && <Badge variant="outline">University e-mail</Badge>}
                {s.valid_until && s.status === 'approved' && (
                  <span className="text-muted-foreground">until {s.valid_until}</span>
                )}
                {s.decision_note && <span className="text-muted-foreground">Reason: {s.decision_note}</span>}
                {canDecide && s.status === 'pending' && (
                  <span className="ml-auto flex gap-2">
                    <Button size="sm" disabled={approve.isPending} onClick={() => approve.mutate(s.id)}>
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setAsking({ id: s.id, kind: 'decline', name: s.student_name })}
                    >
                      Decline
                    </Button>
                  </span>
                )}
                {canDecide && s.status === 'approved' && (
                  <span className="ml-auto">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setAsking({ id: s.id, kind: 'end', name: s.student_name })}
                    >
                      End
                    </Button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      <Dialog
        open={asking !== null}
        onOpenChange={(o) => {
          if (!o) {
            setAsking(null)
            setReason('')
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {asking?.kind === 'decline' ? 'Decline' : 'End'} {asking?.name}
            </DialogTitle>
            <DialogDescription>
              {asking?.kind === 'decline'
                ? 'Give the reason. The student sees it.'
                : 'The partner’s courses stop being free for this student. Give the reason.'}
            </DialogDescription>
          </DialogHeader>
          <FormField label="Reason" description="At least 5 characters.">
            <Input value={reason} onChange={(e) => setReason(e.target.value)} />
          </FormField>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAsking(null)}>
              Cancel
            </Button>
            <Button
              disabled={reason.trim().length < 5 || closeWith.isPending}
              onClick={() => closeWith.mutate()}
            >
              {closeWith.isPending && <Loader2 className="animate-spin" aria-hidden />}
              {asking?.kind === 'decline' ? 'Decline' : 'End'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
