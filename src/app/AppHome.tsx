import { Navigate } from 'react-router'
import { useAccess } from '@/features/access/AccessProvider'
import { NoWorkspacePage } from '@/pages/system/NoWorkspacePage'

/** /app — sends each person to the dashboard of their active workspace. */
export function AppHome() {
  const { activeWorkspace } = useAccess()
  if (!activeWorkspace) return <NoWorkspacePage />
  return <Navigate to={activeWorkspace.homePath} replace />
}
