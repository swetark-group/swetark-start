import { Link, useParams } from 'react-router'
import { Construction } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { ImplementationStatusBadge } from '@/components/common/StatusBadge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getWorkspace } from '@/features/access/workspaces'
import { getModule } from '@/modules/registry'
import { NotFoundPage } from '@/pages/system/NotFoundPage'

/** Home for workspaces whose functional modules are not yet implemented. */
export function WorkspaceHomePage() {
  const { workspaceKey } = useParams()
  const ws = getWorkspace(workspaceKey)
  if (!ws) return <NotFoundPage />
  const modules = ws.plannedModules.map(getModule).filter((m) => !!m)

  return (
    <>
      <PageHeader title={`${ws.label} workspace`} description={ws.description} />
      <Alert variant="info" className="mb-6">
        <Construction />
        <AlertTitle>Workspace established — functionality not yet implemented</AlertTitle>
        <AlertDescription>
          Your role grants access to this workspace. Its functional modules are scheduled in later development
          phases; no operational data is shown here until they are built and tested.
        </AlertDescription>
      </Alert>
      <div className="stagger grid gap-4 md:grid-cols-2">
        {modules.map((m) => (
          <Card key={m.code}>
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-2">
                <span>{m.name}</span>
                <span className="font-mono text-xs text-muted-foreground">{m.code}</span>
              </CardTitle>
              <CardDescription>{m.summary}</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <ImplementationStatusBadge status={m.status} />
                <span className="text-xs text-muted-foreground">
                  Phase {String(m.plannedPhase).padStart(2, '0')}
                </span>
              </span>
              <Link to={`/modules/${m.code}`} className="text-sm font-medium text-primary hover:underline">
                Details
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  )
}
