import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { toUserMessage } from '@/lib/utils'
import { requireSupabase } from '@/lib/supabase'

const LABEL: Record<string, string> = {
  availability_stale: 'Availability not reconfirmed',
  invoice_overdue: 'Overdue invoices',
  certificate_expiring: 'Certificates expiring within 30 days',
  enrolment_pending: 'Enrolment requests waiting over 3 days',
  learning_stalled: 'Active learners with no recorded progress for 14 days',
}

async function preview() {
  const { data, error } = await requireSupabase().rpc('preview_reminders')
  if (error) throw error
  return data ?? []
}
async function run() {
  const { data, error } = await requireSupabase().rpc('run_reminders')
  if (error) throw error
  return data ?? []
}
async function history() {
  const { data, error } = await requireSupabase()
    .from('reminder_runs')
    .select('id, run_at, counts')
    .order('run_at', { ascending: false })
    .limit(20)
  if (error) throw error
  return data
}

export function AdminRemindersPage() {
  const qc = useQueryClient()
  const due = useQuery({ queryKey: ['reminders', 'preview'], queryFn: preview })
  const runs = useQuery({ queryKey: ['reminders', 'history'], queryFn: history })
  const go = useMutation({
    mutationFn: run,
    onSuccess: (r) => {
      toast.success(
        r.length === 0 ? 'Nothing was due' : `Sent ${r.reduce((a, x) => a + x.sent, 0)} reminder(s)`,
      )
      void qc.invalidateQueries({ queryKey: ['reminders'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  if (due.isError) return <ErrorState error={due.error} onRetry={() => due.refetch()} />
  return (
    <>
      <PageHeader
        title="Reminders"
        description="Administrator-run, in-app reminders based on recorded facts. The same reminder is not repeated within 7 days. Proposed design PD-11."
      />
      <Alert className="mb-4">
        <AlertDescription>
          Reminders are in-app only: no e-mail, SMS or WhatsApp provider is approved, and nothing runs in the
          background. AI assistants and adaptive learning are not built (they need an approved AI provider and
          Section 9E approval).
        </AlertDescription>
      </Alert>
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Due now</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm">
          {due.isPending ? (
            <Skeleton className="h-16" />
          ) : due.data.length === 0 ? (
            <p className="text-muted-foreground">Nothing is due.</p>
          ) : (
            due.data.map((d) => (
              <p key={d.kind}>
                {LABEL[d.kind] ?? d.kind}: <strong>{d.recipients}</strong>
              </p>
            ))
          )}
          <div>
            <Button onClick={() => go.mutate()} disabled={go.isPending || (due.data ?? []).length === 0}>
              Send reminders now
            </Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Previous runs</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-1 text-sm">
          {(runs.data ?? []).length === 0 && <p className="text-muted-foreground">No runs yet.</p>}
          {(runs.data ?? []).map((r) => (
            <p key={r.id}>
              {new Date(r.run_at).toLocaleString()} —{' '}
              {Object.entries(r.counts as Record<string, number>)
                .map(([k, v]) => `${LABEL[k] ?? k}: ${v}`)
                .join('; ') || 'nothing sent'}
            </p>
          ))}
        </CardContent>
      </Card>
    </>
  )
}
