import { Navigate, useParams } from 'react-router'
import { RequireWorkspace } from '@/features/auth/guards'
import { getWorkspace } from '@/features/access/workspaces'
import { NotFoundPage } from '@/pages/system/NotFoundPage'

export function GenericWorkspaceRoute() {
  const { workspaceKey } = useParams()
  const ws = getWorkspace(workspaceKey)
  if (!ws) return <NotFoundPage />
  if (ws.implemented) return <Navigate to={ws.homePath} replace />
  return <RequireWorkspace workspace={ws.key} />
}
