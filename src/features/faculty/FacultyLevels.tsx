import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { toUserMessage } from '@/lib/utils'
import {
  TIER_LABEL,
  listAcademyProgrammes,
  listTierHistory,
  setFacultyAcademy,
  setFacultyTier,
  type FacultyRow,
  type FacultyTier,
} from '@/services/faculty'

/** Faculty levels and Faculty Academy programmes (proposed design PD-06.2). */
export function FacultyLevels({ faculty, who }: { faculty: FacultyRow[]; who: (id: string) => string }) {
  const qc = useQueryClient()
  const [form, setForm] = useState({ user: '', tier: 'trainer' as FacultyTier, reason: '' })
  const programmes = useQuery({ queryKey: ['faculty', 'academy'], queryFn: listAcademyProgrammes })
  const history = useQuery({ queryKey: ['faculty', 'tier-history'], queryFn: listTierHistory })
  const refresh = () => qc.invalidateQueries({ queryKey: ['faculty'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const active = faculty.filter((f) => f.status === 'active')
  const change = useMutation({
    mutationFn: () => setFacultyTier(form.user, form.tier, form.reason),
    onSuccess: () => {
      toast.success('Level changed')
      setForm({ ...form, reason: '' })
      void refresh()
    },
    onError: fail,
  })
  const flag = useMutation({
    mutationFn: (v: { id: string; on: boolean }) => setFacultyAcademy(v.id, v.on),
    onSuccess: () => void refresh(),
    onError: fail,
  })
  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Faculty Academy programmes</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm">
          <p className="text-muted-foreground">
            Tick the programmes that count as Train-the-Trainer. A valid certificate in one of them is needed
            for the Trainer and Master Trainer levels.
          </p>
          {(programmes.data ?? []).map((p) => (
            <label key={p.id} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={p.is_faculty_academy}
                onChange={(e) => flag.mutate({ id: p.id, on: e.target.checked })}
              />
              {p.code} · {p.name}
            </label>
          ))}
          {programmes.data?.length === 0 && <p>No programmes yet.</p>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Change a faculty level</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              change.mutate()
            }}
          >
            <FormField label="Person">
              <NativeSelect value={form.user} onChange={(e) => setForm({ ...form, user: e.target.value })}>
                <option value="">Choose active faculty</option>
                {active.map((f) => (
                  <option key={f.user_id} value={f.user_id}>
                    {who(f.user_id)} ({TIER_LABEL[f.tier]})
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="New level">
              <NativeSelect
                value={form.tier}
                onChange={(e) => setForm({ ...form, tier: e.target.value as FacultyTier })}
              >
                {(Object.keys(TIER_LABEL) as FacultyTier[]).map((t) => (
                  <option key={t} value={t}>
                    {TIER_LABEL[t]}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Reason (recorded)">
              <Input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
            </FormField>
            <Button type="submit" disabled={!form.user || form.reason.trim().length < 5 || change.isPending}>
              Change level
            </Button>
          </form>
          {history.data && history.data.length > 0 && (
            <ul className="mt-4 grid gap-1 text-xs text-muted-foreground">
              {history.data.slice(0, 8).map((h) => (
                <li key={h.id}>
                  {new Date(h.changed_at).toLocaleDateString()} · {who(h.user_id)}:{' '}
                  {h.from_tier ? TIER_LABEL[h.from_tier] : 'new'} → {TIER_LABEL[h.to_tier]}
                  {h.reason ? ` (${h.reason})` : ''}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
