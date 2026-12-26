import { useEffect, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Navigate, Outlet, useLocation } from 'react-router'
import { LoadingScreen } from '@/components/common/LoadingScreen'
import { ErrorState } from '@/components/common/States'
import { useAccess } from '@/features/access/AccessProvider'
import { membershipForWorkspace, membershipHasPermission } from '@/features/access/access-utils'
import { getWorkspace, type WorkspaceKey } from '@/features/access/workspaces'
import { AccessDeniedPage } from '@/pages/system/AccessDeniedPage'
import { AccountStatusPage } from '@/pages/system/AccountStatusPage'
import { ConfigurationRequiredPage } from '@/pages/system/ConfigurationRequiredPage'
import { NotFoundPage } from '@/pages/system/NotFoundPage'
import { amIDeveloper } from '@/services/developer'
import { getAssurance, needsStepUp } from '@/services/mfa'
import { useAuth } from './AuthProvider'

/** Rejects unauthenticated visitors; remembers where they were going. */
export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'unconfigured') return <ConfigurationRequiredPage />
  if (status === 'loading') return <LoadingScreen label="Checking your session…" />
  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
  }
  return <StepUpGate />
}

/** Sends people who enabled an authenticator app, but have not used it in this session, to the second step. */
export function StepUpGate() {
  const assurance = useQuery({ queryKey: ['mfa', 'assurance'], queryFn: getAssurance, staleTime: 60_000 })
  if (assurance.isPending) return <LoadingScreen label="Checking your session…" />
  if (assurance.data && needsStepUp(assurance.data)) return <Navigate to="/verify-mfa" replace />
  return <Outlet />
}

/**
 * Guard for the hidden developer panel at /developer. It is not linked from anywhere. Anyone who is not signed in, or
 * whose account is not on the developer list in the database, sees exactly the page they would see for an address that
 * does not exist. The database decides; this only hides the page.
 */
export function RequireDeveloper() {
  const { status } = useAuth()
  const check = useQuery({
    queryKey: ['developer', 'am-i'],
    queryFn: amIDeveloper,
    enabled: status === 'authenticated',
    staleTime: 60_000,
    retry: false,
  })
  if (status === 'loading' || (status === 'authenticated' && check.isPending)) return <LoadingScreen />
  if (status !== 'authenticated' || check.data !== true) return <NotFoundPage />
  return <StepUpGate />
}

/** For login/register: signed-in people go straight to their workspace. */
export function RedirectIfAuthenticated() {
  const { status, recoveryMode } = useAuth()
  if (status === 'unconfigured') return <ConfigurationRequiredPage />
  if (status === 'loading') return <LoadingScreen />
  if (status === 'authenticated' && !recoveryMode) return <Navigate to="/app" replace />
  return <Outlet />
}

/** Loads the access context and blocks inactive accounts. */
export function RequireActiveAccount({ children }: { children?: ReactNode }) {
  const { query, context } = useAccess()
  if (query.isPending) return <LoadingScreen label="Loading your workspaces…" />
  if (query.isError) {
    return (
      <div className="p-6">
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      </div>
    )
  }
  if (!context?.profile) {
    return (
      <div className="p-6">
        <ErrorState error="Your START profile could not be found. Please contact support." />
      </div>
    )
  }
  if (!context.account_active) return <AccountStatusPage status={context.profile.account_status} />
  return children ?? <Outlet />
}

/** Ensures the person holds the workspace, switching organisation if needed. */
export function RequireWorkspace({ workspace }: { workspace: WorkspaceKey }) {
  const { context, activeMembership, activeWorkspace, select } = useAccess()
  const target = membershipForWorkspace(context, workspace, activeMembership?.membership_id ?? null)
  const aligned =
    !!target && activeWorkspace?.key === workspace && activeMembership?.membership_id === target.membership_id

  useEffect(() => {
    if (target && !aligned) select(target.membership_id, workspace)
  }, [target, aligned, select, workspace])

  if (!target) {
    const def = getWorkspace(workspace)
    return <AccessDeniedPage detail={`Your roles do not include the ${def?.label ?? workspace} workspace.`} />
  }
  if (!aligned) return <LoadingScreen label="Switching workspace…" />
  return <Outlet />
}

/**
 * Like `RequireWorkspace`, but the page may be opened from any of several workspaces (for example the programme
 * tools are used from Administration and from Learning administration). Each page still checks its own permission.
 */
export function RequireAnyWorkspace({ workspaces }: { workspaces: WorkspaceKey[] }) {
  const { context, activeMembership, activeWorkspace, select } = useAccess()
  const inList = !!activeWorkspace && workspaces.includes(activeWorkspace.key)
  const activeOk =
    inList && !!activeMembership && activeMembership.permissions.includes(activeWorkspace.permission)
  const fallback = workspaces
    .map((w) => ({ w, m: membershipForWorkspace(context, w, activeMembership?.membership_id ?? null) }))
    .find((x) => !!x.m)

  useEffect(() => {
    if (!activeOk && fallback?.m) select(fallback.m.membership_id, fallback.w)
  }, [activeOk, fallback?.m, fallback?.w, select])

  if (activeOk) return <Outlet />
  if (!fallback) {
    return <AccessDeniedPage detail="Your roles do not include a workspace that can open this page." />
  }
  return <LoadingScreen label="Switching workspace…" />
}

/** Permission check within the active organisation. A list means any one of them is enough. */
export function RequirePermission({ permission }: { permission: string | string[] }) {
  const { activeMembership } = useAccess()
  if (![permission].flat().some((p) => membershipHasPermission(activeMembership, p))) {
    return <AccessDeniedPage detail="Your role in this organisation does not include this function." />
  }
  return <Outlet />
}
