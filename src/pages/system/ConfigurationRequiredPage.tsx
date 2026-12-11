import { Settings2 } from 'lucide-react'
import { envResult } from '@/lib/env'
import { BrandMark } from '@/components/common/BrandMark'

export function ConfigurationRequiredPage() {
  const issues = envResult.ok ? [] : envResult.issues
  return (
    <div className="grid min-h-svh place-items-center bg-background p-6">
      <div className="w-full max-w-lg rounded-xl border bg-card p-8 shadow-xs">
        <BrandMark className="mb-6" />
        <div className="mb-2 flex items-center gap-2">
          <Settings2 className="size-5 text-muted-foreground" aria-hidden />
          <h1 className="text-lg font-semibold">Configuration required</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          This deployment is not connected to its Supabase backend. Set <code>VITE_SUPABASE_URL</code> and{' '}
          <code>VITE_SUPABASE_ANON_KEY</code> (see <code>.env.example</code> and{' '}
          <code>docs/deployment/DEPLOYMENT.md</code>), then rebuild.
        </p>
        {issues.length > 0 && (
          <ul className="mt-4 list-disc space-y-1 pl-5 text-xs text-muted-foreground">
            {issues.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
