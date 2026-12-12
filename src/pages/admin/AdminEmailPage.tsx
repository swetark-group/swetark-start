import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { toUserMessage } from '@/lib/utils'
import { emailQueueSummary, recentEmailProblems, sendQueuedEmails } from '@/services/email'

const LABEL: Record<string, string> = {
  queued: 'Waiting to send',
  sent: 'Sent',
  failed: 'Failed',
  skipped: 'Skipped',
}

export function AdminEmailPage() {
  const qc = useQueryClient()
  const summary = useQuery({ queryKey: ['email', 'summary'], queryFn: emailQueueSummary })
  const problems = useQuery({ queryKey: ['email', 'problems'], queryFn: recentEmailProblems })
  const send = useMutation({
    mutationFn: sendQueuedEmails,
    onSuccess: (r) => {
      toast.success(`Sent ${r.sent}${r.failed ? `, ${r.failed} failed (will retry)` : ''}`)
      void qc.invalidateQueries({ queryKey: ['email'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  if (summary.isError) return <ErrorState error={summary.error} onRetry={() => summary.refetch()} />
  const waiting = summary.data?.find((s) => s.status === 'queued')?.total ?? 0
  return (
    <>
      <PageHeader
        title="E-mail"
        description="E-mail copies of in-app notifications, sent through Resend. Proposed design PD-01.2."
      />
      <Alert className="mb-4">
        <AlertDescription>
          Nothing is sent automatically. Press the button to send what is waiting. Items older than 48 hours
          are skipped. Sending stays off until the Resend key, sending address and site address are added as
          Supabase secrets (see docs/deployment/EMAIL.md).
        </AlertDescription>
      </Alert>
      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Queue</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            {(summary.data ?? []).length === 0 && (
              <p className="text-muted-foreground">Nothing has been queued yet.</p>
            )}
            {(summary.data ?? []).map((s) => (
              <p key={s.status}>
                {LABEL[s.status] ?? s.status}: <strong>{Number(s.total)}</strong>
              </p>
            ))}
            <div>
              <Button disabled={send.isPending || Number(waiting) === 0} onClick={() => send.mutate()}>
                {send.isPending ? 'Sending…' : 'Send queued e-mails'}
              </Button>
            </div>
          </CardContent>
        </Card>
        {(problems.data ?? []).length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Recent problems</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-1 text-sm">
              {(problems.data ?? []).map((p) => (
                <p key={p.id}>
                  {LABEL[p.status] ?? p.status} · {p.attempts} attempt(s) · {p.last_error}
                </p>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </>
  )
}
