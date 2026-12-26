import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { toUserMessage } from '@/lib/utils'
import { completeRemedialPlan, listChapters, listRemedialPlans } from '@/services/exam'

/** Practice a trainer has set (PD-11.2). Shown only while something is waiting to be done. */
export function AssignedPractice() {
  const qc = useQueryClient()
  const plans = useQuery({ queryKey: ['exam', 'remedial'], queryFn: listRemedialPlans })
  const open = (plans.data ?? []).filter((p) => p.status === 'assigned')
  const chapters = useQuery({
    queryKey: ['exam', 'chapters'],
    queryFn: listChapters,
    enabled: open.length > 0,
  })
  const titles = new Map((chapters.data ?? []).map((c) => [c.id, c.title]))
  if (open.length === 0) return null
  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Practice assigned to you</CardTitle>
        <CardDescription>Set by your trainer. Mark it done when you have practised it.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        {open.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
            <span>
              {titles.get(p.chapter_id) ?? 'Chapter'}
              {p.due_on ? ` · due ${p.due_on}` : ''}
              {p.note ? ` · ${p.note}` : ''}
            </span>
            <Button
              size="sm"
              onClick={() =>
                completeRemedialPlan(p.id).then(
                  () => qc.invalidateQueries({ queryKey: ['exam', 'remedial'] }),
                  (e: unknown) => toast.error(toUserMessage(e)),
                )
              }
            >
              Mark done
            </Button>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
