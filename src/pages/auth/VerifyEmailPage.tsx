import { Link, useSearchParams } from 'react-router'
import { MailCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function VerifyEmailPage() {
  const [params] = useSearchParams()
  const email = params.get('email')
  return (
    <div className="text-center">
      <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-accent text-accent-foreground">
        <MailCheck className="size-6" aria-hidden />
      </div>
      <h1 className="text-2xl font-semibold tracking-tight">Check your e-mail</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        If {email ? <strong className="text-foreground">{email}</strong> : 'the address'} can be registered,
        we have sent a verification link. Open it to activate your account, then sign in.
      </p>
      <Button asChild variant="outline" className="mt-6">
        <Link to="/login">Back to sign in</Link>
      </Button>
    </div>
  )
}
