import { Link } from 'react-router'
import { LogIn, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * The first page anyone sees when they open the START link. Signed-in people never see it (they go straight to their
 * workspace); everyone else chooses to sign in or create an account.
 */
export function HomePage() {
  return (
    <div className="text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Welcome to START</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Your professional identity, learning, assessment and certification, in one place.
      </p>
      <div className="mt-8 grid gap-3">
        <Button asChild size="lg">
          <Link to="/login">
            <LogIn aria-hidden /> Sign in
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/register">
            <UserPlus aria-hidden /> Create an account
          </Link>
        </Button>
      </div>
      <p className="mt-6 text-xs text-muted-foreground">
        Student of a partner university?{' '}
        <Link to="/register/student" className="font-medium text-primary underline-offset-4 hover:underline">
          Register with your university e-mail
        </Link>
      </p>
      <p className="mt-4 text-xs text-muted-foreground">
        <Link to="/privacy" className="underline underline-offset-2">
          Privacy
        </Link>{' '}
        ·{' '}
        <Link to="/terms" className="underline underline-offset-2">
          Terms
        </Link>
      </p>
    </div>
  )
}
