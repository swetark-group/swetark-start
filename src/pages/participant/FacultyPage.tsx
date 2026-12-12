import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/features/auth/AuthProvider'
import { toUserMessage } from '@/lib/utils'
import {
  TIER_LABEL,
  addFacultySkill,
  applyAsFaculty,
  listAllocations,
  listFaculty,
  listFacultySkills,
  removeFacultySkill,
  updateMyFacultyProfile,
  type FacultyTier,
} from '@/services/faculty'
import { listCourses, listProgrammes } from '@/services/learning'
import { listApprovedRecords } from '@/services/passport'

export function FacultyPage() {
  const { user } = useAuth()
  const uid = user?.id ?? ''
  const qc = useQueryClient()
  const [form, setForm] = useState({ tier: 'faculty' as FacultyTier, headline: '', bio: '' })
  const [skill, setSkill] = useState('')
  const all = useQuery({ queryKey: ['faculty', 'all'], queryFn: listFaculty })
  const mine = all.data?.find((f) => f.user_id === uid)
  const skills = useQuery({ queryKey: ['approved', 'skill'], queryFn: () => listApprovedRecords('skill') })
  const mySkills = useQuery({
    queryKey: ['faculty', 'skills', uid],
    queryFn: () => listFacultySkills(uid),
    enabled: !!mine,
  })
  const allocations = useQuery({
    queryKey: ['faculty', 'allocations'],
    queryFn: listAllocations,
    enabled: mine?.status === 'active',
  })
  const programmes = useQuery({
    queryKey: ['learning', 'programmes'],
    queryFn: listProgrammes,
    enabled: mine?.status === 'active',
  })
  const courses = useQuery({
    queryKey: ['learning', 'all-courses', (programmes.data ?? []).length],
    queryFn: async () => (await Promise.all((programmes.data ?? []).map((p) => listCourses(p.id)))).flat(),
    enabled: !!programmes.data?.length,
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ['faculty'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))
  const skillName = new Map((skills.data ?? []).map((s) => [s.id, s.name]))

  const apply = useMutation({
    mutationFn: () => applyAsFaculty(form.tier, form.headline, form.bio),
    onSuccess: () => {
      toast.success('Application submitted')
      void refresh()
    },
    onError: fail,
  })
  const save = useMutation({
    mutationFn: () => updateMyFacultyProfile(uid, form.headline || mine!.headline, form.bio),
    onSuccess: () => {
      toast.success('Profile saved')
      void refresh()
    },
    onError: fail,
  })
  const addS = useMutation({
    mutationFn: () => addFacultySkill(uid, skill),
    onSuccess: () => {
      setSkill('')
      void refresh()
    },
    onError: fail,
  })

  if (all.isError) return <ErrorState error={all.error} onRetry={() => all.refetch()} />
  if (all.isPending) return <Skeleton className="h-32" />
  const canApply = !mine || mine.status === 'rejected' || mine.status === 'withdrawn'

  return (
    <>
      <PageHeader
        title="Faculty"
        description="Apply to teach, keep your faculty profile and see your course allocations. A faculty administrator decides applications. Proposed design PD-06."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>
              {mine ? (
                <>
                  Your faculty profile <Badge variant="outline">{mine.status}</Badge>
                </>
              ) : (
                'Apply as faculty'
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {mine?.decision_reason && <p className="mb-3 text-sm">Reviewer note: {mine.decision_reason}</p>}
            <form
              className="grid gap-3"
              onSubmit={(e) => {
                e.preventDefault()
                if (canApply) apply.mutate()
                else save.mutate()
              }}
            >
              {canApply && (
                <FormField label="Role">
                  <NativeSelect
                    value={form.tier}
                    onChange={(e) => setForm({ ...form, tier: e.target.value as FacultyTier })}
                  >
                    {Object.entries(TIER_LABEL).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
              )}
              <FormField label="Headline">
                <Input
                  value={form.headline || mine?.headline || ''}
                  onChange={(e) => setForm({ ...form, headline: e.target.value })}
                  required
                />
              </FormField>
              <FormField label="About you">
                <Textarea
                  value={form.bio || mine?.bio || ''}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                />
              </FormField>
              <Button type="submit" disabled={apply.isPending || save.isPending}>
                {canApply ? 'Submit application' : 'Save profile'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {mine && (
          <Card>
            <CardHeader>
              <CardTitle>Skills I teach</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              {(mySkills.data ?? []).map((s) => (
                <div key={s.id} className="flex items-center justify-between text-sm">
                  <span>{skillName.get(s.skill_id) ?? 'Skill'}</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => removeFacultySkill(s.id).then(refresh, fail)}
                  >
                    Remove
                  </Button>
                </div>
              ))}
              <form
                className="flex items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  addS.mutate()
                }}
              >
                <FormField label="Add skill (approved only)">
                  <NativeSelect value={skill} onChange={(e) => setSkill(e.target.value)} required>
                    <option value="">Choose…</option>
                    {(skills.data ?? []).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
                <Button type="submit" disabled={addS.isPending}>
                  Add
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>

      {mine?.status === 'active' && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>My allocations</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-1 text-sm">
            {(allocations.data ?? []).filter((a) => a.faculty_id === uid).length === 0 ? (
              <p className="text-muted-foreground">No course allocations yet.</p>
            ) : (
              (allocations.data ?? [])
                .filter((a) => a.faculty_id === uid)
                .map((a) => (
                  <p key={a.id}>
                    {courses.data?.find((c) => c.id === a.course_id)?.title ?? 'Course'} · {a.role}
                  </p>
                ))
            )}
          </CardContent>
        </Card>
      )}
    </>
  )
}
