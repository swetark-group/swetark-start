import { envResult } from '@/lib/env'
import { Badge } from '@/components/ui/badge'

export function EnvironmentBadge() {
  if (!envResult.ok || envResult.env.appEnv === 'production') return null
  const label = envResult.env.appEnv === 'preview' ? 'Preview' : 'Development'
  return (
    <Badge variant="warning" title="Non-production environment — synthetic data only">
      {label}
    </Badge>
  )
}
