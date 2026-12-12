import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/native-select'
import { toUserMessage } from '@/lib/utils'
import { listEmployers } from '@/services/employment'
import {
  listMyEmployerRequests,
  requestEmployerVerification,
  withdrawEmployerVerification,
} from '@/services/passport'

const TONE = {
  requested: 'warning',
  confirmed: 'success',
  disputed: 'destructive',
  withdrawn: 'outline',
} as const
const LABEL = {
  requested: 'Waiting for the employer',
  confirmed: 'Confirmed',
  disputed: 'Disputed',
  withdrawn: 'Withdrawn',
} as const

/** Ask an employer organisation to confirm a passport entry. Sending the request is the consent to share that entry with them. */
export function EmployerConfirmation({
  entries,
}: {
  entries: { id: string; title: string; kind: string }[]
}) {
  const qc = useQueryClient()
  const [entry, setEntry] = useState('')
  const [employer, setEmployer] = useState('')
  const employers = useQuery({ queryKey: ['employment', 'employers'], queryFn: listEmployers })
  const requests = useQuery({ queryKey: ['passport', 'employer-requests'], queryFn: listMyEmployerRequests })
  const refresh = () => qc.invalidateQueries({ queryKey: ['passport'] })
  const send = useMutation({
    mutationFn: () => requestEmployerVerification(entry, employer),
    onSuccess: () => {
      toast.success('Request sent')
      setEntry('')
      void refresh()
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const withdraw = useMutation({
    mutationFn: (id: string) => withdrawEmployerVerification(id),
    onSuccess: () => void refresh(),
    onError: (e) => toast.error(toUserMessage(e)),
  })
  const title = (id: string) => entries.find((e) => e.id === id)?.title ?? 'Earlier entry'
  const name = (id: string) => (employers.data ?? []).find((e) => e.id === id)?.name ?? 'Employer'

  return (
    <Card>
      <CardHeader>
        <CardTitle>Employer confirmation</CardTitle>
        <CardDescription>
          Ask an employer to confirm one of your entries. Only that employer sees the entry you send, and only
          to confirm or dispute it. You can withdraw a request that is still waiting.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <FormField label="Entry">
            <NativeSelect value={entry} onChange={(e) => setEntry(e.target.value)}>
              <option value="">Choose…</option>
              {entries.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title} ({e.kind})
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField label="Employer">
            <NativeSelect value={employer} onChange={(e) => setEmployer(e.target.value)}>
              <option value="">Choose…</option>
              {(employers.data ?? []).map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <Button disabled={!entry || !employer || send.isPending} onClick={() => send.mutate()}>
            Send request
          </Button>
        </div>
        {(requests.data ?? []).length > 0 && (
          <ul className="grid gap-2 text-sm">
            {(requests.data ?? []).map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                <span>
                  {title(r.entry_id)} → {name(r.employer_org_id)}
                  {r.decision_note && <span className="text-muted-foreground"> · “{r.decision_note}”</span>}
                </span>
                <span className="flex items-center gap-2">
                  <Badge variant={TONE[r.status as keyof typeof TONE]}>
                    {LABEL[r.status as keyof typeof LABEL]}
                  </Badge>
                  {r.status === 'requested' && (
                    <Button size="sm" variant="outline" onClick={() => withdraw.mutate(r.id)}>
                      Withdraw
                    </Button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
