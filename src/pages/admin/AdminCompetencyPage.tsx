import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAccess } from '@/features/access/AccessProvider'
import { SKILL_LEVELS } from '@/features/competency/levels'
import { toUserMessage } from '@/lib/utils'
import {
  addRequirement,
  createFramework,
  listFrameworks,
  listRequirements,
  setFrameworkStatus,
  updateRequirement,
} from '@/services/competency'
import { listApprovedRecords } from '@/services/passport'

export function AdminCompetencyPage() {
  const { can } = useAccess()
  const manage = can('competency.manage')
  const qc = useQueryClient()
  const [selected, setSelected] = useState<string | null>(null)
  const [form, setForm] = useState({ code: '', name: '', description: '', job_role_id: '' })
  const [req, setReq] = useState({ skill: '', level: '3', weight: '1' })

  const frameworks = useQuery({ queryKey: ['competency', 'frameworks'], queryFn: listFrameworks })
  const skills = useQuery({ queryKey: ['approved', 'skill'], queryFn: () => listApprovedRecords('skill') })
  const roles = useQuery({
    queryKey: ['approved', 'job_role'],
    queryFn: () => listApprovedRecords('job_role'),
  })
  const requirements = useQuery({
    queryKey: ['competency', 'requirements', selected],
    queryFn: () => listRequirements(selected!),
    enabled: !!selected,
  })
  const skillName = new Map((skills.data ?? []).map((s) => [s.id, s.name]))
  const refresh = () => qc.invalidateQueries({ queryKey: ['competency'] })
  const fail = (e: unknown) => toast.error(toUserMessage(e))

  const create = useMutation({
    mutationFn: () => createFramework(form),
    onSuccess: () => {
      toast.success('Framework created as draft')
      setForm({ code: '', name: '', description: '', job_role_id: '' })
      void refresh()
    },
    onError: fail,
  })
  const status = useMutation({
    mutationFn: (v: { id: string; s: 'draft' | 'active' | 'retired' }) => setFrameworkStatus(v.id, v.s),
    onSuccess: () => void refresh(),
    onError: fail,
  })
  const add = useMutation({
    mutationFn: () => addRequirement(selected!, req.skill, Number(req.level), Number(req.weight)),
    onSuccess: () => {
      setReq({ skill: '', level: '3', weight: '1' })
      void refresh()
    },
    onError: fail,
  })
  const patch = useMutation({
    mutationFn: (v: { id: string; p: Parameters<typeof updateRequirement>[1] }) =>
      updateRequirement(v.id, v.p),
    onSuccess: () => void refresh(),
    onError: fail,
  })

  const sel = frameworks.data?.find((f) => f.id === selected)
  return (
    <>
      <PageHeader
        title="Competency frameworks"
        description="A framework lists the skills, at what level, a role needs. Participants see their gaps against active frameworks. Proposed design PD-04 — review before relying on it."
      />
      {!manage && (
        <Alert className="mb-4">
          <AlertDescription>
            You can read frameworks; changing them needs the competency.manage permission.
          </AlertDescription>
        </Alert>
      )}
      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <div className="grid content-start gap-4">
          {frameworks.isPending ? (
            <Skeleton className="h-32" />
          ) : frameworks.isError ? (
            <ErrorState error={frameworks.error} onRetry={() => frameworks.refetch()} />
          ) : frameworks.data.length === 0 ? (
            <EmptyState title="No frameworks yet" />
          ) : (
            <ul className="grid gap-2">
              {frameworks.data.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(f.id)}
                    aria-pressed={selected === f.id}
                    className="w-full rounded-md border p-3 text-left hover:bg-muted aria-pressed:border-primary"
                  >
                    <span className="font-medium">{f.name}</span>{' '}
                    <Badge variant={f.status === 'active' ? 'success' : 'muted'}>{f.status}</Badge>
                    <span className="block text-xs text-muted-foreground">{f.code}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {manage && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">New framework</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                <FormField label="Code" description="Capitals, digits and hyphens; permanent.">
                  <Input
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  />
                </FormField>
                <FormField label="Name">
                  <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </FormField>
                <FormField label="Job role (optional)">
                  <NativeSelect
                    value={form.job_role_id}
                    onChange={(e) => setForm({ ...form, job_role_id: e.target.value })}
                  >
                    <option value="">None</option>
                    {(roles.data ?? []).map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </NativeSelect>
                </FormField>
                <Button
                  disabled={
                    !/^[A-Z][A-Z0-9-]{1,30}$/.test(form.code) ||
                    form.name.trim().length < 2 ||
                    create.isPending
                  }
                  onClick={() => create.mutate()}
                >
                  <Plus aria-hidden /> Create
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
        <div>
          {!sel ? (
            <EmptyState
              title="Select a framework"
              description="Choose one to see and edit its required skills."
            />
          ) : (
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <CardTitle>{sel.name}</CardTitle>
                {manage && (
                  <NativeSelect
                    aria-label="Framework status"
                    className="w-40"
                    value={sel.status}
                    onChange={(e) =>
                      status.mutate({ id: sel.id, s: e.target.value as 'draft' | 'active' | 'retired' })
                    }
                  >
                    <option value="draft">Draft</option>
                    <option value="active">Active</option>
                    <option value="retired">Retired</option>
                  </NativeSelect>
                )}
              </CardHeader>
              <CardContent className="grid gap-4">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Skill</TableHead>
                      <TableHead>Required level</TableHead>
                      <TableHead>Weight</TableHead>
                      <TableHead className="text-right">
                        <span className="sr-only">Actions</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(requirements.data ?? []).map((r) => (
                      <TableRow key={r.id}>
                        <TableCell>{skillName.get(r.skill_id) ?? 'Skill'}</TableCell>
                        <TableCell>
                          <NativeSelect
                            aria-label="Required level"
                            disabled={!manage}
                            value={r.required_level}
                            onChange={(e) =>
                              patch.mutate({ id: r.id, p: { required_level: Number(e.target.value) } })
                            }
                          >
                            {SKILL_LEVELS.map((l) => (
                              <option key={l.value} value={l.value}>
                                {l.label}
                              </option>
                            ))}
                          </NativeSelect>
                        </TableCell>
                        <TableCell>
                          <NativeSelect
                            aria-label="Weight"
                            disabled={!manage}
                            value={r.weight}
                            onChange={(e) =>
                              patch.mutate({ id: r.id, p: { weight: Number(e.target.value) } })
                            }
                          >
                            {[1, 2, 3, 4, 5].map((w) => (
                              <option key={w} value={w}>
                                {w}
                              </option>
                            ))}
                          </NativeSelect>
                        </TableCell>
                        <TableCell className="text-right">
                          {manage && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => patch.mutate({ id: r.id, p: { status: 'inactive' } })}
                            >
                              Remove
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {manage && (
                  <div className="grid gap-3 sm:grid-cols-[1fr_10rem_6rem_auto] sm:items-end">
                    <FormField label="Add skill">
                      <NativeSelect
                        value={req.skill}
                        onChange={(e) => setReq({ ...req, skill: e.target.value })}
                      >
                        <option value="">Select…</option>
                        {(skills.data ?? [])
                          .filter((s) => !(requirements.data ?? []).some((r) => r.skill_id === s.id))
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                      </NativeSelect>
                    </FormField>
                    <FormField label="Level">
                      <NativeSelect
                        value={req.level}
                        onChange={(e) => setReq({ ...req, level: e.target.value })}
                      >
                        {SKILL_LEVELS.map((l) => (
                          <option key={l.value} value={l.value}>
                            {l.label}
                          </option>
                        ))}
                      </NativeSelect>
                    </FormField>
                    <FormField label="Weight">
                      <NativeSelect
                        value={req.weight}
                        onChange={(e) => setReq({ ...req, weight: e.target.value })}
                      >
                        {[1, 2, 3, 4, 5].map((w) => (
                          <option key={w} value={w}>
                            {w}
                          </option>
                        ))}
                      </NativeSelect>
                    </FormField>
                    <Button disabled={!req.skill || add.isPending} onClick={() => add.mutate()}>
                      Add
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  )
}
