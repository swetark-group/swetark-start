import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toUserMessage } from '@/lib/utils'
import { cancelInterview, scheduleInterview } from '@/services/employment'

type Iv = { id: string; starts_at: string; ends_at: string; location: string | null; status: string }

/** Schedule or cancel interviews for one application (proposed design PD-12.2). */
export function InterviewControls({
  applicationId,
  interviews,
}: {
  applicationId: string
  interviews: Iv[]
}) {
  const qc = useQueryClient()
  const [f, setF] = useState({ start: '', end: '', location: '' })
  const refresh = () => qc.invalidateQueries({ queryKey: ['employment', 'interviews'] })
  const schedule = useMutation({
    mutationFn: () =>
      scheduleInterview({
        applicationId,
        startsAt: f.start,
        endsAt: f.end,
        location: f.location || null,
        note: null,
      }),
    onSuccess: () => {
      toast.success('Interview scheduled; the applicant has been notified')
      setF({ start: '', end: '', location: '' })
      void refresh()
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  return (
    <div className="grid w-full gap-1 pl-2 text-muted-foreground">
      {interviews
        .filter((i) => i.status === 'scheduled')
        .map((i) => (
          <p key={i.id} className="flex flex-wrap items-center gap-2">
            Interview {new Date(i.starts_at).toLocaleString()}
            {i.location ? ` · ${i.location}` : ''}
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                cancelInterview(i.id).then(refresh, (e: unknown) => toast.error(toUserMessage(e)))
              }
            >
              Cancel interview
            </Button>
          </p>
        ))}
      <div className="flex flex-wrap items-end gap-2">
        <Input
          aria-label="Interview start"
          type="datetime-local"
          className="w-52"
          value={f.start}
          onChange={(e) => setF({ ...f, start: e.target.value })}
        />
        <Input
          aria-label="Interview end"
          type="datetime-local"
          className="w-52"
          value={f.end}
          onChange={(e) => setF({ ...f, end: e.target.value })}
        />
        <Input
          aria-label="Interview location or link"
          className="w-48"
          placeholder="Location or link"
          value={f.location}
          onChange={(e) => setF({ ...f, location: e.target.value })}
        />
        <Button
          size="sm"
          disabled={!f.start || !f.end || schedule.isPending}
          onClick={() => schedule.mutate()}
        >
          Schedule interview
        </Button>
      </div>
    </div>
  )
}
