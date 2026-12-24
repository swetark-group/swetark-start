import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useAccess } from '@/features/access/AccessProvider'
import { canInOrganisation } from '@/features/access/access-utils'
import { buildProfileSheets } from '@/features/applicant-discovery/export-sheets'
import { flattenQuestions } from '@/features/applicant-discovery/logic'
import { downloadSheetCsv, downloadWorkbook } from '@/features/student-data/download'
import { exportFileName } from '@/features/student-data/sheets'
import { formatDateTime, toUserMessage } from '@/lib/utils'
import { listOrganisations } from '@/services/admin'
import {
  PAGE_SIZE,
  exportProfiles,
  getApplicantDetail,
  getDistribution,
  getOverview,
  getSimilar,
  getVersion,
  listApplicants,
  listVersions,
  type ApplicantFilters,
} from '@/services/applicant-profiles'

const ALL = 'all'

/**
 * Know Yourself answers for administrators (PD-18.1, proposed): completion, search and filters, people with similar
 * interests and abilities, how often each answer was chosen, and a logged download. Answers are self-declared.
 * The database decides which organisations a person may see.
 */
export function ApplicantProfilesPage() {
  const { context, can } = useAccess()
  const [org, setOrg] = useState(ALL)
  const [search, setSearch] = useState('')
  const [min, setMin] = useState('')
  const [max, setMax] = useState('')
  const [notStarted, setNotStarted] = useState(false)
  const [questionId, setQuestionId] = useState('')
  const [optionIds, setOptionIds] = useState<string[]>([])
  const [page, setPage] = useState(0)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [groupQuestion, setGroupQuestion] = useState('')

  const orgFilter = org === ALL ? null : org
  const orgs = useQuery({ queryKey: ['ad-admin', 'orgs'], queryFn: listOrganisations })
  const allowed = (orgs.data ?? []).filter((o) => canInOrganisation(context, 'applicant_profile.read', o.id))
  const versions = useQuery({ queryKey: ['ad-admin', 'versions'], queryFn: listVersions })
  const publishedId = versions.data?.find((v) => v.status === 'published')?.id
  const structure = useQuery({
    queryKey: ['ad-admin', 'structure', publishedId],
    queryFn: () => getVersion(publishedId!),
    enabled: !!publishedId,
  })
  const flat = structure.data ? flattenQuestions(structure.data.sections) : []
  const chosenQuestion = flat.find((x) => x.question.id === questionId)?.question

  const filters: ApplicantFilters = {
    org: orgFilter,
    search,
    min: min === '' ? null : Number(min),
    max: max === '' ? null : Number(max),
    optionIds,
    includeNotStarted: notStarted,
    page,
  }
  const overview = useQuery({
    queryKey: ['ad-admin', 'overview', orgFilter],
    queryFn: () => getOverview(orgFilter),
  })
  const list = useQuery({ queryKey: ['ad-admin', 'list', filters], queryFn: () => listApplicants(filters) })
  const dist = useQuery({
    queryKey: ['ad-admin', 'dist', orgFilter],
    queryFn: () => getDistribution(orgFilter),
  })
  const total = list.data?.[0]?.total_count ?? 0

  const download = useMutation({
    mutationFn: async (format: 'xlsx' | 'csv') => {
      const data = await exportProfiles(orgFilter, format)
      const sheets = buildProfileSheets(data)
      const slug = orgFilter
        ? (orgs.data?.find((o) => o.id === orgFilter)?.org_code ?? 'organisation')
        : 'all'
      const base = exportFileName(`start-know-yourself-${slug.toLowerCase()}`)
      if (format === 'xlsx') await downloadWorkbook(`${base}.xlsx`, sheets)
      else for (const s of sheets) downloadSheetCsv(`${base}-${s.file}.csv`, s)
      return data.applicants.length
    },
    onSuccess: (n) => toast.success(`Download ready: ${n} applicant${n === 1 ? '' : 's'}`),
    onError: (e) => toast.error(toUserMessage(e)),
  })

  if (overview.isError) return <ErrorState error={overview.error} onRetry={() => overview.refetch()} />
  const groupRows = (dist.data ?? []).filter((d) => d.question_code === groupQuestion)

  return (
    <>
      <PageHeader
        title="Applicant profiles"
        description="What applicants have told us about themselves in Know Yourself. These are self-declared answers, not verified facts. Proposed design PD-18.1."
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-4">
        {[
          ['Applicants', overview.data?.applicants],
          ['Started', overview.data?.started],
          ['Completed (100%)', overview.data?.completed],
          ['Average completion', overview.data ? `${overview.data.average_percent}%` : undefined],
        ].map(([label, value]) => (
          <Card key={label as string}>
            <CardContent className="pt-6">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="text-2xl font-semibold tabular-nums">{value ?? '…'}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Find applicants</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-4">
            <FormField label="Organisation">
              <NativeSelect
                value={org}
                onChange={(e) => {
                  setOrg(e.target.value)
                  setPage(0)
                }}
              >
                <option value={ALL}>All organisations I may see</option>
                {allowed.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField label="Name or START ID">
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(0)
                }}
              />
            </FormField>
            <FormField label="Completion from %">
              <Input
                inputMode="numeric"
                value={min}
                onChange={(e) => {
                  setMin(e.target.value.replace(/\D/g, ''))
                  setPage(0)
                }}
              />
            </FormField>
            <FormField label="Completion up to %">
              <Input
                inputMode="numeric"
                value={max}
                onChange={(e) => {
                  setMax(e.target.value.replace(/\D/g, ''))
                  setPage(0)
                }}
              />
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Characteristic: choose a question">
              <NativeSelect
                value={questionId}
                onChange={(e) => {
                  setQuestionId(e.target.value)
                  setOptionIds([])
                  setPage(0)
                }}
              >
                <option value="">Any</option>
                {flat.map(({ question }) => (
                  <option key={question.id} value={question.id}>
                    {question.code} {question.prompt}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            {chosenQuestion && (
              <fieldset className="grid gap-1">
                <legend className="mb-1 text-sm font-medium">
                  …and the answers that apply (any of these)
                </legend>
                <div className="flex flex-wrap gap-2">
                  {chosenQuestion.options.map((o) => (
                    <label key={o.id} className="flex items-center gap-2 rounded-md border px-2 py-1 text-sm">
                      <input
                        type="checkbox"
                        checked={optionIds.includes(o.id)}
                        onChange={() => {
                          setOptionIds((cur) =>
                            cur.includes(o.id) ? cur.filter((x) => x !== o.id) : [...cur, o.id],
                          )
                          setPage(0)
                        }}
                      />
                      {o.label}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={notStarted}
              onChange={(e) => {
                setNotStarted(e.target.checked)
                setPage(0)
              }}
            />
            Include people who have not started
          </label>
          {list.isError ? (
            <ErrorState error={list.error} onRetry={() => list.refetch()} />
          ) : list.isPending ? (
            <Skeleton className="h-24 w-full" />
          ) : list.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">No applicants match.</p>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>START ID</TableHead>
                    <TableHead>Organisation</TableHead>
                    <TableHead className="text-right">Completion</TableHead>
                    <TableHead>Last updated</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {list.data.map((a) => (
                    <TableRow key={a.user_id}>
                      <TableCell>{a.full_name}</TableCell>
                      <TableCell>{a.stdp_id}</TableCell>
                      <TableCell>{a.organisation_name}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {Math.round(a.percent)}% ({a.answered_count}/{a.total_questions})
                      </TableCell>
                      <TableCell>{a.last_modified_at ? formatDateTime(a.last_modified_at) : '—'}</TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setDetailId(a.user_id)}
                          aria-label={`View ${a.full_name}`}
                        >
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>
                  {page * PAGE_SIZE + 1}–{page * PAGE_SIZE + list.data.length} of {total}
                </span>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={(page + 1) * PAGE_SIZE >= total}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>What applicants chose</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <FormField label="Question">
            <NativeSelect value={groupQuestion} onChange={(e) => setGroupQuestion(e.target.value)}>
              <option value="">Choose a question</option>
              {flat.map(({ question }) => (
                <option key={question.id} value={question.code}>
                  {question.code} {question.prompt}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          {groupQuestion && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Answer</TableHead>
                  <TableHead className="text-right">Chosen by</TableHead>
                  <TableHead className="text-right">Share of those who answered</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groupRows.map((r) => (
                  <TableRow key={r.option_code}>
                    <TableCell>{r.label}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.selected_count}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {r.answered_applicants > 0
                        ? Math.round((r.selected_count * 100) / r.answered_applicants)
                        : 0}
                      %
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {can('applicant_profile.export') && (
        <Card>
          <CardHeader>
            <CardTitle>Download</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            <p className="text-sm text-muted-foreground">
              One row per applicant with a column for each question, and one row per chosen answer. Only
              applicants who have answered at least one question are included, for the organisation chosen
              above. Every download is recorded with your name and the time.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button disabled={download.isPending} onClick={() => download.mutate('xlsx')}>
                Download Excel
              </Button>
              <Button variant="outline" disabled={download.isPending} onClick={() => download.mutate('csv')}>
                Download CSV
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <ApplicantDetailDialog userId={detailId} org={orgFilter} onClose={() => setDetailId(null)} />
    </>
  )
}

function ApplicantDetailDialog({
  userId,
  org,
  onClose,
}: {
  userId: string | null
  org: string | null
  onClose: () => void
}) {
  const detail = useQuery({
    queryKey: ['ad-admin', 'detail', userId],
    queryFn: () => getApplicantDetail(userId!),
    enabled: !!userId,
  })
  const similar = useQuery({
    queryKey: ['ad-admin', 'similar', userId, org],
    queryFn: () => getSimilar(userId!, org),
    enabled: !!userId,
  })
  return (
    <Dialog open={!!userId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{detail.data?.profile.full_name ?? 'Applicant'}</DialogTitle>
        </DialogHeader>
        {detail.isError && <ErrorState error={detail.error} />}
        {detail.isPending && userId && <Skeleton className="h-40 w-full" />}
        {detail.data && (
          <div className="grid gap-4 text-sm">
            <p className="text-muted-foreground">
              {detail.data.profile.stdp_id} · {detail.data.profile.organisations.join(', ')} ·{' '}
              {detail.data.version.code} · {Math.round(detail.data.progress.percent)}% complete (
              {detail.data.progress.answered}/{detail.data.progress.total})
              {detail.data.progress.last_modified_at
                ? ` · updated ${formatDateTime(detail.data.progress.last_modified_at)}`
                : ''}
            </p>
            <div className="flex flex-wrap gap-2">
              {detail.data.progress.sections.map((s) => (
                <Badge key={s.code} variant={s.status === 'complete' ? 'success' : 'muted'}>
                  {s.title}: {s.answered}/{s.total}
                </Badge>
              ))}
            </div>
            {detail.data.sections.map((s) => (
              <section key={s.code}>
                <h3 className="mb-1 font-semibold">{s.title}</h3>
                <dl className="grid gap-2">
                  {s.questions.map((q) => (
                    <div key={q.code}>
                      <dt className="text-muted-foreground">{q.prompt}</dt>
                      <dd>
                        {q.status === 'answered'
                          ? `${q.answers.join(', ')}${q.other_text ? ` (${q.other_text})` : ''}`
                          : q.status === 'skipped'
                            ? 'Skipped'
                            : 'Not answered'}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
            <section>
              <h3 className="mb-1 font-semibold">Similar interests and abilities</h3>
              {similar.data && similar.data.length > 0 ? (
                <ul className="grid gap-1">
                  {similar.data.map((p) => (
                    <li key={p.user_id}>
                      {p.full_name} ({p.stdp_id}): {p.shared_count} in common, such as{' '}
                      {p.shared_labels.slice(0, 4).join(', ')}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">
                  Nobody else shares answers about interests or abilities yet.
                </p>
              )}
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
