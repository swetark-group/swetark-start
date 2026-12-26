import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { EmptyState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { toUserMessage } from '@/lib/utils'
import { listAttempts, voidAttempt } from '@/services/exam'

type Props = {
  titles: Map<string, string>
  who: (participantId: string) => string
  canVoid: boolean
  /** Show only attempts at the exams named in `titles` (one programme's). */
  onlyTitled?: boolean
}

const STATUS_LABEL: Record<string, string> = {
  in_progress: 'In progress',
  submitted: 'Submitted',
  voided: 'Voided',
}

/** Online-exam attempts: who sat what, the marks, and a void action that allows a retake. */
export function ExamAttempts({ titles, who, canVoid, onlyTitled }: Props) {
  const qc = useQueryClient()
  const [voiding, setVoiding] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const attempts = useQuery({ queryKey: ['exam', 'attempts'], queryFn: listAttempts })
  const doVoid = useMutation({
    mutationFn: () => voidAttempt(voiding!, reason),
    onSuccess: () => {
      toast.success('Attempt voided. The participant can retake the exam.')
      setVoiding(null)
      setReason('')
      void qc.invalidateQueries({ queryKey: ['exam'] })
      void qc.invalidateQueries({ queryKey: ['assessment'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const rows = (attempts.data ?? []).filter((a) => !onlyTitled || titles.has(a.assessment_id))
  if (!attempts.isLoading && rows.length === 0)
    return onlyTitled ? (
      <EmptyState
        title="No one has attempted this exam yet"
        description="Results appear here by themselves."
      />
    ) : null

  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>Online exam attempts</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Participant</TableHead>
              <TableHead>Exam</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Marks</TableHead>
              <TableHead>Submitted</TableHead>
              {canVoid && <TableHead>Action</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((a) => (
              <TableRow key={a.id}>
                <TableCell>{who(a.participant_id)}</TableCell>
                <TableCell>{titles.get(a.assessment_id) ?? 'Exam'}</TableCell>
                <TableCell>
                  <Badge variant={a.status === 'voided' ? 'muted' : 'success'}>
                    {STATUS_LABEL[a.status] ?? a.status}
                  </Badge>
                </TableCell>
                <TableCell>{a.raw_score === null ? '—' : `${a.raw_score} / ${a.total_marks}`}</TableCell>
                <TableCell>{a.submitted_at ? new Date(a.submitted_at).toLocaleString() : '—'}</TableCell>
                {canVoid && (
                  <TableCell>
                    {a.status === 'voided' || a.status === 'in_progress' ? null : voiding === a.id ? (
                      <form
                        className="flex gap-2"
                        onSubmit={(e) => {
                          e.preventDefault()
                          doVoid.mutate()
                        }}
                      >
                        <Input
                          aria-label="Reason for voiding"
                          placeholder="Reason (5+ characters)"
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          required
                          minLength={5}
                        />
                        <Button type="submit" size="sm" disabled={doVoid.isPending}>
                          Confirm
                        </Button>
                        <Button type="button" size="sm" variant="outline" onClick={() => setVoiding(null)}>
                          Cancel
                        </Button>
                      </form>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => setVoiding(a.id)}>
                        Void for retake
                      </Button>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
