import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useAccess } from '@/features/access/AccessProvider'
import { toUserMessage } from '@/lib/utils'
import { listPeopleNames } from '@/services/learning-people'
import {
  clearProgressPolicy,
  getProgressPolicy,
  programmeExceptions,
  programmeTrend,
  setProgressPolicy,
  takeProgressSnapshot,
} from '@/services/progress'

/** Weights, exceptions and trend for one programme (proposed design PD-10.4). Nothing here is estimated. */
export function ProgressPolicyPanel({ programmeId }: { programmeId: string }) {
  const { can } = useAccess()
  const qc = useQueryClient()
  const policy = useQuery({
    queryKey: ['progress', 'policy', programmeId],
    queryFn: () => getProgressPolicy(programmeId),
  })
  const exceptions = useQuery({
    queryKey: ['progress', 'exceptions', programmeId],
    queryFn: () => programmeExceptions(programmeId),
  })
  const trend = useQuery({
    queryKey: ['progress', 'trend', programmeId],
    queryFn: () => programmeTrend(programmeId),
  })
  const names = useQuery({
    queryKey: ['progress', 'ex-people', (exceptions.data ?? []).length],
    queryFn: () => listPeopleNames((exceptions.data ?? []).map((x) => x.participant_id)),
    enabled: !!exceptions.data?.length,
  })
  const [w, setW] = useState<{ c: string; a: string; m: string } | null>(null)
  const cur = w ?? {
    c: String(policy.data?.w_courses ?? 50),
    a: String(policy.data?.w_assessments ?? 50),
    m: String(policy.data?.w_milestones ?? 0),
  }
  const total = Number(cur.c) + Number(cur.a) + Number(cur.m)
  const refresh = () => qc.invalidateQueries({ queryKey: ['progress'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const save = useMutation({
    mutationFn: () => setProgressPolicy(programmeId, Number(cur.c), Number(cur.a), Number(cur.m)),
    onSuccess: () => {
      toast.success('Progress weights saved')
      setW(null)
      void refresh()
    },
    onError: fail,
  })
  const clear = useMutation({
    mutationFn: () => clearProgressPolicy(programmeId),
    onSuccess: () => {
      setW(null)
      void refresh()
    },
    onError: fail,
  })
  const snap = useMutation({
    mutationFn: takeProgressSnapshot,
    onSuccess: (n) => {
      toast.success(`${n} snapshot${n === 1 ? '' : 's'} recorded`)
      void refresh()
    },
    onError: fail,
  })
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {can('learning.manage') && (
        <Card>
          <CardHeader>
            <CardTitle>Progress weights</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            <p className="text-muted-foreground">
              {policy.data
                ? 'This programme uses the weights below.'
                : 'No policy set: courses and assessments count equally and milestones are only shown.'}{' '}
              A part with nothing to count is left out and the others scale up.
            </p>
            <div className="grid grid-cols-3 gap-2">
              <FormField label="Courses %">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={cur.c}
                  onChange={(e) => setW({ ...cur, c: e.target.value })}
                />
              </FormField>
              <FormField label="Assessments %">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={cur.a}
                  onChange={(e) => setW({ ...cur, a: e.target.value })}
                />
              </FormField>
              <FormField label="Milestones %">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={cur.m}
                  onChange={(e) => setW({ ...cur, m: e.target.value })}
                />
              </FormField>
            </div>
            <p aria-live="polite" className={total === 100 ? 'text-muted-foreground' : 'text-destructive'}>
              Total {total} (must be 100)
            </p>
            <div className="flex gap-2">
              <Button disabled={total !== 100 || save.isPending} onClick={() => save.mutate()}>
                Save weights
              </Button>
              {policy.data && (
                <Button variant="outline" onClick={() => clear.mutate()}>
                  Remove policy
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Learners with no recent progress</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-1 text-sm">
          <p className="text-muted-foreground">Active learners with nothing recorded for 14 days.</p>
          {(exceptions.data ?? []).length === 0 && <p>None.</p>}
          {(exceptions.data ?? []).map((x) => (
            <p key={x.enrolment_id}>
              {names.data?.get(x.participant_id) ?? 'Participant'} · {x.days_quiet} days quiet
            </p>
          ))}
        </CardContent>
      </Card>
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Cohort trend (recorded snapshots)</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm">
          {can('automation.run') && (
            <div>
              <Button size="sm" variant="outline" disabled={snap.isPending} onClick={() => snap.mutate()}>
                Take a snapshot now
              </Button>
            </div>
          )}
          {(trend.data ?? []).length === 0 ? (
            <p className="text-muted-foreground">
              No snapshots yet. The trend shows only snapshots that were taken.
            </p>
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th className="py-1">Date</th>
                  <th>Learners</th>
                  <th>Average progress</th>
                </tr>
              </thead>
              <tbody>
                {(trend.data ?? []).map((t) => (
                  <tr key={t.taken_on}>
                    <td className="py-1">{t.taken_on}</td>
                    <td>{t.learners}</td>
                    <td>{t.average_percent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
