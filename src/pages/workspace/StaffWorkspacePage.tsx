import { useQueries } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAccess } from '@/features/access/AccessProvider'
import { visibleNav } from '@/features/access/access-utils'
import { getWorkspace, type WorkspaceKey } from '@/features/access/workspaces'
import { WORKSPACE_STATS } from '@/features/workspaces/stats'
import { NotFoundPage } from '@/pages/system/NotFoundPage'

/**
 * Home of a staff workspace (learning, faculty, assessment, certification, verification): live counts the person is
 * allowed to see and the tools their roles allow. Counts come from recorded rows only; row-level security decides
 * what each person can count, so two people may see different figures.
 */
export function StaffWorkspacePage({ workspace }: { workspace: WorkspaceKey }) {
  const ws = getWorkspace(workspace)
  const { activeMembership } = useAccess()
  const stats = WORKSPACE_STATS[workspace] ?? []
  const results = useQueries({
    queries: stats.map((s) => ({
      queryKey: ['workspace-stat', workspace, s.key, activeMembership?.membership_id ?? ''],
      queryFn: s.count,
    })),
  })
  if (!ws) return <NotFoundPage />
  const tools = visibleNav(ws, activeMembership).filter((i) => i.to !== ws.homePath)

  return (
    <>
      <PageHeader title={ws.label} description={ws.description} />
      {stats.length > 0 && (
        <section aria-label="Figures" className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((s, i) => {
            const r = results[i]!
            const inner = (
              <Card className="h-full gap-1 py-4 transition-colors hover:border-ring/40">
                <CardContent>
                  <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    {s.label}
                  </p>
                  {r.isPending ? (
                    <Skeleton className="mt-2 h-7 w-12" />
                  ) : r.isError ? (
                    <p className="mt-1 text-sm text-destructive" role="alert">
                      Could not be counted
                    </p>
                  ) : (
                    <p className="mt-1 text-2xl font-semibold tabular-nums">{r.data}</p>
                  )}
                  <p className="mt-1 text-xs text-muted-foreground">{s.hint}</p>
                </CardContent>
              </Card>
            )
            return s.to ? (
              <Link
                key={s.key}
                to={s.to}
                className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {inner}
              </Link>
            ) : (
              <div key={s.key}>{inner}</div>
            )
          })}
        </section>
      )}
      <h2 className="mb-3 text-sm font-semibold">Your tools</h2>
      {tools.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Your roles give you this workspace but no tools in it yet. Ask an administrator if you expected
          more.
        </p>
      ) : (
        <div className="stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((t) => (
            <Link
              key={t.to}
              to={t.to}
              className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Card className="h-full transition-colors hover:border-ring/40">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between gap-2 text-base">
                    <span className="flex items-center gap-2">
                      <t.icon className="size-4" aria-hidden />
                      {t.label}
                    </span>
                    <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
                  </CardTitle>
                  {t.description && <CardDescription>{t.description}</CardDescription>}
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  )
}
