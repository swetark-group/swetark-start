import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { requireSupabase } from '@/lib/supabase'
import { accessContextSchema, type AccessContext, type AccessMembership } from '@/types/access'
import { useAuth } from '@/features/auth/AuthProvider'
import { membershipHasPermission, resolveSelection, type ActiveSelection } from './access-utils'
import type { WorkspaceDefinition, WorkspaceKey } from './workspaces'

interface AccessContextValue {
  query: UseQueryResult<AccessContext | null>
  context: AccessContext | null
  activeMembership: AccessMembership | null
  activeWorkspace: WorkspaceDefinition | null
  select: (membershipId: string, workspace: WorkspaceKey) => void
  /** UI convenience only — the database enforces every permission via RLS. */
  can: (permission: string) => boolean
}

const AccessCtx = createContext<AccessContextValue | null>(null)

const storageKey = (userId: string) => `stdp.selection.${userId}`

function readStored(userId: string | undefined): ActiveSelection {
  if (!userId) return { membershipId: null, workspace: null }
  try {
    const raw = window.localStorage.getItem(storageKey(userId))
    if (raw) {
      const parsed = JSON.parse(raw) as ActiveSelection
      return { membershipId: parsed.membershipId ?? null, workspace: parsed.workspace ?? null }
    }
  } catch {
    // storage unavailable — fall back to defaults
  }
  return { membershipId: null, workspace: null }
}

export async function fetchAccessContext(): Promise<AccessContext | null> {
  const { data, error } = await requireSupabase().rpc('get_my_access_context')
  if (error) throw error
  if (data == null) return null
  return accessContextSchema.parse(data)
}

export function AccessProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id
  // Selection is remembered per user; derived (not synced in an effect) when the user changes.
  const [storedState, setStoredState] = useState(() => ({ userId, selection: readStored(userId) }))
  const stored = storedState.userId === userId ? storedState.selection : readStored(userId)

  const query = useQuery({
    queryKey: ['access-context', userId],
    queryFn: fetchAccessContext,
    enabled: !!userId,
    staleTime: 60_000,
  })

  const resolved = useMemo(() => resolveSelection(query.data, stored), [query.data, stored])

  const select = useCallback(
    (membershipId: string, workspace: WorkspaceKey) => {
      const next = { membershipId, workspace }
      setStoredState({ userId, selection: next })
      if (userId) {
        try {
          window.localStorage.setItem(storageKey(userId), JSON.stringify(next))
        } catch {
          // ignore storage failures
        }
      }
    },
    [userId],
  )

  const value = useMemo<AccessContextValue>(
    () => ({
      query,
      context: query.data ?? null,
      activeMembership: resolved?.membership ?? null,
      activeWorkspace: resolved?.workspace ?? null,
      select,
      can: (permission: string) => membershipHasPermission(resolved?.membership, permission),
    }),
    [query, resolved, select],
  )

  return <AccessCtx.Provider value={value}>{children}</AccessCtx.Provider>
}

export function useAccess(): AccessContextValue {
  const ctx = useContext(AccessCtx)
  if (!ctx) throw new Error('useAccess must be used inside <AccessProvider>')
  return ctx
}
