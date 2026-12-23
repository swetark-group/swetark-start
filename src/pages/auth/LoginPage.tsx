import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/common/FormField'
import { GoogleButton } from '@/features/auth/GoogleButton'
import { loginSchema, type LoginValues } from '@/features/auth/schemas'
import { appUrl, requireSupabase } from '@/lib/supabase'
import { toUserMessage } from '@/lib/utils'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const [error, setError] = useState<string | null>(null)
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null)
  const [resent, setResent] = useState(false)
  const from = (location.state as { from?: string } | null)?.from

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })
  const { errors, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null)
    setUnconfirmedEmail(null)
    const { error: err } = await requireSupabase().auth.signInWithPassword(values)
    if (err) {
      if (/email not confirmed/i.test(err.message)) {
        setUnconfirmedEmail(values.email)
        setError('Please verify your e-mail address before signing in.')
      } else if (/invalid login credentials/i.test(err.message)) {
        setError('The e-mail address or password is incorrect.')
      } else {
        setError(toUserMessage(err))
      }
      return
    }
    const safeFrom = from && from.startsWith('/') && !from.startsWith('//') ? from : '/app'
    void navigate(safeFrom, { replace: true })
  })

  const resend = async () => {
    if (!unconfirmedEmail) return
    const { error: err } = await requireSupabase().auth.resend({
      type: 'signup',
      email: unconfirmedEmail,
      options: { emailRedirectTo: appUrl('/login?verified=1') },
    })
    if (err) setError(toUserMessage(err))
    else setResent(true)
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
      <p className="mt-1 text-sm text-muted-foreground">Access your START workspace.</p>

      {params.get('verified') === '1' && (
        <Alert variant="success" className="mt-6">
          <CheckCircle2 />
          <AlertDescription>Your e-mail address is verified. You can now sign in.</AlertDescription>
        </Alert>
      )}
      {params.get('reset') === '1' && (
        <Alert variant="success" className="mt-6">
          <CheckCircle2 />
          <AlertDescription>Your password has been updated.</AlertDescription>
        </Alert>
      )}

      <div className="mt-6">
        <GoogleButton mode="signin" />
      </div>

      <form onSubmit={onSubmit} noValidate className="mt-6 grid gap-4">
        <FormField label="E-mail address" error={errors.email?.message}>
          <Input type="email" autoComplete="email" inputMode="email" {...form.register('email')} />
        </FormField>
        <FormField label="Password" error={errors.password?.message}>
          <Input type="password" autoComplete="current-password" {...form.register('password')} />
        </FormField>
        <div className="-mt-1 text-right">
          <Link to="/forgot-password" className="text-sm font-medium text-primary hover:underline">
            Forgot password?
          </Link>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>
              {error}
              {unconfirmedEmail && !resent && (
                <button type="button" onClick={() => void resend()} className="font-medium underline">
                  Resend verification e-mail
                </button>
              )}
              {resent && <span>A new verification e-mail has been sent.</span>}
            </AlertDescription>
          </Alert>
        )}

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting && <Loader2 className="animate-spin" aria-hidden />}
          Sign in
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to START?{' '}
        <Link to="/register" className="font-medium text-primary hover:underline">
          Create an account
        </Link>
      </p>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        <Link to="/privacy" className="underline">
          Privacy
        </Link>
        {' · '}
        <Link to="/terms" className="underline">
          Terms
        </Link>
      </p>
    </div>
  )
}
