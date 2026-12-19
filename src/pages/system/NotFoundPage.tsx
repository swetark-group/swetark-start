import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <div className="grid min-h-[60vh] place-items-center p-6">
      <div className="text-center">
        <p className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">404</p>
        <h1 className="mt-1 text-2xl font-semibold">Page not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you requested does not exist in SWETARK START.
        </p>
        <Button asChild className="mt-6">
          <Link to="/">Return to SWETARK START</Link>
        </Button>
      </div>
    </div>
  )
}
