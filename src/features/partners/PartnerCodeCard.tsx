import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/common/FormField'
import { toUserMessage } from '@/lib/utils'
import {
  isPartnerCode,
  joinPartnership,
  myPartnerships,
  PARTNER_STUDENT_LABEL,
} from '@/services/partner-students'

const VARIANT = { pending: 'info', approved: 'success', rejected: 'destructive', ended: 'outline' } as const

/** Where a student enters the code their university or partner gave them, and sees where that stands. */
export function PartnerCodeCard() {
  const qc = useQueryClient()
  const links = useQuery({ queryKey: ['partner-students', 'mine'], queryFn: myPartnerships })
  const [code, setCode] = useState('')
  const join = useMutation({
    mutationFn: () => joinPartnership(code),
    onSuccess: () => {
      setCode('')
      toast.success('Sent. An administrator will check it. You are told when it is approved.')
      void qc.invalidateQueries({ queryKey: ['partner-students'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const rows = links.data ?? []
  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Joining through a university or partner?</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        <p className="text-muted-foreground">
          If you signed up with your university e-mail address, you are recognised automatically and its
          courses are free for you. Otherwise, enter the code your university or partner gave you. Once an
          administrator approves you, the courses of that partner are free for you.
        </p>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            join.mutate()
          }}
        >
          <FormField label="Partner code" className="w-64">
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoComplete="off"
              placeholder="For example 3F9A1C07B2"
            />
          </FormField>
          <Button type="submit" disabled={!isPartnerCode(code) || join.isPending}>
            {join.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Send for approval
          </Button>
        </form>
        {rows.length > 0 && (
          <ul className="grid gap-2" aria-label="Your partner links">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2">
                <strong>{r.partner_name}</strong>
                <Badge variant={VARIANT[r.status]}>{PARTNER_STUDENT_LABEL[r.status]}</Badge>
                {r.status === 'approved' && r.decision_note?.startsWith('Approved automatically') && (
                  <span className="text-muted-foreground">through your university e-mail</span>
                )}
                {r.status === 'approved' && r.valid_until && (
                  <span className="text-muted-foreground">until {r.valid_until}</span>
                )}
                {r.decision_note && r.status !== 'approved' && (
                  <span className="text-muted-foreground">Reason: {r.decision_note}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
